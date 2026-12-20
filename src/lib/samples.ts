// 개발 초기에 넣은 예시 글 — 공개 화면에서 보이지 않게 거른다(2026-12-21 운영자 지시).
// DB 행은 지우지 않았다. 새 예시 글을 만들지 않는다(절대 원칙 8).

/** 007 시드 질문의 고정 id 앞부분. 실제 글은 gen_random_uuid()라 겹치지 않는다. */
const SAMPLE_QUESTION_PREFIX = "a1000001-0000-0000-0000-";

export function isSampleQuestion(id: string | null | undefined): boolean {
  return Boolean(id?.startsWith(SAMPLE_QUESTION_PREFIX));
}

/** schema.sql 시드 후기의 작성자 표기(이름 · 직업 · 나이까지 그대로인 것만). */
const SAMPLE_REVIEW_AUTHORS = new Set([
  "채현 · UX 디자이너 · 30",
  "진우 · 개발자 · 34",
  "윤서 · 에디터 · 28",
  "도연 · 대학원생 · 26",
  "하린 · 교사 · 39",
]);

export function withoutSampleReviews<T extends { author_name?: string | null }>(rows: T[] | null | undefined): T[] {
  return (rows ?? []).filter((r) => !SAMPLE_REVIEW_AUTHORS.has(r.author_name ?? ""));
}
