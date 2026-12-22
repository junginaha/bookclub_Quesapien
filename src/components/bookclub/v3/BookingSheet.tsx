"use client";

import Script from "next/script";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import type { BookClubSession } from "@/lib/bookclub/types";
import { seatsLeft } from "@/lib/bookclub/types";
import { dateKey, feeLabel, formatMonthDay, formatTimeOfDay, formatWeekdayFull, seatNotice, seatKind } from "@/lib/bookclub/selectors";
import { formatPhone } from "@/lib/phone";
import InviteButton from "@/components/actions/InviteButton";
import { applyToBookClub } from "@/lib/actions/bookclub";
import { consentRecord } from "@/lib/bookclub/terms";
import { PAYAPP_SCRIPT, startPayment } from "@/lib/bookclub/pay";
import { formatDeadline, HOLD_HOURS } from "@/lib/bookclub/hold";
import type { Viewer } from "@/lib/viewer";
import { DoodleFace } from "@/components/common/Doodle";

/**
 * 예약 바텀시트 (MASTER_v3.md §5) — 로그인 사용자 전용.
 * 이름·전화는 프로필에서 가져와 미리 채운다. 비어 있으면 그때만 묻는다.
 * 완료 화면은 풀스크린 테라코타 — "다정함"의 핵심 장면.
 */

function invited() {
  try { return sessionStorage.getItem("qs_invited") === "1"; } catch { return false; }
}

type Done = {
  kind: "confirmed" | "pending" | "just_filled_waitlisted" | "duplicate";
  /** 결제 대기 자리의 기한 — pending, 또는 결제 대기 중에 다시 예약한 경우. */
  holdExpiresAt?: string;
  /** 이미 결제까지 마친 예약을 다시 누른 경우 — 결제 버튼을 감춘다. */
  paid?: boolean;
};

function icsFor(s: BookClubSession) {
  const fmt = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  const body = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Qsapiens//Bookclub//KO", "BEGIN:VEVENT",
    `UID:${s.slug}@qsapiens.com`, `DTSTAMP:${fmt(new Date().toISOString())}`,
    `DTSTART:${fmt(s.startsAt)}`, `DTEND:${fmt(s.endsAt)}`,
    `SUMMARY:${esc(`${s.bookTitle} 북클럽 · 질문하는 사람들`)}`,
    `LOCATION:${esc([s.venue.name, s.venue.address].filter(Boolean).join(" · "))}`,
    `DESCRIPTION:${esc(s.leadQuestion || s.title)}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(body)}`;
}

export default function BookingSheet({
  session,
  viewer,
  attendedBefore = 0,
  open,
  onClose,
  onBooked,
  demoDone,
}: {
  session: BookClubSession;
  viewer: Viewer;
  /** 지난 회차에 실제로 온 사람 수. 0이면 아무 문구도 쓰지 않는다. */
  attendedBefore?: number;
  open: boolean;
  onClose: () => void;
  onBooked?: () => void;
  /** 미리보기 전용 — 완료 화면을 바로 보여준다. */
  demoDone?: Done;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const nameId = useId();
  const phoneId = useId();
  const consentId = useId();
  const dueId = useId();
  /**
   * 대출카드의 '약속한 날' — 본인이 직접 적는 칸.
   * 예약 카드에 날짜·시각을 **환자가 직접 적게** 하자 결석이 18% 줄었다
   * (Martin·Bassi·Dunbar-Rees, J R Soc Med 2012). 같은 논문에서 의미 없는
   * 네 자리 번호를 적게 한 쪽은 오히려 결석이 늘었으므로, 적는 것은 반드시
   * 실제 약속 날짜여야 한다. 비워 둬도 예약에는 아무 지장이 없다.
   */
  const [due, setDue] = useState("");
  const [name, setName] = useState(viewer.name);
  const [phone, setPhone] = useState(formatPhone(viewer.phone));
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payNote, setPayNote] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(demoDone ?? null);

  const fee = session.fee;
  const feeText = session.feeLabelOverride ?? feeLabel(fee);
  const left = seatsLeft(session);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const problem = !name.trim()
      ? { id: nameId, text: "이름을 적어 주세요." }
      : phone.replace(/\D/g, "").length < 9
        ? { id: phoneId, text: "휴대전화 번호를 확인해 주세요." }
        : !consent
          ? { id: consentId, text: "개인정보 수집·이용에 동의해 주세요." }
          : null;
    if (problem) {
      setError(problem.text);
      document.getElementById(problem.id)?.focus();
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await applyToBookClub({ clubSlug: session.slug, name, phone, email: viewer.email, note: consentRecord({ fee }) + (invited() ? " · 친구 초대" : ""), website });
      if (!res.ok) { setError(res.error); return; }
      setDone({ kind: res.kind, holdExpiresAt: "holdExpiresAt" in res ? res.holdExpiresAt : undefined, paid: "paid" in res ? res.paid : undefined });
      onBooked?.();
    } catch {
      setError("연결이 잠시 끊겼습니다. 적으신 내용은 그대로 있으니 다시 눌러 주세요.");
    } finally {
      setSubmitting(false);
    }
  }

  function pay() {
    setPayNote(startPayment(session, phone) ? null : "결제창을 불러오는 중입니다. 잠시 후 다시 눌러 주세요.");
  }

  const when = `${formatMonthDay(session.startsAt)} ${formatWeekdayFull(session.startsAt)}`;
  const firstName = name.trim() || viewer.name;
  // 카드 번호·도장 날짜는 모임 날짜에서 그대로 끌어온다(임의 번호를 만들지 않는다).
  const cardDate = dateKey(session.startsAt);
  const cardNo = cardDate.replace(/-/g, "");
  const stampDate = cardDate.replace(/-/g, ".");
  const waitlisted = done?.kind === "just_filled_waitlisted";
  const holding = Boolean(done?.holdExpiresAt);
  const deadline = done?.holdExpiresAt ? formatDeadline(done.holdExpiresAt) : "";
  const stampLabel = waitlisted ? "대기 접수" : holding ? "자리 확보" : "예약 완료";
  const place = session.venue.nearestStation || session.venue.address || session.venue.detail || "자세한 위치는 모임 전에 안내드려요";

  return (
    <dialog ref={ref} className={`qv3 qv3-sheet${done ? " is-done" : ""}`} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} aria-labelledby="qv3-sheet-title">
      {done ? (
        <div className="qv3-done">
          <button type="button" className="qv3-done-close" aria-label="닫기" onClick={onClose}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
          <div className="qv3-done-body">
            <span className="qv3-done-kicker">Card Issued</span>
            {done.kind === "confirmed" && (
              <>
                <h2 id="qv3-sheet-title">{firstName}님,<br />{when}에 뵙겠습니다.</h2>
                <p>책을 다 읽지 않으셔도 됩니다.<br />질문 하나만 가지고 오세요.</p>
              </>
            )}
            {done.kind === "pending" && (
              <>
                <h2 id="qv3-sheet-title">{firstName}님,<br />자리를 잡아 두었어요.</h2>
                <p>{deadline}까지 참여비를 결제하시면<br />{when} 예약이 확정돼요.</p>
              </>
            )}
            {done.kind === "just_filled_waitlisted" && (
              <>
                <h2 id="qv3-sheet-title">{firstName}님, 방금 자리가 다 차서<br />대기로 모셨어요.</h2>
                <p>자리가 나는 대로 가장 먼저 알려드릴게요.</p>
              </>
            )}
            {done.kind === "duplicate" && holding && (
              <>
                <h2 id="qv3-sheet-title">{firstName}님,<br />이미 자리를 잡아 두셨어요.</h2>
                <p>{deadline}까지 결제하시면 예약이 확정돼요.</p>
              </>
            )}
            {done.kind === "duplicate" && !holding && (
              <>
                <h2 id="qv3-sheet-title">{firstName}님,<br />이미 예약돼 있어요.</h2>
                <p>{when}에 뵙겠습니다. 두 번 예약하신 마음, 잘 받았어요.</p>
              </>
            )}
            <div className="qv3-libcard">
              <span className="qv3-libcard-punch" aria-hidden="true" />
              <span className="qv3-libcard-no">NO. {cardNo}</span>
              <b className="qv3-libcard-title">{session.bookTitle}</b>
              <span className="qv3-libcard-sub">{session.author} · {when} {formatTimeOfDay(session.startsAt)}</span>
              <div className="qv3-libcard-row">
                <span className="qv3-libcard-label" aria-hidden="true">BORROWER</span>
                <span className="qv3-libcard-name">{firstName}</span>
              </div>
              <div className="qv3-libcard-row">
                <label className="qv3-libcard-label" htmlFor={dueId}>DUE</label>
                <input
                  id={dueId}
                  className="qv3-libcard-due"
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                  placeholder={when}
                  aria-label="모임 날짜 적어두기"
                  autoComplete="off"
                  maxLength={40}
                />
              </div>
              <div className="qv3-libcard-place">{session.venue.name} · {place}</div>
              <div className="qv3-stamp" role="img" aria-label={`${stampLabel} ${stampDate}`}>
                <span className="qv3-stamp-brand" aria-hidden="true">QSAPIENS</span>
                <b aria-hidden="true">{stampLabel}</b>
                <i aria-hidden="true" />
                <span className="qv3-stamp-date" aria-hidden="true">{stampDate}</span>
              </div>
            </div>
          </div>
          <div className="qv3-done-actions">
            {fee > 0 && done.kind !== "just_filled_waitlisted" && !done.paid && (
              <>
                <Script src={PAYAPP_SCRIPT} strategy="afterInteractive" />
                <button type="button" className="qv3-done-primary" onClick={pay}>참여비 {fee.toLocaleString("ko-KR")}원 결제하기</button>
                {payNote && <small className="qv3-done-note" role="status">{payNote}</small>}
                <small className="qv3-done-note">카드 · 카카오페이 · 네이버페이 · 토스페이 · 애플페이 · 계좌이체</small>
                {holding && <small className="qv3-done-note">기한까지 결제가 없으면 자리는 기다리는 분께 넘어가요. 내 북클럽에서도 결제할 수 있어요.</small>}
              </>
            )}
            {fee <= 0 || done.kind === "just_filled_waitlisted" || done.paid ? (
              <a className="qv3-done-primary" href={icsFor(session)} download={`${session.slug}.ics`}>캘린더에 추가</a>
            ) : (
              <a className="qv3-done-secondary" href={icsFor(session)} download={`${session.slug}.ics`}>캘린더에 추가</a>
            )}
            <InviteButton session={session} className="qv3-done-link">친구 초대하기</InviteButton>
            <Link href="/guide" className="qv3-done-link">처음 오시나요? 안내 보기</Link>
            {done.kind !== "just_filled_waitlisted" && (
              <Link href="/mypage" className="qv3-done-link qv3-done-cancel lp-hand">
                못 오시게 되면 여기서 알려주세요. 기다리는 분께 자리를 넘겨드려요.
              </Link>
            )}
          </div>
        </div>
      ) : (
        <form className="qv3-sheet-form" onSubmit={submit} noValidate aria-label="예약하기">
          <span className="qv3-sheet-handle" aria-hidden="true" />
          <div className="qv3-sheet-head">
            <h2 id="qv3-sheet-title">{when} · {formatTimeOfDay(session.startsAt)}</h2>
            <p>{session.venue.name} · <DoodleFace kind={left > 0 ? seatKind(session) : "full"} />{left > 0 ? ` ${seatNotice(session)}` : " 대기 접수"} · {feeText}</p>
          </div>

          <div className="qv3-field">
            <label htmlFor={nameId}>이름</label>
            <div className="qv3-input-row">
              <input id={nameId} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
              {viewer.name && name === viewer.name && <span className="qv3-chip">저장된 정보</span>}
            </div>
          </div>
          <div className="qv3-field">
            <label htmlFor={phoneId}>휴대전화 <small>모임 안내용</small></label>
            <div className="qv3-input-row">
              <input id={phoneId} value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} autoComplete="tel" inputMode="tel" placeholder="010-0000-0000" required />
              {viewer.phone && phone === formatPhone(viewer.phone) && <span className="qv3-chip">저장된 정보</span>}
            </div>
          </div>
          <label className="qv3-consent" htmlFor={consentId}>
            <input id={consentId} type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
            <span>
              <b>[필수]</b> 이름·휴대전화를 모임 안내{fee > 0 ? "와 결제·환불 확인" : ""} 목적으로 수집·이용합니다. 목적을 이루면 파기합니다.{" "}
              <a href="/privacy" target="_blank" rel="noreferrer">자세히</a>
              {fee > 0 ? <> · <a href="/terms#refund" target="_blank" rel="noreferrer">환불 규정</a></> : null}
            </span>
          </label>
          <input type="text" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1, opacity: 0 }} />

          {attendedBefore > 0 && (
            /* 빠진 사람이 아니라 **온 사람** 수를 적는다 — 결석을 줄이는 쪽은 이쪽이다
               (Martin 외, J R Soc Med 2012). 0이면 아무 말도 하지 않는다. */
            <p className="qv3-sheet-norm lp-hand">지난 북클럽에는 {attendedBefore}분이 오셨어요.</p>
          )}
          <button type="submit" className="qv3-cta" disabled={submitting}>
            {submitting ? "확인 중…" : left > 0 ? (fee > 0 ? "예약하고 결제하기" : "예약 완료") : "대기 신청"}
          </button>
          {error && <p className="qv3-error" role="alert">{error}</p>}
          <p className="qv3-sheet-foot">{fee > 0 ? `결제하시면 예약이 확정돼요. 자리는 ${HOLD_HOURS}시간 동안 잡아 둬요` : "못 오시게 되면 미리 알려주세요. 다음에 또 뵈어요"}</p>
          <button type="button" className="qv3-sheet-cancel" onClick={onClose}>조금 더 생각해볼게요</button>
        </form>
      )}
    </dialog>
  );
}
