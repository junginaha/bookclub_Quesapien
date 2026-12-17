// 신청류 서버 액션 공용 요청 빈도 제한(서버 전용, 인스턴스별).
import { headers } from "next/headers";

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT = 8;
const attempts = new Map<string, { count: number; resetAt: number }>();

async function clientKey(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

export async function isRateLimited(): Promise<boolean> {
  const now = Date.now();
  const key = await clientKey();
  const current = attempts.get(key);
  if (!current || current.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  current.count += 1;
  if (attempts.size > 500) {
    for (const [k, v] of attempts) if (v.resetAt <= now) attempts.delete(k);
  }
  return current.count > RATE_LIMIT;
}
