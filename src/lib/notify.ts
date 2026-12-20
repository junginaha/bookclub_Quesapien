import { after } from "next/server";
import { Resend } from "resend";

/**
 * 새 예약·신청이 들어오면 운영자 본인 메일함으로 알린다. 회원에게는 보내지 않는다.
 *
 * 켜는 법: Vercel 환경변수 RESEND_API_KEY(junginaha@gmail.com으로 가입한 Resend 계정의 키).
 * 도메인 인증 전에는 onboarding@resend.dev가 **가입한 본인 주소로만** 보낼 수 있는데,
 * 여기서는 그것으로 충분하다. 키가 없으면 조용히 넘어가고 신청은 그대로 저장된다.
 */
export function notifyOwner(subject: string, lines: (string | false | null | undefined)[]): void {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return;
  const to = process.env.OWNER_NOTIFY_EMAIL?.trim() || "junginaha@gmail.com";
  const from = process.env.RESEND_FROM?.trim() || "질문하는 사람들 <onboarding@resend.dev>";
  after(async () => {
    try {
      const { error } = await new Resend(key).emails.send({
        from, to,
        subject: `[질문하는 사람들] ${subject}`.replace(/[\r\n]+/g, " ").slice(0, 150),
        text: [...lines.filter(Boolean), "", "신청 목록: https://www.qsapiens.com/admin/bookclub"].join("\n"),
      });
      if (error) console.error("[notify] send failed", error.message);
    } catch (e) {
      console.error("[notify] send failed", e instanceof Error ? e.message : e);
    }
  });
}
