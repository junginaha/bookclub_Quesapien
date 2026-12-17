"use client";

import { useState } from "react";
import type { BookClubSession } from "@/lib/bookclub/types";
import "./actions.css";
import { formatMonthDay, formatTimeOfDay, formatWeekdayFull } from "@/lib/bookclub/selectors";

/**
 * 친구 초대하기 — 휴대폰에서는 공유창(카카오톡·문자 등), 컴퓨터에서는 초대 글 복사.
 * 복사까지 막힌 브라우저에서는 링크를 화면에 보여준다.
 */
export default function InviteButton({ session, className, children }: { session?: BookClubSession; className?: string; children: React.ReactNode }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const path = session ? `/bookclub/${session.slug}?invite=1` : "/invite";

  async function invite() {
    const url = `${window.location.origin}${path}`;
    const text = !session ? "같이 책 읽어요. 질문하는 사람들 북클럽에 초대합니다." : `『${session.bookTitle}』 함께 읽어요. ${formatMonthDay(session.startsAt)} ${formatWeekdayFull(session.startsAt)} ${formatTimeOfDay(session.startsAt)}, ${session.venue.name}에서 만나요.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: session ? `『${session.bookTitle}』 북클럽` : "질문하는 사람들 북클럽", text, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return; // 공유창을 닫음
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setState("copied");
      setTimeout(() => setState("idle"), 2400);
    } catch {
      setState("manual");
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={invite}>{children}</button>
      <span className="qa-toast-slot" role="status">
        {state === "copied" && <span className="qa-toast">초대 글을 복사했어요. 친구에게 붙여 넣어 주세요.</span>}
      </span>
      {state === "manual" && (
        <input className="qa-invite-link" readOnly value={`https://www.qsapiens.com${path}`} aria-label="초대 링크" onFocus={(e) => e.currentTarget.select()} />
      )}
    </>
  );
}
