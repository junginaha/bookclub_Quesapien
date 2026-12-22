"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { submitProposal } from "@/lib/actions/proposal";
import InterestFields, { EMPTY_INTEREST, interestError, type InterestValues } from "@/components/home/InterestFields";
import "@/components/home/interest-form.css";

const OPTIONS = {
  host: [{ label: "관심 있는 분야", items: ["소설", "인문", "심리·관계", "사회·경제", "과학·기술", "에세이"] }],
  open: [
    { label: "편한 시간", items: ["평일 낮", "평일 저녁", "주말 오전", "주말 오후"] },
    { label: "모이기 편한 지역", items: ["서초·강남", "송파", "마포·서대문", "용산·종로", "분당·판교"] },
  ],
} as const;
/** 답변은 기존 memo 칸(500자)에 함께 담긴다 — 고른 항목 자리를 남겨 둔다. */
const TALK_MAX = 300;

export default function ProposalForm({ kind, name = "", phone = "", foundingPartner = false }: { kind: "host" | "open"; name?: string; phone?: string; foundingPartner?: boolean }) {
  const id = useId();
  const partner = kind === "host" && foundingPartner;
  const [commitment, setCommitment] = useState(false);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [extra, setExtra] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [values, setValues] = useState<InterestValues>({ ...EMPTY_INTEREST, name, phone });
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<"joined" | "duplicate" | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const problem = kind === "open" && !title.trim() ? "함께 읽고 싶은 책 제목을 적어 주세요." : interestError(values);
    if (problem) { setError(problem); return; }
    if (partner && !commitment) { setError("파트너 운영 원칙을 확인해 주세요."); return; }
    if (partner && !values.memo.trim()) { setError("지원 동기와 만들고 싶은 모임을 알려 주세요."); return; }
    setSubmitting(true);
    setError(null);
    try {
      const res = await submitProposal({ kind, title, author, extra, picked, ...values, memo: partner ? `창립 파트너 운영 원칙 확인\n${values.memo.trim()}` : values.memo, website });
      if (!res.ok) { setError(res.error); return; }
      setDone(res.kind);
    } catch {
      setError("연결이 잠시 끊겼습니다. 적으신 내용은 그대로 있으니 다시 눌러 주세요.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="qa-done" role="status">
        <h2>{kind === "host" ? (partner ? "창립 파트너 지원을 받았어요." : "모임장 지원을 받았어요.") : `『${title.trim()}』 개설 신청을 받았어요.`}</h2>
        <p>{done === "duplicate" ? "이전에 보내신 내용을 새로 고쳤습니다. " : ""}읽어 보고 남겨주신 방법으로 연락드릴게요.</p>
        <Link className="qv3-guide-cta" href="/bookclub">열리는 북클럽 보기</Link>
      </div>
    );
  }

  return (
    <form className="qif-inline qif-form qa-form" onSubmit={submit} noValidate>
      {kind === "open" && (
        <>
          <div className="qif-field">
            <label htmlFor={`${id}-t`}>함께 읽고 싶은 책</label>
            <input id={`${id}-t`} className="qif-input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} required />
          </div>
          <div className="qif-field">
            <label htmlFor={`${id}-a`}>저자 (선택)</label>
            <input id={`${id}-a`} className="qif-input" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={60} />
          </div>
        </>
      )}
      {OPTIONS[kind].map((group) => (
        <fieldset key={group.label} className="qa-chips">
          <legend>{group.label} (선택)</legend>
          {group.items.map((item) => (
            <button key={item} type="button" aria-pressed={picked.includes(item)}
              onClick={() => setPicked((p) => (p.includes(item) ? p.filter((x) => x !== item) : [...p, item]))}>{item}</button>
          ))}
        </fieldset>
      ))}
      <div className="qif-field">
        <label htmlFor={`${id}-e`}>{kind === "host" ? "함께 읽고 싶은 책 (선택)" : "다른 지역이라면 (선택)"}</label>
        <input id={`${id}-e`} className="qif-input" value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={80} />
      </div>
      <InterestFields values={values} onChange={setValues} memoMax={partner ? 270 : TALK_MAX}
        memoLabel={kind === "host" ? (partner ? "지원 동기 · 희망 지역 · 모임 주제 (필수)" : "어떤 모임을 이끌고 싶으세요? (선택)") : "이 책으로 나누고 싶은 이야기 (선택)"}
        purpose={kind === "host" ? (partner ? "창립 파트너 지원 확인과 연락" : "모임장 지원 확인과 연락") : "북클럽 개설 확인과 연락"} />
      {partner && (
        <label className="qif-consent" htmlFor={`${id}-commitment`}>
          <input id={`${id}-commitment`} type="checkbox" checked={commitment} onChange={(e) => setCommitment(e.target.checked)} required />
          <span>(필수) 월 1회·4개월 운영, 회원 존중 및 운영 원칙을 확인했습니다.</span>
        </label>
      )}
      <input type="text" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }} />
      {error && <p className="qif-error" role="alert">{error}</p>}
      <button type="submit" className="qif-submit" disabled={submitting}>
        {submitting ? "보내는 중…" : kind === "host" ? (partner ? "창립 파트너 지원하기" : "모임장 지원하기") : "개설 신청하기"}
      </button>
    </form>
  );
}
