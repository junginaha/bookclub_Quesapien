"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/** 링크를 누른 순간 화면 위에 가는 선을 띄운다 — 다음 화면이 준비되는 동안 눌렸는지 헷갈리지 않게. */
export default function NavProgress() {
  const pathname = usePathname();
  const [on, setOn] = useState(false);

  useEffect(() => setOn(false), [pathname]);
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.origin !== location.origin || a.pathname === location.pathname) return;
      setOn(true);
    };
    const off = () => setOn(false);
    document.addEventListener("click", click);
    window.addEventListener("pageshow", off);
    return () => { document.removeEventListener("click", click); window.removeEventListener("pageshow", off); };
  }, []);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setOn(false), 10000);
    return () => clearTimeout(t);
  }, [on]);

  return on ? <div className="q-nav-progress" aria-hidden="true" /> : null;
}
