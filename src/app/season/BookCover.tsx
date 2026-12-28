"use client";

import { useEffect, useState } from "react";
import styles from "./season.module.css";

// 표지는 /api/book-cover가 네이버·카카오·구글 도서 정보에서 자동으로 가져온다.
// 표지를 찾지 못한 경우에만 제목 타이포 카드로 대신한다.
export default function BookCover({ title, author }: { title: string; author: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const qs = new URLSearchParams({ title, author });
    fetch(`/api/book-cover?${qs.toString()}`, { cache: "force-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (alive && j?.coverUrl) setSrc(j.coverUrl); })
      .catch(() => {});

    return () => { alive = false; };
  }, [title, author]);

  if (src) {
    return <img className={styles.cover} src={src} alt={`${title} 표지`} loading="lazy" />;
  }
  return (
    <div className={styles.coverFallback} aria-label={`${title} 표지 준비 중`}>
      <span>{title}</span>
    </div>
  );
}
