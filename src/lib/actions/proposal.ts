"use server";

import { createServiceClient } from "@/lib/supabase/server";
import { isRateLimited } from "@/lib/rate-limit";
import { notifyOwner } from "@/lib/notify";
import { titleKey } from "@/lib/bookclub/interest";
import { buildOpenSlug, HOST_SLUG } from "@/lib/bookclub/proposal";

export async function submitProposal(input: {
  kind: "host" | "open";
  title: string; author: string; extra: string; picked: string[];
  name: string; phone: string; method: string; memo: string; consent: boolean; website: string;
}): Promise<{ ok: true; kind: "joined" | "duplicate" } | { ok: false; error: string }> {
  if (input.website.trim()) return { ok: false, error: "요청을 확인하지 못했습니다." };
  if (!input.consent) return { ok: false, error: "개인정보 수집·이용에 동의해 주세요." };
  if (await isRateLimited()) return { ok: false, error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." };
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { ok: false, error: "연결이 준비되지 않았습니다. 잠시 후 다시 시도해 주세요." };
  }
  const open = input.kind === "open";
  const name = input.name.trim();
  const phone = input.phone.replace(/\D/g, "");
  const title = input.title.trim().slice(0, 80);
  if (open && !titleKey(title)) return { ok: false, error: "책 제목을 확인해 주세요." };
  if (!name || name.length > 80) return { ok: false, error: "이름을 확인해 주세요." };
  if (phone.length < 9 || phone.length > 15) return { ok: false, error: "휴대전화 번호를 확인해 주세요." };

  const memo = [
    input.picked.length && `선택: ${input.picked.slice(0, 10).map((p) => p.slice(0, 12)).join(", ")}`,
    input.extra.trim() && `${open ? "지역" : "책"}: ${input.extra.trim().slice(0, 80)}`,
    input.memo.trim().slice(0, 300),
  ].filter(Boolean).join("\n");

  try {
    // 남긴 내용이 핵심이라, 내용을 저장하지 못하는 구버전 RPC로는 넘기지 않는다.
    const { data, error } = await createServiceClient().rpc("join_bookclub_interest", {
      p_club_slug: open ? buildOpenSlug(title, input.author.trim()) : HOST_SLUG,
      p_name: name,
      p_phone: phone,
      p_method: ["sms", "kakao", "call"].includes(input.method) ? input.method : "sms",
      p_memo: memo.slice(0, 500),
    });
    if (error) {
      console.error("[proposal] save failed", error.message);
      return { ok: false, error: "저장하지 못했습니다. 잠시 후 다시 시도해 주세요." };
    }
    if ((data as { kind?: string } | null)?.kind !== "duplicate") {
      notifyOwner(open ? `새 북클럽 개설 신청 · ${title}` : "새 모임장 지원", [`이름: ${name}`, `연락처: ${phone}`, open && `책: ${title}${input.author.trim() ? ` · ${input.author.trim()}` : ""}`, memo]);
    }
    return { ok: true, kind: (data as { kind?: string } | null)?.kind === "duplicate" ? "duplicate" : "joined" };
  } catch {
    return { ok: false, error: "연결하지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }
}
