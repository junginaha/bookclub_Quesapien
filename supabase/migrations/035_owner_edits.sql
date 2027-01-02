-- 035: 관리자 화면에서 고친 값(모임 일정·문구)을 담는 표. 여러 번 실행해도 안전하다.
-- kind='session' → key는 모임 주소(slug), value는 바뀐 칸만. kind='text' → key는 문구 이름, value는 {"text": "..."}.
-- 줄이 없으면 코드에 적힌 처음 값을 쓴다. 줄을 지우면 처음 값으로 돌아간다.
CREATE TABLE IF NOT EXISTS public.site_edits (
  kind        TEXT NOT NULL CHECK (kind IN ('session', 'text')),
  key         TEXT NOT NULL CHECK (char_length(key) BETWEEN 1 AND 120),
  value       JSONB NOT NULL,
  updated_by  TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, key)
);
ALTER TABLE public.site_edits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_edits FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_edits TO service_role;

-- 024의 집계 뷰: 서버(서비스 롤)만 읽는다.
DO $$
BEGIN
  IF to_regclass('public.reading_journey_interest_counts') IS NOT NULL THEN
    ALTER VIEW public.reading_journey_interest_counts SET (security_invoker = true);
    REVOKE ALL ON public.reading_journey_interest_counts FROM anon, authenticated;
    GRANT SELECT ON public.reading_journey_interest_counts TO service_role;
  END IF;
END $$;
NOTIFY pgrst, 'reload schema';
