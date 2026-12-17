import type { Metadata } from "next";
import ActionPage from "@/components/actions/ActionPage";
import Finder, { type FinderPick } from "@/components/actions/Finder";
import { getSessionsWithReserved } from "@/lib/bookclub/server";
import { STYLES, TOPICS, WHENS } from "@/lib/bookclub/match";
import { buildMetadata } from "@/lib/metadata";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = buildMetadata({
  title: "내게 맞는 북클럽 찾기 — 책 취향과 날짜로 고르기",
  description: "끌리는 이야기와 만나고 싶은 때를 고르면 지금 신청할 수 있는 서울 북클럽을 바로 보여드립니다. 혼자 오셔도, 처음이어도 괜찮습니다.",
  path: "/find",
  keywords: ["북클럽 찾기", "북클럽 추천", "서울 독서모임 추천"],
});
export const dynamic = "force-dynamic";

export default async function FindPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [sessions, viewer, q] = await Promise.all([getSessionsWithReserved(), getViewer(), searchParams]);
  const initial: FinderPick = {
    topic: TOPICS.find((t) => t.id === q.topic)?.id,
    when: WHENS.find((w) => w.id === q.when)?.id,
    style: STYLES.find((s) => s.id === q.style)?.id,
  };
  return (
    <ActionPage title="내게 맞는 북클럽 찾기" lead="끌리는 것만 골라 주세요. 지금 신청할 수 있는 모임을 바로 보여드립니다." path="/find">
      <Finder sessions={sessions} signedIn={Boolean(viewer)} initial={initial} />
    </ActionPage>
  );
}
