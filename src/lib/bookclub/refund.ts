/**
 * 약관(/terms#refund) 기준 환불 금액 — 운영자가 참고하는 값이다.
 * 실제 환불은 운영자가 PayApp에서 하고, 그 결과(승인취소 통보 또는 관리 화면 입력)가 기록된다.
 *
 * 약관 순서 그대로 본다. 앞 조건이 맞으면 거기서 끝난다(이용자에게 유리한 쪽).
 *  1. 결제일부터 7일 이내이고 모임 시작 전 → 전액 (전자상거래법 §17)
 *  2. 모임 10일 전 이후에 신청하고 신청 후 24시간 안에 취소 → 전액
 *  3. 모임까지 남은 날로: 10일 전 전액 / 9~7일 전 10% 공제 / 6~3일 전 20% / 2일 전~전날 30% / 당일 시작 전 90%
 *  4. 모임이 시작된 뒤 → 0
 */

const DAY = 24 * 60 * 60 * 1000;

/** 한국 날짜 기준 자정 시각(ms) — "며칠 전"을 날짜로 세기 위해. */
function kstDay(ms: number): number {
  const KST = 9 * 60 * 60 * 1000;
  return Math.floor((ms + KST) / DAY);
}

export interface RefundQuote {
  amount: number;
  rule: string;
}

export function refundQuote(input: {
  fee: number;
  startsAt: string;
  appliedAt: string;
  paidAt: string | null;
  canceledAt: string;
}): RefundQuote {
  const fee = Math.max(0, Math.round(input.fee));
  const start = Date.parse(input.startsAt);
  const cancel = Date.parse(input.canceledAt);
  const applied = Date.parse(input.appliedAt);
  const paid = input.paidAt ? Date.parse(input.paidAt) : NaN;
  if (!fee || !Number.isFinite(start) || !Number.isFinite(cancel)) return { amount: 0, rule: "결제 금액 없음" };
  if (cancel >= start) return { amount: 0, rule: "모임 시작 후 취소" };

  if (Number.isFinite(paid) && cancel - paid <= 7 * DAY) return { amount: fee, rule: "결제 7일 이내 청약철회" };
  if (Number.isFinite(applied) && applied >= start - 10 * DAY && cancel - applied <= DAY) {
    return { amount: fee, rule: "신청 후 24시간 이내 취소" };
  }

  const daysBefore = kstDay(start) - kstDay(cancel);
  const keep = (rate: number) => Math.round(fee * (1 - rate));
  if (daysBefore >= 10) return { amount: fee, rule: "모임 10일 전까지" };
  if (daysBefore >= 7) return { amount: keep(0.1), rule: "9~7일 전, 10% 공제" };
  if (daysBefore >= 3) return { amount: keep(0.2), rule: "6~3일 전, 20% 공제" };
  if (daysBefore >= 1) return { amount: keep(0.3), rule: "2일 전~전날, 30% 공제" };
  return { amount: keep(0.9), rule: "당일 시작 전, 90% 공제" };
}
