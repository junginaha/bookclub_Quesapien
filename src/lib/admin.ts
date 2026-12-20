// Vercel에 ADMIN_EMAILS가 빈 문자열로 들어가 있어도 운영자 기본 계정은 들어올 수 있게 한다.
export const ADMIN_EMAILS = (
  process.env.ADMIN_EMAILS?.trim() || "junginaha@gmail.com,kimjungin@qsapiens.com"
).split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

/**
 * 현재 요청자가 운영자인가. 예전에는 profiles.is_operator를 믿었는데, 회원이 자기 행을
 * 직접 고칠 수 있어(테이블 단위 UPDATE 권한이 남아 있었다) 스스로 운영자가 될 수 있었다.
 * 서버가 확인한 로그인 이메일만 기준으로 삼는다.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function isOperator(supabase: any): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  return isAdminEmail(user?.email);
}
