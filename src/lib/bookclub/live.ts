// 서버 전용 — 코드에 적힌 모임(data.ts) 위에 관리자 화면에서 고친 값(site_edits, 035)을 얹는다.
// 화면과 서버 동작은 BOOKCLUB_SESSIONS를 직접 읽지 말고 여기를 거친다.
import { unstable_cache } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { DEFAULT_TEXTS, isSiteTextKey, type SiteTexts } from "@/lib/site-texts";
import { BOOKCLUB_SESSIONS } from "./data";
import type { BookClubSession } from "./types";

export const EDITS_TAG = "site-edits";

/** 관리자 화면에서 고칠 수 있는 칸만. 주소(slug)는 신청 기록과 이어져 있어 바꾸지 않는다. */
export interface SessionEdit {
  created?: boolean; // 관리자 화면에서 새로 만든 모임
  hidden?: boolean;
  title?: string;
  bookTitle?: string;
  author?: string;
  isbn?: string;
  startsAt?: string;
  endsAt?: string;
  venueName?: string;
  venueDetail?: string;
  venueAddress?: string;
  venueStation?: string;
  capacity?: number;
  fee?: number;
  registrationClosed?: boolean;
  questions?: string[];
  bookIntro?: string;
  summary?: string;
}

interface EditRow { kind: "session" | "text"; key: string; value: Record<string, unknown> }

const readEdits = unstable_cache(
  async (): Promise<EditRow[]> => {
    const { data, error } = await createServiceClient().from("site_edits").select("kind, key, value");
    if (error) throw new Error(error.message); // 실패는 캐시하지 않는다
    return (data ?? []) as EditRow[];
  },
  ["site-edits-v1"],
  { tags: [EDITS_TAG], revalidate: 300 },
);

async function edits(): Promise<EditRow[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return [];
  try {
    return await readEdits();
  } catch (e) {
    console.error("[site-edits] read failed", e instanceof Error ? e.message : e);
    return [];
  }
}

const BLANK: Omit<BookClubSession, "id" | "slug"> = {
  title: "", bookTitle: "", author: "", startsAt: "", endsAt: "",
  venue: { name: "", detail: "", address: "", lat: Number.NaN, lng: Number.NaN, nearestStation: "" },
  capacity: 8, reserved: 0, fee: 0, leadQuestion: "", summary: "", agendaPreview: [],
};

export function applyEdit(base: BookClubSession, e: SessionEdit): BookClubSession {
  const moved = (e.venueName !== undefined && e.venueName !== base.venue.name) ||
    (e.venueAddress !== undefined && e.venueAddress !== base.venue.address);
  return {
    ...base,
    title: e.title ?? base.title,
    bookTitle: e.bookTitle ?? base.bookTitle,
    author: e.author ?? base.author,
    isbn: e.isbn === undefined ? base.isbn : e.isbn || undefined,
    // 책이 바뀌면 예전 책의 표지·출처를 그대로 두지 않는다
    ...(e.bookTitle !== undefined && e.bookTitle !== base.bookTitle ? { coverUrl: undefined, bookSourceUrl: undefined, bookSourceLabel: undefined } : {}),
    startsAt: e.startsAt ?? base.startsAt,
    endsAt: e.endsAt ?? base.endsAt,
    venue: {
      name: e.venueName ?? base.venue.name,
      detail: e.venueDetail ?? base.venue.detail,
      address: e.venueAddress ?? base.venue.address,
      nearestStation: e.venueStation ?? base.venue.nearestStation,
      // 장소가 바뀌면 예전 좌표로 지도에 핀을 꽂지 않는다
      lat: moved ? Number.NaN : base.venue.lat,
      lng: moved ? Number.NaN : base.venue.lng,
    },
    capacity: e.capacity ?? base.capacity,
    fee: e.fee ?? base.fee,
    feeLabelOverride: e.fee !== undefined && e.fee !== base.fee ? undefined : base.feeLabelOverride,
    registrationClosed: e.registrationClosed ?? base.registrationClosed,
    agendaPreview: e.questions ?? base.agendaPreview,
    leadQuestion: e.questions ? e.questions[0] ?? "" : base.leadQuestion,
    bookIntro: e.bookIntro ?? base.bookIntro,
    summary: e.summary ?? base.summary,
  };
}

export type LiveSession = BookClubSession & { hidden?: boolean; created?: boolean; edited?: boolean };

/** 숨긴 모임까지 전부 — 예약 내역·결제 통보·관리자 화면용. */
export async function allSessions(): Promise<LiveSession[]> {
  const map = new Map((await edits()).filter((r) => r.kind === "session").map((r) => [r.key, r.value as SessionEdit]));
  const out: LiveSession[] = BOOKCLUB_SESSIONS.map((s) => {
    const e = map.get(s.slug);
    return e ? { ...applyEdit(s, e), hidden: e.hidden === true, edited: true } : s;
  });
  for (const [slug, e] of map) {
    if (!e.created || !e.startsAt || !e.endsAt || BOOKCLUB_SESSIONS.some((s) => s.slug === slug)) continue;
    out.push({ ...applyEdit({ ...BLANK, id: slug, slug }, e), hidden: e.hidden === true, created: true });
  }
  return out;
}

/** 사이트에 보이는 모임. */
export async function publicSessions(): Promise<LiveSession[]> {
  return (await allSessions()).filter((s) => !s.hidden);
}

export async function findSession(slug: string): Promise<LiveSession | undefined> {
  return (await allSessions()).find((s) => s.slug === slug);
}

export async function getTexts(): Promise<SiteTexts> {
  const out: SiteTexts = { ...DEFAULT_TEXTS };
  for (const r of await edits()) {
    const text = (r.value as { text?: unknown }).text;
    if (r.kind === "text" && isSiteTextKey(r.key) && typeof text === "string" && text.trim()) out[r.key] = text;
  }
  return out;
}
