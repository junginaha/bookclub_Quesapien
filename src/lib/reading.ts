// 나의 독서 기록 — 화면·서버 공용 타입과 값 검사.
export const READING_STATUS = [
  { id: "reading", label: "읽는 중" },
  { id: "done", label: "다 읽음" },
  { id: "want", label: "읽고 싶음" },
] as const;

export interface ReadingRecord {
  id: string;
  title: string;
  author: string;
  status: (typeof READING_STATUS)[number]["id"];
  /** YYYY-MM-DD 또는 빈 문자열 */
  readOn: string;
  note: string;
  updatedAt: string;
}

export const NOTE_MAX = 1000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 저장해도 되는 값만 남긴다. 제목이 없거나 형식이 어긋나면 null. */
export function cleanRecord(v: unknown): ReadingRecord | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const str = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");
  const title = str(r.title, 120);
  const status = READING_STATUS.find((s) => s.id === r.status)?.id;
  if (!title || !status || typeof r.id !== "string" || !UUID.test(r.id)) return null;
  const readOn = str(r.readOn, 10);
  const updated = Date.parse(str(r.updatedAt, 40));
  return {
    id: r.id, title, status, author: str(r.author, 80), note: str(r.note, NOTE_MAX),
    readOn: /^\d{4}-\d{2}-\d{2}$/.test(readOn) && !Number.isNaN(Date.parse(readOn)) ? readOn : "",
    updatedAt: new Date(Number.isNaN(updated) ? Date.now() : updated).toISOString(),
  };
}
