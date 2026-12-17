import type { Metadata } from "next";
import Link from "next/link";
import ActionPage from "@/components/actions/ActionPage";
import ProposalForm from "@/components/actions/ProposalForm";
import { buildMetadata } from "@/lib/metadata";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = buildMetadata({
  title: "새로운 북클럽 개설 신청하기",
  description: "읽고 싶은 책과 모이기 편한 시간, 동네를 알려주세요. 질문하는 사람들이 새로운 북클럽을 함께 준비합니다.",
  path: "/open",
  keywords: ["북클럽 만들기", "독서모임 만들기", "독서모임 개설"],
});
export const dynamic = "force-dynamic";

export default async function OpenPage() {
  const viewer = await getViewer();
  return (
    <ActionPage title="새로운 북클럽 개설 신청하기" lead="읽고 싶은 책과 편한 시간을 알려주세요. 신청 내용을 읽어 보고 직접 연락드립니다." path="/open">
      <p>정기 북클럽은 함께할 분이 여덟 명 이상 모이고, 모임장과 석 달 일정, 장소가 정해지면 엽니다. 직접 이끌고 싶다면 <Link href="/host">모임장 지원하기</Link>도 함께 살펴보세요.</p>
      <ProposalForm kind="open" name={viewer?.name} phone={viewer?.phone} />
    </ActionPage>
  );
}
