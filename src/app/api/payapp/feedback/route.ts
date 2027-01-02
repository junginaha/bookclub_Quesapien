/**
 * PayApp 결제 결과 통보(feedbackurl).
 *
 * 지금까지 결제 여부를 기록하는 곳이 **아무 데도 없었다** — 유료 모임도 결제 전에
 * `confirmed`로 저장되고, 운영자는 사이트만 봐서는 누가 냈는지 알 수 없었다.
 * 이 라우트가 PayApp의 통보를 받아 `bookclub_applications`에 결제 사실을 남긴다.
 *
 * 공식 매뉴얼(https://www.payapp.kr/dev_center/dev_center01.html) 기준:
 *  - POST로 userid·linkkey·linkval·responsedate·hash·mul_no·pay_state·price·var1·var2 등이 온다.
 *    **필드는 추가될 수 있으므로 모르는 필드는 무시한다.**
 *  - 검증: userid / linkkey / linkval 일치 + hash = sha256(userid + responsedate + 결제KEY) + 금액 일치
 *  - 응답은 **HTTP 200 + 본문 "SUCCESS"** 여야 한다. 그 외는 실패로 보고 최대 10회 재시도한다.
 *  - 리다이렉트(302·JS)를 하면 전달이 정상 처리되지 않는다.
 *  - 여러 번 호출될 수 있으므로 중복 처리를 막아야 한다.
 *
 * pay_state: 1 요청 / 4 결제완료 / 8·32 요청취소 / 9·64 승인취소 / 10 결제대기(가상계좌)
 *            70·71 부분취소 / 99 정기결제 실패
 */
import { createHash } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/server";
import { findSession } from "@/lib/bookclub/live";
import { notifyOwner } from "@/lib/notify";

export const dynamic = "force-dynamic";

/** PayApp은 본문이 "SUCCESS"일 때만 성공으로 본다. 리다이렉트 금지. */
const OK = () => new Response("SUCCESS", { status: 200, headers: { "Content-Type": "text/plain" } });
/** 실패로 돌려주면 PayApp이 재시도한다 — 일시적 오류일 때만 쓴다. */
const RETRY = () => new Response("FAIL", { status: 500, headers: { "Content-Type": "text/plain" } });

function digits(v: string): string {
  return v.replace(/\D/g, "");
}

export async function POST(req: Request) {
  let f: Record<string, string>;
  try {
    const form = await req.formData();
    f = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
  } catch {
    // 본문을 못 읽으면 재시도해도 같다 — 조용히 받고 끝낸다.
    return OK();
  }

  const USERID = process.env.PAYAPP_USERID?.trim();
  const LINKKEY = process.env.PAYAPP_LINKKEY?.trim();
  const LINKVAL = process.env.PAYAPP_LINKVAL?.trim();
  const PAYKEY = process.env.PAYAPP_PAY_KEY?.trim();

  // 키가 없으면 **아무것도 결제 완료로 표시하지 않는다.** 검증 없이 기록하면
  // 누구나 이 주소로 POST를 보내 결제한 것처럼 만들 수 있다.
  if (!USERID || !LINKKEY || !LINKVAL || !PAYKEY) {
    console.error("[payapp] 연동 키 미설정 — 통보를 기록하지 않았습니다.", { mul_no: f.mul_no });
    return OK();
  }

  // ── 검증 (매뉴얼의 5가지를 모두 본다) ─────────────────────
  if (f.userid !== USERID || f.linkkey !== LINKKEY || f.linkval !== LINKVAL) {
    console.error("[payapp] 판매자/연동 값 불일치 — 무시", { mul_no: f.mul_no });
    return OK();
  }
  const expected = createHash("sha256").update(`${f.userid}${f.responsedate ?? ""}${PAYKEY}`).digest("hex");
  if (!f.hash || f.hash.toLowerCase() !== expected) {
    console.error("[payapp] 해시 불일치 — 무시", { mul_no: f.mul_no });
    return OK();
  }

  const slug = (f.var1 ?? "").trim();
  const phone = digits(f.var2 ?? f.recvphone ?? "");
  const session = slug ? await findSession(slug) : undefined;
  if (!session || phone.length < 9) {
    console.error("[payapp] 신청을 특정할 수 없음", { slug, mul_no: f.mul_no });
    return OK();
  }
  const state = (f.pay_state ?? "").trim();
  // 금액 일치 — 결제창에 넣은 값은 세션의 참가비다. 결제완료(4)만 본다.
  // 취소 통보는 금액 칸에 무엇이 오는지 매뉴얼에 정해져 있지 않아 막지 않는다(해시로 이미 확인됨).
  const price = Number(digits(f.price ?? ""));
  if (state === "4" && (!Number.isFinite(price) || price !== session.fee)) {
    console.error("[payapp] 금액 불일치", { slug, price, fee: session.fee, mul_no: f.mul_no });
    notifyOwner(`결제 금액 확인 필요 · ${session.bookTitle}`, [`결제 금액: ${price}원 (참여비 ${session.fee}원)`, `연락처: ${phone}`, `결제번호: ${f.mul_no ?? ""}`]);
    return OK();
  }

  // ── 기록 ────────────────────────────────────────────────
  try {
    const db = createServiceClient();
    // 034: 결제 대기 → 확정, 늦은 결제·환불까지 한 번에 처리한다.
    const rpc = await db.rpc("record_bookclub_payment", {
      p_club_slug: session.slug,
      p_phone: phone,
      p_capacity: session.capacity,
      p_mul_no: f.mul_no ?? null,
      p_state: state,
    });

    if (!rpc.error) {
      const kind = (rpc.data as { kind?: string } | null)?.kind ?? "";
      const lines = [`모임: ${session.bookTitle}`, `연락처: ${phone}`, `결제번호: ${f.mul_no ?? ""}`];
      if (kind === "confirmed" || kind === "revived" || kind === "paid") notifyOwner(`결제 완료 · ${session.bookTitle}`, lines);
      if (kind === "paid_no_seat") notifyOwner(`환불 필요: 기한 뒤 결제, 자리 없음 · ${session.bookTitle}`, lines);
      if (kind === "paid_canceled") notifyOwner(`환불 필요: 취소한 신청에 결제 · ${session.bookTitle}`, lines);
      if (kind === "refunded" || kind === "partial_refund") notifyOwner(`환불 기록 · ${session.bookTitle}`, [...lines, kind === "refunded" ? "전액 취소" : "부분 취소"]);
      if (kind === "not_found") {
        console.error("[payapp] 신청을 찾지 못함", { slug, mul_no: f.mul_no, state });
        if (state === "4") notifyOwner(`결제 확인 필요: 신청 없음 · ${session.bookTitle}`, lines);
      }
      return OK();
    }

    const missingFn = rpc.error.code === "PGRST202" || /record_bookclub_payment/.test(rpc.error.message ?? "");
    if (!missingFn) {
      console.error("[payapp] 기록 실패 — 재시도 요청", { mul_no: f.mul_no, code: rpc.error.code });
      return RETRY();
    }

    // 034가 아직 없는 DB — 예전처럼 결제 사실만 남긴다(026).
    const paid = state === "4"; // 결제완료만 '냈다'로 본다. 10(입금대기)은 아직 아니다.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (db as any)
      .from("bookclub_applications")
      .update({
        paid_at: paid ? new Date().toISOString() : null,
        payment_ref: f.mul_no ?? null,
        payment_state: state || null,
      })
      .eq("club_slug", session.slug)
      .eq("phone", phone)
      .eq("status", "confirmed");

    if (error) {
      const code = (error as { code?: string }).code;
      if (code === "PGRST204" || code === "42703") {
        console.error("[payapp] 026 마이그레이션 미적용 — 결제 기록 칸이 없습니다.", { mul_no: f.mul_no, state });
        return OK();
      }
      console.error("[payapp] 기록 실패 — 재시도 요청", { mul_no: f.mul_no, code });
      return RETRY();
    }
  } catch (e) {
    console.error("[payapp] 기록 중 오류 — 재시도 요청", { mul_no: f.mul_no, e });
    return RETRY();
  }

  return OK();
}

/** 브라우저로 직접 열었을 때 — PayApp은 POST만 보낸다. */
export function GET() {
  return new Response("payapp feedback endpoint", { status: 200, headers: { "Content-Type": "text/plain" } });
}
