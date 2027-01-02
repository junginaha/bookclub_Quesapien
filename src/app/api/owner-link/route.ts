import { NextResponse } from "next/server";
import { probe } from "@/lib/owner-links";

export const dynamic = "force-dynamic";

// 사이트 사이의 연결이 살아 있는지 본다. 응답 번호만 나가고 내용은 나가지 않는다(200이면 정상).
let last: { at: number; body: Record<string, number> } | null = null;

export async function GET() {
  if (!last || Date.now() - last.at > 60_000) last = { at: Date.now(), body: await probe() };
  return NextResponse.json(last.body, { headers: { "Cache-Control": "no-store" } });
}
