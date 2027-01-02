-- 034: 시즌 코너 관심 신청 — 이름·연락처만 받는다. 일시 예약은 모임이 모인 뒤 운영자와 의논해 정한다.
-- 재실행 안전. 클라이언트(anon/authenticated)는 직접 접근 불가, 서버(service role)만 쓴다.
CREATE TABLE IF NOT EXISTS public.season_interests (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_slug         TEXT NOT NULL CHECK (char_length(season_slug) BETWEEN 1 AND 60),
  contact_name        TEXT NOT NULL CHECK (char_length(contact_name) BETWEEN 1 AND 40),
  contact_value       TEXT NOT NULL CHECK (char_length(contact_value) BETWEEN 1 AND 254),
  contact_hash        TEXT NOT NULL CHECK (char_length(contact_hash) = 64),
  status              TEXT NOT NULL DEFAULT 'interested' CHECK (status IN ('interested', 'confirmed', 'canceled')),
  privacy_consented_at TIMESTAMPTZ NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS season_interests_season_contact_uidx
  ON public.season_interests (season_slug, contact_hash);

ALTER TABLE public.season_interests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.season_interests FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
