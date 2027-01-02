import { Suspense } from "react";
import type { Metadata } from "next";
import Header from "@/components/common/Header";
import Footer from "@/components/common/Footer";
import HomeArchive from "@/components/home/HomeArchive";
import { publicSessions } from "@/lib/bookclub/live";
import ArchiveClient from "./ArchiveClient";
import { getArchiveReviews } from "@/lib/supabase/queries";
import { breadcrumbSchema } from "@/lib/schema";
import { buildMetadata } from "@/lib/metadata";
import { JsonLd } from "@/components/seo/JsonLd";

export const metadata: Metadata = buildMetadata({
  title: "아카이빙 — 북클럽 후기와 기록",
  description:
    "서초·강남에서 열리는 독서모임 질문하는 사람들의 후기 모음입니다. 다녀온 북클럽의 후기를 읽고, 내 후기도 남길 수 있습니다.",
  path: "/archive",
  type: "website",
  keywords: ["북클럽후기", "독서후기", "발제문", "아카이브", "북토크기록", "독서기록"],
});

export const revalidate = 30;

export default async function ArchivePage() {
  let reviews: Awaited<ReturnType<typeof getArchiveReviews>> = [];
  try { reviews = await getArchiveReviews(60); } catch { /* use empty */ }

  const crumbLd = breadcrumbSchema([
    { name: "홈", href: "/" },
    { name: "아카이빙", href: "/archive" },
  ]);

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)" }}>
      {/* Stage 1: BreadcrumbList JSON-LD */}
      <JsonLd data={crumbLd} />

      <Header />

      <main style={{ flex: 1 }}>
        <Suspense fallback={null}>
          <ArchiveClient initialReviews={reviews} composer={<HomeArchive reviews={[]} sessions={await publicSessions()} />} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
