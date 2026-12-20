"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { isAdminEmail } from "@/lib/admin";
import { deleteLandingQuestionAction, updateLandingQuestionAction } from "@/lib/actions/landing-questions";
import { formatDate } from "@/lib/utils";
import { useAppStore } from "@/lib/store";
import "../questions.css";

export interface Question { id: string; content: string; author_name: string | null; created_at: string; linked_slug?: string | null; linked_label?: string | null }
export interface Answer { id: string; content: string; author_name: string | null; created_at: string }

const FAIL = "답변을 저장하지 못했습니다. 적으신 내용은 그대로 있으니 다시 눌러 주세요.";

export function LandingQuestionView({ question, answers: initial }: { question: Question; answers: Answer[] }) {
  const router = useRouter();
  const user = useAppStore((s) => s.currentUser);
  const isAdmin = isAdminEmail(user?.email);
  const [answers, setAnswers] = useState(initial);
  const [content, setContent] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (content.trim().length < 2) { setError("답변을 두 글자 이상 적어 주세요."); return; }
    setBusy(true); setError(""); setSent(false);
    try {
      const res = await fetch(`/api/landing-questions/${question.id}/answers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, author_name: name || user?.name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.answer) { setError(data.error ?? FAIL); return; }
      setAnswers((prev) => [data.answer, ...prev]);
      setContent(""); setSent(true);
    } catch { setError(FAIL); } finally { setBusy(false); }
  }

  async function edit() {
    const next = prompt("질문을 고쳐 주세요.", question.content)?.trim();
    if (!next || next === question.content) return;
    const result = await updateLandingQuestionAction(question.id, next);
    if (result.error) toast.error(result.error);
    else { toast.success("수정했습니다."); router.refresh(); }
  }
  async function remove() {
    if (!confirm("이 질문을 삭제할까요? 답변도 함께 삭제됩니다.")) return;
    const result = await deleteLandingQuestionAction(question.id);
    if (result.error) toast.error(result.error);
    else { toast.success("삭제했습니다."); router.push("/questions"); }
  }
  async function removeAnswer(id: string) {
    if (!confirm("이 답변을 삭제할까요?")) return;
    const res = await fetch(`/api/landing-questions/${question.id}/answers/${id}`, { method: "DELETE" });
    if (res.ok) setAnswers((prev) => prev.filter((a) => a.id !== id));
    else toast.error("삭제하지 못했습니다.");
  }

  return (
    <div className="q-editorial-wrap qq">
      <div className="qq-narrow">
        <Link href="/questions" className="qq-back">← 질문 목록</Link>
        <h1>{question.content}</h1>
        <p className="qq-lead">{question.author_name || "익명"} · {formatDate(question.created_at)}</p>
        {question.linked_slug && question.linked_label && <Link href={`/bookclub/${question.linked_slug}`} className="qq-back">{question.linked_label}</Link>}
        {isAdmin && <div className="qq-admin"><button type="button" onClick={edit}>수정</button><button type="button" onClick={remove}>삭제</button></div>}

        <section style={{ marginTop: 36 }} aria-labelledby="qq-write">
          <h2 id="qq-write" style={{ marginBottom: 14 }}>답변 남기기</h2>
          <form className="qq-form" onSubmit={submit} noValidate>
            <label>답변
              <textarea rows={4} maxLength={2000} value={content} onChange={(e) => { setContent(e.target.value); setSent(false); }} />
            </label>
            <label><span>이름 <small>{user ? `적지 않으면 ${user.name}으로 올라갑니다` : "적지 않으면 익명으로 올라갑니다"}</small></span>
              <input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
            </label>
            {error && <p className="qq-error" role="alert">{error}</p>}
            {sent && <p className="qq-done" role="status">답변을 남겼습니다.</p>}
            <div><button type="submit" className="q-editorial-cta" disabled={busy}>{busy ? "남기는 중…" : "답변 남기기"}</button></div>
          </form>
        </section>

        <section aria-labelledby="qq-answers">
          <h2 id="qq-answers">답변</h2>
          {answers.length ? (
            <ul className="qq-answers">
              {answers.map((a) => (
                <li key={a.id}>
                  <p>{a.content}</p>
                  <span className="qq-meta">{a.author_name || "익명"} · {formatDate(a.created_at)}</span>
                  {isAdmin && <div className="qq-admin"><button type="button" onClick={() => removeAnswer(a.id)}>삭제</button></div>}
                </li>
              ))}
            </ul>
          ) : <p className="qq-empty">아직 답변이 없습니다.</p>}
        </section>
      </div>
    </div>
  );
}
