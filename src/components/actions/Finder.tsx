"use client";

import { useState } from "react";
import Link from "next/link";
import type { BookClubSession } from "@/lib/bookclub/types";
import { feeLabel, formatCompactSchedule, seatNotice } from "@/lib/bookclub/selectors";
import { matchSessions, STYLES, topicLabels, TOPICS, WHENS, type StyleId, type TopicId, type WhenId } from "@/lib/bookclub/match";
import BookCoverImage from "@/components/home/BookCoverImage";

export interface FinderPick { topic?: TopicId; when?: WhenId; style?: StyleId }

/** 세 가지를 고르면 바로 아래 목록이 바뀐다. 다음 버튼도, 결과를 기다리는 화면도 없다. */
export default function Finder({ sessions, signedIn, initial }: { sessions: BookClubSession[]; signedIn: boolean; initial: FinderPick }) {
  const [pick, setPick] = useState(initial);
  const results = matchSessions(sessions, pick.topic, pick.when);
  const tip = STYLES.find((s) => s.id === pick.style);

  function choose(next: FinderPick) {
    setPick(next);
    // 상세를 보고 돌아와도 고른 것이 남도록 주소에 적어 둔다.
    const q = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
    window.history.replaceState(null, "", q ? `/find?${q}` : "/find");
  }
  const group = <T extends string>(legend: string, key: keyof FinderPick, items: readonly { id: T; label: string }[]) => (
    <fieldset className="qa-chips">
      <legend>{legend}</legend>
      {items.map((i) => (
        <button key={i.id} type="button" aria-pressed={pick[key] === i.id}
          onClick={() => choose({ ...pick, [key]: pick[key] === i.id ? undefined : i.id })}>{i.label}</button>
      ))}
    </fieldset>
  );

  return (
    <>
      <div className="qa-finder">
        {group("어떤 이야기가 끌리세요?", "topic", TOPICS)}
        {group("언제 만나고 싶으세요?", "when", WHENS)}
        {group("어떻게 오시나요?", "style", STYLES)}
      </div>
      {tip && <p className="qa-note qa-tip">{tip.tip} <Link href={tip.href}>안내 보기</Link></p>}

      <section aria-labelledby="find-result">
        <h2 id="find-result">{pick.topic || pick.when ? "이 모임을 권해 드려요" : "곧 열리는 모임"}</h2>
        {results.length > 0 ? (
          <ul className="qa-results">
            {results.map((s) => {
              const apply = `/bookclub/${s.slug}?book=1`;
              return (
                <li key={s.slug}>
                  <Link href={`/bookclub/${s.slug}`} className="qa-cover" tabIndex={-1} aria-hidden="true">
                    <BookCoverImage title={s.bookTitle} author={s.author} coverUrl={s.coverUrl} isbn={s.isbn} />
                  </Link>
                  <div>
                    <span className="qa-tag">{[seatNotice(s), ...topicLabels(s.slug)].join(" · ")}</span>
                    <strong><Link href={`/bookclub/${s.slug}`}>{s.bookTitle}</Link></strong>
                    <p>{s.leadQuestion}</p>
                    <span className="qa-sub">{formatCompactSchedule(s.startsAt, s.endsAt)}<br />{s.venue.name} · {s.feeLabelOverride ?? feeLabel(s.fee)}</span>
                    <Link className="qa-apply" href={signedIn ? apply : `/login?next=${encodeURIComponent(apply)}`} aria-label={`${s.bookTitle} 참여 신청`}>참여 신청</Link>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="qa-note">지금은 신청을 받는 모임이 없습니다. 읽고 싶은 책으로 새 모임을 신청해 보세요.</p>
        )}
      </section>
      <div className="qa-row qa-more">
        <Link href="/bookclub">전체 북클럽 보기</Link>
        <Link href="/open">새로운 북클럽 개설 신청하기</Link>
      </div>
    </>
  );
}
