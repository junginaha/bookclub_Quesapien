import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isRateLimited } from "@/lib/rate-limit";
import { isSampleQuestion } from "@/lib/samples";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const supabase = await createClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase as any)
      .from("landing_question_answers")
      .select("id, content, author_name, likes, created_at")
      .eq("question_id", id)
      .eq("is_approved", true)
      .order("likes", { ascending: false })
      .limit(20);
    return NextResponse.json({ answers: data ?? [] });
  } catch {
    return NextResponse.json({ answers: [] });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (isSampleQuestion(id)) return NextResponse.json({ error: "질문을 찾을 수 없습니다." }, { status: 404 });

  const body = await req.json().catch(() => null) as { content?: unknown; author_name?: unknown } | null;
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  const authorName = (typeof body?.author_name === "string" ? body.author_name.trim() : "").slice(0, 20) || "익명";
  if (content.length < 2) return NextResponse.json({ error: "답변을 두 글자 이상 적어 주세요." }, { status: 400 });
  if (content.length > 2000) return NextResponse.json({ error: "답변은 2,000자까지 적을 수 있어요." }, { status: 400 });
  if (await isRateLimited()) return NextResponse.json({ error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." }, { status: 429 });

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any)
      .from("landing_question_answers")
      .insert({ question_id: id, content, author_name: authorName, author_id: user?.id ?? null, is_approved: true })
      .select("id, content, author_name, created_at")
      .single();
    if (error) throw new Error(error.message);
    // 답변 수는 DB 트리거(003의 on_answer_insert)가 올린다. 여기서 한 번 더 올리던 코드가
    // 저장이 끝난 뒤 오류를 내서, 성공한 답변에 실패 안내가 떴다(2026-12-21).
    revalidatePath(`/questions/${id}`);
    revalidatePath("/questions");
    return NextResponse.json({ answer: data }, { status: 201 });
  } catch (err) {
    console.error("[questions] answer save failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "답변을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." }, { status: 500 });
  }
}
