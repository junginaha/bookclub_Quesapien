"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import SearchPalette from "@/components/common/SearchPalette";
import { DoodleMenu } from "@/components/common/Doodle";
import BusinessInfo from "@/components/common/BusinessInfo";
import { CommunityHero, CommunityPrograms } from "./CommunityFront";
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
            <a href="/bookclub">북클럽</a>
            <a href="/questions">질문</a>
            <a href="/archive">아카이빙</a>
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
            <a href="/bookclub" onClick={() => setNavOpen(false)}>북클럽</a>
            <a href="/questions" onClick={() => setNavOpen(false)}>질문</a>
            <a href="/archive" onClick={() => setNavOpen(false)}>아카이빙</a>
            <a href="/guide" onClick={() => setNavOpen(false)}>처음 오시는 분께</a>
            <a href={signedIn ? "/mypage" : "/signup"} onClick={() => setNavOpen(false)}>{signedIn ? "내 북클럽" : "회원가입"}</a>
          </div>
        </nav>
      </header>
      <main>
        <CommunityHero sessions={bookclubSessions} />
        {reviewSlug && <HomeArchive reviews={[]} sessions={bookclubSessions} reviewSlug={reviewSlug} />}
        <CommunityPrograms reviewOpen={Boolean(reviewSlug)} />
        <details ref={readingShelf} className={front.readingShelf}>
          <summary>독서 달력 · 앵콜 · 책 추천</summary>
          <HomeCalendarLocationHub sessions={bookclubSessions} />
          <MiniBookSpread sessions={bookclubSessions} lead="2026~2027 북토크에서 함께 읽는 책입니다." />
          <ReunionReads sessions={bookclubSessions} counts={interestCounts} />
          <p className={front.shelfJourney}><Link href="/reading-journey/2026-2027-hitchhiker">은하수 독서여행 →</Link></p>
        </details>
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
