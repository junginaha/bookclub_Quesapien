// 내 다른 사이트가 보낸 요청인지 확인한다. Vercel이 각 사이트의 운영 배포에만 발급하는 서명(OIDC)을 쓴다.
// 비밀번호를 나눠 갖지 않으므로 새거나 바꿔 줄 값이 없다.
import { createPublicKey, verify, type JsonWebKey } from "node:crypto";

const ISSUER = "https://oidc.vercel.com/junginaha-1839s-projects";
const AUDIENCE = "https://vercel.com/junginaha-1839s-projects";
const TEAM = "team_TtFO3SBqOHjT52hU4Un5OsZu";
export const ONEDAYBOOKS_PROJECT = "prj_2xtrIgJZ0DB792Uh55OsXvnx0uwh";

type Key = JsonWebKey & { kid?: string };
let cache: { until: number; keys: Key[] } | null = null;

async function keys(): Promise<Key[]> {
  if (cache && cache.until > Date.now()) return cache.keys;
  const r = await fetch(`${ISSUER}/.well-known/jwks`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(`jwks ${r.status}`);
  cache = { keys: ((await r.json()) as { keys?: Key[] }).keys ?? [], until: Date.now() + 600_000 };
  return cache.keys;
}

export async function isFromProject(request: Request, projectId: string): Promise<boolean> {
  const auth = request.headers.get("authorization") ?? "";
  const parts = auth.startsWith("Bearer ") ? auth.slice(7).split(".") : [];
  if (parts.length !== 3) return false;
  try {
    const read = (p: string) => JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
    const head = read(parts[0]), c = read(parts[1]), now = Math.floor(Date.now() / 1000);
    if (head.alg !== "RS256" || !head.kid) return false;
    if (c.iss !== ISSUER || ![c.aud].flat().includes(AUDIENCE) || c.owner_id !== TEAM || c.project_id !== projectId) return false;
    if (c.environment !== "production" || !(c.exp > now) || c.nbf > now + 30) return false;
    const key = (await keys()).find((k) => k.kid === head.kid && k.kty === "RSA");
    return Boolean(key) && verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey({ key: key!, format: "jwk" }), Buffer.from(parts[2], "base64url"));
  } catch { return false; }
}
