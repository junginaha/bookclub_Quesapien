"use server";

// 나의 독서 기록 — 본인 것만 읽고 쓴다(032의 RLS). 테이블이 아직 없거나 미로그인이면
// ready:false를 돌려주고, 화면은 이 기기에 저장하는 방식으로 계속 동작한다.
import { createClient } from "@/lib/supabase/server";
import { cleanRecord, type ReadingRecord } from "@/lib/reading";

type Listed = { ready: true; records: ReadingRecord[] } | { ready: false };

async function session() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = (await createClient()) as any;
  const { data: { user } } = await db.auth.getUser();
  return user ? { db, userId: user.id as string } : null;
}

export async function listReading(): Promise<Listed> {
  try {
    const s = await session();
    if (!s) return { ready: false };
    const { data, error } = await s.db
      .from("reading_records")
      .select("id, title, author, status, read_on, note, updated_at")
      .eq("user_id", s.userId)
      .order("updated_at", { ascending: false })
      .limit(1000);
    if (error) return { ready: false };
    return {
      ready: true,
      records: (data ?? []).map((r: Record<string, string | null>) => ({
        id: r.id!, title: r.title!, author: r.author ?? "", status: r.status as ReadingRecord["status"],
        readOn: r.read_on ?? "", note: r.note ?? "", updatedAt: r.updated_at!,
      })),
    };
  } catch {
    return { ready: false };
  }
}

export async function saveReading(input: ReadingRecord[]): Promise<{ ok: boolean }> {
  try {
    const s = await session();
    if (!s) return { ok: false };
    const rows = input.slice(0, 1000).map(cleanRecord).filter((r): r is ReadingRecord => r !== null);
    if (!rows.length) return { ok: false };
    const { error } = await s.db.from("reading_records").upsert(
      rows.map((r) => ({
        id: r.id, user_id: s.userId, title: r.title, author: r.author || null, status: r.status,
        read_on: r.readOn || null, note: r.note || null, updated_at: r.updatedAt,
      })),
    );
    return { ok: !error };
  } catch {
    return { ok: false };
  }
}

export async function deleteReading(id: string): Promise<{ ok: boolean }> {
  try {
    const s = await session();
    if (!s) return { ok: false };
    const { error } = await s.db.from("reading_records").delete().eq("id", id).eq("user_id", s.userId);
    return { ok: !error };
  } catch {
    return { ok: false };
  }
}
