/**
 * 로그인 실패 기록 — /login 화면이 실패 사유를 읽은 뒤 한 번 보낸다(034 auth_failures).
 * 개인정보(이메일·이름·IP)는 남기지 않는다. 공급자·단계·사유·브라우저 종류만.
 * 표가 없거나 저장이 안 돼도 204를 돌려준다 — 기록 실패가 로그인 화면을 막지 않게.
 */
import { createServiceClient } from "@/lib/supabase/server";
import { isRateLimited } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const PROVIDERS = new Set(["kakao", "google", "email"]);
const STAGES = new Set(["provider", "exchange", "no_code", "unknown"]);

export async function POST(req: Request) {
  const done = new Response(null, { status: 204 });
  if (await isRateLimited()) return done;
  let body: { provider?: unknown; stage?: unknown; reason?: unknown };
  try {
    body = await req.json();
  } catch {
    return done;
  }
  const provider = typeof body.provider === "string" && PROVIDERS.has(body.provider) ? body.provider : null;
  const stage = typeof body.stage === "string" && STAGES.has(body.stage) ? body.stage : "unknown";
  // 사유는 공급자 오류 문구다. 혹시 섞여 들어올 수 있는 이메일 주소는 지운다.
  const reason = typeof body.reason === "string"
    ? body.reason.replace(/[^\s@]+@[^\s@]+/g, "[이메일]").slice(0, 300)
    : null;
  const ua = (req.headers.get("user-agent") ?? "").slice(0, 200);
  try {
    const db = createServiceClient();
    await db.from("auth_failures").insert({ provider, stage, reason, user_agent: ua });
  } catch {
    // 기록하지 못해도 화면에는 영향이 없다.
  }
  console.error("[auth] login failure", { provider, stage, reason });
  return done;
}
