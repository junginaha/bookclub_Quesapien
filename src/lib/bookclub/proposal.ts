// 모임장 지원·북클럽 개설 신청 — 기존 bookclub_waitlist에 구분용 slug로 저장한다(DB 변경 없음).
//  - 모임장 지원:   club_slug = "host:apply"  (같은 번호로 다시 내면 내용만 새로 고친다)
//  - 북클럽 개설:   club_slug = "open:<제목키>|<제목>|<저자>"
import { buildRecSlug } from "./interest";

export const HOST_SLUG = "host:apply";
export const OPEN_PREFIX = "open:";

export const buildOpenSlug = (title: string, author: string) => OPEN_PREFIX + buildRecSlug(title, author).slice(4);

export type ParsedProposal = { kind: "host" } | { kind: "open"; title: string; author: string };

export function parseProposal(slug: string): ParsedProposal | null {
  if (slug === HOST_SLUG) return { kind: "host" };
  if (!slug.startsWith(OPEN_PREFIX)) return null;
  const [, title = "", author = ""] = slug.slice(OPEN_PREFIX.length).split("|");
  return { kind: "open", title, author };
}
