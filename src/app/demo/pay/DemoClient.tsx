"use client";

import BookingSheet from "@/components/bookclub/v3/BookingSheet";
import MyClubsV3 from "@/components/bookclub/v3/MyClubsV3";
import BookClubAdminClient, { type ApplicationRow } from "@/app/admin/bookclub/BookClubAdminClient";
import { BOOKCLUB_SESSIONS, getSession } from "@/lib/bookclub/data";

const H = 3600_000;
const iso = (ms: number) => new Date(ms).toISOString();

export default function DemoClient({ view }: { view: string }) {
  const s = getSession("comfort-crisis")!;
  const viewer = { id: "00000000-0000-0000-0000-000000000000", name: "예시회원", phone: "01000000000", email: "" };
  const now = Date.now();

  if (view === "done" || view === "dup") {
    return (
      <BookingSheet
        session={{ ...s, reserved: 3 }}
        viewer={viewer}
        open
        onClose={() => {}}
        demoDone={{ kind: view === "dup" ? "duplicate" : "pending", holdExpiresAt: iso(now + 24 * H) }}
      />
    );
  }
  if (view === "sheet") {
    return <BookingSheet session={{ ...s, reserved: 3 }} viewer={viewer} open onClose={() => {}} />;
  }
  if (view === "my") {
    return (
      <MyClubsV3
        name="예시회원"
        phone="01000000000"
        sessions={BOOKCLUB_SESSIONS}
        reservations={[{ slug: "comfort-crisis", createdAt: iso(now), kind: "pending", holdExpiresAt: iso(now + 24 * H), paid: false }]}
      />
    );
  }
  if (view === "admin") {
    const base = { club_slug: "comfort-crisis", email: null, note: null, attended_at: null, no_show_at: null, admin_memo: null, refund_amount: null, refunded_at: null, payment_state: null, fee: 20000 };
    const rows: ApplicationRow[] = [
      { ...base, id: "1", name: "예시 가", phone: "01000000001", status: "pending", created_at: iso(now - 2 * H), paid_at: null, hold_expires_at: iso(now + 22 * H), canceled_at: null, cancel_reason: null, refund_state: null },
      { ...base, id: "2", name: "예시 나", phone: "01000000002", status: "confirmed", created_at: iso(now - 30 * H), paid_at: iso(now - 29 * H), payment_state: "4", hold_expires_at: null, canceled_at: null, cancel_reason: null, refund_state: null },
      { ...base, id: "3", name: "예시 다", phone: "01000000003", status: "confirmed", created_at: iso(now - 60 * H), paid_at: null, fee: null, hold_expires_at: null, canceled_at: null, cancel_reason: null, refund_state: null },
      { ...base, id: "4", name: "예시 라", phone: "01000000004", status: "canceled", created_at: iso(now - 80 * H), paid_at: iso(now - 79 * H), payment_state: "4", hold_expires_at: null, canceled_at: iso(now - 1 * H), cancel_reason: "member", refund_state: "needed" },
      { ...base, id: "5", name: "예시 마", phone: "01000000005", status: "canceled", created_at: iso(now - 50 * H), paid_at: null, hold_expires_at: null, canceled_at: iso(now - 26 * H), cancel_reason: "unpaid", refund_state: null },
    ];
    return (
      <BookClubAdminClient
        clubs={BOOKCLUB_SESSIONS.filter((c) => c.slug === "comfort-crisis").map((c) => ({ slug: c.slug, title: c.title, capacity: c.capacity, startsAt: c.startsAt, fee: c.fee }))}
        applications={rows}
        waitlist={[]}
        authFailures={[{ created_at: iso(now - 5 * H), provider: "kakao", stage: "provider", reason: "access_denied" }]}
        loadError={null}
      />
    );
  }
  return null;
}
