import { NextResponse } from "next/server";
import { publicSessions } from "@/lib/bookclub/live";

/** 사이트 검색이 쓰는 모임 목록 — 공개된 값만. 정원·신청 인원은 내보내지 않는다. */
export const revalidate = 300;

export async function GET() {
  const list = (await publicSessions()).map((s) => ({
    slug: s.slug, title: s.title, bookTitle: s.bookTitle, author: s.author, startsAt: s.startsAt, endsAt: s.endsAt,
    venue: { name: s.venue.name }, leadQuestion: s.leadQuestion, summary: s.summary,
  }));
  return NextResponse.json(list);
}
