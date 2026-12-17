"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import SearchPalette from "@/components/common/SearchPalette";
import { DoodleMenu } from "@/components/common/Doodle";
import BusinessInfo from "@/components/common/BusinessInfo";
import { CommunityActions, CommunityArchive, CommunityGuides, CommunityHero, CommunityPrograms } from "./CommunityFront";
import type { BookClubSession } from "@/lib/bookclub/types";
import DiscussionGenerator from "@/components/discussion/DiscussionGenerator";
import HomeCalendarLocationHub from "./HomeCalendarLocationHub";
import MiniBookSpread from "./MiniBookSpread";
import ReunionReads from "./ReunionReads";
import { GIANTS_ENABLED } from "@/lib/features";
import HomeArchive from "./HomeArchive";
import "./landing.css";
import styles from "./home-tools.module.css";
import front from "./community-front.module.css";

export interface LandingQuestion {
  id: string;
  content: string;
  author_name: string;
  likes: number;
  saves: number;
  answers_count: number;
}

export default function LandingPage({ bookclubSessions = [], interestCounts = {}, signedIn = false, reviewSlug }: { bookclubSessions?: BookClubSession[]; interestCounts?: Record<string, number>; signedIn?: boolean; reviewSlug?: string }) {
  const [navOpen, setNavOpen] = useState(false);
  const readingShelf = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function revealTarget() {
      const target = document.getElementById(window.location.hash.slice(1));
      if (!target || !readingShelf.current?.contains(target)) return;
      readingShelf.current.open = true;
      target.scrollIntoView();
    }
    revealTarget();
    window.addEventListener("hashchange", revealTarget);
    return () => window.removeEventListener("hashchange", revealTarget);
  }, []);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

  return (
    <div className={`lp ${front.home}`}>
      <div className="lp-grain" aria-hidden="true" />
      <div className="lp-grain-light" aria-hidden="true" />
      <header className={front.masthead}>
        <div className={front.program}>
          <span>서초구 선정 미래혁신형 북클럽</span>
          <span>서초구 커뮤니티 지원사업</span>
        </div>
        <nav className={`lp-nav ${front.nav}`} id="lp-nav" aria-label="주 메뉴">
          <a href="#top" className="lp-wordmark">
            <span className="wm-mark" aria-hidden="true">
              <span className="wm-q">?</span><span className="wm-bang">!</span>
            </span>
            <span className={front.brand}><strong>질문하는 사람들</strong><small>Qsapiens</small></span>
          </a>
          <div className="lp-nav-links">
            <Link href="/bookclub">북클럽</Link>
            <Link href="/questions">질문</Link>
            <Link href="/archive">아카이빙</Link>
            {GIANTS_ENABLED && <a href="/giants">거인의 어깨</a>}
          </div>
          <div className={front.navActions}>
            <SearchPalette variant="icon" triggerClassName="lp-nav-search" size={20} />
            <Link href={signedIn ? "/mypage" : "/login"} className={front.account}>
              {signedIn ? "내 북클럽" : "로그인"}
            </Link>
            <button
              type="button"
              className="lp-nav-menu"
              aria-label={navOpen ? "메뉴 닫기" : "메뉴 열기"}
              aria-expanded={navOpen}
              aria-controls="lp-nav-panel"
              onClick={() => setNavOpen((v) => !v)}
            >
              <span style={{ width: 22, height: 22, display: "inline-flex" }}><DoodleMenu open={navOpen} /></span>
            </button>
          </div>
          <div id="lp-nav-panel" className="lp-nav-panel" hidden={!navOpen}>
            <Link href="/find" onClick={() => setNavOpen(false)}>내게 맞는 북클럽 찾기</Link>
            <Link href="/bookclub" onClick={() => setNavOpen(false)}>북클럽</Link>
            <Link href="/questions" onClick={() => setNavOpen(false)}>질문</Link>
            <Link href="/archive" onClick={() => setNavOpen(false)}>아카이빙</Link>
            <Link href="/guide" onClick={() => setNavOpen(false)}>처음 오시는 분께</Link>
            <Link href="/host" onClick={() => setNavOpen(false)}>모임장 지원하기</Link>
            <Link href="/open" onClick={() => setNavOpen(false)}>북클럽 개설 신청하기</Link>
            <Link href="/reading" onClick={() => setNavOpen(false)}>나의 독서 기록</Link>
            <Link href={signedIn ? "/mypage" : "/signup"} onClick={() => setNavOpen(false)}>{signedIn ? "내 북클럽" : "회원가입"}</Link>
          </div>
        </nav>
      </header>
      <main>
        <CommunityHero sessions={bookclubSessions} signedIn={signedIn} />
        <CommunityActions sessions={bookclubSessions} signedIn={signedIn} />
        {reviewSlug && <HomeArchive reviews={[]} sessions={bookclubSessions} reviewSlug={reviewSlug} />}
        <HomeCalendarLocationHub sessions={bookclubSessions} showNearby={false} />
        <MiniBookSpread sessions={bookclubSessions} eyebrow="" />
        <CommunityPrograms />
        <CommunityArchive sessions={bookclubSessions} reviewOpen={Boolean(reviewSlug)} />
        <details ref={readingShelf} className={front.readingShelf}>
          <summary>앵콜 모임 · 책 추천</summary>
          <ReunionReads sessions={bookclubSessions} counts={interestCounts} />
        </details>
        <CommunityGuides />
        {GIANTS_ENABLED && (
        <section className={`${styles.section} ${styles.generator}`} id="final" aria-labelledby="discussion-title">
          <div className={styles.sectionHead}><h2 id="discussion-title">발제 · 거인의 어깨</h2><a className={styles.secondary} href="/giants">전체 발제 도구</a></div>
          <DiscussionGenerator variant="landing" />
        </section>
        )}
      </main>
      <footer className="lp-footer">
        <div className="lp-foot-inner"><span className="lp-foot-mark">질문하는 사람들</span><span className="lp-foot-copy">© 2026 Qsapiens.</span></div>
        <a className="lp-foot-sign" href="https://toroom19.com" target="_blank" rel="noopener">북클럽을 연 사람 · <b>Founder, To Room 19 Press</b> <span aria-hidden="true">↗</span></a>
        {/* 전자상거래법 제10조는 **초기화면**에 표시하라고 한다 — 홈은 공통 Footer를
            쓰지 않으므로 여기에 둔다. 다만 펼쳐 둘 필요는 없다(BusinessInfo). */}
        <div className="lp-foot-biz">
          <span><Link href="/guide">처음 오시는 분께</Link></span>
          <span><Link href="/terms">이용약관</Link></span>
          <span><Link href="/privacy">개인정보처리방침</Link></span>
        </div>
        <BusinessInfo className="lp-foot-biz-info" />
      </footer>
    </div>
  );
}
