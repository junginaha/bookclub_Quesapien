/** 휴대전화 입력을 010-0000-0000 꼴로 보기 좋게. 저장은 서버에서 숫자만 남긴다. */
export function formatPhone(input: string): string {
  const d = input.replace(/\D/g, "").slice(0, 11);
  if (!/^01/.test(d)) return input.slice(0, 20);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
}
