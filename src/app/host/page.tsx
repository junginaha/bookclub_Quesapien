import type { Metadata } from "next";
import ActionPage from "@/components/actions/ActionPage";
import ProposalForm from "@/components/actions/ProposalForm";
import { buildMetadata } from "@/lib/metadata";
import { getViewer } from "@/lib/viewer";
import styles from "./partner.module.css";

export const metadata: Metadata = buildMetadata({
  title: "창립 파트너 모집 | 북클럽 모임장 지원",
  description: "좋아하는 책과 질문으로 나만의 북클럽을 열어 보세요. 질문하는 사람들 Qsapiens 창립 파트너의 자격, 운영 원칙, 지원 혜택과 신청 방법을 안내합니다.",
  path: "/host",
  keywords: ["창립 파트너", "북클럽 모임장", "독서모임 운영", "독서모임 리더", "북클럽 개설", "Qsapiens"],
});
export const dynamic = "force-dynamic";

const commitments = [
  ["꾸준함", "월 1회 이상, 최소 한 시즌(4개월) 정기 모임을 운영합니다."],
  ["기획", "시즌 시작 전 도서 4권과 운영 계획을 제출하고, 모임별 발제문을 준비합니다."],
  ["환대", "신규 회원을 환영하고, 누구나 편안하게 이야기할 수 있도록 돕습니다."],
  ["책임", "출석 및 참여 현황을 관리하고, 모임 후 간단한 운영 결과를 공유합니다."],
  ["협력", "월 1회 파트너 교류에 참여하고, 문제가 생기면 본사와 즉시 상의합니다."],
];

const support = [
  ["나만의 북클럽", "관심사와 지역에 맞는 주제와 도서를 직접 기획합니다."],
  ["운영 지원", "공식 홈페이지 소개, 모집·예약·회원 관리 및 운영 매뉴얼을 지원합니다."],
  ["좋은 질문", "토론 발제문과 진행 자료, 실전 피드백을 함께 준비합니다."],
  ["동료와 성장", "정기 교류회, 공동 출간 및 문화 프로젝트에 참여할 수 있습니다."],
];

const ethics = [
  "서로 다른 의견을 경청하고 차별·비하·따돌림·괴롭힘을 금지합니다.",
  "정치·종교적 신념을 강요하지 않고, 회원의 사생활과 개인정보를 보호합니다.",
  "다단계 영업, 무단 상업적 권유, 회원을 대상으로 한 사적 금전 거래를 금지합니다.",
  "정당한 의견과 비판을 존중하고, 모임 변경이나 중단은 사전에 협의합니다.",
];

const criteria = [
  ["독서와 커뮤니티에 대한 진정성", 30],
  ["책임감과 지속 가능성", 25],
  ["소통과 경청", 20],
  ["기획과 실행", 15],
  ["Qsapiens 철학에 대한 공감", 10],
] as const;
const questions = [
  "왜 나만의 북클럽을 만들고 싶나요?",
  "어떤 사람들과 어떤 이야기를 나누고 싶나요?",
  "첫 시즌 함께 읽고 싶은 책 네 권은 무엇인가요?",
  "회원이 두세 명만 모인다면 어떻게 하시겠어요?",
  "회원 간 갈등이 생기면 어떻게 해결하시겠어요?",
  "Qsapiens에 기대하는 지원은 무엇인가요?",
  "1년 후 어떤 커뮤니티를 만들고 싶나요?",
];

export default async function HostPage() {
  const viewer = await getViewer();
  return (
    <ActionPage title="Qsapiens 창립 파트너 모집" lead="책을 사랑하고 사람을 존중하며, 자신이 시작한 모임을 책임질 Qsapiens 창립 파트너를 찾습니다." path="/host">
      <div className={styles.page}>
        <div className={styles.hero}>
          <span className={styles.kicker}>QSAPIENS · FOUNDING PARTNERS</span>
          <h2>당신의 질문에서, 새로운 북클럽이 시작됩니다.</h2>
          <p>말을 잘하거나 책에 관한 전문가일 필요는 없습니다. 완벽한 리더보다 경청할 줄 알고, 함께 배우며, 약속을 지키는 사람을 기다립니다.</p>
          <a className={styles.heroCta} href="#partner-apply">창립 파트너 지원하기</a>
          <div className={styles.facts}>
            <div><strong>월 1회</strong><span>정기 모임</span></div>
            <div><strong>4개월</strong><span>최소 한 시즌</span></div>
            <div><strong>4권</strong><span>시즌 도서 기획</span></div>
          </div>
        </div>

        <section aria-labelledby="partner-commit">
          <h2 id="partner-commit">파트너가 지켜야 할 약속</h2>
          <p>학력이나 경력보다 독서에 대한 진정성, 경청, 책임감을 중요하게 생각합니다.</p>
          <dl className={styles.rows}>
            {commitments.map(([title, desc]) => <div key={title}><dt>{title}</dt><dd>{desc}</dd></div>)}
          </dl>
        </section>

        <section aria-labelledby="partner-support">
          <h2 id="partner-support">Qsapiens가 함께하겠습니다</h2>
          <div className={styles.grid}>
            {support.map(([title, desc]) => <article key={title} className={styles.card}><h3>{title}</h3><p>{desc}</p></article>)}
          </div>
          <p className={styles.note}>운영 성과에 따른 활동비와 정산 기준은 개설 전 역할·운영 조건에 맞춰 투명하게 협의합니다. 가입비나 파트너 모집 실적을 보상 조건으로 요구하지 않습니다. 파트너의 자율성을 존중하며, 운영 정책의 변경은 충분히 소통하겠습니다.</p>
        </section>

        <section aria-labelledby="partner-ethics">
          <h2 id="partner-ethics">우리가 함께 지킬 원칙</h2>
          <ul className={styles.ethics}>{ethics.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>

        <section aria-labelledby="partner-selection">
          <h2 id="partner-selection">어떻게 함께하게 되나요?</h2>
          <ol className="qa-steps">
            <li><strong>지원서 검토</strong><span>지원 동기와 관심 주제를 확인합니다.</span></li>
            <li><strong>파트너 대화</strong><span>운영 철학, 시즌 계획과 실제 지원 내용을 함께 이야기합니다.</span></li>
            <li><strong>준비와 실전 운영</strong><span>진행 교육, 매뉴얼, 보조 진행과 피드백을 거쳐 북클럽 개설을 준비합니다.</span></li>
          </ol>
          <details className={styles.details}>
            <summary>선발 기준 및 대화 질문</summary>
            <div className={styles.detailsBody}>
              <h3>선발 시 중요하게 보는 항목</h3>
              <dl className={styles.criteria}>
                {criteria.map(([title, score]) => <div key={title}><dt>{title}</dt><dd>{score}점</dd></div>)}
              </dl>
              <h3>함께 이야기할 질문</h3>
              <ol className={styles.questions}>{questions.map(q => <li key={q}>{q}</li>)}</ol>
            </div>
          </details>
          <details className={styles.details}>
            <summary>시즌 운영 목표</summary>
            <div className={styles.detailsBody}>
              <p>정기 모임 이행률 100%, 회원 참석률 80% 이상, 만족도 90% 이상, 다음 시즌 재등록률 70% 이상, 운영 보고 이행률 100%를 지향합니다. 초기에는 평가·탈락 기준이 아닌 개선 목표로 함께 점검합니다.</p>
            </div>
          </details>
        </section>

        <blockquote className={styles.quote}>
          <p>우리는 단순한 북클럽 진행자를 모집하지 않습니다. 오래도록 지적 공동체를 함께 만들어갈 동료를 찾습니다.</p>
          <cite>질문하는 사람들 · Qsapiens</cite>
        </blockquote>

        <section id="partner-apply" className={styles.application} aria-labelledby="partner-apply-heading">
          <h2 id="partner-apply-heading">창립 파트너 지원서</h2>
          <p>어떤 모임을 만들고 싶은지 들려주세요. 지원서를 검토한 후 남겨주신 연락처로 개별 안내하겠습니다.</p>
          <ProposalForm kind="host" name={viewer?.name} phone={viewer?.phone} foundingPartner />
        </section>
      </div>
    </ActionPage>
  );
}
