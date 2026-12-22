/**
 * 유료 모임의 '결제 대기' 자리 — 신청 후 이 시간 안에 결제해야 확정된다(034).
 * 모임 시작이 더 가까우면 시작 시각까지만 잡아 둔다.
 */
import type { BookClubSession } from "./types";

export const HOLD_HOURS = 24;

export function holdUntil(session: Pick<BookClubSession, "startsAt">, now: Date = new Date()): Date {
  const byHours = now.getTime() + HOLD_HOURS * 60 * 60 * 1000;
  const start = Date.parse(session.startsAt);
  return new Date(Number.isFinite(start) ? Math.min(byHours, start) : byHours);
}

/** "12월 24일(수) 오후 3시 20분까지" — 한국 시간으로. */
export function formatDeadline(iso: string): string {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const minute = get("minute");
  // 오전 12시·오후 12시는 헷갈리므로 '0시'·'낮 12시'로 쓴다.
  const midnight = get("hour") === "12" && get("dayPeriod") === "오전";
  const period = midnight ? "" : get("hour") === "12" ? "낮 " : `${get("dayPeriod")} `;
  const time = `${period}${midnight ? "0" : get("hour")}시${minute && minute !== "00" ? ` ${Number(minute)}분` : ""}`;
  return `${get("month")} ${get("day")}일(${get("weekday")}) ${time}`;
}
