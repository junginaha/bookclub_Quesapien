"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/auth-next";

const inp: React.CSSProperties = {
  width: "100%", padding: "12px 16px", borderRadius: 6, fontSize: 16,
  border: "1.5px solid var(--line-soft)", background: "rgba(255,255,255,0.7)",
  color: "var(--ink)", outline: "none", boxSizing: "border-box",
  fontFamily: "var(--font-noto-sans-kr), sans-serif", transition: "border-color .2s",
};

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      const supabase = createClient();
      const { error: loginErr } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(), password,
      });
      if (loginErr) {
        if (loginErr.message.includes("Invalid login") || loginErr.message.includes("invalid_credentials")) {
          setError("이메일 또는 비밀번호가 맞지 않아요.");
        } else if (loginErr.message.includes("Email not confirmed") || loginErr.message.includes("email_not_confirmed")) {
          setError("이메일 인증이 필요해요. 받은 편지함을 확인해 주세요.");
        } else if (loginErr.message.includes("Too many")) {
          setError("잠시 후 다시 시도해주세요.");
        } else {
          setError("로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.");
        }
        return;
      }
      // next 파라미터가 있으면 해당 페이지로, 없으면 홈으로
      // 화면을 통째로 새로 연다 — 로그인 전에 받아 둔 화면이 그대로 다시 나오는 것을 막는다.
      window.location.assign(next);
    } catch {
      setError("로그인 중 오류가 발생했어요.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* 이메일/비밀번호 */}
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <input
          type="email" value={email} onChange={(e) => setEmail(e.target.value)}
          placeholder="이메일" required autoComplete="email" style={inp}
          onFocus={(e) => { (e.target as HTMLInputElement).style.borderColor = "var(--accent)"; }}
          onBlur={(e) => { (e.target as HTMLInputElement).style.borderColor = "var(--line-soft)"; }}
        />
        <div style={{ position: "relative" }}>
          <input
            type={showPw ? "text" : "password"} value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="비밀번호" required autoComplete="current-password"
            style={{ ...inp, paddingRight: 44 }}
            onFocus={(e) => { (e.target as HTMLInputElement).style.borderColor = "var(--accent)"; }}
            onBlur={(e) => { (e.target as HTMLInputElement).style.borderColor = "var(--line-soft)"; }}
          />
          <button type="button" onClick={() => setShowPw(!showPw)}
            style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 0, display: "flex" }}>
            {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        {error && (
          <div style={{ padding: "9px 12px", borderRadius: 8, background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.2)" }}>
            <p style={{ fontSize: 13, color: "#EF4444", margin: 0 }}>{error}</p>
          </div>
        )}

        <div style={{ textAlign: "right" }}>
          <Link href="/forgot-password" style={{ fontSize: 12.5, color: "var(--muted)", textDecoration: "none" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--accent)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--muted)"; }}>
            비밀번호를 잊으셨나요?
          </Link>
        </div>

        <button type="submit" disabled={loading || !email || !password}
          style={{
            padding: "12px 0", borderRadius: 6, fontSize: 15, fontWeight: 600,
            background: loading || !email || !password ? "var(--line-soft)" : "var(--ink)",
            color: loading || !email || !password ? "var(--muted)" : "var(--cream-on-dark)",
            border: "none", cursor: loading || !email || !password ? "not-allowed" : "pointer",
            fontFamily: "var(--font-noto-serif-kr), Georgia, serif", transition: "all .2s",
          }}>
          {loading ? "로그인 중…" : "로그인"}
        </button>
      </form>

      <p style={{ textAlign: "center", fontSize: 13.5, color: "var(--muted)", margin: 0, fontFamily: "var(--font-noto-serif-kr), Georgia, serif" }}>
        처음이신가요?{" "}
        <Link href={`/signup?next=${encodeURIComponent(next)}`} style={{ color: "var(--accent)", fontWeight: 500, textDecoration: "none" }}>회원가입</Link>
      </p>
    </div>
  );
}
