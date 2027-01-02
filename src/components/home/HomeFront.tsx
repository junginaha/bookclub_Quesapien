"use client";

import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import type { BookClubSession } from "@/lib/bookclub/types";
import { dateKey, feeLabel, formatCompactSchedule, formatMonthDay, formatTimeOfDay, getStatus, seatNotice, sortByStart } from "@/lib/bookclub/selectors";
import InviteButton from "@/components/actions/InviteButton";
import BookCoverImage from "./BookCoverImage";
import { monthDays } from "./HomeCalendarLocationHub";
import { guideLinks, programLinks, programPreviews } from "./CommunityFront";
import { DEFAULT_TEXTS } from "@/lib/site-texts";
import s from "./home-front.module.css";

/**
 * 홈 — 책은 한 번씩만 나오고, 채운 버튼은 '참여 신청' 하나다.
 * 글꼴은 명조(제목·질문·책 이름)와 고딕(나머지) 두 가지.
 */
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const weekday = (iso: string) => {
  const [y, m, d] = dateKey(iso).split("-").map(Number);
  return WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
};

/** 줄바꿈은 그대로, *별표* 사이는 빨간색(관리자 화면에서 고치는 제목). */
function Title({ text }: { text: string }) {
  return <>{text.split("\n").map((line, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      {line.split(/(\*[^*]+\*)/).map((part, j) => /^\*[^*]+\*$/.test(part) ? <em key={j}>{part.slice(1, -1)}</em> : part)}
    </Fragment>
  ))}</>;
}

export default function HomeFront({ sessions, signedIn, title = DEFAULT_TEXTS["home.title"], intro = DEFAULT_TEXTS["home.intro"] }: { sessions: BookClubSession[]; signedIn: boolean; title?: string; intro?: string }) {
  const upcoming = useMemo(() => sessions.filter((x) => getStatus(x) !== "past").sort(sortByStart), [sessions]);
  const next = upcoming.find((x) => getStatus(x) === "open") ?? upcoming[0];
  const later = upcoming.filter((x) => x !== next);
  const apply = next ? `/bookclub/${next.slug}?book=1` : "";

  return (
    <>
      <section className={s.hero} id="top" aria-labelledby="home-title">
        <div className={s.intro}>
          <h1 id="home-title"><Title text={title} /></h1>
          <p><Title text={intro} /></p>
          <div className={s.heroLinks}>
            <Link className={s.heroCta} href="/bookclub">모임보기</Link>
          </div>
        </div>
        {next && (
          <article className={s.next} aria-labelledby="next-book">
            <Link className={s.cover} href={`/bookclub/${next.slug}`} aria-label={`${next.bookTitle} 모임 소개`}>
              <BookCoverImage title={next.bookTitle} author={next.author} coverUrl={next.coverUrl} isbn={next.isbn} priority />
            </Link>
            <div className={s.nextText}>
              <p className={s.when}><time dateTime={next.startsAt}>{formatCompactSchedule(next.startsAt, next.endsAt)}</time></p>
              <h2 id="next-book"><Link href={`/bookclub/${next.slug}`}>{next.bookTitle}</Link></h2>
              <p className={s.small}>{next.author}</p>
            </div>
            {next.leadQuestion && <p className={s.question}>{next.leadQuestion}</p>}
            <div className={s.nextFoot}>
              <p className={s.small}>{next.venue.name}<br />{next.feeLabelOverride ?? feeLabel(next.fee)} · {seatNotice(next)}</p>
              <Link className={s.apply} href={signedIn ? apply : `/login?next=${encodeURIComponent(apply)}`}>참여 신청</Link>
            </div>
          </article>
        )}
      </section>

      <section className={`${s.block} ${s.days}`} id="calendar" aria-labelledby="days-title">
        <span id="books" /><span id="talks" />
        <div>
          <h2 id="days-title">책 읽는 날</h2>
          <MiniCalendar sessions={upcoming} start={next ? dateKey(next.startsAt).slice(0, 7) : dateKey(new Date()).slice(0, 7)} />
        </div>
        <div>
          <ul className={s.rows}>
            {later.map((x) => (
              <li key={x.slug}>
                <Link href={`/bookclub/${x.slug}`}>
                  <time dateTime={x.startsAt}>{formatMonthDay(x.startsAt)}<span>{weekday(x.startsAt)} {formatTimeOfDay(x.startsAt)}</span></time>
                  <span className={s.rowText}><strong>{x.bookTitle}</strong><span>{x.author}</span></span>
                </Link>
              </li>
            ))}
          </ul>
          <Link className={s.link} href="/bookclub">전체 북클럽</Link>
        </div>
      </section>
    </>
  );
}

function MiniCalendar({ sessions, start }: { sessions: BookClubSession[]; start: string }) {
  const [month, setMonth] = useState(start);
  const [year, m] = month.split("-").map(Number);
  const move = (by: number) => setMonth(new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7));
  const on = new Map<string, BookClubSession[]>();
  sessions.forEach((x) => { const k = dateKey(x.startsAt); on.set(k, [...(on.get(k) ?? []), x]); });
  return (
    <div className={s.cal}>
      <div className={s.calHead}>
        <button type="button" onClick={() => move(-1)} aria-label="이전 달">←</button>
        <strong aria-live="polite">{year}년 {m}월</strong>
        <button type="button" onClick={() => move(1)} aria-label="다음 달">→</button>
      </div>
      <table>
        <caption>{year}년 {m}월 북클럽 일정</caption>
        <thead><tr>{WEEK.map((d) => <th key={d} scope="col">{d}</th>)}</tr></thead>
        <tbody>{monthDays(year, m - 1).map((week, i) => <tr key={i}>{week.map((day, c) => {
          const list = day ? on.get(`${month}-${String(day).padStart(2, "0")}`) : undefined;
          return <td key={c}>{list
            ? <Link href={list.length === 1 ? `/bookclub/${list[0].slug}` : "/bookclub?view=calendar"} aria-label={`${m}월 ${day}일 ${list.map((x) => x.bookTitle).join(", ")}`}>{day}</Link>
            : day}</td>;
        })}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function HomePrograms() {
  return (
    <section className={s.block} id="upcoming" aria-labelledby="programs-title">
      <h2 id="programs-title">시즌 북클럽</h2>
      <ul className={`${s.rows} ${s.two}`}>
        {programLinks.map((p) => <li key={p.title}><Link href={p.href}><span className={s.rowText}><strong>{p.title}</strong><span>{p.text}</span></span></Link></li>)}
        {programPreviews.map((p) => (
          <li key={p.title}>
            <details>
              <summary><span className={s.rowText}><strong>{p.title}</strong><span>{p.text}</span></span></summary>
              <div className={s.more}>
                <p>{p.detail}</p>
                {p.hasDiscussion && <>
                  <p><strong>이번 난제 · AI 시대의 학교, 무엇부터 바꿀까요?</strong></p>
                  <p>한 학교에 새 수업을 만들 예산이 생겼습니다. 한 가지에만 쓸 수 있다면 무엇을 고르겠어요?</p>
                  <p>① 누구나 쓸 수 있는 AI 튜터 ② 현실 문제를 푸는 팀 프로젝트 ③ 학생이 스스로 질문을 정하는 탐구 시간</p>
                  <p>선택의 이유를 말한 뒤, 내 선택과 다른 안을 골라 가장 설득력 있게 변호해 봅니다. 마지막에 다시 선택해 보세요</p>
                  <p><a href="https://www.youtube.com/shorts/EjzZlHp0p4U" target="_blank" rel="noopener noreferrer">토론을 여는 영상 보기 ↗</a></p>
                </>}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HomeLinks({ sessions, reviewOpen }: { sessions: BookClubSession[]; reviewOpen: boolean }) {
  const open = sessions.filter((x) => getStatus(x) === "open").sort(sortByStart)[0];
  const latest = sessions.filter((x) => getStatus(x) === "past").sort(sortByStart).at(-1);
  return (
    <section className={`${s.block} ${s.links}`} id={reviewOpen ? undefined : "testify"}>
      <div>
        <h2>함께하기</h2>
        <ul>
          <li><Link href="/find">내게 맞는 북클럽 찾기</Link></li>
          <li><InviteButton session={open}>친구 초대하기</InviteButton></li>
          <li><Link href="/host">파트너 모집</Link></li>
          <li><Link href="/open">새로운 북클럽 개설 신청하기</Link></li>
        </ul>
      </div>
      <div>
        <h2>남기기</h2>
        <ul>
          {latest && <li><Link href={`/?review=${encodeURIComponent(latest.slug)}#testify`}>『{latest.bookTitle}』 후기 남기기</Link></li>}
          <li><Link href="/archive">기록 모아보기</Link></li>
          <li><Link href="/reading">나의 독서 기록 관리하기</Link></li>
          <li><Link href="/questions">질문 남기기</Link></li>
        </ul>
      </div>
      <div>
        <h2>어떤 모임을 찾으세요?</h2>
        <ul>{guideLinks.filter((g) => g.href !== "/bookclub").map((g) => <li key={g.title}><Link href={g.href}>{g.title}</Link></li>)}</ul>
      </div>
    </section>
  );
}
