import { redirect } from "next/navigation";
import Header from "@/components/common/Header";
import Footer from "@/components/common/Footer";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/admin";
import { BOOKCLUB_SESSIONS } from "@/lib/bookclub/data";
import BookClubAdminClient, { type ApplicationRow, type AuthFailureRow, type WaitlistRow } from "./BookClubAdminClient";

export const dynamic = "force-dynamic";

export default async function BookClubAdminPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!isAdminEmail(user.email)) redirect("/");

  let applications: ApplicationRow[] = [];
  let waitlist: WaitlistRow[] = [];
  let authFailures: AuthFailureRow[] = [];
  let loadError: string | null = null;

  try {
    const db = createServiceClient();
    // 기한이 지난 결제 대기를 먼저 정리한다(034). 없는 DB에서는 조용히 넘어간다.
    await db.rpc("release_unpaid_bookclub_holds", { p_club_slug: null });
    const BASE = "id, club_slug, name, phone, email, note, status, created_at";
    // 026(결제 기록 칸)이 아직 적용되지 않은 DB에서는 paid_at·payment_state가 없어
    // 조회가 통째로 실패한다 — 그러면 관리자 화면이 빈 화면이 된다.
    // 결제 열 없이 한 번 더 시도해서, 적어도 신청 목록은 늘 보이게 한다.
    // 027(출석 기록)까지 있는 DB가 가장 넓고, 없으면 한 단계씩 좁혀 간다.
    // 중요한 건 **어느 경우에도 신청 목록 자체는 보인다**는 것이다.
    let appData: unknown[] | null = null;
    let appErr: unknown = null;
    {
      const SELECTS = [
        `${BASE}, paid_at, payment_state, attended_at, no_show_at, fee, hold_expires_at, canceled_at, cancel_reason, refund_state, refund_amount, refunded_at, admin_memo`,
        `${BASE}, paid_at, payment_state, attended_at, no_show_at`,
        `${BASE}, paid_at, payment_state`,
        BASE,
      ];
      for (const sel of SELECTS) {
        const r = await db.from("bookclub_applications").select(sel).order("created_at", { ascending: false });
        if (!r.error) { appData = r.data; appErr = null; break; }
        appErr = r.error;
      }
    }
    const { data: waitData, error: waitErr } = await db
      .from("bookclub_waitlist")
      .select("*")
      .order("created_at", { ascending: false });
    if (appErr || waitErr) throw appErr ?? waitErr;
    applications = (appData ?? []) as ApplicationRow[];
    waitlist = (waitData ?? []) as WaitlistRow[];
    // 로그인 실패 기록(034) — 최근 14일. 표가 없으면 빈 목록.
    const since = new Date(Date.now() - 14 * 86400_000).toISOString();
    const fails = await db
      .from("auth_failures")
      .select("created_at, provider, stage, reason")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(50);
    if (!fails.error) authFailures = (fails.data ?? []) as AuthFailureRow[];
  } catch {
    loadError = "신청·대기자 목록을 불러오지 못했습니다. Supabase 연결을 확인해 주세요.";
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <Header />
      <BookClubAdminClient
        clubs={BOOKCLUB_SESSIONS.map((c) => ({ slug: c.slug, title: c.title, capacity: c.capacity, startsAt: c.startsAt, fee: c.fee ?? 0 }))}
        applications={applications}
        waitlist={waitlist}
        authFailures={authFailures}
        loadError={loadError}
      />
      <Footer />
    </div>
  );
}
