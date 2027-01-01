"use client";

import { useEffect, useRef } from "react";
import Header from "@/components/common/Header";
import Footer from "@/components/common/Footer";
import HomeFront, { HomeLinks, HomePrograms } from "./HomeFront";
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
        <HomeFront sessions={bookclubSessions} signedIn={signedIn} />
        {reviewSlug && <HomeArchive reviews={[]} sessions={bookclubSessions} reviewSlug={reviewSlug} />}
        <aside id="seodokker" aria-labelledby="seodokker-title" className={homeFront.block} style={{wordBreak:"keep-all",overflowWrap:"anywhere",scrollMarginTop:"6rem"}}>
          <p style={{fontSize:"0.9rem",marginBottom:"0.8rem"}}>서독커 · 서울 독서 커뮤니티 × 질문하는 사람들</p>
          <h2 id="seodokker-title" style={{fontSize:"clamp(1.3rem, 3vw, 2rem)",lineHeight:1.45}}>올해는 책을 좀 덜 사기로 했습니다.</h2>
          <p style={{lineHeight:1.85,margin:"1rem 0"}}>집에 있는 책을 다 읽고 나서 사기로 했더니, 사실상 서점에 다시는 가지 않겠다는 뜻이 되더군요.</p>
          <p style={{lineHeight:1.85,marginBottom:"1rem"}}>그래서 한 권만 꺼냈습니다. 같이 읽으실래요?<br />서독커 밴드에서 요즘 읽는 책과 밑줄 그은 문장을 나눠요.</p>
          <a href="https://band.us/n/aca580JcP1nc2" target="_blank" rel="noopener noreferrer" style={{display:"inline-block",padding:"0.75rem 0",fontWeight:700,textDecoration:"underline",textUnderlineOffset:"0.3em"}}>서독커 밴드 초대장 열기 ↗</a>
        </aside>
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
