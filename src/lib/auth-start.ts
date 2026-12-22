// 카카오·구글 로그인 시작 — 로그인·가입 화면이 함께 쓴다.
import { createClient } from "@/lib/supabase/client";

export type Provider = "kakao" | "google";

/** 앱 안에서 열린 화면인가. 구글은 이런 화면에서의 로그인을 막는다(disallowed_useragent). */
function inApp(): "kakaotalk" | "other" | null {
  const ua = navigator.userAgent;
  if (/KAKAOTALK/i.test(ua)) return "kakaotalk";
  return /NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp/i.test(ua) ? "other" : null;
}

function keep(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=600; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
}

/** 잘 시작되면 null(화면이 넘어간다), 아니면 보여 줄 안내 문장을 돌려준다. */
export async function startOAuth(provider: Provider, next: string): Promise<string | null> {
  const app = provider === "google" ? inApp() : null;
  if (app === "kakaotalk") {
    // 카카오톡 안에서는 휴대폰의 기본 브라우저로 이 화면을 다시 연다.
    location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}`;
    return "구글 로그인은 카카오톡 안에서 열리지 않아 다른 브라우저로 옮겨 드려요. 열리지 않으면 카카오로 계속해 주세요.";
  }
  if (app) return "구글 로그인은 이 앱 안에서 열리지 않아요. 카카오로 계속하거나, Safari·Chrome에서 이 화면을 열어 주세요.";

  // 돌아갈 곳과 동의는 쿠키로(10분). redirectTo는 허용 목록과 똑같은 주소만 쓴다.
  keep("qs_next", next);
  keep("qs_consent", "1");
  try { sessionStorage.setItem("qs_provider", provider); } catch { /* 사생활 보호 모드 */ }
  const { error } = await createClient().auth.signInWithOAuth({ provider, options: { redirectTo: `${location.origin}/auth/callback` } });
  return error ? "로그인 화면을 열지 못했습니다. 잠시 후 다시 눌러 주세요." : null;
}

/** 로그인이 끝나지 않고 돌아왔을 때의 안내. 원문 사유는 서버 기록에 남는다. */
export function loginFailure(reason: string | null): string {
  if (/denied|cancel/i.test(reason ?? "")) return "로그인을 취소하셨어요. 다시 시작하시려면 아래에서 골라 주세요.";
  if (/saving new user|database error/i.test(reason ?? "")) return "새 계정을 만들지 못했습니다. 카카오 동의 화면에서 이메일까지 선택하시거나, 구글로 계속해 주세요.";
  if (/verifier|expired|flow state|no_code/i.test(reason ?? "")) return "로그인 시간이 지났거나 다른 브라우저로 넘어갔어요. 이 화면에서 다시 눌러 주세요.";
  return "로그인이 끝나지 않았어요. 다시 눌러 주세요.";
}

/**
 * 로그인 실패를 서버 기록(auth_failures, 034)에 남긴다 — 개인정보 없이 공급자·단계·사유만.
 *
 * Supabase는 공급자가 돌려준 오류(취소, 새 계정 저장 실패 등)를 **주소의 # 뒤**에 붙여 보내는
 * 경우가 있다. # 뒤는 서버에 전달되지 않아 /auth/callback 기록에는 "no code null"만 남았다
 * (2026-12-20 네 건). /auth/callback이 /login으로 보낼 때 브라우저가 # 뒤를 그대로 이어 붙이므로,
 * 여기(브라우저)에서 읽어 사유를 보여 주고 기록한다.
 */
export function readCallbackFailure(queryReason: string | null): { stage: string; reason: string | null } {
  let fromHash: string | null = null;
  try {
    const h = new URLSearchParams(location.hash.replace(/^#/, ""));
    fromHash = h.get("error_description") || h.get("error_code") || h.get("error");
  } catch { /* 깨진 주소 */ }
  if (fromHash) return { stage: "provider", reason: fromHash };
  if (!queryReason) return { stage: "unknown", reason: null };
  if (queryReason === "no_code") return { stage: "no_code", reason: queryReason };
  return { stage: /code|verifier|flow state|expired/i.test(queryReason) ? "exchange" : "provider", reason: queryReason };
}

export function reportLoginFailure(stage: string, reason: string | null): void {
  try {
    const key = `qs_fail_${stage}_${reason ?? ""}`.slice(0, 120);
    if (sessionStorage.getItem(key)) return; // 새로 고침으로 같은 실패를 두 번 적지 않게
    sessionStorage.setItem(key, "1");
    const provider = sessionStorage.getItem("qs_provider");
    void fetch("/api/auth/failure", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, stage, reason }),
      keepalive: true,
    }).catch(() => {});
  } catch { /* 기록 실패는 화면에 영향을 주지 않는다 */ }
}
