import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { reviewAttachmentLimits, reviewDocumentTypes, reviewPhotoTypes, reviewVideoTypes } from "@/lib/archive/attachments";

export async function POST(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site" || !request.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ error: "올바른 업로드 요청이 아닙니다." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const kind: unknown = body?.kind;
  if (kind !== "photo" && kind !== "video" && kind !== "document") {
    return NextResponse.json({ error: "첨부 종류를 확인해 주세요." }, { status: 400 });
  }
  const types: Record<string, string> = kind === "photo" ? reviewPhotoTypes : kind === "video" ? reviewVideoTypes : reviewDocumentTypes;
  if (typeof body.mime !== "string" || !Object.hasOwn(types, body.mime) ||
      !Number.isSafeInteger(body.size) || body.size < 1 || body.size > reviewAttachmentLimits[kind]) {
    return NextResponse.json({ error: "지원되는 파일 형식과 크기를 확인해 주세요." }, { status: 400 });
  }

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "파일은 로그인 후 첨부할 수 있어요." }, { status: 401 });
  }

  const path = `reviews/${user.id}/${crypto.randomUUID()}.${types[body.mime]}`;
  const { data, error } = await createServiceClient().storage.from("reviews").createSignedUploadUrl(path);
  if (error || !data) {
    console.error("Review upload ticket failed:", error?.message);
    return NextResponse.json({ error: "첨부를 준비하지 못했어요. 잠시 후 다시 시도해 주세요." }, { status: 502 });
  }

  return NextResponse.json({ path: data.path, token: data.token }, { headers: { "Cache-Control": "no-store" } });
}
