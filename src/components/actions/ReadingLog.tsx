"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { deleteReading, saveReading } from "@/lib/actions/reading";
import { cleanRecord, NOTE_MAX, READING_STATUS, type ReadingRecord } from "@/lib/reading";
import "@/components/home/interest-form.css";

const KEY = "qs_reading_v1";

function readLocal(): ReadingRecord[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.map(cleanRecord).filter((r): r is ReadingRecord => r !== null) : [];
  } catch {
    return [];
  }
}
function writeLocal(list: ReadingRecord[]): boolean {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}

type Status = ReadingRecord["status"];
type Draft = Pick<ReadingRecord, "title" | "author" | "status" | "readOn" | "note"> & { id?: string };
const blank: Draft = { title: "", author: "", status: "reading", readOn: "", note: "" };
const FAIL = "저장하지 못했습니다. 적으신 내용은 그대로 있으니 다시 눌러 주세요.";

/**
 * 나의 독서 기록. 계정 저장이 되면 계정에, 아니면 이 기기에 저장한다.
 * 어디에 저장되는지는 화면에 늘 적어 둔다.
 */
export default function ReadingLog({ synced, signedIn, initial, met }: {
  synced: boolean;
  signedIn: boolean;
  initial: ReadingRecord[];
  met: { title: string; author: string; readOn: string }[];
}) {
  const [records, setRecords] = useState(initial);
  const [local, setLocal] = useState<ReadingRecord[]>([]);
  const [filter, setFilter] = useState<Status | "all">("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const mine = readLocal();
    if (synced) setLocal(mine);
    else setRecords(mine);
  }, [synced]);

  function edit(d: Draft) {
    setDraft(d);
    setError(null);
    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ block: "center" });
      formRef.current?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
    });
  }

  async function persist(next: ReadingRecord[], action: () => Promise<{ ok: boolean }>): Promise<boolean> {
    setBusy(true);
    setError(null);
    let ok = false;
    try { ok = synced ? (await action()).ok : writeLocal(next); } catch { /* 아래에서 알린다 */ }
    setBusy(false);
    if (ok) setRecords(next);
    else setError(FAIL);
    return ok;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || busy) return;
    if (!draft.title.trim()) { setError("책 제목을 적어 주세요."); return; }
    const rec = cleanRecord({ ...draft, id: draft.id ?? crypto.randomUUID(), updatedAt: new Date().toISOString() });
    if (!rec) { setError("적으신 내용을 확인해 주세요."); return; }
    const ok = await persist([rec, ...records.filter((r) => r.id !== rec.id)], () => saveReading([rec]));
    if (ok) { setDraft(null); if (filter !== "all" && filter !== rec.status) setFilter("all"); }
  }

  async function moveLocal() {
    const have = new Set(records.map((r) => r.id));
    const ok = await persist([...local.filter((r) => !have.has(r.id)), ...records], () => saveReading(local));
    if (ok) { writeLocal([]); setLocal([]); }
  }

  const shown = filter === "all" ? records : records.filter((r) => r.status === filter);
  const titles = new Set(records.map((r) => r.title));
  const suggestions = met.filter((m) => !titles.has(m.title));

  return (
    <div className="qa-log">
      <p className="qa-note">
        {synced ? "내 계정에 저장됩니다. 나만 볼 수 있어요." : "지금은 이 기기에만 저장됩니다. 브라우저 기록을 지우면 함께 사라져요."}
        {!signedIn && <> <Link href="/login?next=%2Freading">로그인</Link></>}
      </p>

      {local.length > 0 && (
        <div className="qa-banner">
          <span>이 기기에 남겨 둔 기록이 있어요.</span>
          <button type="button" onClick={moveLocal} disabled={busy}>내 계정으로 옮기기</button>
        </div>
      )}

      {draft ? (
        <form ref={formRef} className="qif-inline qif-form qa-form" onSubmit={submit} noValidate aria-label="독서 기록 쓰기">
          <div className="qif-field">
            <label htmlFor="rl-title">책 제목</label>
            <input id="rl-title" className="qif-input" value={draft.title} maxLength={120} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </div>
          <div className="qif-field">
            <label htmlFor="rl-author">저자 (선택)</label>
            <input id="rl-author" className="qif-input" value={draft.author} maxLength={80} onChange={(e) => setDraft({ ...draft, author: e.target.value })} />
          </div>
          <fieldset className="qa-chips">
            <legend>지금 상태</legend>
            {READING_STATUS.map((s) => (
              <button key={s.id} type="button" aria-pressed={draft.status === s.id} onClick={() => setDraft({ ...draft, status: s.id })}>{s.label}</button>
            ))}
          </fieldset>
          {draft.status === "done" && (
            <div className="qif-field">
              <label htmlFor="rl-date">다 읽은 날 (선택)</label>
              <input id="rl-date" type="date" className="qif-input" value={draft.readOn} onChange={(e) => setDraft({ ...draft, readOn: e.target.value })} />
            </div>
          )}
          <div className="qif-field">
            <label htmlFor="rl-note">남은 질문이나 생각 (선택)</label>
            <textarea id="rl-note" className="qif-textarea" value={draft.note} maxLength={NOTE_MAX} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </div>
          {error && <p className="qif-error" role="alert">{error}</p>}
          <button type="submit" className="qif-submit" disabled={busy}>{busy ? "저장하는 중…" : "저장하기"}</button>
          <button type="button" className="qa-quiet" onClick={() => { setDraft(null); setError(null); }}>그만두기</button>
        </form>
      ) : (
        <>
          <button type="button" className="qv3-guide-cta" onClick={() => edit(blank)}>책 기록하기</button>
          {error && <p className="qif-error" role="alert">{error}</p>}
        </>
      )}

      {!draft && suggestions.length > 0 && (
        <section>
          <h2>모임에서 함께 읽은 책</h2>
          <div className="qa-chips">
            {suggestions.map((m) => (
              <button key={m.title} type="button" onClick={() => edit({ ...blank, ...m, status: "done" })}>『{m.title}』 기록하기</button>
            ))}
          </div>
        </section>
      )}

      {records.length > 0 ? (
        <section>
          <h2>내 책장</h2>
          <div className="qa-chips" role="group" aria-label="상태로 보기">
            {[{ id: "all" as const, label: "전체" }, ...READING_STATUS].map((s) => (
              <button key={s.id} type="button" aria-pressed={filter === s.id} onClick={() => setFilter(s.id)}>{s.label}</button>
            ))}
          </div>
          {shown.length === 0 && <p className="qa-note">이 상태로 남긴 책은 아직 없어요.</p>}
          <ul className="qa-records">
            {shown.map((r) => (
              <li key={r.id}>
                <span className="qa-tag">{READING_STATUS.find((s) => s.id === r.status)?.label}{r.status === "done" && r.readOn ? ` · ${r.readOn.replace(/-/g, ".")}` : ""}</span>
                <strong>{r.title}</strong>
                {r.author && <span className="qa-sub">{r.author}</span>}
                {r.note && <p>{r.note}</p>}
                <div className="qa-row">
                  {removing === r.id ? (
                    <>
                      <button type="button" className="qa-quiet qa-danger" disabled={busy} onClick={async () => { if (await persist(records.filter((x) => x.id !== r.id), () => deleteReading(r.id))) setRemoving(null); }}>지울게요</button>
                      <button type="button" className="qa-quiet" onClick={() => setRemoving(null)}>그대로 두기</button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="qa-quiet" onClick={() => edit(r)}>고치기</button>
                      <button type="button" className="qa-quiet" onClick={() => setRemoving(r.id)}>지우기</button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : !draft && <p className="qa-note">아직 남긴 책이 없습니다. 지금 읽는 책부터 적어 보세요.</p>}
    </div>
  );
}
