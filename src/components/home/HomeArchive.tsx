"use client";

import Link from "next/link";
import { Camera, Film, Link2, X } from "lucide-react";
import { reviewAttachmentLimits, reviewPhotoTypes, reviewVideoTypes } from "@/lib/archive/attachments";
import { getReviewVideoEmbed } from "@/lib/archive/video";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import styles from "./home-tools.module.css";
import VoiceDictation from "@/components/common/VoiceDictation";

import { isPast, type BookClubSession } from "@/lib/bookclub/types";
import front from "./community-front.module.css";

export type ArchivePreview = { id: string; content: string; author_name: string };

type Attachment = "photo" | "video";
const PHOTO_TYPES = Object.keys(reviewPhotoTypes);
const VIDEO_TYPES = Object.keys(reviewVideoTypes);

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
  const [content, setContent] = useState("");
  const [name, setName] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [photo, setPhoto] = useState<File | null>(null);
  const [video, setVideo] = useState<File | null>(null);
  const [videoLink, setVideoLink] = useState("");
  const [showVideoLink, setShowVideoLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const sending = useRef(false);
  const uploaded = useRef<Partial<Record<Attachment, { file: File; url: string }>>>({});
  const composer = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function openFromHash() {
      if (window.location.hash === "#testify" && composer.current) composer.current.open = true;
    }
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);

  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  async function upload(file: File, kind: Attachment) {
    const previous = uploaded.current[kind];
    if (previous?.file === file) return previous.url;
    const allowed = kind === "photo" ? PHOTO_TYPES : VIDEO_TYPES;
    const maxMb = kind === "photo" ? 10 : 50;
    const label = kind === "photo" ? "사진" : "영상";
    if (!allowed.includes(file.type) || file.size < 1 || file.size > reviewAttachmentLimits[kind]) {
      throw new Error(`지원되는 ${label} 파일을 ${maxMb}MB 이하로 선택해 주세요.`);
    }
    const bucket = createClient().storage.from("reviews");
    const response = await fetch("/api/archive/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, mime: file.type, size: file.size }),
    });
    const ticket = await response.json();
    if (!response.ok) throw new Error(ticket.error || "첨부를 준비하지 못했어요.");
    const { data, error } = await bucket.uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
    if (error) throw new Error(kind === "video"
      ? "영상 업로드에 실패했어요. 영상 파일을 지우고 YouTube 링크로 남길 수 있어요."
      : "사진 업로드에 실패했어요. 사진을 다시 선택해 주세요.");
    const url = bucket.getPublicUrl(data.path).data.publicUrl;
    uploaded.current[kind] = { file, url };
    return url;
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
      }
      const link = isPublic ? videoLink.trim() : "";
      if (link && !video && !getReviewVideoEmbed(link)) throw new Error("YouTube 또는 Vimeo의 영상 링크를 입력해 주세요.");
      const photoUrl = isPublic && photo ? await upload(photo, "photo") : null;
      const videoUrl = isPublic && video ? await upload(video, "video") : link || null;
      const response = await fetch("/api/archive/review", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: photoUrl ? "photo" : videoUrl ? "video" : "text", content: prefix + content.trim(), author_name: name.trim() || "익명", photo_url: photoUrl, video_url: videoUrl, is_public: isPublic }),
      });
      const result = await response.json();
      if (!response.ok || result.success !== true) throw new Error(result.error || "저장하지 못했습니다. 다시 시도해 주세요.");
      setSaved(true); setMessage("기록을 저장했습니다."); setContent(""); setPhoto(null); setVideo(null); setVideoLink(""); setShowVideoLink(false);
      uploaded.current = {};
      if (photoInput.current) photoInput.current.value = "";
      if (videoInput.current) videoInput.current.value = "";
    } catch (error) { setMessage(error instanceof Error ? error.message : "저장 중 오류가 발생했습니다."); }
    finally { sending.current = false; setBusy(false); }
  }

  return <section className={`${styles.section} ${front.archive}`} id="testify" aria-labelledby="archive-title">
    <h2 id="archive-title" className="sr-only">북클럽 후기 쓰기</h2>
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
    <details ref={composer} className={front.reviewComposer} open={reviewSlug ? true : undefined}>
      <summary>북클럽 후기 쓰기</summary>
      <form className={styles.form} onSubmit={submit}>
        <fieldset disabled={busy}>
          <label>다녀온 모임<select value={selectedSlug} onChange={event => setSelectedSlug(event.target.value)}>
            <option value="">모임 선택 안 함</option>
            {past.map(session => <option value={session.slug} key={session.slug}>{session.title} · {session.startsAt.slice(0, 10)}</option>)}
          </select></label>
          <label>후기<textarea value={content} onChange={event => setContent(event.target.value)} required maxLength={maxLength} rows={5} placeholder="모임에서 기억에 남은 이야기를 적어주세요." /></label>
          {isPublic && <div className={front.reviewMedia}>
            <div className={front.reviewToolbar} role="group" aria-label="후기에 첨부">
              <button type="button" onClick={() => photoInput.current?.click()}><Camera size={16} aria-hidden="true" /> 사진</button>
              <button type="button" onClick={() => videoInput.current?.click()}><Film size={16} aria-hidden="true" /> 영상</button>
              <button type="button" aria-expanded={showVideoLink && !video} onClick={() => { if (videoInput.current) videoInput.current.value = ""; setVideo(null); delete uploaded.current.video; if (showVideoLink && !video) setVideoLink(""); setShowVideoLink(video ? true : !showVideoLink); }}><Link2 size={16} aria-hidden="true" /> YouTube 링크</button>
            </div>
            <input hidden ref={photoInput} type="file" accept={PHOTO_TYPES.join(",")} onChange={event => { setPhoto(event.target.files?.[0] ?? null); delete uploaded.current.photo; }} />
            <input hidden ref={videoInput} type="file" accept={VIDEO_TYPES.join(",")} onChange={event => { setVideo(event.target.files?.[0] ?? null); delete uploaded.current.video; }} />
            {(photo || video) && <ul className={front.reviewFiles} aria-label="선택한 첨부 파일">
              {photo && <li><span>{photo.name}</span><button type="button" aria-label="사진 지우기" onClick={() => { setPhoto(null); delete uploaded.current.photo; if (photoInput.current) photoInput.current.value = ""; }}><X size={16} aria-hidden="true" /></button></li>}
              {video && <li><span>{video.name}</span><button type="button" aria-label="영상 파일 지우기" onClick={() => { setVideo(null); delete uploaded.current.video; if (videoInput.current) videoInput.current.value = ""; }}><X size={16} aria-hidden="true" /></button></li>}
            </ul>}
            {showVideoLink && !video && <label>영상 주소<input type="url" value={videoLink} onChange={event => setVideoLink(event.target.value)} placeholder="https://youtu.be/…" /></label>}
            <p className={front.reviewHint}>파일 첨부는 로그인 후 가능해요. 사진 10MB · 영상 50MB까지.</p>
          </div>}
          <details className={front.reviewOptions}>
            <summary>작성 옵션</summary>
            <div className={styles.formRow}>
              <label>이름<input value={name} onChange={event => setName(event.target.value)} maxLength={50} placeholder="미입력 시 익명" autoComplete="nickname" /></label>
              <label>공개 범위<select value={String(isPublic)} onChange={event => setIsPublic(event.target.value === "true")}><option value="true">공개</option><option value="false" disabled={Boolean(photo || video || videoLink.trim())}>나만 보기 · 로그인 필요</option></select></label>
            </div>
            <VoiceDictation onText={text => setContent(prev => (prev ? `${prev} ${text}` : text).slice(0, maxLength))} />
          </details>
          <div className={styles.actions}><button className="q-editorial-cta" type="submit" disabled={busy || !content.trim() || content.trim().length > maxLength}>{busy ? "저장 중…" : "후기 저장"}</button></div>
        </fieldset>
        {message && <p role={saved ? "status" : "alert"} className={styles.notice}>{message} {saved && <Link href={isPublic ? "/archive" : "/archive?mine=true"}>저장된 기록 보기</Link>}</p>}
      </form>
    </details>
  </section>;
}
