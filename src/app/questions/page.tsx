import type { Metadata } from "next";
import Header from "@/components/common/Header";
import Footer from "@/components/common/Footer";
import QuestionsClient, { type QuestionRow } from "./QuestionsClient";
import { createClient } from "@/lib/supabase/server";
import { questionCollectionSchema, breadcrumbSchema } from "@/lib/schema";
import { buildMetadata } from "@/lib/metadata";
import { JsonLd } from "@/components/seo/JsonLd";
import { isSampleQuestion } from "@/lib/samples";
import { publicSessions } from "@/lib/bookclub/live";
import { formatMonthDay, getStatus, sortByStart } from "@/lib/bookclub/selectors";

export const metadata: Metadata = buildMetadata({
  title: "질문 — 책에서 시작된 질문",
  description: "책을 읽다 생긴 질문을 남기고 다른 사람의 질문에 답하는 곳입니다. 다가오는 북클럽에서 함께 나눌 질문도 미리 볼 수 있습니다.",
  path: "/questions",
  type: "website",
  keywords: ["독서질문", "북클럽질문", "독서토론", "발제질문"],
});

export const dynamic = "force-dynamic";

export default async function QuestionsPage() {
  let questions: QuestionRow[] = [];
  try {
    const supabase = await createClient();
    // 예시 글(samples.ts)을 거른 뒤 보여 주므로 넉넉히 읽는다.
    const { data } = await supabase
      .from("landing_questions")
      .select("id, content, author_name, answers_count, created_at")
      .eq("is_approved", true)
      .order("created_at", { ascending: false })
      .limit(100);
    questions = ((data ?? []) as unknown as QuestionRow[]).filter((q) => !isSampleQuestion(q.id)).slice(0, 50);
  } catch { /* 연결이 안 되면 북클럽 질문만 보여 준다 */ }

  const clubQuestions = (await publicSessions())
    .filter((s) => getStatus(s) !== "past" && s.leadQuestion)
    .sort(sortByStart)
    .map((s) => ({ slug: s.slug, question: s.leadQuestion!, book: s.bookTitle, when: formatMonthDay(s.startsAt) }));

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)" }}>
      {questions.length > 0 && <JsonLd data={questionCollectionSchema(questions.map((q) => ({ content: q.content, author_name: q.author_name || "익명" })))} />}
      <JsonLd data={breadcrumbSchema([{ name: "홈", href: "/" }, { name: "질문", href: "/questions" }])} />
      <Header />
      <main style={{ flex: 1 }}><QuestionsClient questions={questions} clubQuestions={clubQuestions} /></main>
      <Footer />
    </div>
  );
}
