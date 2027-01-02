import type { Metadata } from "next";
import Link from "next/link";
import ActionPage from "@/components/actions/ActionPage";
import InviteButton from "@/components/actions/InviteButton";
import BookCoverImage from "@/components/home/BookCoverImage";
import { publicSessions } from "@/lib/bookclub/live";
import { feeLabel, formatCompactSchedule, isPast, sortByStart } from "@/lib/bookclub/selectors";
import { buildMetadata } from "@/lib/metadata";

export const metadata: Metadata = buildMetadata({
  title: "북클럽 초대",
  description: "질문하는 사람들 북클럽에 초대합니다. 같은 책을 읽고 질문 하나로 두 시간쯤 이야기합니다.",
  path: "/invite",
  noIndex: true,
});
export const revalidate = 3600;

export default async function InvitePage() {
  const upcoming = (await publicSessions()).filter((s) => !isPast(s) && !s.registrationClosed).sort(sortByStart).slice(0, 3);
  return (
    <ActionPage title="같이 책 읽어요" lead="질문하는 사람들 북클럽에 초대합니다. 같은 책을 읽고, 질문 하나를 사이에 두고 두 시간쯤 이야기합니다" path="/invite">
      <p>책을 다 읽지 못해도, 혼자 오셔도 괜찮습니다. 듣기만 하셔도 됩니다.</p>
      <section aria-labelledby="invite-next">
        <h2 id="invite-next">곧 열리는 모임</h2>
        <ul className="qa-results">
          {upcoming.map((s) => (
            <li key={s.slug}>
              <Link href={`/bookclub/${s.slug}?invite=1`} className="qa-cover" tabIndex={-1} aria-hidden="true">
                <BookCoverImage title={s.bookTitle} author={s.author} coverUrl={s.coverUrl} isbn={s.isbn} />
              </Link>
              <div>
                <strong><Link href={`/bookclub/${s.slug}?invite=1`}>{s.bookTitle}</Link></strong>
                <p>{s.leadQuestion}</p>
                <span className="qa-sub">{formatCompactSchedule(s.startsAt, s.endsAt)}<br />{s.venue.name} · {s.feeLabelOverride ?? feeLabel(s.fee)}</span>
                <Link className="qa-apply" href={`/bookclub/${s.slug}?invite=1`} aria-label={`${s.bookTitle} 모임 보기`}>모임 보기</Link>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <div className="qa-row qa-more">
        <Link href="/guide/going-alone-bookclub">혼자 가도 괜찮을까요?</Link>
        <Link href="/guide">처음 오시는 분께</Link>
      </div>
      <section>
        <h2>함께 읽고 싶은 사람이 떠오르나요?</h2>
        <InviteButton className="qv3-btn">이 초대 보내기</InviteButton>
      </section>
    </ActionPage>
  );
}
