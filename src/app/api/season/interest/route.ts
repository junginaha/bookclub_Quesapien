import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { hashContact } from "@/lib/bookclub-server";
import { SEASON_SLUGS } from "@/lib/season/season";
import { notifyOwner } from "@/lib/notify";

// 시즌 코너 '관심 있어요' — 이름·연락처만 저장한다. 일시 예약은 받지 않는다.
// 연락처 원문은 응답에 포함하지 않는다.

const TABLE = "season_interests";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^01[016789]\d{7,8}$/;

interface Body {
  season?: string;
  name?: string;
  contactValue?: string;
  privacyConsent?: boolean;
  website?: string; // 허니팟
}

function normalizeContact(raw: string): { value: string; kind: "email" | "phone" } | null {
  const v = raw.trim();
  if (v.includes("@")) {
    return EMAIL_RE.test(v) && v.length <= 254 ? { value: v.toLowerCase(), kind: "email" } : null;
  }
  const digits = v.replace(/\D/g, "");
  return PHONE_RE.test(digits) ? { value: digits, kind: "phone" } : null;
}

export async function POST(request: NextRequest) {
  let body: Body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  if (body.website) return NextResponse.json({ status: "ok" }); // 봇

  const season = body.season ?? "";
  if (!(SEASON_SLUGS as readonly string[]).includes(season)) {
    return NextResponse.json({ error: "시즌을 찾을 수 없어요." }, { status: 404 });
  }
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 40) : "";
  if (!name) return NextResponse.json({ error: "이름을 남겨 주세요." }, { status: 400 });
  const contact = normalizeContact(body.contactValue ?? "");
  if (!contact) return NextResponse.json({ error: "이메일 또는 휴대전화 번호를 확인해 주세요." }, { status: 400 });
  if (body.privacyConsent !== true) {
    return NextResponse.json({ error: "개인정보 수집·이용에 동의해 주세요." }, { status: 400 });
  }

  const contactHash = hashContact(contact.value);
  const db = createServiceClient() as any; // eslint-disable-line @typescript-eslint/no-explicit-any

  try {
    const { data: existing } = await db.from(TABLE).select("id")
      .eq("season_slug", season).eq("contact_hash", contactHash).neq("status", "canceled").maybeSingle();

    if (!existing) {
      const { error } = await db.from(TABLE).insert({
        season_slug: season,
        contact_name: name,
        contact_value: contact.value,
        contact_hash: contactHash,
        privacy_consented_at: new Date().toISOString(),
      });
      if (error && error.code !== "23505") throw error;
      notifyOwner("시즌 코너 관심 신청", [
        `시즌: ${season}`,
        `이름: ${name}`,
        `연락처(${contact.kind === "email" ? "이메일" : "휴대전화"}): ${contact.value}`,
        `접수 시각: ${new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}`,
      ]);
    }

    return NextResponse.json({
      status: "ok",
      alreadyRegistered: !!existing,
      message: existing
        ? "이미 남겨 주셨어요. 모임이 모이면 연락드릴게요."
        : "관심 신청이 접수되었어요. 함께할 분들이 모이면 연락드릴게요.",
    });
  } catch {
    return NextResponse.json({ error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." }, { status: 503 });
  }
}
