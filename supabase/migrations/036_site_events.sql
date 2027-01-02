-- 036: 다른 사이트(원데이북스)에서 들어온 신청·문의 알림. 이름·연락처·내용은 담지 않는다. 여러 번 실행해도 안전하다.
CREATE TABLE IF NOT EXISTS public.site_events (
  site        TEXT NOT NULL CHECK (site IN ('onedaybooks')),
  ref         TEXT NOT NULL CHECK (char_length(ref) BETWEEN 1 AND 60),
  kind        TEXT NOT NULL CHECK (kind IN ('inquiry', 'application')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  checked_at  TIMESTAMPTZ,
  PRIMARY KEY (site, ref)
);
ALTER TABLE public.site_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_events FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_events TO service_role;
NOTIFY pgrst, 'reload schema';
