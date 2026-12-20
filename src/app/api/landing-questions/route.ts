import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { notifyOwner } from "@/lib/notify";
import { isRateLimited } from "@/lib/rate-limit";
import { isSampleQuestion } from "@/lib/samples";

export async function GET() {
  try {
    const supabase = await createClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any)
      .from("landing_questions")
      .select("*")
      .eq("is_approved", true)
      .order("is_today", { ascending: false })
      .order("likes", { ascending: false })
      .limit(60);

    if (error) throw error;
    return NextResponse.json({ questions: (data ?? []).filter((q: { id: string }) => !isSampleQuestion(q.id)) });
  } catch {
    return NextResponse.json({ questions: [] });
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null) as { content?: unknown; author_name?: unknown } | null;
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  const authorName = (typeof body?.author_name === "string" ? body.author_name.trim() : "").slice(0, 20) || "익명";
  if (content.length < 5) return NextResponse.json({ error: "질문을 다섯 글자 이상 적어 주세요." }, { status: 400 });
  if (content.length > 300) return NextResponse.json({ error: "질문은 300자까지 적을 수 있어요." }, { status: 400 });
  if (await isRateLimited()) return NextResponse.json({ error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." }, { status: 429 });

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any)
      .from("landing_questions")
      .insert({ content, author_name: authorName, author_id: user?.id ?? null, is_approved: true, is_featured: false, is_today: false })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    notifyOwner("새 질문", [content, `이름: ${authorName}`]);
    revalidatePath("/questions");
    return NextResponse.json({ question: data }, { status: 201 });
  } catch (err) {
    console.error("[questions] save failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "질문을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." }, { status: 500 });
  }
}
