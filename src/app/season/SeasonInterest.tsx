"use client";

import { useId, useState, type FormEvent } from "react";
import styles from "./season.module.css";

export default function SeasonInterest({ season }: { season: string }) {
  const uid = useId();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/season/interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ season, name, contactValue: contact, privacyConsent: consent, website }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "저장하지 못했어요.");
      setMsg({ text: j.message ?? "접수되었어요.", error: false });
      setName("");
      setContact("");
      setConsent(false);
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "네트워크 오류가 발생했어요.", error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.field} htmlFor={`${uid}-name`}>
        <span>이름</span>
        <input id={`${uid}-name`} required maxLength={40} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className={styles.field} htmlFor={`${uid}-contact`}>
        <span>연락처 (휴대전화 또는 이메일)</span>
        <input id={`${uid}-contact`} required maxLength={254} autoComplete="tel" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="010-1234-5678" />
      </label>
      <input className={styles.hp} tabIndex={-1} aria-hidden="true" autoComplete="off" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} />
      <label className={styles.consent}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>이름과 연락처를 모임 안내 목적으로 수집·이용하는 데 동의합니다.</span>
      </label>
      <button type="submit" className={styles.button} disabled={busy || !consent}>
        {busy ? "접수 중" : "관심 있어요"}
      </button>
      {msg && (
        <p className={msg.error ? styles.errorMsg : styles.okMsg} role="status">{msg.text}</p>
      )}
    </form>
  );
}
