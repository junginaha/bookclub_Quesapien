import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { ONEDAYBOOKS_PROJECT, isFromProject } from "@/lib/vercel-identity";

export const dynamic = "force-dynamic";

/** 원데이북스가 새 신청·문의가 들어왔다고 알린다. 종류와 접수번호만 받고 이름·연락처는 받지 않는다. */
export async function POST(request: Request) {
  if (!(await isFromProject(request, ONEDAYBOOKS_PROJECT))) return new NextResponse(null, { status: 404 });
  const b = (await request.json().catch(() => null)) as { kind?: string; ref?: string } | null;
  if (b?.kind === "ping") return NextResponse.json({ ok: true });
  if (!b || !["inquiry", "application"].includes(b.kind ?? "") || !/^[0-9a-f-]{36}$/i.test(b.ref ?? "")) return NextResponse.json({ ok: false }, { status: 400 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (createServiceClient() as any).from("site_events").upsert({ site: "onedaybooks", ref: b.ref, kind: b.kind }, { onConflict: "site,ref", ignoreDuplicates: true });
  if (error) { console.error("[site-events]", error.message); return NextResponse.json({ ok: false }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
