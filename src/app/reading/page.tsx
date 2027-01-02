import type { Metadata } from "next";
import ActionPage from "@/components/actions/ActionPage";
import ReadingLog from "@/components/actions/ReadingLog";
import { listReading } from "@/lib/actions/reading";
import { getMyReservations } from "@/lib/actions/my-bookclub";
import { allSessions } from "@/lib/bookclub/live";
import { dateKey, isPast } from "@/lib/bookclub/selectors";
import { buildMetadata } from "@/lib/metadata";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = buildMetadata({
  title: "나의 독서 기록",
  description: "읽는 책과 다 읽은 책, 책에서 남은 질문을 한곳에 적어 두세요.",
  path: "/reading",
  noIndex: true,
});
export const dynamic = "force-dynamic";

export default async function ReadingPage() {
  const [viewer, listed, mine, sessions] = await Promise.all([getViewer(), listReading(), getMyReservations(), allSessions()]);
  const met = mine.flatMap((r) => {
    const s = r.kind === "confirmed" ? sessions.find((x) => x.slug === r.slug) : undefined;
    return s && isPast(s) ? [{ title: s.bookTitle, author: s.author, readOn: dateKey(s.startsAt) }] : [];
  });
  return (
    <ActionPage title="나의 독서 기록" lead="읽는 책과 다 읽은 책, 책에서 남은 질문을 적어 두세요" path="/reading">
      <ReadingLog synced={listed.ready} signedIn={Boolean(viewer)} initial={listed.ready ? listed.records : []} met={met} />
    </ActionPage>
  );
}
