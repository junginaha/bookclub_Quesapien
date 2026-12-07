import BookCoverImage from "./BookCoverImage";
import Link from "next/link";
import { ArrowDown, ArrowRight, BookOpen, CalendarDays, LibraryBig, MapPin, MessageCircle, UsersRound } from "lucide-react";
import { feeLabel, formatCompactSchedule, getStatus, seatNotice, sortByStart } from "@/lib/bookclub/selectors";
import type { BookClubSession } from "@/lib/bookclub/types";
import styles from "./community-front.module.css";

const destinations = [
  { href: "/bookclub", icon: CalendarDays, title: "북클럽 찾기", description: "책, 일정, 장소, 참가비를 보고 신청하세요." },
  { href: "/questions", icon: MessageCircle, title: "질문 나누기", description: "읽다가 떠오른 질문을 남기고 다른 독자의 생각을 만나세요." },
  { href: "/archive", icon: LibraryBig, title: "모임 기록 읽기", description: "지난 모임에서 읽은 책과 독자들의 후기를 찾아보세요." },
  { href: "/#recommend", icon: UsersRound, title: "함께 읽을 책 제안", description: "읽고 싶은 책을 제안하고 같은 책을 고른 독자를 만나세요." },
];

export function CommunityHero({ sessions }: { sessions: BookClubSession[] }) {
  const next = sessions.filter((session) => getStatus(session) === "open").sort(sortByStart)[0];

  return (
    <section className={styles.hero} id="top" aria-labelledby="community-title">
      <div className={styles.intro}>
        <p className={styles.eyebrow}>서초구 선정 미래혁신형 북클럽</p>
        <h1 id="community-title">좋은 질문은<br /><em>좋은 사람을</em><br />데려옵니다.</h1>
        <p className={styles.description}>책 한 권을 사이에 두고, 오래 이야기하고 싶은 사람을 만나요. 서초·강남에서 함께 읽는 북클럽.</p>
        <div className={styles.actions}>
          <a className={styles.primary} href="#upcoming">모임 둘러보기 <ArrowDown size={16} aria-hidden="true" /></a>
          <Link className={styles.secondary} href="/guide">처음이라면 <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
      </div>
      {next && (
        <article className={styles.invitation} aria-labelledby="featured-book">
          <div className={styles.invitationHead}>
            <span>다음 모집 모임</span>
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

export function CommunityDirectory({ sessions }: { sessions: BookClubSession[] }) {
  const upcoming = sessions.filter((session) => getStatus(session) !== "past").sort(sortByStart).slice(0, 3);
  return (
    <>
      <section className={styles.directory} id="upcoming" aria-labelledby="upcoming-title">
        <div className={styles.sectionHead}>
          <h2 id="upcoming-title">다가오는 북클럽</h2>
          <a className={styles.textLink} href="#calendar">달력·장소 보기 <ArrowRight size={16} aria-hidden="true" /></a>
        </div>
        {upcoming.length ? (
          <ul className={styles.events}>
            {upcoming.map((session) => (
              <li key={session.slug} className={styles.event}>
                <div className={styles.eventMeta}>
                  <time dateTime={session.startsAt}>{formatCompactSchedule(session.startsAt, session.endsAt)}</time>
                  <span>{seatNotice(session)}</span>
                </div>
                <h3><Link href={`/bookclub/${session.slug}`}>{session.bookTitle}</Link></h3>
                <p>{session.title}</p>
                <div className={styles.eventDetails}><MapPin size={15} aria-hidden="true" /> {session.venue.name}</div>
                <div className={styles.eventBottom}>
                  <span>{session.feeLabelOverride || feeLabel(session.fee)}</span>
                  <Link className={styles.textLink} href={`/bookclub/${session.slug}`}>모임 상세 <ArrowRight size={16} aria-hidden="true" /></Link>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className={styles.empty}>새 일정은 북클럽 페이지에서 확인할 수 있어요. <Link href="/bookclub">북클럽 보기 →</Link></p>}
      </section>
      <section className={styles.directory} aria-labelledby="directory-title">
        <div className={styles.sectionHead}><h2 id="directory-title">책을 읽고 할 수 있는 일</h2></div>
        <div className={styles.routes}>
          {destinations.map(({ href, icon: Icon, title, description }) => (
            <Link className={styles.route} href={href} key={href}>
              <Icon size={22} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{description}</p>
              <ArrowRight className={styles.routeArrow} size={17} aria-hidden="true" />
            </Link>
          ))}
        </div>
        <Link className={styles.journey} href="/reading-journey/2026-2027-hitchhiker">
          <BookOpen size={22} aria-hidden="true" />
          <span><strong>은하수 독서여행</strong><span>2026–2027 함께 읽는 책과 참여 안내</span></span>
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </section>
    </>
  );
}
