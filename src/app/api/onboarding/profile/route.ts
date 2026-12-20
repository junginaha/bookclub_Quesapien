import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { phoneTaken } from "@/lib/phone-owner";

// 내 정보 저장. 로그인한 본인 행만 서버가 대신 고친다 — 전화번호는 예약을 찾는 열쇠라
// 회원이 직접 고치지 못하게 하고(033), 다른 회원이 쓰는 번호인지 여기서 확인한다.
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요합니다. 다시 로그인해 주세요." }, { status: 401 });

  const body = await request.json().catch(() => null) as {
    nickname?: string;
    phone?: string | null;
    phoneConsent?: boolean;
    clearPhone?: boolean;
    region?: { lat: number; lng: number } | null;
  } | null;

  const nickname = body?.nickname?.trim().slice(0, 20);
  if (!body || !nickname) return NextResponse.json({ error: "이름을 적어 주세요." }, { status: 400 });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createServiceClient() as any;
  const update: Record<string, unknown> = { nickname, onboarding_completed_at: new Date().toISOString() };

  const phone = (body.phone ?? "").replace(/\D/g, "");
  if (phone) {
    if (phone.length < 9 || phone.length > 15) return NextResponse.json({ error: "휴대전화 번호를 확인해 주세요." }, { status: 400 });
    if (!body.phoneConsent) return NextResponse.json({ error: "전화번호 수집·이용 동의에 체크해 주세요." }, { status: 400 });
    if (await phoneTaken(db, phone, user.id)) {
      return NextResponse.json({ error: "이미 다른 계정에 등록된 번호입니다. 전에 쓰시던 방법(카카오·구글)으로 로그인해 주세요." }, { status: 409 });
    }
    update.phone = phone;
    update.phone_consented_at = new Date().toISOString();
  } else if (body.clearPhone) {
    update.phone = null;
  }

  if (body.region) {
    update.home_region = `POINT(${body.region.lng} ${body.region.lat})`;
  }

  // 프로필 행이 없는 계정도 있을 수 있어 없으면 만든다.
  const { data: saved, error } = await db.from("profiles").update(update).eq("id", user.id).select("id");
  const failed = error ?? (saved?.length ? null : (await db.from("profiles").insert({ id: user.id, email: user.email ?? "", name: nickname, ...update })).error);
  if (failed) {
    console.error("[onboarding] profile save failed", failed.message);
    return NextResponse.json({ error: "저장하지 못했습니다. 잠시 후 다시 눌러 주세요." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
