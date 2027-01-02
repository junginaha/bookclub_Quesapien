// 관리자 화면이 키워드트립·진주·원데이북스의 현황을 읽고 고치는 통로. 서버에서만 쓴다.
// 신원 확인은 Vercel이 이 배포에 발급한 서명을 그대로 보여 주는 방식이다(vercel-identity.ts와 같은 규칙).
// 받아 온 이름·연락처는 화면에 보여 주기만 하고 이 사이트에 저장하지 않는다.
import { headers } from "next/headers";
import { createServiceClient } from "@/lib/supabase/server";

const TEST = process.env.NODE_ENV === "development" ? process.env.OWNER_LINK_TEST : undefined;
const KEYWORDTRIP = TEST ? `${TEST}/kt` : "https://keywordtrip.com";
const JINJU = TEST ? `${TEST}/jinju` : "https://xn--o55b9n.kr";

export interface KtReport {
  subscribers: { id: string; name: string; contact: string; type: string; marketing: boolean; at: string; dests: string[]; notes: string[] }[];
  clicks: number; signups: number; partner: { flights: number; stay: number; activity: number };
  top: { name: string; clicks: number }[]; searches: [string, number][]; missing: [string, number][];
}
export interface JinjuPost {
  id: string; title: string; content: string; category: string; visibility: string; status: string; issues: string[]; explanation: string; at: string;
  comments: { id: string; body: string; name: string; status: string; at: string }[];
}
export interface JinjuReport {
  summary: { total: number; pending: number; approved: number; hidden: number; comments: number };
  posts: JinjuPost[];
  reports: { receipt: string; postId: string; title: string; reason: string; detail: string; status: string; at: string }[];
}
export interface OnedayReport { events: { ref: string; kind: "inquiry" | "application"; at: string; checked: boolean }[] }
export interface SitesReport { keywordtrip: KtReport | null; jinju: JinjuReport | null; onedaybooks: OnedayReport | null }

export async function identity(): Promise<string> {
  return (await headers()).get("x-vercel-oidc-token") ?? process.env.VERCEL_OIDC_TOKEN ?? (TEST ? "test" : "");
}

async function ask(base: string, path: string, body?: { method: "POST" | "PATCH"; json: unknown }, agent = "Qsapiens-owner") {
  const r = await fetch(base + path, {
    method: body?.method ?? "GET", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20_000),
    headers: { authorization: `Bearer ${await identity()}`, origin: base, "user-agent": agent, ...(body && { "content-type": "application/json" }) },
    body: body && JSON.stringify(body.json),
  });
  const data = await r.json().catch(() => null);
  return { ok: r.ok, status: r.status, data };
}

async function cityNames(): Promise<Map<string, string>> {
  try {
    const r = await fetch(`${KEYWORDTRIP}/assets/data.js`, { next: { revalidate: 86_400 } });
    const m = new Map<string, string>();
    for (const x of (await r.text()).matchAll(/"id":"([a-z0-9-]+)"[^{}]*?"city":"([^"]+)"/g)) if (!m.has(x[1])) m.set(x[1], x[2]);
    return m;
  } catch { return new Map(); }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function readKeywordtrip(): Promise<KtReport | null> {
  try {
    const [r, names] = await Promise.all([ask(KEYWORDTRIP, "/api/owner"), cityNames()]);
    if (!r.ok || !r.data) { console.error("[owner-links] keywordtrip", r.status); return null; }
    const d = r.data as any, city = (id: string) => names.get(id) ?? id;
    return {
      subscribers: d.subscribers.map((s: any) => ({ ...s, dests: s.dests.map(city) })),
      clicks: d.stats?.totals.clicks ?? 0, signups: d.stats?.totals.signups ?? 0,
      partner: d.partner ?? { flights: 0, stay: 0, activity: 0 },
      top: (d.stats?.top ?? []).filter((t: any) => t.clicks > 0).map((t: any) => ({ name: city(t.destination), clicks: t.clicks })),
      searches: d.search?.top ?? [], missing: d.search?.missing ?? [],
    };
  } catch (e) { console.error("[owner-links] keywordtrip", String(e)); return null; }
}
export const removeSubscriber = (id: string) => ask(KEYWORDTRIP, "/api/owner", { method: "POST", json: { action: "delete", id } });

const SHOWN = 40;
/** q가 있으면 제목·본문에서 찾고, 없으면 검토할 글 전부와 최근 글을 보여 준다. */
export async function readJinju(q = ""): Promise<JinjuReport | null> {
  try {
    const [c, f] = await Promise.all([ask(JINJU, "/api/admin/content"), ask(JINJU, "/api/admin/feedback")]);
    if (!c.ok || !f.ok) { console.error("[owner-links] jinju", c.status, f.status); return null; }
    const all = (c.data as any).content as any[], n = q.trim().toLowerCase();
    const found = n ? all.filter((p) => `${p.title} ${p.content}`.toLowerCase().includes(n)).slice(0, SHOWN)
      : [...all.filter((p) => p.status === "pending"), ...all.filter((p) => p.status !== "pending").slice(0, SHOWN)];
    const s = (c.data as any).summary;
    return {
      summary: { total: s.total, pending: s.pending, approved: s.approved, hidden: s.hidden, comments: s.comments },
      posts: found.map((p) => ({
        id: p.id, title: p.title, content: p.content, category: p.category, visibility: p.visibility, status: p.status, issues: p.issues, explanation: p.explanation, at: p.createdAt,
        comments: p.comments.filter((x: any) => !x.scheduled).map((x: any) => ({ id: x.id, body: x.body, name: x.displayName, status: x.status, at: x.createdAt })),
      })),
      reports: (f.data as any).reports.map((x: any) => ({ receipt: x.receipt, postId: x.postId, title: x.postTitle, reason: x.reason, detail: x.detail, status: x.status, at: x.createdAt })),
    };
  } catch (e) { console.error("[owner-links] jinju", String(e)); return null; }
}
export const changeJinju = (json: Record<string, unknown>) => ask(JINJU, "/api/admin/content", { method: "PATCH", json });
export const settleJinjuReport = (receipt: string, action: "keep" | "hide") => ask(JINJU, "/api/admin/feedback", { method: "PATCH", json: { receipt, action } });

export async function readOnedaybooks(): Promise<OnedayReport | null> {
  const db = createServiceClient() as any;
  const { data, error } = await db.from("site_events").select("ref, kind, created_at, checked_at").eq("site", "onedaybooks").order("created_at", { ascending: false }).limit(100);
  if (error) { console.error("[owner-links] onedaybooks", error.message); return null; }
  return { events: data.map((e: any) => ({ ref: e.ref, kind: e.kind, at: e.created_at, checked: Boolean(e.checked_at) })) };
}

/** 연결 점검용. 내용은 버리고 응답 번호만 돌려준다. */
export async function probe(): Promise<Record<string, number>> {
  const code = (p: Promise<{ status: number }>) => p.then((r) => r.status).catch(() => 0);
  const agent = "Qsapiens-link-check";
  const [keywordtrip, jinju, onedaybooks] = await Promise.all([
    code(ask(KEYWORDTRIP, "/api/owner", undefined, agent)),
    code(ask(JINJU, "/api/admin/feedback", undefined, agent)),
    code(fetch("https://www.onedaybooks.org/api/owner-ping", { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) })),
  ]);
  return { keywordtrip, jinju, onedaybooks };
}
