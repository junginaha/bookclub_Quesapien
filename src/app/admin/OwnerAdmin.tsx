"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { checkSites, deletePost, editPost, saveMember, saveSession, saveText, setJourneyStatus, setSessionHidden, type OwnerResult, type PostKind, type SessionForm } from "@/lib/actions/owner";
import { OWNED_SITES } from "@/lib/sites";
import { SITE_TEXTS, type SiteTextKey, type SiteTexts } from "@/lib/site-texts";
import c from "./owner.module.css";

export interface Todo { text: string; href?: string; tab?: Tab; strong?: boolean }
export interface Item { at: string; what: string; who: string; about: string }
interface AdminSession {
  slug: string; title: string; bookTitle: string; author: string; isbn: string; startsAt: string; endsAt: string;
  venueName: string; venueDetail: string; venueAddress: string; venueStation: string;
  capacity: number; fee: number; registrationClosed: boolean; questions: string[]; bookIntro: string; summary: string;
  hidden: boolean; past: boolean; reserved: number;
}
interface Post { kind: PostKind; id: string; content: string; author: string; visible: boolean; at: string }
interface Member { id: string; name: string; email: string; phone: string; at: string; left: boolean; bookings: number }
interface Journey { id: string; kind: string; name: string; contact: string; channel: string; status: string; at: string }
export interface OwnerData {
  email: string; failed: string[]; todos: Todo[]; items: Item[];
  numbers: { label: string; value: number; total: number }[];
  links: { name: string; on: boolean; off: string }[];
  sessions: AdminSession[]; texts: SiteTexts; posts: Post[]; members: Member[]; journey: Journey[];
}

const TABS = [
  ["report", "보고"], ["clubs", "모임"], ["texts", "문구"], ["posts", "글"], ["people", "회원"], ["sites", "내 사이트"],
] as const;
type Tab = (typeof TABS)[number][0];

const kst = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", ...o }).format(new Date(iso));
const when = (iso: string) => kst(iso, { month: "long", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit" });
const day = (iso: string) => kst(iso, { year: "numeric", month: "long", day: "numeric" });
/** datetime-local 칸에 넣을 한국 시간 */
const local = (iso: string) => new Date(Date.parse(iso) + 9 * 3600_000).toISOString().slice(0, 16);
const won = (n: number) => (n ? `${n.toLocaleString("ko-KR")}원` : "무료");

type Run = (action: () => Promise<OwnerResult>, done: string, after?: () => void) => void;

export default function OwnerAdmin({ data }: { data: OwnerData }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("report");
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const read = () => { const h = window.location.hash.slice(1); if (TABS.some(([k]) => k === h)) setTab(h as Tab); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  useEffect(() => { if (!msg?.ok) return; const t = setTimeout(() => setMsg(null), 3500); return () => clearTimeout(t); }, [msg]);

  const go = (t: Tab) => { setTab(t); setMsg(null); window.history.replaceState(null, "", `#${t}`); window.scrollTo({ top: 0 }); };
  const run: Run = (action, done, after) => start(async () => {
    setMsg(null);
    try {
      const r = await action();
      if (!r.ok) { setMsg({ ok: false, text: r.error }); return; }
      setMsg({ ok: true, text: done });
      after?.();
      router.refresh();
    } catch { setMsg({ ok: false, text: "연결이 끊겼습니다. 다시 눌러 주세요" }); }
  });

  return (
    <main className={c.page}>
      <div className={c.top}>
        <h1>관리자</h1>
        <p>{data.email}</p>
      </div>
      <nav className={c.tabs} aria-label="관리 메뉴">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" aria-current={tab === k ? "page" : undefined} onClick={() => go(k)}>{label}</button>
        ))}
      </nav>

      {data.failed.length > 0 && <p className={c.warn} role="alert">불러오지 못한 항목: {data.failed.join(", ")}. 새로 고침해 주세요</p>}

      {tab === "report" && <Report data={data} go={go} />}
      {tab === "clubs" && <Clubs sessions={data.sessions} journey={data.journey} run={run} busy={busy} />}
      {tab === "texts" && <Texts texts={data.texts} run={run} busy={busy} />}
      {tab === "posts" && <Posts posts={data.posts} run={run} busy={busy} />}
      {tab === "people" && <People members={data.members} run={run} busy={busy} />}
      {tab === "sites" && <Sites />}

      <div className={c.toastSlot} role="status" aria-live="polite">
        {(busy || msg) && <p className={`${c.toast} ${msg && !msg.ok ? c.toastBad : ""}`}>{busy ? "저장하고 있습니다" : msg!.text}</p>}
      </div>
    </main>
  );
}

/* ── 보고 ─────────────────────────────────────────────── */
function Report({ data, go }: { data: OwnerData; go: (t: Tab) => void }) {
  const [more, setMore] = useState(false);
  const next = data.sessions.filter((s) => !s.past && !s.hidden).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  return (
    <>
      <section className={c.block}>
        <h2>처리할 일</h2>
        {data.todos.length === 0 ? <p className={c.quiet}>모두 처리했습니다</p> : (
          <ul className={c.todos}>
            {data.todos.map((t) => (
              <li key={t.text} className={t.strong ? c.strong : undefined}>
                {t.href ? <Link href={t.href}>{t.text}</Link> : <button type="button" onClick={() => go(t.tab!)}>{t.text}</button>}
              </li>
            ))}
          </ul>
        )}
        <Link href="/admin/bookclub" className={c.button}>신청·결제·환불 관리</Link>
      </section>

      <section className={c.block}>
        <h2>최근 7일</h2>
        <dl className={c.numbers}>
          {data.numbers.map((n) => <div key={n.label}><dt>{n.label}</dt><dd>{n.value}<small>전체 {n.total}</small></dd></div>)}
        </dl>
      </section>

      <section className={c.block}>
        <h2>다가오는 모임</h2>
        <ul className={c.rows}>
          {next.map((s) => (
            <li key={s.slug}>
              <span className={c.date}>{when(s.startsAt)}</span>
              <strong>{s.bookTitle}</strong>
              <span className={c.meta}>신청 {s.reserved}명 / 정원 {s.capacity}명 · {won(s.fee)}</span>
            </li>
          ))}
        </ul>
        <button type="button" className={c.line} onClick={() => go("clubs")}>모임 고치기</button>
      </section>

      <section className={c.block}>
        <h2>최근 소식</h2>
        <ul className={c.feed}>
          {data.items.slice(0, more ? 40 : 10).map((i, n) => (
            <li key={`${i.at}-${i.what}-${n}`}><span className={c.date}>{i.what}</span><p><b>{i.who}</b>{i.about && ` · ${i.about}`}</p><time dateTime={i.at}>{when(i.at)}</time></li>
          ))}
        </ul>
        {data.items.length > 10 && !more && <button type="button" className={c.line} onClick={() => setMore(true)}>더 보기</button>}
      </section>

      <section className={c.block}>
        <h2>자동 기능</h2>
        <ul className={c.rows}>
          {data.links.map((l) => <li key={l.name}><strong>{l.name}</strong><span className={l.on ? c.good : c.date}>{l.on ? "켜짐" : "꺼짐"}</span>{!l.on && <span className={c.meta}>{l.off}</span>}</li>)}
        </ul>
      </section>
    </>
  );
}

/* ── 모임 ─────────────────────────────────────────────── */
const CHANNEL: Record<string, string> = { sms: "문자", email: "이메일", call: "전화" };
const JSTATUS: [string, string][] = [["interested", "의향 접수"], ["applied", "신청"], ["confirmed", "확정"], ["canceled", "취소"]];

function Clubs({ sessions, journey, run, busy }: { sessions: AdminSession[]; journey: Journey[]; run: Run; busy: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const live = sessions.filter((s) => !s.past).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const past = sessions.filter((s) => s.past).sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
  const row = (s: AdminSession) => (
    <li key={s.slug}>
      <span className={c.date}>{when(s.startsAt)}</span>
      <strong>{s.bookTitle}{s.hidden && <em className={c.tag}>숨김</em>}{!s.past && s.registrationClosed && <em className={c.tag}>신청 마감</em>}</strong>
      <span className={c.meta}>{s.venueName} · 신청 {s.reserved}/{s.capacity} · {won(s.fee)}</span>
      {open === s.slug
        ? <ClubForm session={s} run={run} busy={busy} close={() => setOpen(null)} />
        : <div className={c.actions}>
            <button type="button" className={c.line} onClick={() => setOpen(s.slug)}>고치기</button>
            <button type="button" className={c.text} disabled={busy} onClick={() => run(() => setSessionHidden(s.slug, !s.hidden), s.hidden ? "사이트에 다시 보입니다" : "사이트에서 숨겼습니다")}>{s.hidden ? "다시 보이기" : "숨기기"}</button>
            {!s.hidden && <Link className={c.text} href={`/bookclub/${s.slug}`}>화면 보기</Link>}
          </div>}
    </li>
  );
  return (
    <>
      <section className={c.block}>
        <h2>열리는 모임</h2>
        {open === "new" ? <ClubForm session={null} run={run} busy={busy} close={() => setOpen(null)} /> : <button type="button" className={c.button} onClick={() => setOpen("new")}>새 모임 열기</button>}
        <ul className={c.rows}>{live.map(row)}</ul>
      </section>
      <section className={c.block}>
        <h2>은하수 독서여행 신청</h2>
        {journey.length === 0 ? <p className={c.quiet}>새 신청이 들어오면 여기에 나옵니다</p> : (
          <ul className={c.rows}>
            {journey.map((j) => (
              <li key={j.id}>
                <span className={c.date}>{j.kind === "quiet" ? "조용히 읽는 모임" : "참여 의향"}</span>
                <strong>{j.name}</strong>
                <span className={c.meta}>{CHANNEL[j.channel] ?? j.channel} {j.contact} · {when(j.at)}</span>
                <label className={c.inline}>상태
                  <select value={j.status} disabled={busy} onChange={(e) => { const v = e.target.value; run(() => setJourneyStatus(j.id, v), "상태를 바꿨습니다"); }}>
                    {JSTATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>
      <details className={c.block}>
        <summary>지난 모임</summary>
        <ul className={c.rows}>{past.map(row)}</ul>
      </details>
    </>
  );
}

function ClubForm({ session: s, run, busy, close }: { session: AdminSession | null; run: Run; busy: boolean; close: () => void }) {
  const [f, setF] = useState<SessionForm>(() => ({
    slug: s?.slug ?? null, bookTitle: s?.bookTitle ?? "", author: s?.author ?? "", isbn: s?.isbn ?? "", title: s?.title ?? "",
    starts: s ? local(s.startsAt) : "", ends: s ? local(s.endsAt) : "",
    venueName: s?.venueName ?? "", venueDetail: s?.venueDetail ?? "", venueAddress: s?.venueAddress ?? "", venueStation: s?.venueStation ?? "",
    capacity: s?.capacity ?? 8, fee: s?.fee ?? 20000, registrationClosed: s?.registrationClosed ?? false,
    questions: s?.questions.join("\n") ?? "", bookIntro: s?.bookIntro ?? "", summary: s?.summary ?? "",
  }));
  const set = <K extends keyof SessionForm>(k: K, v: SessionForm[K]) => setF((p) => ({ ...p, [k]: v }));
  const input = (k: "bookTitle" | "author" | "isbn" | "title" | "venueName" | "venueDetail" | "venueAddress" | "venueStation", label: string, ph = "") => (
    <label>{label}<input value={f[k]} placeholder={ph} onChange={(e) => set(k, e.target.value)} /></label>
  );
  const moved = Boolean(s && s.reserved > 0 && (f.starts !== local(s.startsAt) || f.ends !== local(s.endsAt) || f.venueName !== s.venueName || f.venueAddress !== s.venueAddress || f.fee !== s.fee));
  return (
    <form className={c.form} onSubmit={(e) => { e.preventDefault(); run(() => saveSession(f), s ? "사이트에 반영했습니다" : "새 모임을 열었습니다", close); }}>
      {input("bookTitle", "책 제목")}
      {input("author", "지은이")}
      <div className={c.pair}>
        <label>시작<input type="datetime-local" value={f.starts} onChange={(e) => { const v = e.target.value; setF((p) => ({ ...p, starts: v, ends: !p.ends && v ? new Date(Date.parse(`${v}:00Z`) + 2 * 3600_000).toISOString().slice(0, 16) : p.ends })); }} /></label>
        <label>끝<input type="datetime-local" value={f.ends} onChange={(e) => set("ends", e.target.value)} /></label>
      </div>
      <div className={c.pair}>
        <label>정원(명)<input type="number" inputMode="numeric" min={1} value={f.capacity} onChange={(e) => set("capacity", Number(e.target.value))} /></label>
        <label>참여비(원)<input type="number" inputMode="numeric" min={0} step={1000} value={f.fee} onChange={(e) => set("fee", Number(e.target.value))} /></label>
      </div>
      {input("venueName", "장소")}
      {input("venueAddress", "주소")}
      <label>함께 나눌 질문<small>한 줄에 하나씩. 첫 줄이 대표 질문입니다</small><textarea rows={5} value={f.questions} onChange={(e) => set("questions", e.target.value)} /></label>
      <label>책 소개<textarea rows={6} value={f.bookIntro} onChange={(e) => set("bookIntro", e.target.value)} /></label>
      <label>모임 안내<textarea rows={3} value={f.summary} onChange={(e) => set("summary", e.target.value)} /></label>
      <details className={c.extra}>
        <summary>더 고치기</summary>
        {input("title", "모임 이름", "비워 두면 책 제목으로 정해집니다")}
        {input("venueDetail", "상세 위치", "층, 호실")}
        {input("venueStation", "가까운 역")}
        {input("isbn", "ISBN 13자리", "표지를 찾을 때 씁니다")}
      </details>
      <label className={c.check}><input type="checkbox" checked={f.registrationClosed} onChange={(e) => set("registrationClosed", e.target.checked)} />신청 마감하기</label>
      {moved && <p className={c.warn}>이미 신청한 분이 {s!.reserved}명 있습니다. 저장한 뒤 바뀐 내용을 알려 주세요</p>}
      <div className={c.actions}>
        <button type="submit" className={c.button} disabled={busy}>{s ? "저장" : "열기"}</button>
        <button type="button" className={c.text} onClick={close}>닫기</button>
      </div>
    </form>
  );
}

/* ── 문구 ─────────────────────────────────────────────── */
function Texts({ texts, run, busy }: { texts: SiteTexts; run: Run; busy: boolean }) {
  const pages = useMemo(() => {
    const m = new Map<string, SiteTextKey[]>();
    (Object.keys(SITE_TEXTS) as SiteTextKey[]).forEach((k) => { const p = SITE_TEXTS[k].page; m.set(p, [...(m.get(p) ?? []), k]); });
    return [...m];
  }, []);
  return <>{pages.map(([page, keys]) => (
    <section className={c.block} key={page}>
      <h2>{page}</h2>
      <Link className={c.text} href={SITE_TEXTS[keys[0]].path}>화면 보기</Link>
      {keys.map((k) => <TextRow key={`${k}-${texts[k]}`} k={k} now={texts[k]} run={run} busy={busy} />)}
    </section>
  ))}</>;
}

function TextRow({ k, now, run, busy }: { k: SiteTextKey; now: string; run: Run; busy: boolean }) {
  const def = SITE_TEXTS[k];
  const [v, setV] = useState(now);
  const changed = v.trim() !== now;
  return (
    <form className={c.form} onSubmit={(e) => { e.preventDefault(); run(() => saveText(k, v), "사이트에 반영했습니다"); }}>
      <label>{def.label}{def.hint && <small>{def.hint}</small>}
        {def.lines > 1 ? <textarea rows={def.lines} maxLength={def.max} value={v} onChange={(e) => setV(e.target.value)} /> : <input maxLength={def.max} value={v} onChange={(e) => setV(e.target.value)} />}
      </label>
      <div className={c.actions}>
        <button type="submit" className={c.line} disabled={busy || !changed || !v.trim()}>저장</button>
        {now !== def.fallback && <button type="button" className={c.text} disabled={busy} onClick={() => run(() => saveText(k, ""), "처음 문구로 되돌렸습니다")}>처음 문구로</button>}
      </div>
    </form>
  );
}

/* ── 글 ───────────────────────────────────────────────── */
const KIND: Record<PostKind, string> = { question: "질문", answer: "답변", review: "후기" };
function Posts({ posts, run, busy }: { posts: Post[]; run: Run; busy: boolean }) {
  const [edit, setEdit] = useState<string | null>(null);
  const [del, setDel] = useState<string | null>(null);
  const [v, setV] = useState("");
  return (
    <section className={c.block}>
      <h2>질문 · 답변 · 후기</h2>
      {posts.length === 0 ? <p className={c.quiet}>회원이 글을 남기면 여기에서 고치거나 숨길 수 있습니다</p> : (
        <ul className={c.rows}>
          {posts.map((p) => (
            <li key={p.id}>
              <span className={c.date}>{KIND[p.kind]}{!p.visible && <em className={c.tag}>숨김</em>}</span>
              {edit === p.id ? (
                <form className={c.form} onSubmit={(e) => { e.preventDefault(); run(() => editPost(p.kind, p.id, { content: v }), "고쳤습니다", () => setEdit(null)); }}>
                  <label>내용<textarea rows={4} value={v} onChange={(e) => setV(e.target.value)} /></label>
                  <div className={c.actions}><button type="submit" className={c.button} disabled={busy}>저장</button><button type="button" className={c.text} onClick={() => setEdit(null)}>닫기</button></div>
                </form>
              ) : <p className={c.content}>{p.content}</p>}
              <span className={c.meta}>{p.author} · {when(p.at)}</span>
              {edit !== p.id && (del === p.id ? (
                <div className={c.actions}><span className={c.meta}>지우면 되돌릴 수 없습니다{p.kind === "question" && ". 달린 답변도 함께 지워집니다"}</span>
                  <button type="button" className={`${c.line} ${c.danger}`} disabled={busy} onClick={() => run(() => deletePost(p.kind, p.id), "지웠습니다", () => setDel(null))}>지우기</button>
                  <button type="button" className={c.text} onClick={() => setDel(null)}>그대로 두기</button></div>
              ) : (
                <div className={c.actions}>
                  <button type="button" className={c.line} onClick={() => { setEdit(p.id); setV(p.content); }}>고치기</button>
                  <button type="button" className={c.text} disabled={busy} onClick={() => run(() => editPost(p.kind, p.id, { visible: !p.visible }), p.visible ? "숨겼습니다" : "공개했습니다")}>{p.visible ? "숨기기" : "공개하기"}</button>
                  <button type="button" className={`${c.text} ${c.danger}`} onClick={() => setDel(p.id)}>지우기</button>
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ── 회원 ─────────────────────────────────────────────── */
function People({ members, run, busy }: { members: Member[]; run: Run; busy: boolean }) {
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const n = q.trim().toLowerCase(), d = q.replace(/\D/g, "");
  const list = members.filter((m) => !n || m.name.toLowerCase().includes(n) || m.email.toLowerCase().includes(n) || (d.length >= 3 && m.phone.replace(/\D/g, "").includes(d)));
  return (
    <section className={c.block}>
      <h2>회원 {members.filter((m) => !m.left).length}명</h2>
      <div className={c.form}><label>찾기<input type="search" value={q} placeholder="이름, 이메일, 전화번호" onChange={(e) => setQ(e.target.value)} /></label></div>
      <ul className={c.rows}>
        {list.map((m) => (
          <li key={m.id}>
            <strong>{m.name || "이름 없음"}{m.left && <em className={c.tag}>탈퇴</em>}</strong>
            <span className={c.meta}>{m.phone ? <a href={`tel:${m.phone.replace(/\D/g, "")}`}>{m.phone}</a> : "번호 없음"}{m.email && ` · ${m.email}`}</span>
            <span className={c.meta}>{m.at && `${day(m.at)} 가입`}{m.bookings > 0 && ` · 예약 ${m.bookings}건`}</span>
            {edit === m.id ? (
              <form className={c.form} onSubmit={(e) => { e.preventDefault(); run(() => saveMember(m.id, name, phone), "회원 정보를 고쳤습니다", () => setEdit(null)); }}>
                <label>이름<input value={name} onChange={(e) => setName(e.target.value)} /></label>
                <label>휴대전화<small>내 북클럽의 예약은 이 번호로 찾습니다</small><input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
                <div className={c.actions}><button type="submit" className={c.button} disabled={busy}>저장</button><button type="button" className={c.text} onClick={() => setEdit(null)}>닫기</button></div>
              </form>
            ) : !m.left && <div className={c.actions}><button type="button" className={c.line} onClick={() => { setEdit(m.id); setName(m.name); setPhone(m.phone); }}>고치기</button></div>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── 내 사이트 ─────────────────────────────────────────── */
function Sites() {
  const [state, setState] = useState<Awaited<ReturnType<typeof checkSites>> | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { let on = true; checkSites().then((r) => on && setState(r)).catch(() => on && setError(true)); return () => { on = false; }; }, []);
  return (
    <section className={c.block}>
      <h2>내 사이트</h2>
      <ul className={c.rows}>
        {OWNED_SITES.map((s) => {
          const r = state?.[s.id];
          return (
            <li key={s.id}>
              <span className={r?.up ? c.good : c.date}>{r ? (r.up ? `정상 · ${(r.ms / 1000).toFixed(1)}초` : `확인 필요${r.code ? ` · ${r.code}` : ""}`) : error ? "상태를 확인하지 못했습니다" : "확인하고 있습니다"}</span>
              <strong>{s.name}</strong>
              <span className={c.meta}>{s.about}{s.admin?.login && ` · ${s.admin.login}`}</span>
              <div className={c.actions}>
                {s.admin && s.id !== "qsapiens" && <a className={c.line} href={s.admin.href} target="_blank" rel="noopener noreferrer">{s.admin.label}</a>}
                <a className={c.text} href={s.url} target="_blank" rel="noopener noreferrer">사이트 보기</a>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
