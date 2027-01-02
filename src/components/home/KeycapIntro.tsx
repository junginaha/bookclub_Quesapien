"use client";

import { useEffect, useState } from "react";
import s from "./keycap-intro.module.css";

/**
 * 첫 방문 키캡 인트로 — 0.9초(시간 배분은 keycap-intro.module.css).
 * 서버가 그린 첫 화면부터 떠 있고 CSS만으로 사라진다(스크립트가 늦어도 화면을 막지 않는다).
 * 같은 탭에서 다시 열면 아래 인라인 스크립트가 그려지기 전에 숨긴다.
 */
const HIDE_IF_SEEN = `(function(e){try{var k="qs-keycap-intro";if(sessionStorage.getItem(k))e.style.display="none";else sessionStorage.setItem(k,"1")}catch(_){}})(document.currentScript.previousElementSibling)`;

let played = false;

export default function KeycapIntro() {
  const [skip] = useState(() => played);
  useEffect(() => { played = true; }, []);
  if (skip) return null;
  return (
    <>
      <div className={s.overlay} aria-hidden="true" suppressHydrationWarning>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/intro/keycap-bookclub.webp" alt="" width={420} height={441} fetchPriority="high" />
      </div>
      <script dangerouslySetInnerHTML={{ __html: HIDE_IF_SEEN }} />
    </>
  );
}
