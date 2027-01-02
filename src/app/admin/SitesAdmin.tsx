"use client";

// 관리자 화면의 '내 사이트' — 원데이북스·키워드트립·진주의 현황을 읽고 이 자리에서 처리한다.
import { useEffect, useState } from "react";
import {
  checkOneday, checkSites, closeJinjuReport, deleteSubscriber, editJinjuPost, findJinju, setJinjuComment, setJinjuPost,
  type OwnerResult,
} from "@/lib/actions/owner";
import type { JinjuPost, JinjuReport, KtReport, OnedayReport, SitesReport } from "@/lib/owner-links";
import { OWNED_SITES, type OwnedSite } from "@/lib/sites";
import c from "./owner.module.css";

export type Reports = { state: "loading" | "ready" | "failed"; data: SitesReport | null };
type Run = (action: () => Promise<OwnerResult>, done: string, after?: () => void) => void;
interface Props { reports: Reports; reload: () => void; run: Run; busy: boolean }

const when = (iso: string) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
const week = (iso: string) => Date.parse(iso) >= Date.now() - 7 * 86400_000;
const isOpen = (r: { status: string }) => r.status === "received" || r.status === "reviewing";

/** 보고 탭의 '처리할 일'에 얹을 줄 */
export function siteTodos(d: SitesReport | null): { text: string; strong?: boolean }[] {
  if (!d) return [];
  const pending = d.jinju?.summary.pending ?? 0, open = d.jinju?.reports.filter(isOpen).length ?? 0;
  const oneday = d.onedaybooks?.events.filter((e) => !e.checked).length ?? 0;
  return [
    oneday && { text: `원데이북스 새 신청·문의 ${oneday}건`, strong: true },
    open && { text: `진주 신고 ${open}건`, strong: true },
    pending && { text: `진주 승인을 기다리는 글 ${pending}개` },
  ].filter(Boolean) as { text: string; strong?: boolean }[];
}

/** 보고 탭의 사이트별 한 줄 요약 */
export function siteSummary(d: SitesReport): { id: string; name: string; line: string }[] {
  const off = "불러오지 못했습니다";
  const { keywordtrip: k, jinju: j, onedaybooks: o } = d;
  return [
    { id: "onedaybooks", name: "원데이북스", line: o ? `최근 7일 신청·문의 ${o.events.filter((e) => week(e.at)).length}건` : off },
    { id: "keywordtrip", name: "키워드트립", line: k ? `알림 신청자 ${k.subscribers.length}명 · 최근 14일 관심 클릭 ${k.clicks}번 · 예약 클릭 ${k.partner.flights + k.partner.stay + k.partner.activity}번` : off },
    { id: "jinju", name: "진주", line: j ? `공개 글 ${j.summary.approved}개 · 댓글 ${j.summary.comments}개 · 승인 대기 ${j.summary.pending}개` : off },
  ];
}

export default function SitesAdmin({ reports, reload, run, busy }: Props) {
  const [health, setHealth] = useState<Awaited<ReturnType<typeof checkSites>> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { let on = true; checkSites().then((r) => on && setHealth(r)).catch(() => on && setFailed(true)); return () => { on = false; }; }, []);
  const d = reports.data;
  const body = (s: OwnedSite) => {
    if (!["onedaybooks", "keywordtrip", "jinju"].includes(s.id)) return null;
    if (reports.state === "loading") return <p className={c.quiet}>불러오고 있습니다</p>;
    if (s.id === "onedaybooks" && d?.onedaybooks) return <Oneday data={d.onedaybooks} run={run} busy={busy} reload={reload} />;
    if (s.id === "keywordtrip" && d?.keywordtrip) return <Keywordtrip data={d.keywordtrip} run={run} busy={busy} reload={reload} />;
    if (s.id === "jinju" && d?.jinju) return <Jinju data={d.jinju} run={run} busy={busy} reload={reload} />;
    return <p className={c.warn}>현황을 불러오지 못했습니다 <button type="button" className={c.text} onClick={reload}>다시 불러오기</button></p>;
  };
  return <>{OWNED_SITES.map((s) => {
    const r = health?.[s.id];
    return (
      <section className={c.block} key={s.id} id={`site-${s.id}`}>
        <h2>{s.name}</h2>
        <p className={c.siteState}><span className={r?.up ? c.good : c.date}>{r ? (r.up ? "정상" : `확인 필요${r.code ? ` · ${r.code}` : ""}`) : failed ? "상태를 확인하지 못했습니다" : "확인하고 있습니다"}</span>
          <a className={c.text} href={s.url} target="_blank" rel="noopener noreferrer">사이트 보기</a>
          {s.admin && s.id !== "qsapiens" && <a className={c.text} href={s.admin.href} target="_blank" rel="noopener noreferrer">{s.admin.label}</a>}
        </p>
        {body(s)}
      </section>
    );
  })}</>;
}

function Oneday({ data, run, busy, reload }: { data: OnedayReport; run: Run; busy: boolean; reload: () => void }) {
  if (!data.events.length) return <p className={c.quiet}>새 신청이나 문의가 들어오면 여기에 나옵니다</p>;
  return (
    <ul className={c.rows}>
      {data.events.map((e) => (
        <li key={e.ref}>
          <span className={c.date}>{e.kind === "application" ? "출간 신청" : "문의"}{e.checked && <em className={c.tag}>확인함</em>}</span>
          <strong>{when(e.at)}</strong>
          <span className={c.meta}>접수번호 {e.ref.slice(0, 8)}</span>
          {!e.checked && <div className={c.actions}>
            <a className={c.line} href="https://www.onedaybooks.org/studio" target="_blank" rel="noopener noreferrer">내용 보기</a>
            <button type="button" className={c.text} disabled={busy} onClick={() => run(() => checkOneday(e.ref), "확인했습니다", reload)}>확인함으로 바꾸기</button>
          </div>}
        </li>
      ))}
    </ul>
  );
}

function Keywordtrip({ data, run, busy, reload }: { data: KtReport; run: Run; busy: boolean; reload: () => void }) {
  const [del, setDel] = useState<string | null>(null);
  const words = (rows: [string, number][]) => rows.map(([w, n]) => `${w} ${n}`).join(", ");
  return (
    <>
      <dl className={c.numbers}>
        <div><dt>알림 신청자</dt><dd>{data.subscribers.length}</dd></div>
        <div><dt>관심 클릭</dt><dd>{data.clicks}<small>14일</small></dd></div>
        <div><dt>항공·숙소 클릭</dt><dd>{data.partner.flights + data.partner.stay}<small>14일</small></dd></div>
        <div><dt>투어 클릭</dt><dd>{data.partner.activity}<small>14일</small></dd></div>
      </dl>
      <dl className={c.facts}>
        {data.top.length > 0 && <><dt>관심 여행지</dt><dd>{data.top.slice(0, 5).map((t) => `${t.name} ${t.clicks}`).join(", ")}</dd></>}
        {data.searches.length > 0 && <><dt>이번 달 검색어</dt><dd>{words(data.searches)}</dd></>}
        {data.missing.length > 0 && <><dt>결과가 없던 검색어</dt><dd>{words(data.missing)}</dd></>}
      </dl>
      <details className={c.fold} open={data.subscribers.length > 0 && data.subscribers.length <= 5}>
        <summary>알림 신청자 {data.subscribers.length}명</summary>
        <ul className={c.rows}>
          {data.subscribers.map((s, i) => (
            <li key={s.id || i}>
              <strong>{s.name || s.contact}</strong>
              <span className={c.meta}>{s.name && <>{s.contact} · </>}{s.dests.join(", ")}</span>
              {s.notes.map((n) => <p className={c.content} key={n}>{n}</p>)}
              <span className={c.meta}>{when(s.at)}{s.marketing && " · 특가 소식 동의"}</span>
              {s.id && (del === s.id ? (
                <div className={c.actions}><span className={c.meta}>신청과 연락처가 지워지고 되돌릴 수 없습니다</span>
                  <button type="button" className={`${c.line} ${c.danger}`} disabled={busy} onClick={() => run(() => deleteSubscriber(s.id), "지웠습니다", () => { setDel(null); reload(); })}>지우기</button>
                  <button type="button" className={c.text} onClick={() => setDel(null)}>그대로 두기</button></div>
              ) : <div className={c.actions}><button type="button" className={`${c.text} ${c.danger}`} onClick={() => setDel(s.id)}>신청 지우기</button></div>)}
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}

const STATUS: Record<string, string> = { pending: "승인 대기", hidden: "숨김", deleted: "지움", rejected: "반려" };
const CATEGORIES = ["일상", "관계", "직장", "돈", "사회", "제안", "질문"];

function Jinju({ data, run, busy, reload }: { data: JinjuReport; run: Run; busy: boolean; reload: () => void }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<JinjuReport | null>(null);
  const [asked, setAsked] = useState("");
  const [finding, setFinding] = useState(false);
  const [edit, setEdit] = useState<JinjuPost | null>(null);
  const open = data.reports.filter(isOpen);
  const view = asked ? found : data;
  const find = async (word: string) => {
    if (!word) { setAsked(""); setFound(null); return; }
    setFinding(true);
    try { setFound(await findJinju(word)); } catch { setFound(null); }
    setAsked(word); setFinding(false);
  };
  const done = () => { setEdit(null); reload(); if (asked) void find(asked); };
  return (
    <>
      <dl className={c.numbers}>
        <div><dt>공개 글</dt><dd>{data.summary.approved}</dd></div>
        <div><dt>댓글</dt><dd>{data.summary.comments}</dd></div>
        <div><dt>승인 대기</dt><dd>{data.summary.pending}</dd></div>
        <div><dt>신고</dt><dd>{open.length}</dd></div>
      </dl>
      {open.length > 0 && <><h3 className={c.sub}>신고</h3><ul className={c.rows}>{open.map((r) => (
        <li key={r.receipt}>
          <span className={c.date}>{r.reason}</span><strong>{r.title}</strong>
          {r.detail && <p className={c.content}>{r.detail}</p>}
          <span className={c.meta}>{when(r.at)} · <a href={`https://xn--o55b9n.kr/post/${encodeURIComponent(r.postId)}`} target="_blank" rel="noopener noreferrer">글 보기</a></span>
          <div className={c.actions}>
            <button type="button" className={c.line} disabled={busy} onClick={() => run(() => closeJinjuReport(r.receipt, "hide"), "글을 숨기고 신고를 마쳤습니다", done)}>글 숨기기</button>
            <button type="button" className={c.text} disabled={busy} onClick={() => run(() => closeJinjuReport(r.receipt, "keep"), "글을 그대로 두고 신고를 마쳤습니다", done)}>글 그대로 두기</button>
          </div>
        </li>))}</ul></>}
      <h3 className={c.sub}>글</h3>
      <form className={c.find} onSubmit={(e) => { e.preventDefault(); void find(q.trim()); }}>
        <input type="search" aria-label="진주 글 찾기" placeholder="제목이나 본문으로 찾기" value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) void find(""); }} />
        <button type="submit" className={c.line} disabled={finding}>{finding ? "찾는 중" : "찾기"}</button>
      </form>
      {asked && !view && <p className={c.warn}>찾지 못했습니다. 다시 눌러 주세요</p>}
      {asked && view?.posts.length === 0 && <p className={c.quiet}>‘{asked}’가 들어간 글이 없습니다</p>}
      <ul className={c.rows}>
        {view?.posts.map((p) => (
          <li key={p.id}>
            <span className={c.date}>{p.category}{STATUS[p.status] && <em className={c.tag}>{STATUS[p.status]}</em>}{p.visibility === "private" && <em className={c.tag}>비공개</em>}</span>
            {edit?.id === p.id ? (
              <form className={c.form} onSubmit={(e) => { e.preventDefault(); run(() => editJinjuPost(edit), "진주에 반영했습니다", done); }}>
                <label>제목<input maxLength={80} value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></label>
                <label>본문<textarea rows={8} maxLength={2000} value={edit.content} onChange={(e) => setEdit({ ...edit, content: e.target.value })} /></label>
                <label>분류<select value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>{[...new Set([...CATEGORIES, edit.category])].map((x) => <option key={x}>{x}</option>)}</select></label>
                <div className={c.actions}><button type="submit" className={c.button} disabled={busy}>저장</button><button type="button" className={c.text} onClick={() => setEdit(null)}>닫기</button></div>
              </form>
            ) : <>
              <strong>{p.title}</strong>
              <details className={c.fold}><summary>본문과 댓글 {p.comments.length}개</summary>
                <p className={c.content}>{p.content}</p>
                {p.comments.length > 0 && <ul className={c.replies}>{p.comments.map((x) => (
                  <li key={x.id}><p className={x.status === "approved" ? undefined : c.dim}><b>{x.name}</b> {x.body}</p>
                    <button type="button" className={c.text} disabled={busy} onClick={() => run(() => setJinjuComment(p.id, x.id, x.status === "approved" ? "hide" : "restore"), x.status === "approved" ? "댓글을 숨겼습니다" : "댓글이 다시 보입니다", done)}>{x.status === "approved" ? "숨기기" : "다시 보이기"}</button></li>
                ))}</ul>}
              </details>
              {p.status === "pending" && (p.issues.length > 0 || p.explanation) && <span className={c.meta}>{[...p.issues, p.explanation].filter(Boolean).join(" · ")}</span>}
              <span className={c.meta}>{when(p.at)}</span>
              <div className={c.actions}>
                {p.status === "pending" ? <>
                  <button type="button" className={c.button} disabled={busy} onClick={() => run(() => setJinjuPost(p.id, "approve"), "글을 공개했습니다", done)}>승인</button>
                  <button type="button" className={c.line} disabled={busy} onClick={() => run(() => setJinjuPost(p.id, "reject"), "반려했습니다", done)}>반려</button>
                </> : p.status === "approved"
                  ? <button type="button" className={c.line} disabled={busy} onClick={() => run(() => setJinjuPost(p.id, "hide"), "글을 숨겼습니다", done)}>숨기기</button>
                  : <button type="button" className={c.line} disabled={busy} onClick={() => run(() => setJinjuPost(p.id, "restore"), "글이 다시 보입니다", done)}>다시 보이기</button>}
                <button type="button" className={c.text} onClick={() => setEdit(p)}>고치기</button>
              </div>
            </>}
          </li>
        ))}
      </ul>
    </>
  );
}
