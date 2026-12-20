"use client";

import { useEffect, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { useAppStore } from "@/lib/store";

export function AuthProvider({ children }: { children: ReactNode }) {
  const setCurrentUser = useAppStore((s) => s.setCurrentUser);

  useEffect(() => {
    // 예전 버전이 브라우저에 남긴 회원 사본 — 로그아웃해도 이름이 남아 보이던 원인이다.
    try { localStorage.removeItem("jilmunhaneun-store"); } catch { /* 저장이 막힌 브라우저 */ }

    const supabase = createClient();
    let alive = true;

    async function show(user: User) {
      const meta = (user.user_metadata ?? {}) as Record<string, string | undefined>;
      const fallback = meta.nickname || meta.name || meta.full_name || user.email?.split("@")[0] || "회원";
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase as any).from("profiles").select("name, nickname, avatar_url").eq("id", user.id).maybeSingle();
      if (!alive) return;
      setCurrentUser({ id: user.id, email: user.email ?? "", name: data?.nickname || data?.name || fallback, avatar_url: data?.avatar_url ?? undefined });
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user;
      // 이 콜백 안에서 supabase를 기다리면 인증 잠금이 풀리지 않아 다음 요청이 멈춘다 — 밖으로 미룬다.
      if (user) setTimeout(() => { void show(user); }, 0);
      else if (event === "SIGNED_OUT" || event === "INITIAL_SESSION") setCurrentUser(null);
    });

    return () => { alive = false; subscription.unsubscribe(); };
  }, [setCurrentUser]);

  return <>{children}</>;
}
