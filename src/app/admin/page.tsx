import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Header from "@/components/common/Header";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/admin";
import { allSessions, getTexts } from "@/lib/bookclub/live";
import { getReservedCounts } from "@/lib/bookclub/server";
import { INTEREST_THRESHOLD, interestKey, parseRecSlug } from "@/lib/bookclub/interest";
import { parseProposal } from "@/lib/bookclub/proposal";
import { getUpcomingBook } from "@/lib/bookclub/upcoming";
import { isPast } from "@/lib/bookclub/types";
import { isSampleQuestion, withoutSampleReviews } from "@/lib/samples";
import OwnerAdmin, { type OwnerData, type Todo, type Item } from "./OwnerAdmin";

export const metadata: Metadata = { title: "관리자", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  if (!isAdminEmail(user.email)) redirect("/");

  const db = createServiceClient() as any;
  const failed: string[] = [];
  const read = async (label: string, q: PromiseLike<{ data: unknown; error: unknown }>): Promise<Row[]> => {
    try {
      const { data, error } = await q;
      if (error) { failed.push(label); return []; }
      return (data ?? []) as Row[];
    } catch { failed.push(label); return []; }
  };
  try { await db.rpc("release_unpaid_bookclub_holds", { p_club_slug: null }); } catch { /* 표시에는 지장 없다 */ }

  const [apps, waits, members, questions, answers, reviews, journey, loginFails, sessions, texts] = await Promise.all([
    read("예약", db.from("bookclub_applications").select("id, club_slug, name, phone, status, created_at, paid_at, fee, hold_expires_at, canceled_at, refund_state").order("created_at", { ascending: false }).limit(1000)),
    read("대기·관심", db.from("bookclub_waitlist").select("id, club_slug, name, phone, created_at, memo").order("created_at", { ascending: false }).limit(1000)),
    read("회원", db.from("profiles").select("id, name, nickname, email, phone, joined_at, deactivated_at").order("joined_at", { ascending: false }).limit(1000)),
    read("질문", db.from("landing_questions").select("id, content, author_name, is_approved, created_at").order("created_at", { ascending: false }).limit(300)),
    read("답변", db.from("landing_question_answers").select("id, question_id, content, author_name, is_approved, created_at").order("created_at", { ascending: false }).limit(300)),
    read("후기", db.from("archive_reviews").select("id, content, author_name, is_approved, created_at").order("created_at", { ascending: false }).limit(300)),
    read("독서여행", db.from("reading_journey_interests").select("id, kind, contact_name, contact_value, notify_channel, status, created_at").order("created_at", { ascending: false }).limit(500)),
    read("로그인 실패", db.from("auth_failures").select("created_at, provider, reason").gte("created_at", new Date(Date.now() - 7 * 86400_000).toISOString()).limit(200)),
    allSessions(), getTexts(),
  ]);

  const realQuestions = questions.filter((q) => !isSampleQuestion(q.id));
  const realAnswers = answers.filter((a) => !isSampleQuestion(a.question_id));
  const realReviews = withoutSampleReviews(reviews as { author_name?: string | null }[]) as Row[];
  const bySlug = new Map(sessions.map((s) => [s.slug, s]));
  const book = (slug: string | null) => (slug ? bySlug.get(slug)?.bookTitle ?? getUpcomingBook(slug)?.bookTitle ?? parseRecSlug(slug)?.title ?? slug : "새 모임 소식");

  // ── 처리할 일
  const isLive = (slug: string) => { const s = bySlug.get(slug); return Boolean(s && !isPast(s)); };
  const pending = apps.filter((a) => a.status === "pending");
  const refunds = apps.filter((a) => a.refund_state === "needed");
  const unpaid = apps.filter((a) => a.status === "confirmed" && !a.paid_at && isLive(a.club_slug) && (a.fee ?? bySlug.get(a.club_slug)?.fee ?? 0) > 0);
  const hiddenQs = realQuestions.filter((q) => !q.is_approved);
  const groups = new Map<string, { title: string; phones: Set<string> }>();
  for (const w of waits) {
    if (!w.club_slug || parseProposal(w.club_slug) || isLive(w.club_slug)) continue;
    const key = interestKey(w.club_slug) ?? w.club_slug;
    if (!groups.has(key)) groups.set(key, { title: book(w.club_slug), phones: new Set() });
    groups.get(key)!.phones.add(w.phone);
  }
  const gathered = [...groups.values()].filter((g) => g.phones.size >= INTEREST_THRESHOLD);
  const near = [...groups.values()].filter((g) => g.phones.size >= 3 && g.phones.size < INTEREST_THRESHOLD);
  const todos: Todo[] = [
    refunds.length && { text: `환불할 예약 ${refunds.length}건`, href: "/admin/bookclub", strong: true },
    pending.length && { text: `결제를 기다리는 예약 ${pending.length}건`, href: "/admin/bookclub" },
    unpaid.length && { text: `결제 확인이 필요한 확정 예약 ${unpaid.length}건`, href: "/admin/bookclub" },
    ...gathered.map((g) => ({ text: `『${g.title}』 ${g.phones.size}명이 모였습니다. 날짜를 잡아 주세요`, href: "/admin/bookclub", strong: true })),
    hiddenQs.length && { text: `공개를 기다리는 질문 ${hiddenQs.length}개`, tab: "posts" as const },
    loginFails.length && { text: `최근 7일 로그인 실패 ${loginFails.length}번`, href: "/admin/bookclub" },
    ...near.map((g) => ({ text: `『${g.title}』 ${g.phones.size}명이 관심 등록`, href: "/admin/bookclub" })),
  ].filter(Boolean) as Todo[];

  // ── 최근 소식
  const items: Item[] = [
    ...apps.map((a) => ({ at: a.created_at, what: "예약", who: a.name, about: book(a.club_slug) })),
    ...apps.filter((a) => a.canceled_at).map((a) => ({ at: a.canceled_at, what: "취소", who: a.name, about: book(a.club_slug) })),
    ...apps.filter((a) => a.paid_at).map((a) => ({ at: a.paid_at, what: "결제", who: a.name, about: book(a.club_slug) })),
    ...waits.map((w) => {
      const p = w.club_slug ? parseProposal(w.club_slug) : null;
      return { at: w.created_at, what: p?.kind === "host" ? "파트너 지원" : p?.kind === "open" ? "개설 신청" : w.club_slug && isLive(w.club_slug) ? "대기" : "관심 등록", who: w.name, about: p ? (p.kind === "open" ? p.title : "") : book(w.club_slug) };
    }),
    ...journey.map((j) => ({ at: j.created_at, what: "독서여행", who: j.contact_name || "이름 없음", about: j.kind === "quiet" ? "조용히 읽는 모임" : "참여 의향" })),
    ...members.map((m) => ({ at: m.joined_at, what: "가입", who: m.nickname || m.name || "이름 없음", about: "" })),
    ...realQuestions.map((q) => ({ at: q.created_at, what: "질문", who: q.author_name || "익명", about: q.content })),
    ...realAnswers.map((q) => ({ at: q.created_at, what: "답변", who: q.author_name || "익명", about: q.content })),
    ...realReviews.map((q) => ({ at: q.created_at, what: "후기", who: q.author_name || "익명", about: q.content })),
  ].filter((x) => x.at).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const week = Date.now() - 7 * 86400_000;
  const count7 = (rows: Row[], k = "created_at") => rows.filter((r) => r[k] && Date.parse(r[k]) >= week).length;

  const reserved = await getReservedCounts(sessions.map((s) => s.slug));
  const has = (...k: string[]) => k.every((x) => Boolean(process.env[x]?.trim()));
  const data: OwnerData = {
    email: user.email!,
    failed,
    todos,
    numbers: [
      { label: "새 예약", value: count7(apps), total: apps.length },
      { label: "대기·관심", value: count7(waits), total: waits.length },
      { label: "새 회원", value: count7(members, "joined_at"), total: members.filter((m) => !m.deactivated_at).length },
      { label: "독서여행", value: count7(journey), total: journey.filter((j) => j.status !== "canceled").length },
    ],
    items: items.slice(0, 40).map((i) => ({ ...i, about: String(i.about ?? "").slice(0, 80) })),
    links: [
      { name: "참여비 결제 자동 확인", on: has("PAYAPP_USERID", "PAYAPP_LINKKEY", "PAYAPP_LINKVAL", "PAYAPP_PAY_KEY"), off: "페이앱 연동 값 4개가 비어 있어, 결제는 신청·결제 화면에서 직접 확인합니다" },
      { name: "새 신청 메일 알림", on: has("RESEND_API_KEY"), off: "메일 발송 키가 비어 있어, 새 소식은 이 화면에서 확인합니다" },
    ],
    sessions: sessions.map((s) => ({
      slug: s.slug, title: s.title, bookTitle: s.bookTitle, author: s.author, isbn: s.isbn ?? "", startsAt: s.startsAt, endsAt: s.endsAt,
      venueName: s.venue.name, venueDetail: s.venue.detail, venueAddress: s.venue.address, venueStation: s.venue.nearestStation,
      capacity: s.capacity, fee: s.fee, registrationClosed: s.registrationClosed === true,
      questions: s.agendaPreview.length ? s.agendaPreview : s.leadQuestion ? [s.leadQuestion] : [], bookIntro: s.bookIntro ?? "", summary: s.summary,
      hidden: s.hidden === true, past: isPast(s), reserved: reserved[s.slug] ?? 0,
    })),
    texts,
    posts: [
      ...realQuestions.map((q) => ({ kind: "question" as const, id: q.id, content: q.content, author: q.author_name || "익명", visible: q.is_approved === true, at: q.created_at })),
      ...realAnswers.map((q) => ({ kind: "answer" as const, id: q.id, content: q.content, author: q.author_name || "익명", visible: q.is_approved === true, at: q.created_at })),
      ...realReviews.map((q) => ({ kind: "review" as const, id: q.id, content: q.content ?? "", author: q.author_name || "익명", visible: q.is_approved === true, at: q.created_at })),
    ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)),
    members: members.map((m) => ({ id: m.id, name: m.nickname || m.name || "", email: m.email ?? "", phone: m.phone ?? "", at: m.joined_at, left: Boolean(m.deactivated_at), bookings: apps.filter((a) => m.phone && a.phone.replace(/\D/g, "") === m.phone.replace(/\D/g, "") && a.status !== "canceled").length })),
    journey: journey.map((j) => ({ id: j.id, kind: j.kind, name: j.contact_name || "이름 없음", contact: j.contact_value, channel: j.notify_channel, status: j.status, at: j.created_at })),
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <Header signedIn />
      <OwnerAdmin data={data} />
    </div>
  );
}
