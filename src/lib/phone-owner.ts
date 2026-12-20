/**
 * 이 번호를 다른 회원이 이미 쓰고 있는가. 저장 형식이 섞여 있어(하이픈 있음·없음)
 * 흔한 두 형식을 함께 본다.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function phoneTaken(db: any, digits: string, userId: string): Promise<boolean> {
  const forms = [digits];
  if (digits.length === 11) forms.push(`${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`);
  const { data } = await db.from("profiles").select("id").in("phone", forms).neq("id", userId).limit(1);
  return Boolean(data?.length);
}
