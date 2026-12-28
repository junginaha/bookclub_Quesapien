import type { Metadata } from "next";
import Header from "@/components/common/Header";
import Footer from "@/components/common/Footer";
import { buildMetadata } from "@/lib/metadata";
import { HITCHHIKER_NOTICE, INTELLIGENCE_SEASON, SINGULAR_NOTICE } from "@/lib/season/season";
import BookCover from "./BookCover";
import SeasonInterest from "./SeasonInterest";
import styles from "./season.module.css";

export const metadata: Metadata = buildMetadata({
  title: "시즌 코너",
  description: "질문하는 사람들의 시즌 독서 코너. 지능을 묻는 독서 시즌, 은하수를 여행하는 히치하이커, 싱귤러 북클럽에 관심을 남겨 주세요.",
  path: "/season",
  type: "website",
  ogSub: "함께 읽을 분들을 기다립니다",
});

export default function SeasonPage() {
  return (
    <>
      <Header />
      <main className={styles.page}>
        <p className={styles.eyebrow}>시즌 코너</p>
        <h1 className={styles.h1}>함께 읽을 시즌을 골라 보세요</h1>
        <p className={styles.lead}>관심을 남겨 주시면, 함께할 분들이 모였을 때 가장 먼저 연락드릴게요.</p>

        <section className={styles.section} aria-labelledby="season-intelligence">
          <h2 id="season-intelligence" className={styles.h2}>{INTELLIGENCE_SEASON.title}</h2>
          <p className={styles.h3}>{INTELLIGENCE_SEASON.headline}</p>
          <p className={styles.body}>{INTELLIGENCE_SEASON.intro}</p>
          <ol className={styles.list}>
            {INTELLIGENCE_SEASON.books.map((book) => (
              <li key={book.title} className={styles.item}>
                <BookCover title={book.title} author={book.author} />
                <div>
                  <h3 className={styles.h3}>{book.title}</h3>
                  <p className={styles.author}>{book.author}</p>
                  <ul className={styles.questions}>
                    {book.questions.map((q) => <li key={q}>{q}</li>)}
                  </ul>
                </div>
              </li>
            ))}
          </ol>
          <p className={styles.note}>{INTELLIGENCE_SEASON.priceNote}</p>
          <SeasonInterest season={INTELLIGENCE_SEASON.slug} />
        </section>

        <section className={styles.section} aria-labelledby="season-hitchhiker">
          <h2 id="season-hitchhiker" className={styles.h2}>{HITCHHIKER_NOTICE.title}</h2>
          <p className={styles.h3}>{HITCHHIKER_NOTICE.headline}</p>
          {HITCHHIKER_NOTICE.body.map((p) => <p key={p} className={styles.body}>{p}</p>)}
          <SeasonInterest season={HITCHHIKER_NOTICE.slug} />
        </section>

        <section className={styles.section} aria-labelledby="season-singular">
          <h2 id="season-singular" className={styles.h2}>{SINGULAR_NOTICE.title}</h2>
          <p className={styles.h3}>{SINGULAR_NOTICE.headline}</p>
          {SINGULAR_NOTICE.body.map((p) => <p key={p} className={styles.body}>{p}</p>)}
          <SeasonInterest season={SINGULAR_NOTICE.slug} />
        </section>
      </main>
      <Footer />
    </>
  );
}
