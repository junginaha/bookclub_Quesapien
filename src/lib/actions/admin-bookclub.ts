"use server";

// 결제·취소·환불 관리 — 관리자만. 한 신청 행의 상태를 운영자가 직접 바꾼다.
//
// PayApp 통보(/api/payapp/feedback)가 결제·환불을 자동으로 적지만, 계좌로 직접 받은 돈,
// 운영자가 PayApp에서 부분 환불한 금액, 전화로 받은 취소처럼 사이트가 알 수 없는 일이
// 생긴다. 그런 일을 여기서 적는다. 지우는 동작은 없다 — 상태만 바꾸고 기록은 남는다.

import { revalidatePath } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { isAdminEmail, isOperator } from "@/lib/admin";
import { HOLD_HOURS } from "@/lib/bookclub/hold";

type Result = { ok: true } | { ok: false; error: string };

const NEEDS_034 =
  "결제·환불 기록 칸이 아직 없습니다. 034 마이그레이션을 적용한 뒤 다시 눌러 주세요.";

async function guard(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return "로그인이 필요합니다.";
  if (!isAdminEmail(user.email) && !(await isOperator(supabase))) return "권한이 없습니다.";
  return null;
}

function missing034(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "PGRST204" || error.code === "42703" || error.code === "23514" ||
    /hold_expires_at|cancel_reason|refund_state|refund_amount|refunded_at|admin_memo|status_check/.test(error.message ?? "");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function update(id: string, patch: Record<string, unknown>, onlyStatus?: string[]): Promise<Result> {
  const denied = await guard();
  if (denied) return { ok: false, error: denied };
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let q = (createServiceClient() as any).from("bookclub_applications").update(patch).eq("id", id);
    if (onlyStatus) q = q.in("status", onlyStatus);
    const { error } = await q;
    if (error) return { ok: false, error: missing034(error) ? NEEDS_034 : "기록하지 못했습니다. 다시 시도해 주세요." };
  } catch {
    return { ok: false, error: "기록하지 못했습니다. 다시 시도해 주세요." };
  }
  revalidatePath("/admin/bookclub");
  revalidatePath("/mypage");
  return { ok: true };
}

/** 계좌이체 등으로 직접 받은 참여비를 결제 완료로 적고 예약을 확정한다. */
export async function adminConfirmPayment(id: string): Promise<Result> {
  return update(id, {
    status: "confirmed",
    paid_at: new Date().toISOString(),
    payment_state: "manual",
    hold_expires_at: null,
    canceled_at: null,
    cancel_reason: null,
  });
}

/** 결제 대기 기한을 지금부터 다시 24시간으로. */
export async function adminExtendHold(id: string): Promise<Result> {
  return update(id, { hold_expires_at: new Date(Date.now() + HOLD_HOURS * 3600_000).toISOString() }, ["pending"]);
}

/** 운영자가 취소한다. 결제한 신청이면 '환불 필요'로 남긴다. */
export async function adminCancel(id: string, paid: boolean): Promise<Result> {
  return update(
    id,
    {
      status: "canceled",
      canceled_at: new Date().toISOString(),
      cancel_reason: "admin",
      hold_expires_at: null,
      ...(paid ? { refund_state: "needed" } : {}),
    },
    ["pending", "confirmed"],
  );
}

/** PayApp에서 환불한 결과를 적는다. 금액이 참여비보다 적으면 부분 환불이다. */
export async function adminMarkRefunded(id: string, amount: number, fee: number): Promise<Result> {
  const won = Math.round(Number(amount));
  if (!Number.isFinite(won) || won < 0 || won > 10_000_000) return { ok: false, error: "환불 금액을 확인해 주세요." };
  return update(id, {
    refund_state: fee > 0 && won < fee ? "partial" : "done",
    refund_amount: won,
    refunded_at: new Date().toISOString(),
  });
}

/** 운영 메모(이 화면에서만 보인다). */
export async function adminSaveMemo(id: string, memo: string): Promise<Result> {
  return update(id, { admin_memo: memo.trim().slice(0, 500) || null });
}
