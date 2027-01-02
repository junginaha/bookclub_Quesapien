"use client";

import { useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { markAttendance, type AttendanceMark } from "@/lib/actions/attendance";
import { adminCancel, adminConfirmPayment, adminExtendHold, adminMarkRefunded, adminSaveMemo } from "@/lib/actions/admin-bookclub";
import { refundQuote } from "@/lib/bookclub/refund";
import { formatDeadline } from "@/lib/bookclub/hold";
import { INTEREST_THRESHOLD, interestKey, parseRecSlug } from "@/lib/bookclub/interest";
import { parseProposal } from "@/lib/bookclub/proposal";
import { getUpcomingBook } from "@/lib/bookclub/upcoming";

export interface ApplicationRow {
  id: string;
  club_slug: string;
  name: string;
  phone: string;
  email: string | null;
  note: string | null;
  status: string;
  created_at: string;
  /** 026 적용 전에는 undefined로 온다 — 그 경우 화면에서 결제 열을 숨긴다. */
  paid_at?: string | null;
  payment_state?: string | null;
  /** 027 적용 전에는 undefined. 둘 다 null이면 "아직 확인 안 함"(노쇼와 다르다). */
  attended_at?: string | null;
  no_show_at?: string | null;
  /** 034 적용 전에는 undefined. */
  fee?: number | null;
  hold_expires_at?: string | null;
  canceled_at?: string | null;
  cancel_reason?: string | null;
  refund_state?: string | null;
  refund_amount?: number | null;
  refunded_at?: string | null;
  admin_memo?: string | null;
}

export interface AuthFailureRow {
  created_at: string;
  provider: string | null;
  stage: string;
  reason: string | null;
}

export interface WaitlistRow {
  id: string;
  club_slug: string | null;
  name: string;
  phone: string;
  created_at: string;
  notified_at: string | null;
  contact_method?: string | null;
  memo?: string | null;
}

interface ClubInfo {
  slug: string;
  title: string;
  capacity: number;
  /** 지난 회차만 참석률에 넣기 위해 쓴다. */
  startsAt: string;
  fee: number;
}

function toCsv(headers: string[], rows: (string | number | null)[][]): string {
  const escape = (v: string | number | null) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers, ...rows].map((r) => r.map(escape).join(",")).join("\n");
}

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const METHOD_LABEL: Record<string, string> = { sms: "휴대폰 문자", kakao: "카카오톡", call: "전화" };

/**
 * 결제 확인 상태. PayApp 통보(026 + /api/payapp/feedback)로만 채워진다.
 * **추정하지 않는다** — 통보가 오기 전에는 "확인 전"이지 "미납"이 아니다.
 * 026이 아직 적용되지 않았으면 컬럼 자체가 없어 undefined로 온다.
 */
function payLabel(a: ApplicationRow): string {
  if (a.paid_at === undefined) return "";            // 026 미적용
  if (a.paid_at && a.payment_state === "manual") return `직접 확인 ${new Date(a.paid_at).toLocaleDateString("ko-KR")}`;
  if (a.paid_at) return `완료 ${new Date(a.paid_at).toLocaleDateString("ko-KR")}`;
  if (a.payment_state === "10") return "입금 대기";   // 가상계좌
  if (a.payment_state && ["9", "64", "8", "32"].includes(a.payment_state)) return "취소";
  return "확인 전";
}
/**
 * 출석 상태. 027이 적용되지 않았으면 컬럼 자체가 없어 undefined로 온다 —
 * 그때는 "아직 확인 안 함"이 아니라 **기록할 칸이 없는 것**이라 버튼을 숨긴다.
 */
function attendanceOf(a: ApplicationRow): "unavailable" | "attended" | "no_show" | "none" {
  if (a.attended_at === undefined && a.no_show_at === undefined) return "unavailable";
  if (a.attended_at) return "attended";
  if (a.no_show_at) return "no_show";
  return "none";
}
const ATT_LABEL: Record<string, string> = { attended: "참석", no_show: "노쇼", none: "미확인", unavailable: "" };

/** 자리를 차지하고 있는 신청인가 — 확정, 또는 기한이 남은 결제 대기. */
function holdsSeat(a: ApplicationRow): boolean {
  if (a.status === "confirmed") return true;
  return a.status === "pending" && Boolean(a.hold_expires_at) && Date.parse(a.hold_expires_at!) > Date.now();
}
function statusLabel(a: ApplicationRow): string {
  if (a.status === "pending") return a.hold_expires_at ? `결제 대기 · ${formatDeadline(a.hold_expires_at)}까지` : "결제 대기";
  if (a.status === "confirmed") return "확정";
  return "취소";
}
const CANCEL_LABEL: Record<string, string> = { member: "회원 취소", unpaid: "기한 내 미결제", admin: "운영자 취소", payment_canceled: "결제 취소" };
const REFUND_LABEL: Record<string, string> = { needed: "환불 필요", done: "환불 완료", partial: "부분 환불" };
const VISITS_URL = "https://vercel.com/junginaha-1839s-projects/jilmunhaneun-saramdeul/analytics";

const btn = (tone: "plain" | "dark" | "warn" = "plain"): CSSProperties => ({
  padding: "4px 10px", fontSize: 12, borderRadius: 6, cursor: "pointer", whiteSpace: "nowrap",
  border: `1px solid ${tone === "dark" ? "#173b75" : tone === "warn" ? "#9a5a4a" : "var(--line)"}`,
  background: tone === "dark" ? "#173b75" : "#fff",
  color: tone === "dark" ? "#fff" : tone === "warn" ? "#9a5a4a" : "var(--ink)",
});

const cellStyle: CSSProperties = { padding: "8px 10px", fontSize: 13, borderBottom: "1px solid var(--line)", color: "var(--ink)" };
const headStyle: CSSProperties = { ...cellStyle, fontWeight: 700, color: "var(--muted)", fontSize: 11.5, textTransform: "uppercase" };

export default function BookClubAdminClient({
  clubs,
  applications,
  waitlist,
  authFailures = [],
  loadError,
}: {
  clubs: ClubInfo[];
  applications: ApplicationRow[];
  waitlist: WaitlistRow[];
  authFailures?: AuthFailureRow[];
  loadError: string | null;
}) {
  const router = useRouter();
  // 훅은 조건문보다 먼저 — 오류 화면에서 돌아올 때 훅 순서가 바뀌지 않게.
  const [attPending, startAtt] = useTransition();
  const [attMsg, setAttMsg] = useState<string | null>(null);
  const [refundInput, setRefundInput] = useState<Record<string, string>>({});
  const [memoInput, setMemoInput] = useState<Record<string, string>>({});

  if (loadError) {
    return (
      <div style={{ maxWidth: 640, margin: "80px auto", textAlign: "center" }}>
        <p style={{ color: "var(--muted)", marginBottom: 12 }}>{loadError}</p>
        <button type="button" className="qc-retry-btn" onClick={() => router.refresh()}>
          다시 시도
        </button>
      </div>
    );
  }

  const generalWaitlist = waitlist.filter((w) => !w.club_slug);

  // 함께 읽고 싶은 책 — 오픈 예정 카드(next-*) + 회원 추천(rec:)을 책 단위로 묶는다
  const interestGroups = new Map<string, { label: string; rows: WaitlistRow[] }>();
  for (const w of waitlist) {
    const key = w.club_slug ? interestKey(w.club_slug) : null;
    if (!key || !w.club_slug) continue;
    const up = getUpcomingBook(w.club_slug);
    const rec = parseRecSlug(w.club_slug);
    const label = up
      ? `${up.bookTitle}${up.author ? ` — ${up.author}` : ""} (오픈 예정)`
      : rec
        ? `${rec.title}${rec.author ? ` — ${rec.author}` : ""} (회원 추천)`
        : w.club_slug;
    if (!interestGroups.has(key)) interestGroups.set(key, { label, rows: [] });
    interestGroups.get(key)!.rows.push(w);
  }
  const interestList = [...interestGroups.entries()]
    .map(([key, g]) => ({ key, label: g.label, rows: g.rows, people: new Set(g.rows.map((r) => r.phone)).size }))
    .sort((a, b) => b.people - a.people);

  const proposals = waitlist.flatMap((w) => {
    const p = w.club_slug ? parseProposal(w.club_slug) : null;
    if (!p) return [];
    return [{ w, label: p.kind === "host" ? "모임장 지원" : `개설 신청 · 『${p.title}』${p.author ? ` ${p.author}` : ""}` }];
  });

  // 지난 회차 집계. 027이 없으면(=기록할 칸이 없으면) 아예 보여주지 않는다.
  const pastSlugs = new Set(clubs.filter((c) => Date.parse(c.startsAt) < Date.now()).map((c) => c.slug));
  const summary = (() => {
    const rows = applications.filter((a) => a.status === "confirmed" && pastSlugs.has(a.club_slug));
    if (!rows.length || rows.every((a) => attendanceOf(a) === "unavailable")) return null;
    const attendedRows = rows.filter((a) => attendanceOf(a) === "attended");
    const byPhone = new Map<string, number>();
    for (const a of attendedRows) byPhone.set(a.phone, (byPhone.get(a.phone) ?? 0) + 1);
    return {
      attended: attendedRows.length,
      noShow: rows.filter((a) => attendanceOf(a) === "no_show").length,
      unchecked: rows.filter((a) => attendanceOf(a) === "none").length,
      people: byPhone.size,
      repeat: [...byPhone.values()].filter((n) => n >= 2).length,
    };
  })();

  // 출석 기록 — 누르면 서버에 적고 화면을 새로 고친다.
  function mark(id: string, next: AttendanceMark) {
    startAtt(async () => {
      const res = await markAttendance(id, next);
      setAttMsg(res.ok ? null : res.error);
      if (res.ok) router.refresh();
    });
  }

  /** 결제·취소·환불 버튼 공통 — 확인을 받은 뒤 서버에 적고 새로 고친다. */
  function run(question: string | null, action: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    if (question && !window.confirm(question)) return;
    startAtt(async () => {
      const res = await action();
      setAttMsg(res.ok ? null : res.error);
      if (res.ok) router.refresh();
    });
  }

  const clubBySlug = new Map(clubs.map((c) => [c.slug, c]));
  const has034 = applications.some((a) => a.hold_expires_at !== undefined);
  const clubTitle = (slug: string) => clubBySlug.get(slug)?.title ?? slug;
  const feeOf = (a: ApplicationRow) => a.fee ?? clubBySlug.get(a.club_slug)?.fee ?? 0;
  const upcomingSlug = (slug: string) => {
    const c = clubBySlug.get(slug);
    return c ? Date.parse(c.startsAt) > Date.now() : false;
  };
  const pendingRows = applications.filter((a) => a.status === "pending" && holdsSeat(a));
  const unpaidConfirmed = applications.filter((a) => a.status === "confirmed" && !a.paid_at && a.paid_at !== undefined && feeOf(a) > 0 && upcomingSlug(a.club_slug));
  const refundRows = applications.filter((a) => a.refund_state === "needed");
  const closedRows = applications
    .filter((a) => a.status === "canceled" && (a.cancel_reason || a.refund_state))
    .sort((x, y) => Date.parse(y.canceled_at ?? y.created_at) - Date.parse(x.canceled_at ?? x.created_at))
    .slice(0, 30);

  return (
    <div style={{ maxWidth: 1080, margin: "0 auto", padding: "40px var(--gutter) 96px" }}>
      <a href="/admin" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: "var(--editorial-navy)", fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 4 }}>← 관리자 첫 화면</a>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--ink)", marginBottom: 24 }}>북클럽 신청·대기자 관리</h1>
      {attMsg && <p role="status" style={{ fontSize: 13, color: "var(--ink)", background: "#fff6e6", border: "1px solid #e8d9b8", borderRadius: 8, padding: "8px 12px", marginBottom: 16 }}>{attMsg}</p>}

      <section style={{ border: "1px solid var(--line)", borderRadius: 14, padding: 20, background: "#fff", marginBottom: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: "var(--ink)", marginBottom: 4 }}>결제·취소·환불</h2>
        <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 12, lineHeight: 1.6 }}>
          결제 대기 <b style={{ color: "var(--ink)" }}>{pendingRows.length}건</b> · 결제 확인 전 확정 예약 <b style={{ color: "var(--ink)" }}>{unpaidConfirmed.length}건</b> · 환불 필요 <b style={{ color: refundRows.length ? "#9a5a4a" : "var(--ink)" }}>{refundRows.length}건</b>
          {!has034 && <><br />034 마이그레이션 적용 전이라 결제 대기·환불 기록은 아직 쓸 수 없어요.</>}
        </p>

        {pendingRows.length > 0 && (
          <>
            <h3 style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)", margin: "12px 0 6px" }}>결제 대기 — 기한이 지나면 자리가 자동으로 풀립니다</h3>
            {pendingRows.map((a) => (
              <div key={a.id} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", borderTop: "1px solid var(--line)", padding: "8px 0", fontSize: 13.5 }}>
                <span style={{ flex: "1 1 240px" }}><b>{a.name}</b> · {a.phone} · {clubTitle(a.club_slug)}<br /><span style={{ color: "var(--muted)" }}>{a.hold_expires_at ? `${formatDeadline(a.hold_expires_at)}까지` : ""}</span></span>
                <button type="button" style={btn("dark")} disabled={attPending} onClick={() => run(`${a.name}님 참여비를 직접 받은 것으로 적고 예약을 확정할까요?`, () => adminConfirmPayment(a.id))}>결제 확인</button>
                <button type="button" style={btn()} disabled={attPending} onClick={() => run(null, () => adminExtendHold(a.id))}>24시간 연장</button>
                <button type="button" style={btn("warn")} disabled={attPending} onClick={() => run(`${a.name}님 신청을 취소할까요?`, () => adminCancel(a.id, false))}>취소</button>
              </div>
            ))}
          </>
        )}

        {unpaidConfirmed.length > 0 && (
          <>
            <h3 style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)", margin: "16px 0 6px" }}>결제 확인 전 확정 예약 — 결제해야 확정되기 전에 들어온 신청</h3>
            {unpaidConfirmed.map((a) => (
              <div key={a.id} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", borderTop: "1px solid var(--line)", padding: "8px 0", fontSize: 13.5 }}>
                <span style={{ flex: "1 1 240px" }}><b>{a.name}</b> · {a.phone} · {clubTitle(a.club_slug)} · {new Date(a.created_at).toLocaleDateString("ko-KR")} 신청</span>
                <button type="button" style={btn("dark")} disabled={attPending || !has034} onClick={() => run(`${a.name}님 참여비를 받은 것으로 적을까요?`, () => adminConfirmPayment(a.id))}>결제 확인</button>
                <button type="button" style={btn("warn")} disabled={attPending || !has034} onClick={() => run(`${a.name}님 예약을 취소할까요?`, () => adminCancel(a.id, false))}>취소</button>
              </div>
            ))}
          </>
        )}

        {refundRows.length > 0 && (
          <>
            <h3 style={{ fontSize: 13, fontWeight: 700, color: "#9a5a4a", margin: "16px 0 6px" }}>환불 필요 — PayApp에서 환불한 뒤 금액을 적어 주세요</h3>
            {refundRows.map((a) => {
              const club = clubBySlug.get(a.club_slug);
              const q = club && a.canceled_at
                ? refundQuote({ fee: feeOf(a), startsAt: club.startsAt, appliedAt: a.created_at, paidAt: a.paid_at ?? null, canceledAt: a.canceled_at })
                : { amount: feeOf(a), rule: a.cancel_reason === "unpaid" ? "기한 뒤 결제, 자리 없음" : "전액" };
              const value = refundInput[a.id] ?? String(q.amount);
              return (
                <div key={a.id} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", borderTop: "1px solid var(--line)", padding: "8px 0", fontSize: 13.5 }}>
                  <span style={{ flex: "1 1 260px" }}>
                    <b>{a.name}</b> · {a.phone} · {clubTitle(a.club_slug)}<br />
                    <span style={{ color: "var(--muted)" }}>{CANCEL_LABEL[a.cancel_reason ?? ""] ?? "취소"}{a.canceled_at ? ` ${new Date(a.canceled_at).toLocaleDateString("ko-KR")}` : ""} · 약관 기준 {q.amount.toLocaleString("ko-KR")}원 ({q.rule})</span>
                  </span>
                  <input
                    aria-label="환불한 금액(원)"
                    inputMode="numeric"
                    value={value}
                    onChange={(e) => setRefundInput((m) => ({ ...m, [a.id]: e.target.value.replace(/\D/g, "") }))}
                    style={{ width: 90, padding: "4px 8px", fontSize: 13, border: "1px solid var(--line)", borderRadius: 6 }}
                  />
                  <button type="button" style={btn("dark")} disabled={attPending} onClick={() => run(`${a.name}님께 ${Number(value || 0).toLocaleString("ko-KR")}원 환불한 것으로 적을까요?`, () => adminMarkRefunded(a.id, Number(value || 0), feeOf(a)))}>환불 완료로 기록</button>
                </div>
              );
            })}
          </>
        )}

        {closedRows.length > 0 && (
          <details style={{ marginTop: 16 }}>
            <summary style={{ cursor: "pointer", fontSize: 13, color: "var(--muted)" }}>최근 취소·환불 기록 {closedRows.length}건</summary>
            <div style={{ overflowX: "auto", marginTop: 8 }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr><th style={headStyle}>이름</th><th style={headStyle}>모임</th><th style={headStyle}>사유</th><th style={headStyle}>결제</th><th style={headStyle}>환불</th><th style={headStyle}>날짜</th></tr></thead>
                <tbody>
                  {closedRows.map((a) => (
                    <tr key={a.id}>
                      <td style={cellStyle}>{a.name}</td>
                      <td style={cellStyle}>{clubTitle(a.club_slug)}</td>
                      <td style={cellStyle}>{CANCEL_LABEL[a.cancel_reason ?? ""] ?? ""}</td>
                      <td style={cellStyle}>{payLabel(a)}</td>
                      <td style={cellStyle}>{REFUND_LABEL[a.refund_state ?? ""] ?? ""}{a.refund_amount != null ? ` ${a.refund_amount.toLocaleString("ko-KR")}원` : ""}</td>
                      <td style={cellStyle}>{a.canceled_at ? new Date(a.canceled_at).toLocaleDateString("ko-KR") : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </section>

      <section style={{ border: "1px solid var(--line)", borderRadius: 14, padding: "16px 20px", background: "#fff", marginBottom: 24, fontSize: 13.5, lineHeight: 1.8, color: "var(--ink)" }}>
        <a href={VISITS_URL} target="_blank" rel="noreferrer" className="qc-inline-btn">방문 통계 보기 (Vercel Analytics)</a>
        <details style={{ marginTop: 10 }}>
          <summary style={{ cursor: "pointer", color: "var(--muted)" }}>최근 14일 로그인 실패 {authFailures.length}건</summary>
          {authFailures.length === 0 ? (
            <p style={{ color: "var(--muted)", marginTop: 6 }}>기록된 실패가 없어요.</p>
          ) : (
            <ul style={{ marginTop: 6, paddingLeft: 18 }}>
              {authFailures.map((f, i) => (
                <li key={i}>{new Date(f.created_at).toLocaleString("ko-KR")} · {f.provider ?? "?"} · {f.stage} · {f.reason ?? ""}</li>
              ))}
            </ul>
          )}
        </details>
      </section>
      {summary && (
        <section style={{ border: "1px solid var(--line)", borderRadius: 14, padding: "16px 20px", background: "#fff", marginBottom: 24 }}>
          <h2 style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)", marginBottom: 8 }}>지난 모임 집계</h2>
          <p style={{ fontSize: 14, color: "var(--ink)", lineHeight: 1.8 }}>
            참석 <b>{summary.attended}명</b> · 노쇼 <b>{summary.noShow}명</b> · 아직 확인 안 한 신청 <b>{summary.unchecked}건</b>
            <br />
            두 번 이상 오신 분 <b>{summary.repeat}명</b> / 한 번이라도 오신 분 <b>{summary.people}명</b>
            {summary.people > 0 ? ` · 재참여율 ${Math.round((summary.repeat / summary.people) * 100)}%` : ""}
          </p>
          <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>
            지난 회차만 셉니다. 출석을 확인하지 않은 신청은 어느 쪽에도 넣지 않습니다.
          </p>
        </section>
      )}
      {(() => {
        const n = applications.filter((a) => a.status === "confirmed" && a.note?.includes("친구 초대")).length;
        return n > 0 ? <p style={{ fontSize: 14, color: "var(--ink)", marginBottom: 16 }}>친구 초대로 들어온 신청 <b>{n}건</b></p> : null;
      })()}
      <section style={{ marginBottom: 40, border: "1px solid var(--line)", borderRadius: 14, padding: 20, background: "#fff" }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: "var(--ink)", marginBottom: 12 }}>
          모임장 지원 · 북클럽 개설 신청 <span style={{ color: "var(--muted)", fontWeight: 400, fontSize: 13 }}>· {proposals.length}건</span>
        </h2>
        {proposals.length === 0 ? (
          <p style={{ fontSize: 13, color: "var(--muted)" }}>아직 없어요.</p>
        ) : proposals.map(({ w, label }) => (
          <div key={w.id} style={{ borderTop: "1px solid var(--line)", padding: "12px 0", fontSize: 14, lineHeight: 1.7, color: "var(--ink)" }}>
            <strong>{label}</strong><br />
            {w.name} · <a href={`tel:${w.phone}`}>{w.phone}</a> · {METHOD_LABEL[w.contact_method ?? ""] ?? ""} · {new Date(w.created_at).toLocaleDateString("ko-KR")}
            {w.memo && <p style={{ whiteSpace: "pre-line", marginTop: 4 }}>{w.memo}</p>}
          </div>
        ))}
      </section>

      {clubs.map((club) => {
        const apps = applications.filter((a) => a.club_slug === club.slug && holdsSeat(a));
        const waits = waitlist.filter((w) => w.club_slug === club.slug);
        return (
          <section key={club.slug} style={{ marginBottom: 40, border: "1px solid var(--line)", borderRadius: 14, padding: 20, background: "#fff" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, color: "var(--ink)" }}>
                {club.title}{" "}
                <span style={{ color: "var(--muted)", fontWeight: 400, fontSize: 13 }}>
                  · {apps.length}/{club.capacity}명 · 대기 {waits.length}명
                  {(() => {
                    const att = apps.filter((a) => attendanceOf(a) === "attended").length;
                    const checked = apps.filter((a) => attendanceOf(a) !== "none" && attendanceOf(a) !== "unavailable").length;
                    // 확인한 사람이 하나도 없으면 비율을 적지 않는다 — 0%는 "안 왔다"가 아니다.
                    return checked > 0 ? ` · 참석 ${att}명 (확인 ${checked}명 중)` : "";
                  })()}
                </span>
              </h2>
              <a href={`/bookclub/${club.slug}`} className="qc-inline-btn">모임 페이지 보기</a>
            </div>

            <h3 style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)", marginBottom: 6 }}>신청자</h3>
            {apps.length === 0 ? (
              <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 12 }}>아직 신청자가 없어요.</p>
            ) : (
              <div style={{ overflowX: "auto", marginBottom: 8 }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={headStyle}>이름</th>
                      <th style={headStyle}>전화</th>
                      <th style={headStyle}>이메일</th>
                      <th style={headStyle}>상태</th>
                      <th style={headStyle}>결제</th>
                      <th style={headStyle}>출석</th>
                      <th style={headStyle}>관리</th>
                      <th style={headStyle}>메모</th>
                      <th style={headStyle}>신청일</th>
                    </tr>
                  </thead>
                  <tbody>
                    {apps.map((a) => (
                      <tr key={a.id}>
                        <td style={cellStyle}>{a.name}</td>
                        <td style={cellStyle}>{a.phone}</td>
                        <td style={cellStyle}>{a.email ?? ""}</td>
                        <td style={cellStyle}>{statusLabel(a)}</td>
                        <td style={cellStyle}>{payLabel(a)}</td>
                        <td style={cellStyle}>
                          {attendanceOf(a) === "unavailable" ? (
                            ""
                          ) : (
                            <span style={{ display: "inline-flex", gap: 4, alignItems: "center", whiteSpace: "nowrap" }}>
                              {(["attended", "no_show"] as const).map((k) => {
                                const on = attendanceOf(a) === k;
                                return (
                                  <button
                                    key={k}
                                    type="button"
                                    disabled={attPending}
                                    onClick={() => mark(a.id, on ? "clear" : k)}
                                    aria-pressed={on}
                                    title={on ? "다시 누르면 미확인으로" : ATT_LABEL[k]}
                                    style={{
                                      padding: "3px 9px", fontSize: 12, borderRadius: 999, cursor: "pointer",
                                      border: `1px solid ${on ? (k === "attended" ? "#3f6b4a" : "#9a5a4a") : "var(--line)"}`,
                                      background: on ? (k === "attended" ? "#3f6b4a" : "#9a5a4a") : "#fff",
                                      color: on ? "#fff" : "var(--muted)",
                                    }}
                                  >
                                    {ATT_LABEL[k]}
                                  </button>
                                );
                              })}
                            </span>
                          )}
                        </td>
                        <td style={cellStyle}>
                          {has034 && (
                            <button type="button" style={btn("warn")} disabled={attPending} onClick={() => run(`${a.name}님 예약을 취소할까요?${a.paid_at ? " 결제한 분이라 환불 필요로 남깁니다." : ""}`, () => adminCancel(a.id, Boolean(a.paid_at)))}>취소</button>
                          )}
                        </td>
                        <td style={cellStyle}>
                          {a.note ?? ""}
                          {has034 && (
                            <span style={{ display: "flex", gap: 4, marginTop: 4 }}>
                              <input
                                aria-label="운영 메모"
                                placeholder="운영 메모"
                                value={memoInput[a.id] ?? a.admin_memo ?? ""}
                                onChange={(e) => setMemoInput((m) => ({ ...m, [a.id]: e.target.value }))}
                                style={{ flex: 1, minWidth: 100, padding: "3px 6px", fontSize: 12, border: "1px solid var(--line)", borderRadius: 6 }}
                              />
                              {memoInput[a.id] !== undefined && memoInput[a.id] !== (a.admin_memo ?? "") && (
                                <button type="button" style={btn()} disabled={attPending} onClick={() => run(null, () => adminSaveMemo(a.id, memoInput[a.id]))}>저장</button>
                              )}
                            </span>
                          )}
                        </td>
                        <td style={cellStyle}>{new Date(a.created_at).toLocaleString("ko-KR")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {apps.length > 0 && (
              <button
                type="button"
                className="qc-inline-btn"
                style={{ marginBottom: 20 }}
                onClick={() =>
                  downloadCsv(
                    `${club.slug}-신청자.csv`,
                    toCsv(
                      ["이름", "전화", "이메일", "상태", "결제", "출석", "메모", "운영 메모", "신청일"],
                      apps.map((a) => [a.name, a.phone, a.email, statusLabel(a), payLabel(a), ATT_LABEL[attendanceOf(a)], a.note, a.admin_memo ?? "", new Date(a.created_at).toLocaleString("ko-KR")])
                    )
                  )
                }
              >
                신청자 CSV 다운로드
              </button>
            )}

            <h3 style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)", margin: "16px 0 6px" }}>대기자</h3>
            {waits.length === 0 ? (
              <p style={{ fontSize: 13, color: "var(--muted)" }}>대기자가 없어요.</p>
            ) : (
              <>
                <div style={{ overflowX: "auto", marginBottom: 8 }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th style={headStyle}>이름</th>
                        <th style={headStyle}>전화</th>
                        <th style={headStyle}>등록일</th>
                        <th style={headStyle}>안내함</th>
                      </tr>
                    </thead>
                    <tbody>
                      {waits.map((w) => (
                        <tr key={w.id}>
                          <td style={cellStyle}>{w.name}</td>
                          <td style={cellStyle}>{w.phone}</td>
                          <td style={cellStyle}>{new Date(w.created_at).toLocaleString("ko-KR")}</td>
                          <td style={cellStyle}>{w.notified_at ? new Date(w.notified_at).toLocaleString("ko-KR") : ""}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <button
                  type="button"
                  className="qc-inline-btn"
                  onClick={() =>
                    downloadCsv(
                      `${club.slug}-대기자.csv`,
                      toCsv(
                        ["이름", "전화", "등록일"],
                        waits.map((w) => [w.name, w.phone, new Date(w.created_at).toLocaleString("ko-KR")])
                      )
                    )
                  }
                >
                  대기자 CSV 다운로드
                </button>
              </>
            )}
          </section>
        );
      })}

      <section style={{ marginBottom: 40, border: "1px solid var(--line)", borderRadius: 14, padding: 20, background: "#fff" }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: "var(--ink)", marginBottom: 4 }}>
          함께 읽고 싶은 책 <span style={{ color: "var(--muted)", fontWeight: 400, fontSize: 13 }}>· {interestList.length}권</span>
        </h2>
        <p style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 12 }}>
          같은 책 {INTEREST_THRESHOLD}명 이상이면 북토크 개설 후 연락하세요. 연락은 운영자가 직접 합니다(자동 발송 없음).
        </p>
        {interestList.length === 0 ? (
          <p style={{ fontSize: 13, color: "var(--muted)" }}>아직 없어요.</p>
        ) : (
          interestList.map((g) => (
            <details key={g.key} style={{ borderTop: "1px solid var(--line)", padding: "10px 0" }}>
              <summary style={{ cursor: "pointer", fontSize: 14, color: "var(--ink)" }}>
                {g.label} · <strong>{g.people}명</strong>
                {g.people >= INTEREST_THRESHOLD && (
                  <span style={{ marginLeft: 8, fontSize: 11.5, fontWeight: 700, color: "#fff", background: "#173b75", padding: "2px 8px", borderRadius: 999 }}>
                    {INTEREST_THRESHOLD}명 달성
                  </span>
                )}
              </summary>
              <div style={{ overflowX: "auto", margin: "8px 0" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={headStyle}>이름</th>
                      <th style={headStyle}>전화</th>
                      <th style={headStyle}>답변 방법</th>
                      <th style={headStyle}>남기신 말</th>
                      <th style={headStyle}>등록일</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.rows.map((w) => (
                      <tr key={w.id}>
                        <td style={cellStyle}>{w.name}</td>
                        <td style={cellStyle}>{w.phone}</td>
                        <td style={cellStyle}>{METHOD_LABEL[w.contact_method ?? ""] ?? ""}</td>
                        <td style={cellStyle}>{w.memo ?? ""}</td>
                        <td style={cellStyle}>{new Date(w.created_at).toLocaleString("ko-KR")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                className="qc-inline-btn"
                onClick={() =>
                  downloadCsv(
                    `함께읽기-${g.label.slice(0, 20)}.csv`,
                    toCsv(["이름", "전화", "답변 방법", "남기신 말", "등록일"], g.rows.map((w) => [w.name, w.phone, METHOD_LABEL[w.contact_method ?? ""] ?? "", w.memo ?? "", new Date(w.created_at).toLocaleString("ko-KR")]))
                  )
                }
              >
                CSV 다운로드
              </button>
            </details>
          ))
        )}
      </section>

      <section style={{ border: "1px solid var(--line)", borderRadius: 14, padding: 20, background: "#fff" }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: "var(--ink)", marginBottom: 12 }}>
          전체 알림 신청 <span style={{ color: "var(--muted)", fontWeight: 400, fontSize: 13 }}>· {generalWaitlist.length}명</span>
        </h2>
        {generalWaitlist.length === 0 ? (
          <p style={{ fontSize: 13, color: "var(--muted)" }}>아직 없어요.</p>
        ) : (
          <>
            <div style={{ overflowX: "auto", marginBottom: 8 }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={headStyle}>이름</th>
                    <th style={headStyle}>전화</th>
                    <th style={headStyle}>등록일</th>
                  </tr>
                </thead>
                <tbody>
                  {generalWaitlist.map((w) => (
                    <tr key={w.id}>
                      <td style={cellStyle}>{w.name}</td>
                      <td style={cellStyle}>{w.phone}</td>
                      <td style={cellStyle}>{new Date(w.created_at).toLocaleString("ko-KR")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              className="qc-inline-btn"
              onClick={() =>
                downloadCsv(
                  "전체알림신청.csv",
                  toCsv(
                    ["이름", "전화", "등록일"],
                    generalWaitlist.map((w) => [w.name, w.phone, new Date(w.created_at).toLocaleString("ko-KR")])
                  )
                )
              }
            >
              전체 알림 CSV 다운로드
            </button>
          </>
        )}
      </section>
    </div>
  );
}
