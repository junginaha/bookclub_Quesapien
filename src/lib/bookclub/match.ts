/**
 * 내게 맞는 북클럽 찾기 — 고른 답으로 **실제로 열리는 모임**만 추린다.
 * 주제 표시는 각 책의 소개글(data.ts bookIntro·summary)을 근거로 붙였다.
 * 표시가 없는 모임도 목록에서 빠지지 않고 날짜순으로 뒤에 선다.
 */
import type { BookClubSession } from "./types";
import { daysUntilStart, getStatus, sortByStart } from "./selectors";

export const TOPICS = [
  { id: "self", label: "나를 돌아보는 책" },
  { id: "people", label: "사람과 관계" },
  { id: "society", label: "사회와 미래" },
  { id: "classic", label: "고전과 소설" },
] as const;
export const WHENS = [
  { id: "soon", label: "한 달 안에" },
  { id: "later", label: "천천히 읽고" },
] as const;
export const STYLES = [
  { id: "first", label: "북클럽이 처음이에요", tip: "첫날 진행 순서를 미리 볼 수 있어요.", href: "/guide/how-to-find-bookclub" },
  { id: "alone", label: "혼자 가요", tip: "혼자 오시는 분을 위한 안내를 준비했어요.", href: "/guide/going-alone-bookclub" },
  { id: "quiet", label: "듣는 편이 편해요", tip: "듣기만 하셔도 됩니다. 조용한 분을 위한 안내예요.", href: "/guide/introvert-bookclub" },
] as const;

export type TopicId = (typeof TOPICS)[number]["id"];
export type WhenId = (typeof WHENS)[number]["id"];
export type StyleId = (typeof STYLES)[number]["id"];

const TOPIC_OF: Record<string, TopicId[]> = {
  "youth-reading": ["classic", "self"],
  "comfort-crisis": ["self"],
  "cutoff-society": ["people", "society"],
  scarcity: ["society", "self"],
  "snake-brain": ["people"],
  "homo-deus": ["society"],
  "east-of-eden": ["classic", "people"],
};

const SOON_DAYS = 31;

export function matchSessions(sessions: BookClubSession[], topic?: TopicId, when?: WhenId): BookClubSession[] {
  const score = (s: BookClubSession) => {
    const soon = daysUntilStart(s) <= SOON_DAYS;
    return (topic && TOPIC_OF[s.slug]?.includes(topic) ? 2 : 0) + (when && (when === "soon") === soon ? 1 : 0);
  };
  return sessions
    .filter((s) => getStatus(s) === "open")
    .sort((a, b) => score(b) - score(a) || sortByStart(a, b))
    .slice(0, 3);
}

export const topicLabels = (slug: string) =>
  (TOPIC_OF[slug] ?? []).map((id) => TOPICS.find((t) => t.id === id)!.label);
