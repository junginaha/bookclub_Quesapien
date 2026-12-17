-- 032: 나의 독서 기록 — 로그인한 본인만 읽고 쓴다. 재실행 안전.
CREATE TABLE IF NOT EXISTS public.reading_records (
  id         UUID PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  author     TEXT CHECK (char_length(author) <= 80),
  status     TEXT NOT NULL CHECK (status IN ('reading', 'done', 'want')),
  read_on    DATE,
  note       TEXT CHECK (char_length(note) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reading_records_user_idx ON public.reading_records (user_id, updated_at DESC);

ALTER TABLE public.reading_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.reading_records FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.reading_records TO authenticated;

DROP POLICY IF EXISTS reading_records_own ON public.reading_records;
CREATE POLICY reading_records_own ON public.reading_records
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

NOTIFY pgrst, 'reload schema';
