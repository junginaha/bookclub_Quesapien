import type { Metadata } from "next";
import { Suspense } from "react";
import ClubsV3 from "@/components/bookclub/v3/ClubsV3";
import { buildMetadata } from "@/lib/metadata";
import { breadcrumbSchema, bookclubItemListSchema, upcomingBooksSchema } from "@/lib/schema";
import { UPCOMING_BOOKS } from "@/lib/bookclub/upcoming";
import { JsonLd } from "@/components/seo/JsonLd";
import { getTexts } from "@/lib/bookclub/live";
import { getSessionsWithReserved } from "@/lib/bookclub/server";

export const metadata: Metadata = buildMetadata({
  title: "서울 북클럽 일정 — 지금 신청할 수 있는 독서모임",
  description: "서울 강남·서초에서 열리는 북클럽 일정입니다. 함께 읽을 책, 날짜, 장소, 참여비를 목록·지도·달력으로 보고 바로 신청하세요.",
  path: "/bookclub",
  type: "website",
  keywords: ["서울 북클럽", "서울 독서모임", "강남 북클럽", "주말 독서모임"],
});
export const dynamic = "force-dynamic";

export default async function BookClubPage() {
  const [sessions, texts] = await Promise.all([getSessionsWithReserved(), getTexts()]);
  return <>
    <JsonLd data={[breadcrumbSchema([{ name: "홈", href: "/" }, { name: "북클럽", href: "/bookclub" }]), bookclubItemListSchema(sessions), upcomingBooksSchema(UPCOMING_BOOKS)]} />
    <Suspense fallback={<div style={{ minHeight: "100vh", background: "#FAF7F2" }} />}>
      <ClubsV3 sessions={sessions} title={texts["clubs.title"]} lead={texts["clubs.lead"]} />
    </Suspense>
  </>;
}
