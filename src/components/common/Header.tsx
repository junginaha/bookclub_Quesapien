"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAppStore } from "@/lib/store";
import SearchPalette from "./SearchPalette";
import { DoodleMenu } from "./Doodle";
import { GIANTS_ENABLED } from "@/lib/features";
import "./header.css";

const NAV = [
  { href: "/bookclub", label: "북클럽" },
  { href: "/questions", label: "질문" },
  { href: "/archive", label: "아카이빙" },
  ...(GIANTS_ENABLED ? [{ href: "/giants", label: "거인의 어깨" }] : []),
  { href: "/guide", label: "처음 오시는 분께" },
];
const MORE = [
  { href: "/find", label: "내게 맞는 북클럽 찾기" },
  { href: "/reading", label: "나의 독서 기록" },
  { href: "/host", label: "모임장 지원하기" },
  { href: "/open", label: "북클럽 개설 신청하기" },
];

/** 모든 화면이 함께 쓰는 머리글. 화면마다 달랐던 네 가지를 하나로 모았다(2026-12-21). */
export default function Header({ signedIn = false }: { signedIn?: boolean }) {
  const pathname = usePathname();
  const user = useAppStore((s) => s.currentUser);
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const member = Boolean(user) || signedIn;

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function logout() {
    setLeaving(true);
    // 이 기기의 로그인만 끝낸다. 서버에 닿지 않아도 쿠키는 지워진다.
    await createClient().auth.signOut({ scope: "local" }).catch(() => {});
    window.location.assign("/");
  }

  const current = (href: string) => (pathname === href || pathname.startsWith(`${href}/`) ? "page" as const : undefined);
  const close = () => setOpen(false);

  return (
    <header className="qh">
      <div className="qh-in">
        <Link href="/" className="qh-brand" aria-label="질문하는 사람들 홈" onClick={close}>
          <span className="qh-mark" aria-hidden="true"><i>?</i><b>!</b></span>
          <span className="qh-name">질문하는 사람들<small>Qsapiens</small></span>
        </Link>
        <nav className="qh-nav" aria-label="주 메뉴">
          {NAV.map((n) => <Link key={n.href} href={n.href} aria-current={current(n.href)}>{n.label}</Link>)}
        </nav>
        <div className="qh-tools">
          <SearchPalette triggerClassName="qh-icon" />
          {member
            ? <Link href="/mypage" className="qh-account">내 북클럽</Link>
            : <Link href={pathname === "/" || pathname.startsWith("/login") || pathname.startsWith("/signup") ? "/login" : `/login?next=${encodeURIComponent(pathname)}`} className="qh-account">로그인</Link>}
          <button type="button" className="qh-icon qh-menu" aria-label={open ? "메뉴 닫기" : "메뉴 열기"} aria-expanded={open} aria-controls="qh-panel" onClick={() => setOpen((v) => !v)}>
            <span style={{ width: 22, height: 22, display: "inline-flex" }}><DoodleMenu open={open} /></span>
          </button>
        </div>
      </div>
      <div id="qh-panel" className="qh-panel" hidden={!open}>
        <nav aria-label="전체 메뉴">
          <div className="qh-main">{NAV.map((n) => <Link key={n.href} href={n.href} aria-current={current(n.href)} onClick={close}>{n.label}</Link>)}</div>
          <div className="qh-more">{MORE.map((n) => <Link key={n.href} href={n.href} onClick={close}>{n.label}</Link>)}</div>
          {member && <button type="button" className="qh-logout" onClick={logout} disabled={leaving}>{leaving ? "로그아웃하는 중…" : "로그아웃"}</button>}
        </nav>
      </div>
    </header>
  );
}
