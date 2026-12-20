"use client";

import { getReviewLink } from "@/lib/archive/links";
import { getReviewVideoEmbed } from "@/lib/archive/video";

import { useState, useEffect, useRef, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import styles from "@/components/home/community-front.module.css";
import { GIANTS_ENABLED } from "@/lib/features";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Review = any;

type TabType = "reviews" | "mine" | "discussions";

export default function ArchiveClient({ initialReviews, composer }: { initialReviews: Review[]; composer: ReactNode }) {
  const searchParams = useSearchParams();
  // 예전 주소(?tab=cases 등)로 들어와도 빈 화면이 되지 않게, 있는 탭만 받는다.
  const asTab = (): TabType => {
    const tab = searchParams.get("tab");
    if (tab === "discussions" && GIANTS_ENABLED) return tab;
    return tab === "mine" || searchParams.get("mine") === "true" ? "mine" : "reviews";
  };
  const initialTab = asTab();
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [photoFilter, setPhotoFilter] = useState<"all" | "text" | "photo" | "video">("all");
  const [myReviews, setMyReviews] = useState<Review[]>([]);
  const [myLoading, setMyLoading] = useState(false);
  const myLoaded = useRef(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [discussions, setDiscussions] = useState<Review[]>([]);
  const [discussionsLoading, setDiscussionsLoading] = useState(false);
  const [discussionQuery, setDiscussionQuery] = useState("");

  useEffect(() => {
    setActiveTab(asTab());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (activeTab === "mine" && !myLoaded.current) {
      myLoaded.current = true;
      setMyLoading(true);
      fetch("/api/archive/mine")
        .then((r) => r.json())
        .then((d) => { setMyReviews(d.reviews ?? []); })
        .catch(() => {})
        .finally(() => setMyLoading(false));
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "discussions") return;
    setDiscussionsLoading(true);
    const params = new URLSearchParams();
    if (discussionQuery.trim()) params.set("q", discussionQuery.trim());
    const t = setTimeout(() => {
      fetch(`/api/giants/discussions?${params.toString()}`)
        .then((r) => r.json())
        .then((d) => { setDiscussions(d.discussions ?? []); })
        .catch(() => {})
        .finally(() => setDiscussionsLoading(false));
    }, discussionQuery ? 300 : 0);
    return () => clearTimeout(t);
  }, [activeTab, discussionQuery]);

  const handleDeleteReview = async (id: string) => {
    if (!confirm("기록을 삭제할까요?")) return;
    const res = await fetch(`/api/archive/review/${id}`, { method: "DELETE" });
    if (res.ok) setMyReviews((prev) => prev.filter((r) => r.id !== id));
  };

  const handleEditSave = async (id: string) => {
    const res = await fetch(`/api/archive/review/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: editContent }),
    });
    if (res.ok) {
      setMyReviews((prev) => prev.map((r) => r.id === id ? { ...r, content: editContent } : r));
      setEditingId(null);
    }
  };

  const filtered = photoFilter === "all" ? initialReviews : initialReviews.filter((r: Review) => photoFilter === "photo" ? Boolean(r.photo_url) : photoFilter === "video" ? Boolean(r.video_url) : !r.photo_url && !r.video_url);

  const TABS: { key: TabType; label: string }[] = [
    { key: "reviews", label: "북클럽 후기" },
    { key: "mine", label: "내가 남긴 기록" },
    ...(GIANTS_ENABLED ? [{ key: "discussions" as const, label: "발제문" }] : []),
  ];

  return (
    <div style={{ background: "var(--bg)" }}>

      <section className={styles.archiveMasthead}>
        <div className="q-editorial-wrap">
          <h1 className="q-editorial-title">아카이빙</h1>
          <p>북클럽에 다녀온 분들의 후기를 모았습니다.</p>
        </div>
      </section>
      {composer}
      <nav className={`q-editorial-wrap ${styles.archiveNav}`} aria-label="아카이빙 메뉴">
        {TABS.map((tab) => (
          <button type="button" key={tab.key} aria-pressed={activeTab === tab.key} onClick={() => setActiveTab(tab.key)}>
            {tab.label}
          </button>
        ))}
      </nav>

      {/* ── Tab Content ── */}
      <div className="q-editorial-wrap q-editorial-body">

        {/* ─ 후기 아카이브 ─ */}
        {activeTab === "reviews" && (
          <>
            {initialReviews.some((r: Review) => r.photo_url || r.video_url) && <div className={styles.archiveFilters} role="group" aria-label="후기 첨부 유형">
              {(["all", "text", "photo", "video"] as const).map((filter) => (
                <button type="button" key={filter} aria-pressed={photoFilter === filter} onClick={() => setPhotoFilter(filter)}>
                  {{ all: "전체", text: "글만", photo: "사진 포함", video: "영상 포함" }[filter]}
                </button>
              ))}
            </div>}

            {filtered.length === 0 ? (
              <div style={{ textAlign: "center", padding: "80px 0", color: "var(--muted)", fontFamily: "var(--font-noto-serif-kr), Georgia, serif", lineHeight: 1.75 }}>
                {initialReviews.length === 0
                  ? <>아직 남겨진 후기가 없습니다.<br />다녀온 모임의 이야기를 들려주세요.</>
                  : "이 유형의 기록은 아직 없어요."}
              </div>
            ) : (
              <div className="q-editorial-grid">
                {filtered.map((review: Review) => (
                  <div key={review.id} id={`review-${review.id}`} style={{
                    scrollMarginTop: 120,
                    minWidth: 0,
                    borderRadius: 12, overflow: "hidden",
                    border: "1px solid var(--line-soft)",
                    background: "rgba(255,255,255,0.5)",
                  }}>
                    {review.photo_url && (
                      <div style={{ position: "relative", height: 192, overflow: "hidden" }}>
                        <Image src={review.photo_url} alt="후기 사진" fill style={{ objectFit: "cover" }} sizes="(max-width:640px) 100vw, 33vw" />
                      </div>
                    )}
                    {review.video_url && <ReviewVideo url={review.video_url} />}
                    <ReviewLinks external={review.external_url} attachment={review.attachment_url} />
                    <div style={{ padding: "18px 20px", display: "flex", flexDirection: "column", gap: 10 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div style={{ width: 28, height: 28, borderRadius: "50%", background: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: "white" }}>
                          {(review.author?.name ?? review.author_name ?? "?")[0]}
                        </div>
                        <span style={{ fontSize: 13, fontWeight: 500, color: "var(--ink)" }}>
                          {review.author?.name ?? review.author_name ?? "익명"}
                        </span>
                      </div>
                      {review.quote && (
                        <blockquote style={{ fontFamily: "var(--font-noto-serif-kr), Georgia, serif", fontSize: 14, color: "var(--ink)", borderLeft: "2px solid var(--accent)", paddingLeft: 12, fontStyle: "normal" }}>
                          &ldquo;{review.quote}&rdquo;
                        </blockquote>
                      )}
                      <p style={{ fontSize: 13.5, color: "var(--ink-soft)", lineHeight: 1.7 }}>{review.content}</p>
                      <div style={{ fontSize: 11.5, color: "var(--muted)" }}>{formatDate(review.created_at)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ─ 내 아카이브 ─ */}
        {activeTab === "mine" && (
          <div>
            {myLoading ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "var(--muted)" }}>불러오는 중…</div>
            ) : myReviews.length === 0 ? (
              <div style={{ textAlign: "center", padding: "80px 0", color: "var(--muted)", lineHeight: 1.75, fontFamily: "var(--font-noto-serif-kr), Georgia, serif" }}>
                아직 내 기록이 없어요.<br />
                <a href="#testify" style={{ color: "var(--accent)", fontSize: 13.5, textDecoration: "none", marginTop: 8, display: "inline-block" }}>
                  첫 기록 남기기 →
                </a>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {myReviews.map((review: Review) => (
                  <div key={review.id} style={{
                    borderRadius: 14, overflow: "hidden",
                    border: "1px solid var(--line-soft)",
                    background: "rgba(255,255,255,0.5)",
                  }}>
                    {review.photo_url && (
                      <div style={{ position: "relative", height: 180, overflow: "hidden" }}>
                        <Image src={review.photo_url} alt="후기 사진" fill style={{ objectFit: "cover" }} sizes="100vw" />
                      </div>
                    )}
                    {review.video_url && <ReviewVideo url={review.video_url} />}
                    <ReviewLinks external={review.external_url} attachment={review.attachment_url} />
                    <div style={{ padding: "20px 24px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <span style={{
                            fontSize: 11, padding: "2px 8px", borderRadius: 9999,
                            background: review.is_approved ? "rgba(94,70,50,0.1)" : "rgba(245,158,11,0.1)",
                            color: review.is_approved ? "var(--accent)" : "#B45309",
                            letterSpacing: "0.06em", textTransform: "uppercase",
                          }}>
                            {review.is_approved ? "공개" : "비공개"}
                          </span>
                          <span style={{ fontSize: 11.5, color: "var(--muted)" }}>{formatDate(review.created_at)}</span>
                        </div>
                        <div style={{ display: "flex", gap: 8 }}>
                          {editingId !== review.id && (
                            <button
                              onClick={() => { setEditingId(review.id); setEditContent(review.content); }}
                              style={{ fontSize: 12.5, color: "var(--muted)", background: "none", border: "none", cursor: "pointer", fontFamily: "var(--font-noto-serif-kr), Georgia, serif" }}
                            >
                              수정
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteReview(review.id)}
                            style={{ fontSize: 12.5, color: "#EF4444", background: "none", border: "none", cursor: "pointer", fontFamily: "var(--font-noto-serif-kr), Georgia, serif" }}
                          >
                            삭제
                          </button>
                        </div>
                      </div>
                      {editingId === review.id ? (
                        <div>
                          <textarea
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            rows={4}
                            style={{
                              width: "100%", padding: "12px 14px", borderRadius: 10, fontSize: 14,
                              border: "1px solid var(--line-soft)", background: "rgba(255,255,255,0.7)",
                              color: "var(--ink)", outline: "none", resize: "vertical", boxSizing: "border-box",
                              lineHeight: 1.7, fontFamily: "var(--font-noto-serif-kr), Georgia, serif",
                            }}
                          />
                          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                            <button
                              onClick={() => handleEditSave(review.id)}
                              style={{
                                padding: "8px 20px", borderRadius: 9999, fontSize: 13.5,
                                background: "var(--ink)", color: "var(--cream-on-dark)",
                                border: "none", cursor: "pointer",
                                fontFamily: "var(--font-noto-serif-kr), Georgia, serif",
                              }}
                            >저장</button>
                            <button
                              onClick={() => setEditingId(null)}
                              style={{
                                padding: "8px 18px", borderRadius: 9999, fontSize: 13.5,
                                background: "transparent", color: "var(--muted)",
                                border: "1px solid var(--line-soft)", cursor: "pointer",
                                fontFamily: "var(--font-noto-serif-kr), Georgia, serif",
                              }}
                            >취소</button>
                          </div>
                        </div>
                      ) : (
                        <p style={{ fontSize: 14, color: "var(--ink-soft)", lineHeight: 1.75, fontFamily: "var(--font-noto-serif-kr), Georgia, serif" }}>
                          {review.content}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ─ 발제문 아카이브 ─ */}
        {activeTab === "discussions" && (
          <div>
            <p style={{ fontSize: 15, color: "var(--muted)", lineHeight: 1.75, maxWidth: 560, marginBottom: 24 }}>
              거인의 어깨에서 생성된 발제문 모음이에요. 책 제목, 주제, 인물명으로 검색해보세요.
            </p>
            <div style={{
              display: "flex", alignItems: "center", gap: 10,
              border: "1px solid var(--line-soft)", borderRadius: 9999, padding: "10px 18px",
              background: "rgba(255,255,255,0.6)", maxWidth: 480, marginBottom: 32,
            }}>
              <input
                value={discussionQuery}
                onChange={(e) => setDiscussionQuery(e.target.value)}
                placeholder="책 제목 · 주제 · 인물 검색"
                style={{ flex: 1, background: "none", border: "none", outline: "none", fontSize: 14, color: "var(--ink)" }}
              />
            </div>

            {discussionsLoading ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "var(--muted)" }}>불러오는 중…</div>
            ) : discussions.length === 0 ? (
              <div style={{ textAlign: "center", padding: "80px 0", color: "var(--muted)", fontFamily: "var(--font-noto-serif-kr), Georgia, serif", lineHeight: 1.75 }}>
                {discussionQuery
                  ? "검색 결과가 없어요."
                  : <>아직 저장된 발제가 없어요.<br /><Link href="/giants" style={{ color: "var(--accent)" }}>거인의 어깨에서 발제 만들어보기 →</Link></>}
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                {discussions.map((d: Review) => (
                  <div key={d.id} style={{
                    borderRadius: 16, overflow: "hidden",
                    border: "1px solid var(--line-soft)",
                    background: "rgba(255,255,255,0.4)",
                  }}>
                    <div style={{ padding: "24px 28px 0" }}>
                      <div style={{ fontSize: 11, letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 8 }}>
                        발제문 · {formatDate(d.created_at)}
                      </div>
                      <h3 style={{ fontFamily: "var(--font-noto-serif-kr), Georgia, serif", fontSize: 20, fontWeight: 400, color: "var(--ink)", marginBottom: 4 }}>
                        {d.book_title || d.topic || `${d.giant_name}의 발제`}
                      </h3>
                      <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 12 }}>
                        {d.giant_slug ? (
                          <Link href={`/giants/${d.giant_slug}`} style={{ color: "var(--accent)", textDecoration: "none" }}>{d.giant_name}</Link>
                        ) : (
                          <span style={{ color: "var(--accent)" }}>{d.giant_name}</span>
                        )}
                        {d.book_title && d.topic ? ` · ${d.topic}` : ""} · {d.author_name}
                      </p>
                      <p style={{ fontFamily: "var(--font-noto-serif-kr), Georgia, serif", fontSize: 14.5, color: "var(--ink-soft)", lineHeight: 1.8, marginBottom: 20 }}>
                        {d.statement}
                      </p>
                    </div>
                    <div style={{ padding: "0 28px 24px" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {(d.discussion_questions ?? []).map((q: string, i: number) => (
                          <div key={i} style={{
                            display: "flex", gap: 14, alignItems: "flex-start",
                            padding: "14px 16px", borderRadius: 10,
                            background: "rgba(255,255,255,0.5)",
                            border: "1px solid var(--line-soft)",
                          }}>
                            <span style={{ fontFamily: '"EB Garamond", Georgia, serif', fontSize: 22, fontStyle: "normal", color: "var(--accent)", opacity: 0.4, lineHeight: 1, flexShrink: 0, minWidth: 20 }}>
                              {String(i + 1)}
                            </span>
                            <p style={{ fontSize: 14, color: "var(--ink-soft)", lineHeight: 1.6 }}>{q}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
/* eslint-enable @typescript-eslint/no-explicit-any */


function ReviewVideo({ url }: { url: string }) {
  const embed = getReviewVideoEmbed(url);
  if (!embed) return <video src={url} controls playsInline preload="metadata" style={{ width: "100%", maxHeight: 240, background: "#14141d" }} />;
  return (
    <div>
      <iframe src={embed} title="북클럽 후기 영상" loading="lazy" allow="encrypted-media; picture-in-picture" allowFullScreen style={{ width: "100%", aspectRatio: "16 / 9", border: 0, display: "block" }} />
      <a href={url} target="_blank" rel="noopener noreferrer" style={{ display: "inline-block", padding: "8px 16px", fontSize: 13 }}>영상 원본 보기 ↗</a>
    </div>
  );
}

function ReviewLinks({ external, attachment }: { external?: string | null; attachment?: string | null }) {
  const link = external ? getReviewLink(external) : null;
  const file = attachment ? getReviewLink(attachment) : null;
  if (!link && !file) return null;
  return <div className={styles.reviewToolbar} style={{ padding: "10px 16px" }}>
    {file && <a href={file} target="_blank" rel="noopener noreferrer">첨부 PDF 열기 ↗</a>}
    {link && <a href={link} target="_blank" rel="noopener noreferrer">링크 열기 ↗</a>}
  </div>;
}
