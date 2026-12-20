/** 밖에서 온 주소로 보내지 않는다 — 이 사이트 안의 경로만 받는다. */
export function safeNext(raw: string | null | undefined, fallback = "/"): string {
  return raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\") ? raw : fallback;
}
