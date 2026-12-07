"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import styles from "./home-tools.module.css";
import VoiceDictation from "@/components/common/VoiceDictation";

import { isPast, type BookClubSession } from "@/lib/bookclub/types";
import front from "./community-front.module.css";

export type ArchivePreview = { id: string; content: string; author_name: string };

type MediaKind = "text" | "photo" | "video";
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/avif"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const MEDIA_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/webp": "webp", "image/avif": "avif", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };

export default function HomeArchive({ reviews, sessions, reviewSlug }: {
  reviews: ArchivePreview[];
  sessions: BookClubSession[];
  reviewSlug?: string;
}) {
  const past = sessions.filter(isPast).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const [selectedSlug, setSelectedSlug] = useState(reviewSlug ?? "");
  const selected = past.find((session) => session.slug === selectedSlug);
  const prefix = selected ? `[${selected.title} · ${selected.startsAt.slice(0, 10)}]\n\n` : "";
  const maxLength = 4000 - prefix.length;
  const [kind, setKind] = useState<MediaKind>("text");
  const [content, setContent] = useState("");
  const [name, setName] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [videoLink, setVideoLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const sending = useRef(false);
  const uploaded = useRef<{ file: File; url: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function changeKind(value: MediaKind) {
    setKind(value); setFile(null); setVideoLink(""); setMessage("");
    uploaded.current = null;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!content.trim() || content.trim().length > maxLength || sending.current) return;
    sending.current = true; setBusy(true); setMessage(""); setSaved(false);
    try {
      const client = createClient();
      if (!isPublic) {
        const { data, error } = await client.auth.getUser();
        if (error || !data.user) throw new Error("나만 보기 기록은 로그인 후 저장할 수 있습니다.");
        if (kind !== "text") throw new Error("사진·영상은 공개 기록에서만 첨부할 수 있습니다.");
      }
      if (kind !== "text" && !file && !(kind === "video" && videoLink.trim())) throw new Error("첨부할 파일이나 영상 링크를 선택해 주세요.");
      let mediaUrl: string | null = kind === "video" ? videoLink.trim() || null : null;
      if (file) {
        const allowed = kind === "photo" ? PHOTO_TYPES : VIDEO_TYPES;
        const maxMb = kind === "photo" ? 10 : 50;
        if (!allowed.includes(file.type) || file.size > maxMb * 1024 * 1024) throw new Error(`지원되는 ${kind === "photo" ? "사진" : "영상"} 파일을 ${maxMb}MB 이하로 선택해 주세요.`);
        if (uploaded.current?.file === file) mediaUrl = uploaded.current.url;
        else {
          // Upload directly to the existing reviews bucket, avoiding the server request-size limit.
          const extension = MEDIA_EXT[file.type];
          const path = `reviews/${crypto.randomUUID()}.${extension ?? "bin"}`;
          const { data, error } = await client.storage.from("reviews").upload(path, file, { contentType: file.type, upsert: false });
          if (error) throw new Error("파일 업로드에 실패했습니다. 다시 시도해 주세요.");
          mediaUrl = client.storage.from("reviews").getPublicUrl(data.path).data.publicUrl;
          uploaded.current = { file, url: mediaUrl };
        }
      }
      const response = await fetch("/api/archive/review", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: kind, content: prefix + content.trim(), author_name: name.trim() || "익명", photo_url: kind === "photo" ? mediaUrl : null, video_url: kind === "video" ? mediaUrl : null, is_public: isPublic }),
      });
      const result = await response.json();
      if (!response.ok || result.success !== true) throw new Error(result.error || "저장하지 못했습니다. 다시 시도해 주세요.");
      setSaved(true); setMessage("기록을 저장했습니다."); setContent(""); setFile(null); setVideoLink("");
      uploaded.current = null;
      if (inputRef.current) inputRef.current.value = "";
    } catch (error) { setMessage(error instanceof Error ? error.message : "저장 중 오류가 발생했습니다."); }
    finally { sending.current = false; setBusy(false); }
  }

  return <section className={`${styles.section} ${front.archive}`} id="testify" aria-labelledby="archive-title">
    <div className={styles.sectionHead}><h2 id="archive-title">아카이빙</h2><Link className={styles.secondary} href="/archive">기록 모두 보기</Link></div>
    <p className={front.archiveIntro}>모임은 끝나도 밑줄은 남습니다. 그날의 한 문장, 뜻밖의 반론, 집에 가는 길에야 떠오른 말을 기록해요.</p>
    {reviews.length > 0 && (
      <ul className={front.events} aria-label="최근 공개 후기">
        {reviews.map((review) => (
          <li className={front.event} key={review.id}>
            <Link className={front.reviewExcerpt} href={`/archive#review-${review.id}`}>{review.content}</Link>
            <p>{review.author_name || "익명"}</p>
          </li>
        ))}
      </ul>
    )}
    <details className={styles.disclosure} open={reviewSlug ? true : undefined}>
      <summary>북클럽 후기 남기기</summary>
      <form className={styles.form} onSubmit={submit}>
        <fieldset disabled={busy}>
          <label>다녀온 모임<select value={selectedSlug} onChange={event => setSelectedSlug(event.target.value)}>
            <option value="">모임 선택 안 함</option>
            {past.map(session => <option value={session.slug} key={session.slug}>{session.title} · {session.startsAt.slice(0, 10)}</option>)}
          </select></label>
          <div className={styles.formRow}>
            <label>형식<select value={kind} onChange={event => changeKind(event.target.value as MediaKind)}><option value="text">글</option><option value="photo" disabled={!isPublic}>사진</option><option value="video" disabled={!isPublic}>영상</option></select></label>
            <label>공개 범위<select value={String(isPublic)} onChange={event => setIsPublic(event.target.value === "true")}><option value="true">공개</option><option value="false" disabled={kind !== "text"}>나만 보기 · 로그인 필요</option></select></label>
          </div>
          <label>이름<input value={name} onChange={event => setName(event.target.value)} maxLength={50} placeholder="미입력 시 익명" autoComplete="nickname" /></label>
          <label>내용<textarea value={content} onChange={event => setContent(event.target.value)} required maxLength={maxLength} rows={4} /></label>
          <VoiceDictation onText={text => setContent(prev => (prev ? `${prev} ${text}` : text).slice(0, maxLength))} />
          {kind !== "text" && <label>파일 · {kind === "photo" ? "사진 10MB" : "영상 50MB"} 이하<input key={kind} ref={inputRef} type="file" accept={(kind === "photo" ? PHOTO_TYPES : VIDEO_TYPES).join(",")} onChange={event => { setFile(event.target.files?.[0] ?? null); uploaded.current = null; }} /></label>}
          {kind === "video" && !file && <label>또는 YouTube·Vimeo 링크<input type="url" value={videoLink} onChange={event => setVideoLink(event.target.value)} placeholder="https://" /></label>}
          {kind !== "text" && <p className={styles.hint}>첨부 파일은 공개 링크로 저장됩니다.</p>}
          <div className={styles.actions}><button className={styles.primary} type="submit" disabled={busy || !content.trim() || content.trim().length > maxLength}>{busy ? "저장 중…" : "기록 저장"}</button></div>
        </fieldset>
        {message && <p role={saved ? "status" : "alert"} className={styles.notice}>{message} {saved && <Link href={isPublic ? "/archive" : "/archive?mine=true"}>저장된 기록 보기</Link>}</p>}
      </form>
    </details>
  </section>;
}
