import BookCoverImage from "./BookCoverImage";
import Link from "next/link";
import { ArrowDown, ArrowRight, BookOpen, CalendarDays, LibraryBig, MapPin, MessageCircle, UsersRound } from "lucide-react";
import { feeLabel, formatCompactSchedule, getStatus, seatNotice, sortByStart } from "@/lib/bookclub/selectors";
import type { BookClubSession } from "@/lib/bookclub/types";
import styles from "./community-front.module.css";

const destinations = [
  { href: "/bookclub", icon: CalendarDays, title: "북클럽 찾기", description: "읽을 책과 앉을 자리를 고르세요." },
  { href: "/questions", icon: MessageCircle, title: "질문 나누기", description: "책을 덮은 뒤에도 남는 한 문장." },
  { href: "/archive", icon: LibraryBig, title: "모임 기록 읽기", description: "지난 모임에선 무슨 이야기까지 갔을까요?" },
  { href: "/#recommend", icon: UsersRound, title: "함께 읽을 책 제안", description: "혼자 사둔 책을 같이 읽을 기회." },
];

export function CommunityHero({ sessions }: { sessions: BookClubSession[] }) {
  const next = sessions.filter((session) => getStatus(session) === "open").sort(sortByStart)[0];

  return (
    <section className={styles.hero} id="top" aria-labelledby="community-title">
      <div className={styles.intro}>
        <p className={styles.eyebrow}>서울 독서 커뮤니티</p>
        <h1 id="community-title">책 이야기만<br />하려고 <em>했는데요.</em></h1>
        <p className={styles.description}>같은 책을 읽고도 이렇게 다를 줄이야. 책 한 권과 질문 하나를 사이에 두고, 처음 만난 사람들과 두 시간쯤 이야기합니다.</p>
        <div className={styles.actions}>
          <a className={styles.primary} href="#upcoming">이번에 읽을 책 <ArrowDown size={16} aria-hidden="true" /></a>
          <Link className={styles.secondary} href="/guide">첫 모임 안내 <ArrowRight size={15} aria-hidden="true" /></Link>
          <a className={styles.textLink} href="#testify">아카이빙 <ArrowRight size={15} aria-hidden="true" /></a>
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

export function CommunityDirectory({ sessions }: { sessions: BookClubSession[] }) {
  const upcoming = sessions.filter((session) => getStatus(session) !== "past").sort(sortByStart).slice(0, 3);
  return (
    <>
      <section className={styles.directory} id="upcoming" aria-labelledby="upcoming-title">
        <div className={styles.sectionHead}>
          <h2 id="upcoming-title">책으로 만나요</h2>
          <a className={styles.textLink} href="#calendar">달력·장소 보기 <ArrowRight size={16} aria-hidden="true" /></a>
        </div>
        <p className={styles.archiveIntro}>다가오는 북토크에서 함께 읽을 책입니다. 2027년에 같이 읽고 싶은 신간이 있다면 <a className={styles.textLink} href="#recommend">책을 제안해 주세요.</a></p>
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
        <div className={styles.sectionHead}><h2 id="directory-title">책을 덮은 다음</h2></div>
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

const programs = [
  { title: "싱글러 북클럽", text: "누구의 반쪽 말고, 온전한 한 사람으로. 쿤데라와 브런치를 곁들였던 1인칭 북클럽.", href: "/bookclub/singler-lightness", action: "지난 모임 보기" },
  { title: "IT 최신 트렌드", text: "어제 배운 기능이 오늘 사라지는 시대. 기술을 직접 써보고, 책으로 한 발 물러서 봅니다.", href: "/bookclub/notebooklm-workshop", action: "지난 워크숍 보기" },
  { title: "설렘 연구소", text: "스마트폰만 업데이트하라는 법은 없으니까. AI, 향기, 철학, 관계를 탐구합니다." },
  { title: "미래를 읽는 사람들", text: "기술·경제·역사를 한 테이블에. 2027년 신간을 읽고 내일의 뉴스를 한 발 먼저 생각합니다." },
  { title: "울고 싶을 때는 책을 읽어요", text: "소설 속 인물의 사정을 이야기하다 보면, 어쩌다 우리 사정도 조금 나옵니다." },
];

export function CommunityPrograms() {
  return (
    <section className={styles.directory} aria-labelledby="programs-title">
      <div className={styles.sectionHead}>
        <h2 id="programs-title">모임으로 만나요</h2>
        <a className={styles.textLink} href="#upcoming">책으로 만나요 <ArrowRight size={16} aria-hidden="true" /></a>
      </div>
      <ul className={styles.events}>
        {programs.map(({ title, text, href, action }) => (
          <li className={styles.event} key={title}>
            <span className={styles.eyebrow}>{href ? "지난 모임" : "2027 기획"}</span>
            <h3>{title}</h3>
            <p>{text}</p>
            {href && <Link className={styles.textLink} href={href}>{action} <ArrowRight size={15} aria-hidden="true" /></Link>}
          </li>
        ))}
      </ul>
    </section>
  );
}
