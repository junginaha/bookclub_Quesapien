"use client";

import { useEffect, useRef } from "react";
import Header from "@/components/common/Header";
import Footer from "@/components/common/Footer";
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

  return (
    <div className={`lp ${front.home}`}>
      <div className="lp-grain" aria-hidden="true" />
      <div className="lp-grain-light" aria-hidden="true" />
      <Header signedIn={signedIn} />
      <div className={front.program}>
        <span>서초구 선정 미래혁신형 북클럽</span>
        <span>서초구 커뮤니티 지원사업</span>
      </div>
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
      <Footer />
    </div>
  );
}
