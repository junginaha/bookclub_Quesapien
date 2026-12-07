import BookCoverImage from "./BookCoverImage";
import Link from "next/link";
import { ArrowRight, BookOpen, Cpu, Sparkles, Telescope, UserRound } from "lucide-react";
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

const programLinks = [
  { title: "은하수 독서여행", text: "함께 읽는 책과 참여 안내", href: "/reading-journey/2026-2027-hitchhiker", icon: BookOpen },
  { title: "싱귤러", text: "브런치에 곁들인 책, 1인칭으로 나누는 이야기", href: "/bookclub/singler-lightness", icon: UserRound },
  { title: "AI 핫독서", text: "AI는 직접 써보고, 한 권 깊게 읽습니다", href: "/bookclub/notebooklm-workshop", icon: Cpu },
];

const programPreviews = [
  { title: "설렘랩", text: "AI·향기·철학·관계로 호기심을 깨우는 모임", detail: "스마트폰만 업데이트하라는 법은 없으니까요. 신간과 고전을 나란히 읽고, 책에서 발견한 아이디어를 일상에서 실험합니다.", icon: Sparkles },
  { title: "미래를 읽는 사람들", text: "기술·경제·역사를 읽고 다음 뉴스를 생각합니다", detail: "신간 한 권에서 출발해 기술이 경제를 바꾸는 방식과 과거의 비슷한 장면을 함께 짚어봅니다.", icon: Telescope },
];

export function CommunityPrograms({ reviewOpen }: { reviewOpen: boolean }) {
  return (
    <section className={styles.directory} id="upcoming" aria-labelledby="programs-title">
      <div className={styles.sectionHead}><h2 id="programs-title">책 한 권에서 시작했습니다</h2></div>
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
        {programPreviews.map(({ title, text, detail, icon: Icon }) => (
          <li key={title}>
            <details className={styles.programPreview}>
              <summary className={styles.programCard}>
                <Icon size={24} aria-hidden="true" />
                <span><strong>{title}</strong><span>{text}</span></span>
                <ArrowRight className={styles.programArrow} size={20} aria-hidden="true" />
              </summary>
              <p>{detail}</p>
            </details>
          </li>
        ))}
      </ul>
      <div id={reviewOpen ? undefined : "testify"} className={styles.archiveLink}>
        <Link href="/archive">아카이빙 <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
    </section>
  );
}
