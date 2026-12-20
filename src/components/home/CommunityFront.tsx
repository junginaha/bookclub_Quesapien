import BookCoverImage from "./BookCoverImage";
import Link from "next/link";
import { ArrowRight, BookOpen, CalendarCheck, Cpu, Mic2, NotebookPen, Plus, Search, Send, Sparkles, Telescope, UserRound } from "lucide-react";
import InviteButton from "@/components/actions/InviteButton";
import { feeLabel, formatCompactSchedule, getStatus, seatNotice, sortByStart } from "@/lib/bookclub/selectors";
import type { BookClubSession } from "@/lib/bookclub/types";
import styles from "./community-front.module.css";

export function CommunityHero({ sessions, signedIn }: { sessions: BookClubSession[]; signedIn: boolean }) {
  const [next, ...following] = sessions.filter((session) => getStatus(session) === "open").sort(sortByStart);
  const reserve = (slug: string) => {
    const href = `/bookclub/${slug}?book=1`;
    return signedIn ? href : `/login?next=${encodeURIComponent(href)}`;
  };

  return (
    <section className={styles.directory} id="top" aria-labelledby="community-title">
      <div className={styles.hero}>
      <div className={styles.intro}>
        <p className={styles.eyebrow}>서울 독서 커뮤니티</p>
        <h1 id="community-title">책 이야기만<br />하려고 <em>했는데요.</em></h1>
        <p className={styles.description}>같은 책을 읽고도 이렇게 다를 줄이야.<br />책 한 권과 질문 하나를 사이에 두고,<br />두 시간쯤 이야기합니다.</p>
        <div className={styles.actions}>
          <Link className={styles.primary} href="/bookclub">전체 북클럽 <ArrowRight size={16} aria-hidden="true" /></Link>
          <Link className={styles.secondary} href="#calendar">책 읽는 날</Link>
          <Link className={styles.textLink} href="/guide">첫 모임 안내 <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
      </div>
      {next && (
        <article className={styles.invitation} aria-labelledby="featured-book">
          <div className={styles.invitationHead}>
            <span>지금 신청할 수 있는 북토크</span>
            <span>{seatNotice(next)}</span>
          </div>
          <div className={styles.invitationBody}>
            <div className={styles.cover}>
              <BookCoverImage title={next.bookTitle} author={next.author} coverUrl={next.coverUrl} isbn={next.isbn} priority />
            </div>
            <div className={styles.invitationText}>
              <p>{next.author}</p>
              <h2 id="featured-book">{next.bookTitle}</h2>
              {next.leadQuestion && <p className={styles.question}>{next.leadQuestion}</p>}
            </div>
          </div>
          <div className={styles.invitationFoot}>
            <div>
              <time dateTime={next.startsAt}>{formatCompactSchedule(next.startsAt, next.endsAt)}</time>
              <p>{next.venue.name} · {next.feeLabelOverride ?? feeLabel(next.fee)}</p>
            </div>
            <div className={styles.actions}>
              <Link className={styles.textLink} href={`/bookclub/${next.slug}`}>모임 소개</Link>
              <Link className={styles.primary} href={reserve(next.slug)}>참여 신청 <ArrowRight size={15} aria-hidden="true" /></Link>
            </div>
          </div>
        </article>
      )}
      </div>
      {following.length > 0 && (
        <div className={styles.lineup}>
          <ul className={styles.openLineup} aria-label="다른 모집 중인 모임">
            {following.slice(0, 2).map((session) => (
              <li key={session.slug}>
                <div className={styles.lineupBody}>
                  <Link className={styles.lineupCover} href={`/bookclub/${session.slug}`} aria-label={`${session.bookTitle} 모임 소개`}>
                    <BookCoverImage title={session.bookTitle} author={session.author} coverUrl={session.coverUrl} isbn={session.isbn} />
                  </Link>
                  <div className={styles.lineupCopy}>
                    <span className={styles.lineupStatus}>{seatNotice(session)}</span>
                    <h3><Link className={styles.sessionTitle} href={`/bookclub/${session.slug}`}>{session.bookTitle}</Link></h3>
                    {session.leadQuestion && <p className={styles.lineupQuestion}>{session.leadQuestion}</p>}
                  </div>
                </div>
                <div className={styles.lineupFoot}>
                  <p><time dateTime={session.startsAt}>{formatCompactSchedule(session.startsAt, session.endsAt)}</time><br />{session.venue.name}</p>
                  <Link className={styles.lineupApply} href={reserve(session.slug)} aria-label={`${session.bookTitle} 참여 신청`}>참여 신청 <ArrowRight size={14} aria-hidden="true" /></Link>
                </div>
              </li>
            ))}
          </ul>
          <Link className={styles.lineupMore} href="/bookclub"><span aria-hidden="true">…</span> 더보기</Link>
        </div>
      )}
    </section>
  );
}

/** 이 사이트에서 할 수 있는 일 — 설명 없이 이름만으로 고른다. */
export function CommunityActions({ sessions, signedIn }: { sessions: BookClubSession[]; signedIn: boolean }) {
  const next = sessions.filter((session) => getStatus(session) === "open").sort(sortByStart)[0];
  const apply = next ? `/bookclub/${next.slug}?book=1` : "/bookclub";
  const links = [
    { title: "내게 맞는 북클럽 찾기", href: "/find", icon: Search },
    { title: "첫 참여 신청하기", href: !next || signedIn ? apply : `/login?next=${encodeURIComponent(apply)}`, icon: CalendarCheck },
    { title: "친구 초대하기", href: "", icon: Send },
    { title: "모임장 지원하기", href: "/host", icon: Mic2 },
    { title: "새로운 북클럽 개설 신청하기", href: "/open", icon: Plus },
    { title: "나의 독서 기록 관리하기", href: "/reading", icon: NotebookPen },
  ];
  return (
    <section className={styles.directory} aria-label="바로 하기">
      <ul className={styles.actionGrid}>
        {links.filter((l) => l.href || next).map(({ title, href, icon: Icon }) => {
          const body = <><Icon size={22} strokeWidth={1.7} aria-hidden="true" /><span>{title}</span></>;
          return (
            <li key={title}>
              {href
                ? <Link href={href} className={styles.actionTile}>{body}</Link>
                : <InviteButton session={next} className={styles.actionTile}>{body}</InviteButton>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export const guideLinks = [
  { title: "서울 북클럽", href: "/bookclub" },
  { title: "50대 독서모임", href: "/guide/seoul-bookclub-40s-50s" },
  { title: "혼자 가기 좋은 북클럽", href: "/guide/going-alone-bookclub" },
  { title: "강남 인문학 모임", href: "/guide/gangnam-humanities" },
  { title: "내향적인 사람들의 독서모임", href: "/guide/introvert-bookclub" },
  { title: "은퇴 후 취미와 독서모임", href: "/guide/bookclub-for-second-act" },
];

export function CommunityGuides() {
  return (
    <section className={styles.directory} aria-labelledby="guides-title">
      <div className={styles.sectionHead}><h2 id="guides-title">어떤 모임을 찾으세요?</h2></div>
      <ul className={styles.guideLinks}>
        {guideLinks.map((g) => <li key={g.title}><Link href={g.href}>{g.title}</Link></li>)}
      </ul>
    </section>
  );
}

export const programLinks = [
  { title: "은하수 독서여행", text: "함께 읽는 책과 참여 안내", href: "/reading-journey/2026-2027-hitchhiker", icon: BookOpen },
  { title: "싱귤러", text: "브런치에 곁들인 책, 1인칭으로 나누는 이야기", href: "/bookclub/singler-lightness", icon: UserRound },
  { title: "AI 핫독서", text: "AI는 직접 써보고, 한 권 깊게 읽습니다", href: "/bookclub/notebooklm-workshop", icon: Cpu },
];

export const programPreviews = [
  { title: "설렘랩", text: "AI·향기·철학·관계로 호기심을 깨우는 모임", detail: "스마트폰만 업데이트하라는 법은 없으니까요. 신간과 고전을 나란히 읽고, 책에서 발견한 아이디어를 일상에서 실험합니다.", icon: Sparkles, hasDiscussion: true },
  { title: "미래를 읽는 사람들", text: "기술·경제·역사를 읽고 다음 뉴스를 생각합니다", detail: "신간 한 권에서 출발해 기술이 경제를 바꾸는 방식과 과거의 비슷한 장면을 함께 짚어봅니다.", icon: Telescope },
];

export function CommunityPrograms() {
  return (
    <section className={styles.directory} id="upcoming" aria-labelledby="programs-title">
      <div className={styles.sectionHead}><h2 id="programs-title">시즌 북클럽</h2></div>
      <ul className={styles.programCards}>
        {programLinks.map(({ title, text, href, icon: Icon }) => (
          <li key={title}>
            <Link href={href} className={styles.programCard}>
              <Icon size={24} aria-hidden="true" />
              <span><strong>{title}</strong><span>{text}</span></span>
              <ArrowRight className={styles.programArrow} size={20} aria-hidden="true" />
            </Link>
          </li>
        ))}
        {programPreviews.map(({ title, text, detail, icon: Icon, hasDiscussion }) => (
          <li key={title}>
            <details className={styles.programPreview}>
              <summary className={styles.programCard}>
                <Icon size={24} aria-hidden="true" />
                <span><strong>{title}</strong><span>{text}</span></span>
                <ArrowRight className={styles.programArrow} size={20} aria-hidden="true" />
              </summary>
              <p>{detail}</p>
              {hasDiscussion && <div>
                <p><strong>이번 난제 · AI 시대의 학교, 무엇부터 바꿀까요?</strong></p>
                <p>한 학교에 새 수업을 만들 예산이 생겼습니다. 한 가지에만 쓸 수 있다면 무엇을 고르겠어요?</p>
                <p>① 누구나 쓸 수 있는 AI 튜터 ② 현실 문제를 푸는 팀 프로젝트 ③ 학생이 스스로 질문을 정하는 탐구 시간</p>
                <p>선택의 이유를 말한 뒤, 내 선택과 다른 안을 골라 가장 설득력 있게 변호해 봅니다. 마지막에 다시 선택해 보세요.</p>
                <p><a className="underline underline-offset-4" href="https://www.youtube.com/shorts/EjzZlHp0p4U" target="_blank" rel="noopener noreferrer">토론을 여는 영상 보기 ↗</a></p>
              </div>}
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}


export function CommunityArchive({ sessions, reviewOpen }: { sessions: BookClubSession[]; reviewOpen: boolean }) {
  const latest = sessions.filter((session) => getStatus(session) === "past").sort(sortByStart).at(-1);
  return (
    <section className={styles.directory} id={reviewOpen ? undefined : "testify"} aria-labelledby="archive-home-title">
      <div className={styles.sectionHead}>
        <h2 id="archive-home-title">아카이빙</h2>
        <Link className={styles.textLink} href="/archive">기록 모아보기 <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
      {latest && <div className={styles.archiveFeature}>
        <h3><Link href={`/bookclub/${latest.slug}`}>{latest.bookTitle} · 지난 모임</Link></h3>
        {latest.leadQuestion && <p>{latest.leadQuestion}</p>}
        <Link className={styles.textLink} href={`/?review=${encodeURIComponent(latest.slug)}#testify`}>이 모임 후기 남기기 <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>}
    </section>
  );
}
