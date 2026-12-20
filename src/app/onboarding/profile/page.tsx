import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth-next";
import ProfileOnboardingClient from "./ProfileOnboardingClient";

export const metadata: Metadata = {
  title: "내 정보",
  description: "북클럽에서 쓸 이름과 연락처를 적어 주세요.",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function ProfileOnboardingPage({ searchParams }: { searchParams: Promise<{ next?: string; nickname?: string }> }) {
  const params = await searchParams;
  const next = safeNext(params.next, "/mypage");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/onboarding/profile?next=${encodeURIComponent(next)}`)}`);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: profile } = await (createServiceClient() as any)
    .from("profiles").select("name, nickname, phone, onboarding_completed_at").eq("id", user.id).maybeSingle()
    .then((r: unknown) => r, () => ({ data: null }));

  return (
    <ProfileOnboardingClient
      defaultNickname={profile?.nickname || profile?.name || params.nickname || ""}
      defaultPhone={profile?.phone ?? ""}
      editing={Boolean(profile?.onboarding_completed_at)}
      next={next}
    />
  );
}
