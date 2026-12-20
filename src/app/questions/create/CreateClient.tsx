"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "../questions.css";

const FAIL = "질문을 저장하지 못했습니다. 적으신 내용은 그대로 있으니 다시 눌러 주세요.";

export default function CreateQuestion({ defaultName }: { defaultName: string }) {
  const router = useRouter();
  const [content, setContent] = useState("");
  const [name, setName] = useState(defaultName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (content.trim().length < 5) { setError("질문을 다섯 글자 이상 적어 주세요."); return; }
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/landing-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, author_name: name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.question?.id) { setError(data.error ?? FAIL); setBusy(false); return; }
      router.push(`/questions/${data.question.id}`);
    } catch { setError(FAIL); setBusy(false); }
  }

  return (
    <div className="q-editorial-wrap qq">
      <div className="qq-narrow">
        <Link href="/questions" className="qq-back">← 질문 목록</Link>
        <h1>질문 남기기</h1>
        <p className="qq-lead">책을 읽다 생긴 질문을 적어 주세요. 로그인하지 않아도 남길 수 있습니다.</p>
        <form className="qq-form" style={{ marginTop: 28 }} onSubmit={submit} noValidate>
          <label>질문
            <textarea rows={4} maxLength={300} value={content} onChange={(e) => setContent(e.target.value)} placeholder="예) 우리는 왜 인정받고 싶어 할까요?" />
          </label>
          <label><span>이름 <small>적지 않으면 익명으로 올라갑니다</small></span>
            <input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
          </label>
          {error && <p className="qq-error" role="alert">{error}</p>}
          <div><button type="submit" className="q-editorial-cta" disabled={busy}>{busy ? "올리는 중…" : "질문 올리기"}</button></div>
        </form>
      </div>
    </div>
  );
}
