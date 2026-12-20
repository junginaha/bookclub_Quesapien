"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { isAdminEmail } from "@/lib/admin";
import { useAppStore } from "@/lib/store";
import { deleteLandingQuestionAction } from "@/lib/actions/landing-questions";
import { formatDate } from "@/lib/utils";
import "./questions.css";

export interface QuestionRow { id: string; content: string; author_name: string | null; answers_count: number | null; created_at: string }
export interface ClubQuestion { slug: string; question: string; book: string; when: string }

export default function QuestionsClient({ questions, clubQuestions }: { questions: QuestionRow[]; clubQuestions: ClubQuestion[] }) {
  const router = useRouter();
  const isAdmin = isAdminEmail(useAppStore((s) => s.currentUser)?.email);

  async function remove(id: string) {
    if (!confirm("이 질문을 삭제할까요? 답변도 함께 삭제됩니다.")) return;
    const result = await deleteLandingQuestionAction(id);
    if (result.error) toast.error(result.error);
    else { toast.success("삭제했습니다."); router.refresh(); }
  }

  return (
    <div className="q-editorial-wrap qq">
      <header className="qq-head">
        <div>
          <h1>질문</h1>
          <p className="qq-lead">책을 읽다 생긴 질문을 남기고, 다른 사람의 질문에 답해 보세요.</p>
        </div>
        <Link href="/questions/create" className="q-editorial-cta">질문 남기기</Link>
      </header>

      <section aria-labelledby="qq-people">
        <h2 id="qq-people">함께 묻는 질문</h2>
        {questions.length ? (
          <ul className="qq-list">
            {questions.map((q) => (
              <li key={q.id}>
                <Link href={`/questions/${q.id}`}>
                  <span className="qq-q">{q.content}</span>
                  <span className="qq-meta">{q.author_name || "익명"} · {formatDate(q.created_at)}{q.answers_count ? ` · 답변 ${q.answers_count}` : ""}</span>
                </Link>
                {isAdmin && <div className="qq-admin" style={{ margin: "0 0 14px" }}><button type="button" onClick={() => remove(q.id)}>삭제</button></div>}
              </li>
            ))}
          </ul>
        ) : <p className="qq-empty">아직 남겨진 질문이 없습니다. 첫 질문을 남겨 주세요.</p>}
      </section>

      {clubQuestions.length > 0 && (
        <section aria-labelledby="qq-clubs">
          <h2 id="qq-clubs">다음 북클럽에서 나눌 질문</h2>
          <ul className="qq-list">
            {clubQuestions.map((q) => (
              <li key={q.slug}>
                <Link href={`/bookclub/${q.slug}`}>
                  <span className="qq-q">{q.question}</span>
                  <span className="qq-meta">『{q.book}』 · {q.when}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
