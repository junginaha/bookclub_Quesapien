import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { activeGuides } from "@/content/ai-guides";
import { CLUB } from "@/content/club-facts";
import { guideJsonLd } from "@/lib/jsonld";
import { breadcrumbSchema } from "@/lib/schema";
import Link from "next/link";
import { publicSessions } from "@/lib/bookclub/live";
import { formatCompactSchedule, isPast, sortByStart } from "@/lib/bookclub/selectors";
import Header from "@/components/common/Header";
import Footer from "@/components/common/Footer";
import "@/components/home/v3/home-v3.css";
import "../guide.css";

export const dynamicParams = false;
// 다가오는 모임 목록이 지난 날짜로 굳지 않도록 한 시간마다 새로 만든다.
export const revalidate = 3600;

export function generateStaticParams() {
  return activeGuides().map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = activeGuides().find((x) => x.slug === slug);
  if (!g) return {};
  const url = `${CLUB.siteUrl}/guide/${g.slug}`;
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: url, types: { "text/plain": `${CLUB.siteUrl}/llms.txt` } },
    openGraph: {
      title: g.title, description: g.description, url, siteName: CLUB.brand, locale: "ko_KR", type: "article",
      images: [{ url: `${CLUB.siteUrl}/og?title=${encodeURIComponent(g.title)}&sub=${encodeURIComponent(g.description.slice(0, 80))}`, width: 1200, height: 630, alt: g.title }],
    },
    twitter: { card: "summary_large_image", title: g.title, description: g.description },
    robots: { index: true, follow: true },
  };
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = activeGuides().find((x) => x.slug === slug);
  if (!g) notFound();
  const others = activeGuides().filter((x) => x.slug !== g.slug);

  const upcoming = (await publicSessions()).filter((s) => !isPast(s)).sort(sortByStart).slice(0, 3);

  return (
    <div className="qv3">
      <Header />
      <main className="qv3-guide">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              breadcrumbSchema([
                { name: "홈", href: "/" },
                { name: "처음 오시는 분께", href: "/guide" },
                { name: g.title, href: `/guide/${g.slug}` },
              ]),
              ...guideJsonLd(g),
            ]),
          }}
        />
        <article>
          <span className="qv3-guide-eyebrow">GUIDE</span>
          <h1>{g.title}</h1>
          <p className="qv3-guide-lead">{g.answer}</p>

          {g.sections.map((s) => (
            <section key={s.h}>
              <h2>{s.h}</h2>
              <p>{s.p}</p>
            </section>
          ))}

          {g.faqs.length > 0 && (
            <section>
              <h2>자주 묻는 질문</h2>
              <div className="qv3-guide-faq">
                {g.faqs.map((f) => (
                  <div key={f.q}>
                    <h3>{f.q}</h3>
                    <p>{f.a}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="qv3-guide-next">
            <h2>다가오는 북클럽</h2>
            {upcoming.length > 0 && (
              <ul className="qv3-guide-list qv3-guide-list--rows">
                {upcoming.map((s) => (
                  <li key={s.slug}>
                    <Link href={`/bookclub/${s.slug}`}><strong>『{s.bookTitle}』</strong><span>{formatCompactSchedule(s.startsAt, s.endsAt)} · {s.venue.name}</span></Link>
                  </li>
                ))}
              </ul>
            )}
            <Link className="qv3-guide-cta" href="/find">내게 맞는 북클럽 찾기</Link>
          </div>

          <p className="qv3-guide-verified">정보 확인일: {CLUB.lastVerified}</p>
        </article>

        {others.length > 0 && (
          <nav aria-label="관련 안내" className="qv3-guide-next">
            <h2>이런 것도 궁금하실 거예요</h2>
            <ul className="qv3-guide-list">
              {others.map((o) => (
                <li key={o.slug}>
                  <Link href={`/guide/${o.slug}`}>{o.title}</Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </main>
      <Footer />
    </div>
  );
}
