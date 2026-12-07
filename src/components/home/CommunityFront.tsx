import BookCoverImage from "./BookCoverImage";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { feeLabel, formatCompactSchedule, getStatus, seatNotice, sortByStart } from "@/lib/bookclub/selectors";
import type { BookClubSession } from "@/lib/bookclub/types";
import styles from "./community-front.module.css";

export function CommunityHero({ sessions }: { sessions: BookClubSession[] }) {
  const next = sessions.filter((session) => getStatus(session) === "open").sort(sortByStart)[0];

  return (
    <section className={styles.hero} id="top" aria-labelledby="community-title">
      <div className={styles.intro}>
        <p className={styles.eyebrow}>서울 독서 커뮤니티</p>
        <h1 id="community-title">책 이야기만<br />하려고 <em>했는데요.</em></h1>
        <p className={styles.description}>같은 책을 읽고도 이렇게 다를 줄이야. 책 한 권과 질문 하나를 사이에 두고, 처음 만난 사람들과 두 시간쯤 이야기합니다.</p>
        <div className={styles.actions}>
          <Link className={styles.primary} href="/bookclub">북클럽 일정 <ArrowRight size={16} aria-hidden="true" /></Link>
          <Link className={styles.secondary} href="/guide">첫 모임 안내 <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
      </div>
      {next && (
        <article className={styles.invitation} aria-labelledby="featured-book">
          <div className={styles.invitationHead}>
            <span>다음 북토크</span>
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
            <Link className={styles.primary} href={`/bookclub/${next.slug}#apply`}>모임 안내·예약 <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
        </article>
      )}
    </section>
  );
}

const programs = [
  { title: "설렘 연구소", text: "AI, 향기, 철학, 관계. 스마트폰만 업데이트하라는 법은 없으니까요." },
  { title: "미래를 읽는 사람들", text: "기술·경제·역사 신간과 고전을 짝지어, 뉴스의 다음 문장을 생각합니다." },
  { title: "울고 싶을 때는 책을 읽어요", text: "소설 속 사정을 이야기하다가 우리 사정도 조금 꺼내 놓습니다." },
];

export function CommunityPrograms({ reviewOpen }: { reviewOpen: boolean }) {
  return (
    <section className={styles.directory} id="upcoming" aria-labelledby="programs-title">
      <div className={styles.sectionHead}><h2 id="programs-title">책 한 권에서 시작했습니다</h2></div>
      <p className={styles.programIntro}>같은 책을 읽고도 다른 이야기가 나왔어요. 그 재미로 정기 북토크를 이어 왔고, 브런치에서 1인칭으로 말하는 싱글러와 새 기술을 직접 써보는 IT 모임도 열었습니다.</p>
      <ul className={styles.editorialLinks}>
        <li><Link href="/bookclub/singler-lightness">싱글러 북클럽 <ArrowRight size={16} aria-hidden="true" /></Link></li>
        <li><Link href="/bookclub/notebooklm-workshop">IT 최신 트렌드 <ArrowRight size={16} aria-hidden="true" /></Link></li>
        <li id={reviewOpen ? undefined : "testify"}><Link href="/archive">아카이빙 <ArrowRight size={16} aria-hidden="true" /></Link></li>
      </ul>
      <details className={styles.programDetails}>
        <summary>2027 북클럽 기획</summary>
        <ul>
          {programs.map(({ title, text }) => (
            <li key={title}><h3>{title}</h3><p>{text}</p></li>
          ))}
        </ul>
      </details>
    </section>
  );
}
