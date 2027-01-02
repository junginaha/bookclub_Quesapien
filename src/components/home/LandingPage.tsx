"use client";

import { useEffect, useRef } from "react";
import Header from "@/components/common/Header";
import Footer from "@/components/common/Footer";
import HomeFront, { HomeLinks, HomePrograms } from "./HomeFront";
import KeycapIntro from "./KeycapIntro";
import type { BookClubSession } from "@/lib/bookclub/types";
import DiscussionGenerator from "@/components/discussion/DiscussionGenerator";
import ReunionReads from "./ReunionReads";
import { GIANTS_ENABLED } from "@/lib/features";
import HomeArchive from "./HomeArchive";
import "./landing.css";
import styles from "./home-tools.module.css";
import homeFront from "./home-front.module.css";
import front from "./community-front.module.css";

export interface LandingQuestion {
  id: string;
  content: string;
  author_name: string;
  likes: number;
  saves: number;
  answers_count: number;
}

export default function LandingPage({ bookclubSessions = [], interestCounts = {}, signedIn = false, reviewSlug, title, intro }: { title?: string; intro?: string; bookclubSessions?: BookClubSession[]; interestCounts?: Record<string, number>; signedIn?: boolean; reviewSlug?: string }) {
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
      <KeycapIntro />
      <Header signedIn={signedIn} />
      <main>
        <HomeFront sessions={bookclubSessions} signedIn={signedIn} title={title} intro={intro} />
        {reviewSlug && <HomeArchive reviews={[]} sessions={bookclubSessions} reviewSlug={reviewSlug} />}
        <HomePrograms />
        <details ref={readingShelf} className={`${homeFront.block} ${homeFront.encore}`}>
          <summary>앵콜 모임 · 책 추천</summary>
          <ReunionReads sessions={bookclubSessions} counts={interestCounts} />
        </details>
        <HomeLinks sessions={bookclubSessions} reviewOpen={Boolean(reviewSlug)} />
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
