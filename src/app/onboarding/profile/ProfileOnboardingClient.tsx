"use client";

import { useState } from "react";
import { getCurrentPosition } from "@/lib/geo";
import { formatPhone } from "@/lib/phone";

const inp: React.CSSProperties = {
  width: "100%", padding: "12px 16px", borderRadius: 6, fontSize: 16,
  border: "1.5px solid var(--line-soft)", background: "rgba(255,255,255,0.7)",
  color: "var(--ink)", outline: "none", boxSizing: "border-box",
  fontFamily: "var(--font-noto-sans-kr), sans-serif", transition: "border-color .2s",
};

// M0 온보딩 3탭(카카오 로그인은 이미 완료된 뒤 이 화면) — 닉네임(필수) / 전화번호(선택, 동의 필요) / 관심 지역(선택).
// 완료 기준: 60초 내 마이페이지 도달. 그래서 단일 화면 + 최소 필드로 구성한다.
export default function ProfileOnboardingClient({
  defaultNickname,
  defaultPhone,
  editing,
  next,
}: {
  defaultNickname: string;
  defaultPhone: string;
  editing: boolean;
  next: string;
}) {
  const [nickname, setNickname] = useState(defaultNickname);
  const [phone, setPhone] = useState(formatPhone(defaultPhone));
  // 이미 저장된 번호는 저장할 때 동의를 받은 것이다. 번호를 바꾸면 다시 묻는다.
  const [phoneConsent, setPhoneConsent] = useState(Boolean(defaultPhone));
  const [region, setRegion] = useState<{ lat: number; lng: number } | null>(null);
  const [regionLabel, setRegionLabel] = useState("");
  const [geoLoading, setGeoLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleUseLocation = async () => {
    setGeoLoading(true);
    setError("");
    try {
      const coords = await getCurrentPosition();
      setRegion(coords);
      setRegionLabel("현재 위치 사용됨");
    } catch {
      setError("위치 정보를 가져오지 못했어요. 건너뛰어도 괜찮아요.");
    } finally {
      setGeoLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!nickname.trim()) { setError("이름을 적어 주세요."); return; }
    const digits = phone.replace(/\D/g, "");
    if (digits && (digits.length < 9 || digits.length > 15)) { setError("휴대전화 번호를 확인해 주세요."); return; }
    if (digits && !phoneConsent) { setError("번호를 저장하려면 아래 전화번호 수집·이용 동의에 체크해 주세요."); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/onboarding/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: nickname.trim(),
          phone: digits,
          phoneConsent,
          clearPhone: Boolean(defaultPhone) && !digits,
          region,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "저장하지 못했습니다. 다시 눌러 주세요.");
        return;
      }
      window.location.assign(next);
    } catch {
      setError("연결이 잠시 끊겼습니다. 적으신 내용은 그대로 있으니 다시 눌러 주세요.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
      background: "var(--bg)", padding: 24,
    }}>
      <div style={{ width: "100%", maxWidth: 420, display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ textAlign: "center" }}>
          <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 6, fontFamily: '"EB Garamond", Georgia, serif', fontStyle: "italic" }}>
            {editing ? "내 정보" : "마지막 단계"}
          </p>
          <h1 style={{ fontSize: 22, fontWeight: 600, color: "var(--ink)", fontFamily: "var(--font-noto-serif-kr), Georgia, serif" }}>
            {editing ? "내 정보 고치기" : "이름과 연락처를 확인해 주세요"}
          </h1>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 6, display: "block" }}>이름</label>
            <input
              type="text" value={nickname} onChange={(e) => setNickname(e.target.value)}
              placeholder="어떻게 불러드릴까요?" maxLength={20} required style={inp}
              onFocus={(e) => { (e.target as HTMLInputElement).style.borderColor = "var(--accent)"; }}
              onBlur={(e) => { (e.target as HTMLInputElement).style.borderColor = "var(--line-soft)"; }}
            />
          </div>

          <div>
            <label style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 6, display: "block" }}>휴대전화 (선택) · 예약을 한곳에서 확인하고 안내를 받는 데 씁니다</label>
            <input
              type="tel" value={phone} onChange={(e) => { const v = formatPhone(e.target.value); setPhone(v); setPhoneConsent(Boolean(defaultPhone) && v === formatPhone(defaultPhone)); }} inputMode="tel" autoComplete="tel"
              placeholder="010-0000-0000" style={inp}
              onFocus={(e) => { (e.target as HTMLInputElement).style.borderColor = "var(--accent)"; }}
              onBlur={(e) => { (e.target as HTMLInputElement).style.borderColor = "var(--line-soft)"; }}
            />
            {phone.trim() && (
              <label style={{ display: "flex", alignItems: "flex-start", gap: 6, marginTop: 8, fontSize: 12, color: "var(--muted)", cursor: "pointer" }}>
                <input type="checkbox" checked={phoneConsent} onChange={(e) => setPhoneConsent(e.target.checked)}
                  style={{ marginTop: 2, width: 14, height: 14, flexShrink: 0, cursor: "pointer" }} />
                <span>(선택) 모임 연락 목적으로 전화번호 수집·이용에 동의합니다.</span>
              </label>
            )}
          </div>

          <div>
            <label style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 6, display: "block" }}>관심 지역 (선택)</label>
            <button
              type="button" onClick={handleUseLocation} disabled={geoLoading}
              style={{
                width: "100%", padding: "11px 0", borderRadius: 6, fontSize: 13.5,
                background: region ? "rgba(94,70,50,0.08)" : "white",
                border: "1.5px solid var(--line)", color: region ? "var(--accent)" : "var(--ink-soft)",
                cursor: geoLoading ? "not-allowed" : "pointer",
                fontFamily: "var(--font-noto-sans-kr), sans-serif",
              }}
            >
              {geoLoading ? "위치 확인 중…" : regionLabel || "내 근처 북클럽을 위해 현재 위치 사용"}
            </button>
          </div>

          {error && (
            <div style={{ padding: "9px 12px", borderRadius: 8, background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.2)" }}>
              <p style={{ fontSize: 13, color: "#EF4444", margin: 0 }}>{error}</p>
            </div>
          )}

          <button type="submit" disabled={loading}
            style={{
              padding: "12px 0", borderRadius: 6, fontSize: 15, fontWeight: 600,
              background: loading ? "var(--line-soft)" : "var(--editorial-navy)",
              color: loading ? "var(--muted)" : "var(--cream-on-dark)",
              border: "none", cursor: loading ? "not-allowed" : "pointer",
              fontFamily: "var(--font-noto-serif-kr), Georgia, serif", transition: "all .2s",
            }}>
            {loading ? "저장 중…" : "저장하기"}
          </button>
        </form>
      </div>
    </div>
  );
}
