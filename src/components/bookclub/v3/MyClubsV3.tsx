"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Script from "next/script";
import Header from "@/components/common/Header";
import { useRouter } from "next/navigation";
import type { BookClubSession } from "@/lib/bookclub/types";
import { formatMonthDay, formatTimeOfDay, formatWeekdayFull, isPast } from "@/lib/bookclub/selectors";
import { cancelMyReservation, type MyReservation } from "@/lib/actions/my-bookclub";
import { logoutAction } from "@/lib/actions/auth";
import { PAYAPP_SCRIPT, startPayment } from "@/lib/bookclub/pay";
import { DoodleBook } from "@/components/common/Doodle";
import InviteButton from "@/components/actions/InviteButton";
import { parseProposal } from "@/lib/bookclub/proposal";
import { formatDeadline } from "@/lib/bookclub/hold";
import "@/components/home/v3/home-v3.css";
import "./clubs-v3.css";
import "./detail-v3.css";
import "./my-v3.css";

/**
 * 내 북클럽 v3 (MASTER_v3.md §1 /me) — 예약·대기·기다리는 북클럽·지난 모임, 1탭 취소.
 * 비어 있으면 "가까운 곳부터 볼까요?"로 바로 연결(거절 없는 화면).
 */
export default function MyClubsV3({
  name,
  phone,
  reservations,
  sessions,
  owner = false,
}: {
  name: string;
  phone: string;
  reservations: MyReservation[];
  sessions: BookClubSession[];
  owner?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirmSlug, setConfirmSlug] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const bySlug = new Map(sessions.map((s) => [s.slug, s]));
  const rows = reservations
    .map((r) => ({ r, s: bySlug.get(r.slug) }))
    .filter((x): x is { r: MyReservation; s: BookClubSession } => Boolean(x.s));
  const upcoming = rows.filter(({ r, s }) => !isPast(s) && r.kind !== "interest").sort((a, b) => Date.parse(a.s.startsAt) - Date.parse(b.s.startsAt));
  const waiting = rows.filter(({ r }) => r.kind === "interest");
  const past = rows.filter(({ r, s }) => isPast(s) && r.kind === "confirmed").sort((a, b) => Date.parse(b.s.startsAt) - Date.parse(a.s.startsAt));

  const proposals = reservations.flatMap((r) => { const p = parseProposal(r.slug); return p ? [{ slug: r.slug, p }] : []; });

  // 참여비가 남은 예약 — 유료 모임인데 결제 기록이 없는 경우.
  // paid === undefined는 "모른다"(026 미적용)이므로 결제할 수 있게 두되 문구로 밝힌다.
  const unpaid = ({ r, s }: { r: MyReservation; s: BookClubSession }) =>
    (r.kind === "confirmed" || r.kind === "pending") && (s.fee ?? 0) > 0 && r.paid !== true;
  const needsPayScript = upcoming.some(unpaid);

  function cancel(slug: string) {
    start(async () => {
      const res = await cancelMyReservation(slug);
      setConfirmSlug(null);
      setMsg(res.ok ? (res.refunding ? "예약을 취소했습니다. 환불은 확인 후 결제하신 수단으로 돌려드려요" : "예약을 취소했습니다. 다음에 또 뵈어요") : res.error);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="qv3 qv3-my">
      <Header signedIn />

      <main className="qv3-wrap qv3-my-main">
        <section className="qv3-my-hello">
          <h1>{name}님의 북클럽</h1>
          <p>{upcoming.length > 0 ? `다가오는 북클럽이 ${upcoming.length}개 있습니다. 날짜와 장소를 확인해 주세요` : "아직 예약한 북클럽이 없어요. 가까운 곳부터 구경해볼까요?"}</p>
          {!phone && <p className="qv3-my-note">휴대전화를 등록하면 예약이 여기에 모여요. <Link href={`/onboarding/profile?next=${encodeURIComponent("/mypage")}`}>등록하기</Link></p>}
          {/* 예약은 전화번호로 묶인다. 프로필 번호와 **다른 번호로** 예약하면 여기에
              안 뜨는데, 그 사정을 모르면 예약이 사라진 것처럼 보인다. 번호가 있는데
              아무것도 없을 때만 알려준다(없을 때는 윗줄이 이미 말한다). */}
          {phone && upcoming.length === 0 && past.length === 0 && (
            <p className="qv3-my-note">
              다른 번호로 예약하셨다면 여기에 보이지 않아요. <Link href={`/onboarding/profile?next=${encodeURIComponent("/mypage")}`}>그 번호로 바꾸기</Link>
            </p>
          )}
        </section>

        {msg && <p className="qv3-my-msg" role="status">{msg}</p>}

        {needsPayScript && <Script src={PAYAPP_SCRIPT} strategy="afterInteractive" />}

        {upcoming.length > 0 ? (
          <section className="qv3-detail-section" aria-labelledby="my-up">
            <h2 id="my-up">다가오는 북클럽</h2>
            <div className="qv3-my-list">
              {upcoming.map(({ r, s }) => (
                <article key={r.slug} className="qv3-card">
                  <span className={`qv3-chip ${r.kind === "confirmed" ? "qv3-chip--sage" : ""}`}>{r.kind === "confirmed" ? "예약 완료" : r.kind === "pending" ? "결제 대기" : "대기 중"}</span>
                  <Link href={`/bookclub/${s.slug}`} className="qv3-q">{s.leadQuestion || s.title}</Link>
                  <span className="qv3-book">{s.bookTitle} · {s.author}</span>
                  <span className="qv3-meta">
                    <span>{formatMonthDay(s.startsAt)} {formatWeekdayFull(s.startsAt)} · {formatTimeOfDay(s.startsAt)}</span>
                    <span className="m2">{s.venue.name}{s.venue.nearestStation ? ` · ${s.venue.nearestStation}` : ""}</span>
                  </span>
                  {unpaid({ r, s }) && (
                    r.paymentState === "10" ? (
                      <p className="qv3-my-pay-note">입금을 기다리고 있어요. 계좌로 보내주시면 자리가 확정돼요</p>
                    ) : (
                      <div className="qv3-my-pay">
                        <button type="button" className="qv3-btn qv3-my-pay-btn" onClick={() => startPayment(s, phone)}>
                          참여비 {(s.fee ?? 0).toLocaleString("ko-KR")}원 결제하기
                        </button>
                        {r.kind === "pending" && r.holdExpiresAt && (
                          <p className="qv3-my-pay-note">{formatDeadline(r.holdExpiresAt)}까지 결제하시면 예약이 확정돼요. 기한이 지나면 자리는 기다리는 분께 넘어가요</p>
                        )}
                        <small className="qv3-my-pay-note">
                          카드 · 카카오페이 · 네이버페이 · 토스페이 · 애플페이 · 계좌이체
                          {r.paid === undefined ? " · 이미 결제하셨다면 누르지 않아도 돼요" : ""}
                        </small>
                      </div>
                    )
                  )}
                  {r.kind === "confirmed" && (s.fee ?? 0) > 0 && r.paid === true && (
                    <p className="qv3-my-pay-note">참여비 결제가 확인됐어요</p>
                  )}
                  {r.kind === "confirmed" && <InviteButton session={s} className="qv3-btn">친구 초대하기</InviteButton>}
                  {(r.kind === "confirmed" || r.kind === "pending") && (
                    confirmSlug === s.slug ? (
                      <div className="qv3-my-confirm">
                        <span>{r.paid === true ? "예약을 취소할까요? 참여비는 환불 규정에 따라 결제하신 수단으로 돌려드려요" : "예약을 취소할까요? 자리는 기다리는 분께 넘어갑니다"}</span>
                        <div>
                          <button type="button" className="qv3-btn" disabled={pending} onClick={() => cancel(s.slug)}>{pending ? "처리 중…" : "네, 취소할게요"}</button>
                          <button type="button" className="qv3-link-btn" onClick={() => setConfirmSlug(null)}>아니요</button>
                        </div>
                      </div>
                    ) : (
                      <button type="button" className="qv3-link-btn qv3-my-cancel" onClick={() => setConfirmSlug(s.slug)}>예약 취소</button>
                    )
                  )}
                </article>
              ))}
            </div>
          </section>
        ) : (
          <div className="qv3-empty">
            <DoodleBook />
            <strong>아직 예약한 북클럽이 없습니다</strong>
            <p>질문 하나만 있으면 시작할 수 있어요. 가까운 모임부터 보시겠어요?</p>
            <div className="qv3-empty-actions">
              <Link href="/bookclub?view=map" className="qv3-cta">내 근처 찾기</Link>
              <Link href="/bookclub" className="qv3-btn">전체 보기</Link>
            </div>
          </div>
        )}

        {waiting.length > 0 && (
          <section className="qv3-detail-section" aria-labelledby="my-wait">
            <h2 id="my-wait">함께 열기로 한 북클럽</h2>
            <div className="qv3-my-list">
              {waiting.map(({ s }) => (
                <Link key={s.slug} href="/#encore" className="qv3-next-item">
                  <span className="qv3-next-q">{s.bookTitle}</span>
                  <span className="qv3-next-meta">다섯 명이 모이면 날짜를 정해 알려드려요</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {proposals.length > 0 && (
          <section className="qv3-detail-section" aria-labelledby="my-open">
            <h2 id="my-open">보내주신 신청</h2>
            <div className="qv3-my-list">
              {proposals.map(({ slug, p }) => (
                <Link key={slug} href={p.kind === "host" ? "/host" : "/open"} className="qv3-next-item">
                  <span className="qv3-next-q">{p.kind === "host" ? "모임장 지원" : `『${p.title}』 북클럽 개설`}</span>
                  <span className="qv3-next-meta">접수됐어요. 읽어 보고 연락드릴게요</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {past.length > 0 && (
          <section className="qv3-detail-section" aria-labelledby="my-past">
            <h2 id="my-past">함께 읽었던 책</h2>
            <div className="qv3-my-list">
              {past.map(({ s }) => (
                <Link key={s.slug} href={`/bookclub/${s.slug}`} className="qv3-next-item">
                  <span className="qv3-next-q">{s.bookTitle}</span>
                  <span className="qv3-next-meta">{formatMonthDay(s.startsAt)} · {s.venue.name}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="qv3-my-account" aria-label="계정">
          {owner && <Link href="/admin" className="qv3-my-row">관리자 <span>보고 · 모임 · 문구 · 회원</span></Link>}
          <Link href="/reading" className="qv3-my-row">나의 독서 기록 <span>읽은 책 · 남은 질문</span></Link>
          <Link href={`/onboarding/profile?next=${encodeURIComponent("/mypage")}`} className="qv3-my-row">내 정보 고치기 <span>이름 · 휴대전화 · 관심 지역</span></Link>
          <form action={logoutAction}><button type="submit" className="qv3-my-row qv3-my-row--btn">로그아웃</button></form>
          <Link href="/mypage/legacy" className="qv3-my-row qv3-my-row--quiet">내가 남긴 후기 · 탈퇴</Link>
        </section>
      </main>
    </div>
  );
}
