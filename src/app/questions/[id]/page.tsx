import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Header from "@/components/common/Header";
import Footer from "@/components/common/Footer";
import { createClient } from "@/lib/supabase/server";
import { buildMetadata } from "@/lib/metadata";
import { breadcrumbSchema } from "@/lib/schema";
import { JsonLd } from "@/components/seo/JsonLd";
import { isSampleQuestion } from "@/lib/samples";
import { LandingQuestionView, type Answer, type Question } from "./LandingQuestionView";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

const load = cache(async (id: string): Promise<{ question: Question; answers: Answer[] } | null> => {
  if (isSampleQuestion(id) || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = (await createClient()) as any;
  const [q, a] = await Promise.all([
    db.from("landing_questions").select("*").eq("id", id).eq("is_approved", true).maybeSingle(),
    db.from("landing_question_answers").select("id, content, author_name, created_at").eq("question_id", id).eq("is_approved", true).order("created_at", { ascending: false }).limit(100),
  ]);
  if (q.error) throw new Error(q.error.message);
  return q.data ? { question: q.data as Question, answers: (a.data ?? []) as Answer[] } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const found = await load(id).catch(() => null);
  if (!found) return { title: "질문", robots: { index: false, follow: true } };
  return buildMetadata({
    title: found.question.content,
    description: `"${found.question.content}" — 질문하는 사람들에서 함께 답해 보세요.`,
    path: `/questions/${id}`,
    type: "article",
    author: found.question.author_name || "익명",
  });
}

export default async function QuestionDetailPage({ params }: Props) {
  const { id } = await params;
  const found = await load(id);
  if (!found) notFound();
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)" }}>
      <JsonLd data={breadcrumbSchema([{ name: "홈", href: "/" }, { name: "질문", href: "/questions" }, { name: found.question.content.slice(0, 40), href: `/questions/${id}` }])} />
      <Header />
      <main style={{ flex: 1 }}><LandingQuestionView question={found.question} answers={found.answers} /></main>
      <Footer />
    </div>
  );
}
