"use server";

// 관리자 화면(/admin)의 모든 수정. 동작마다 로그인한 이메일을 서버에서 다시 확인한다.

import { revalidatePath, revalidateTag } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/admin";
import { BOOKCLUB_SESSIONS } from "@/lib/bookclub/data";
import { EDITS_TAG, type SessionEdit } from "@/lib/bookclub/live";
import { SITE_TEXTS, isSiteTextKey } from "@/lib/site-texts";
import { OWNED_SITES } from "@/lib/sites";
import { phoneTaken } from "@/lib/phone-owner";
import { changeJinju, readJinju, readKeywordtrip, readOnedaybooks, removeSubscriber, settleJinjuReport, type JinjuReport, type SitesReport } from "@/lib/owner-links";

export type OwnerResult = { ok: true; slug?: string } | { ok: false; error: string };

const FAIL: OwnerResult = { ok: false, error: "저장하지 못했습니다. 다시 눌러 주세요" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function owner(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user && isAdminEmail(user.email) ? user.email! : null;
}
const DENIED: OwnerResult = { ok: false, error: "관리자 계정으로 다시 로그인해 주세요" };

/** 고친 내용이 모든 화면에 바로 보이게 한다. */
function publish() {
  revalidateTag(EDITS_TAG);
  revalidatePath("/", "layout");
}

const clean = (v: unknown, max: number) => String(v ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);
const LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export interface SessionForm {
  slug: string | null; // null이면 새 모임
  bookTitle: string; author: string; isbn: string; title: string;
  starts: string; ends: string; // 한국 시간 "YYYY-MM-DDTHH:mm"
  venueName: string; venueDetail: string; venueAddress: string; venueStation: string;
  capacity: number; fee: number; registrationClosed: boolean;
  questions: string; bookIntro: string; summary: string;
}

export async function saveSession(f: SessionForm): Promise<OwnerResult> {
  const email = await owner();
  if (!email) return DENIED;
  const bookTitle = clean(f.bookTitle, 120);
  const venueName = clean(f.venueName, 80);
  if (!bookTitle) return { ok: false, error: "책 제목을 적어 주세요" };
  if (!venueName) return { ok: false, error: "장소를 적어 주세요" };
  if (!LOCAL.test(f.starts) || !LOCAL.test(f.ends)) return { ok: false, error: "시작과 끝 시간을 골라 주세요" };
  const startsAt = `${f.starts}:00+09:00`, endsAt = `${f.ends}:00+09:00`;
  if (!(Date.parse(endsAt) > Date.parse(startsAt))) return { ok: false, error: "끝나는 시간이 시작보다 늦어야 합니다" };
  const capacity = Math.round(Number(f.capacity)), fee = Math.round(Number(f.fee));
  if (!(capacity >= 1 && capacity <= 500)) return { ok: false, error: "정원은 1명부터 500명까지 적을 수 있습니다" };
  if (!(fee >= 0 && fee <= 1_000_000)) return { ok: false, error: "참여비를 확인해 주세요" };
  const isbn = clean(f.isbn, 20).replace(/\D/g, "");
  if (isbn && isbn.length !== 13) return { ok: false, error: "ISBN은 숫자 13자리입니다" };

  const value: SessionEdit = {
    bookTitle, author: clean(f.author, 80), isbn, title: clean(f.title, 120) || `『${bookTitle}』 북토크`,
    startsAt, endsAt, venueName, venueDetail: clean(f.venueDetail, 120), venueAddress: clean(f.venueAddress, 160), venueStation: clean(f.venueStation, 80),
    capacity, fee, registrationClosed: f.registrationClosed === true,
    questions: clean(f.questions, 2000).split("\n").map((q) => q.trim()).filter(Boolean).slice(0, 10),
    bookIntro: clean(f.bookIntro, 4000), summary: clean(f.summary, 2000),
  };

  const db = createServiceClient();
  let slug = f.slug;
  if (!slug) {
    slug = `meet-${f.starts.slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 6)}`;
    value.created = true;
  } else {
    const base = BOOKCLUB_SESSIONS.find((s) => s.slug === slug);
    const { data: row, error } = await db.from("site_edits").select("value").eq("kind", "session").eq("key", slug).maybeSingle();
    if (error) return FAIL;
    const prev = (row?.value ?? {}) as SessionEdit;
    if (!base && !prev.created) return { ok: false, error: "모임을 찾지 못했습니다" };
    if (prev.created) value.created = true;
    if (prev.hidden) value.hidden = true;
    if (base) {
      // 바꾸지 않은 칸은 담지 않는다 — 나중에 코드의 값을 고쳐도 그대로 따라가게.
      const same: [keyof SessionEdit, unknown][] = [
        ["title", base.title], ["bookTitle", base.bookTitle], ["author", base.author], ["isbn", base.isbn ?? ""],
        ["venueName", base.venue.name], ["venueDetail", base.venue.detail], ["venueAddress", base.venue.address], ["venueStation", base.venue.nearestStation],
        ["capacity", base.capacity], ["fee", base.fee], ["registrationClosed", base.registrationClosed === true],
        ["bookIntro", (base.bookIntro ?? "").trim()], ["summary", base.summary.trim()],
      ];
      for (const [k, v] of same) if (value[k] === v) delete value[k];
      if (Date.parse(startsAt) === Date.parse(base.startsAt)) delete value.startsAt;
      if (Date.parse(endsAt) === Date.parse(base.endsAt)) delete value.endsAt;
      if (JSON.stringify(value.questions) === JSON.stringify(base.agendaPreview)) delete value.questions;
      if (Object.keys(value).length === 0) {
        const { error: delErr } = await db.from("site_edits").delete().eq("kind", "session").eq("key", slug);
        if (delErr) return FAIL;
        publish();
        return { ok: true, slug };
      }
    }
  }
  const { error } = await db.from("site_edits").upsert({ kind: "session", key: slug, value, updated_by: email, updated_at: new Date().toISOString() });
  if (error) { console.error("[owner] saveSession", error.message); return FAIL; }
  publish();
  return { ok: true, slug };
}

/** 사이트에서 숨기거나 다시 보이게 한다. 신청 기록은 그대로 남는다. */
export async function setSessionHidden(slug: string, hidden: boolean): Promise<OwnerResult> {
  const email = await owner();
  if (!email) return DENIED;
  const db = createServiceClient();
  const { data: row, error: readErr } = await db.from("site_edits").select("value").eq("kind", "session").eq("key", slug).maybeSingle();
  if (readErr) return FAIL;
  const value = { ...((row?.value ?? {}) as SessionEdit) };
  if (!value.created && !BOOKCLUB_SESSIONS.some((s) => s.slug === slug)) return { ok: false, error: "모임을 찾지 못했습니다" };
  if (hidden) value.hidden = true; else delete value.hidden;
  const q = Object.keys(value).length === 0
    ? db.from("site_edits").delete().eq("kind", "session").eq("key", slug)
    : db.from("site_edits").upsert({ kind: "session", key: slug, value, updated_by: email, updated_at: new Date().toISOString() });
  const { error } = await q;
  if (error) return FAIL;
  publish();
  return { ok: true };
}

export async function saveText(key: string, text: string): Promise<OwnerResult> {
  const email = await owner();
  if (!email) return DENIED;
  if (!isSiteTextKey(key)) return { ok: false, error: "고칠 수 있는 문구가 아닙니다" };
  const def = SITE_TEXTS[key];
  const value = String(text ?? "").replace(/\r\n/g, "\n").trim();
  if (value.length > def.max) return { ok: false, error: `${def.max}자까지 적을 수 있습니다` };
  const db = createServiceClient();
  const { error } = !value || value === def.fallback
    ? await db.from("site_edits").delete().eq("kind", "text").eq("key", key)
    : await db.from("site_edits").upsert({ kind: "text", key, value: { text: value }, updated_by: email, updated_at: new Date().toISOString() });
  if (error) return FAIL;
  publish();
  return { ok: true };
}

const POSTS = {
  question: { table: "landing_questions", path: "/questions" },
  answer: { table: "landing_question_answers", path: "/questions" },
  review: { table: "archive_reviews", path: "/archive" },
} as const;
export type PostKind = keyof typeof POSTS;

export async function editPost(kind: PostKind, id: string, patch: { content?: string; visible?: boolean }): Promise<OwnerResult> {
  if (!(await owner())) return DENIED;
  const t = POSTS[kind];
  if (!t || !UUID.test(id)) return FAIL;
  const row: Record<string, unknown> = {};
  if (patch.content !== undefined) {
    const content = clean(patch.content, 4000);
    if (!content) return { ok: false, error: "내용을 적어 주세요" };
    row.content = content;
  }
  if (patch.visible !== undefined) row.is_approved = patch.visible === true;
  const { data, error } = await createServiceClient().from(t.table).update(row).eq("id", id).select("id");
  if (error || !data?.length) return FAIL;
  revalidatePath(t.path, "layout");
  return { ok: true };
}

export async function deletePost(kind: PostKind, id: string): Promise<OwnerResult> {
  if (!(await owner())) return DENIED;
  const t = POSTS[kind];
  if (!t || !UUID.test(id)) return FAIL;
  const db = createServiceClient();
  if (kind === "question") {
    await db.from("landing_question_answers").delete().eq("question_id", id);
    await db.from("landing_question_reactions").delete().eq("question_id", id);
  }
  if (kind === "review") await db.from("archive_review_likes").delete().eq("review_id", id);
  const { data, error } = await db.from(t.table).delete().eq("id", id).select("id");
  if (error || !data?.length) return { ok: false, error: "지우지 못했습니다. 다시 눌러 주세요" };
  revalidatePath(t.path, "layout");
  return { ok: true };
}

export async function saveMember(id: string, name: string, phone: string): Promise<OwnerResult> {
  if (!(await owner())) return DENIED;
  if (!UUID.test(id)) return FAIL;
  const n = clean(name, 40), digits = String(phone ?? "").replace(/\D/g, "");
  if (!n) return { ok: false, error: "이름을 적어 주세요" };
  if (digits && !/^01\d{8,9}$/.test(digits)) return { ok: false, error: "휴대전화 번호를 확인해 주세요" };
  const db = createServiceClient();
  if (digits && (await phoneTaken(db, digits, id))) return { ok: false, error: "다른 회원이 쓰고 있는 번호입니다" };
  const { data, error } = await db.from("profiles").update({ nickname: n, phone: digits || null }).eq("id", id).select("id");
  if (error || !data?.length) return FAIL;
  return { ok: true };
}

const JOURNEY_STATUS = ["interested", "applied", "confirmed", "canceled"];
export async function setJourneyStatus(id: string, status: string): Promise<OwnerResult> {
  if (!(await owner())) return DENIED;
  if (!UUID.test(id) || !JOURNEY_STATUS.includes(status)) return FAIL;
  const { data, error } = await createServiceClient().from("reading_journey_interests")
    .update({ status, updated_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error || !data?.length) return FAIL;
  return { ok: true };
}

/** 내 사이트가 지금 열리는지 직접 열어 본다. 주소는 코드에 정해 둔 것만. */
export async function checkSites(): Promise<Record<string, { up: boolean; code: number; ms: number }>> {
  if (!(await owner())) return {};
  const out = await Promise.all(OWNED_SITES.map(async (s) => {
    const t = Date.now();
    try {
      const r = await fetch(s.url, { cache: "no-store", signal: AbortSignal.timeout(8000), headers: { "user-agent": "Qsapiens-owner-check" } });
      return [s.id, { up: r.ok, code: r.status, ms: Date.now() - t }] as const;
    } catch {
      return [s.id, { up: false, code: 0, ms: Date.now() - t }] as const;
    }
  }));
  return Object.fromEntries(out);
}

/* ── 다른 사이트 ─────────────────────────────────────── */
export async function readSites(): Promise<SitesReport | null> {
  if (!(await owner())) return null;
  const [keywordtrip, jinju, onedaybooks] = await Promise.all([readKeywordtrip(), readJinju(), readOnedaybooks()]);
  return { keywordtrip, jinju, onedaybooks };
}

export async function findJinju(q: string): Promise<JinjuReport | null> {
  return (await owner()) ? readJinju(clean(q, 80)) : null;
}

/** 다른 사이트가 돌려준 안내 문구가 있으면 그대로 보여 준다. */
async function relay(ask: () => Promise<{ ok: boolean; data: unknown }>): Promise<OwnerResult> {
  if (!(await owner())) return DENIED;
  try {
    const r = await ask();
    if (r.ok) return { ok: true };
    const error = (r.data as { error?: unknown } | null)?.error;
    return typeof error === "string" && /[가-힣]/.test(error) ? { ok: false, error } : FAIL;
  } catch { return FAIL; }
}

export type JinjuAction = "approve" | "reject" | "hide" | "restore";
export async function setJinjuPost(id: string, action: JinjuAction): Promise<OwnerResult> {
  if (!["approve", "reject", "hide", "restore"].includes(action)) return FAIL;
  return relay(() => changeJinju({ entity: "post", id, action }));
}
export async function editJinjuPost(p: { id: string; title: string; content: string; category: string; visibility: string }): Promise<OwnerResult> {
  return relay(() => changeJinju({ entity: "post", action: "update", id: p.id, title: p.title, content: p.content, category: p.category, visibility: p.visibility }));
}
export async function setJinjuComment(postId: string, id: string, action: "hide" | "restore"): Promise<OwnerResult> {
  if (!["hide", "restore"].includes(action)) return FAIL;
  return relay(() => changeJinju({ entity: "comment", postId, id, action }));
}
export async function closeJinjuReport(receipt: string, action: "keep" | "hide"): Promise<OwnerResult> {
  if (!["keep", "hide"].includes(action)) return FAIL;
  return relay(() => settleJinjuReport(receipt, action));
}
export async function deleteSubscriber(id: string): Promise<OwnerResult> {
  if (!UUID.test(id)) return FAIL;
  return relay(() => removeSubscriber(id));
}
export async function checkOneday(ref: string): Promise<OwnerResult> {
  if (!(await owner())) return DENIED;
  if (!UUID.test(ref)) return FAIL;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (createServiceClient() as any).from("site_events").update({ checked_at: new Date().toISOString() }).eq("site", "onedaybooks").eq("ref", ref);
  return error ? FAIL : { ok: true };
}
