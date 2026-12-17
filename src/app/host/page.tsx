import type { Metadata } from "next";
import ActionPage from "@/components/actions/ActionPage";
import ProposalForm from "@/components/actions/ProposalForm";
import { buildMetadata } from "@/lib/metadata";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = buildMetadata({
  title: "북클럽 모임장 지원하기",
  description: "좋아하는 책으로 사람들과 대화를 이끌고 싶은 분을 기다립니다. 질문하는 사람들의 북클럽 모임장에 지원해 주세요.",
  path: "/host",
  keywords: ["북클럽 모임장", "독서모임 모임장", "독서모임 리더"],
});
export const dynamic = "force-dynamic";

export default async function HostPage() {
  const viewer = await getViewer();
  return (
    <ActionPage title="모임장 지원하기" lead="책을 좋아하고, 좋은 사람들과 좋은 대화를 나누는 일을 좋아하신다면 충분합니다." path="/host">
      <p>말을 잘하지 않아도 됩니다. 책에 관한 전문가가 아니어도 좋습니다. 책 선정부터 모임 진행, 운영 방법, 홈페이지와 회원 관리까지 함께하겠습니다.</p>
      <section>
        <h2>모임장이 되기까지</h2>
        <ol className="qa-steps">
          <li><strong>북클럽 철학</strong><span>질문 중심의 독서, 경청과 존중, 조용한 분도 편안한 분위기</span></li>
          <li><strong>진행 기술</strong><span>좋은 질문 만드는 법, 발언 시간 조율, 처음 온 분을 환영하는 법</span></li>
          <li><strong>실전 운영</strong><span>보조 진행, 모임 준비와 마무리, 진행 피드백</span></li>
          <li><strong>단독 진행</strong><span>실제 모임을 이끌어 보고, 나만의 북클럽을 엽니다</span></li>
        </ol>
      </section>
      <section>
        <h2>모임장과 함께하는 것</h2>
        <ul className="qa-bullets">
          <li>나만의 북클럽 운영</li>
          <li>공식 홈페이지 소개와 예약·회원 관리 지원</li>
          <li>매월 토론 질문 자료</li>
          <li>모임장 정기 교류회</li>
          <li>공동 출간과 문화 프로젝트 참여 기회</li>
        </ul>
      </section>
      <h2>지원서</h2>
      <ProposalForm kind="host" name={viewer?.name} phone={viewer?.phone} />
    </ActionPage>
  );
}
