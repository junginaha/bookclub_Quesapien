-- 운영 DB에 빠진 것을 한 번에 적용하는 묶음 파일 (2026-10-28).
--
-- 마이그레이션 워크플로가 2026-08-02 이후 한 번도 성공하지 못해(저장소 시크릿
-- SUPABASE_ACCESS_TOKEN이 비어 있음) 021·023·024·026이 운영 DB에 적용되지 않았을 수 있다.
-- /api/admin/db-health 가 '빠진것'을 보고하면, 이 파일 전체를 Supabase 대시보드
-- SQL 에디터에 붙여넣고 한 번 실행하면 된다.
--
-- 네 파일 모두 재실행해도 안전하게(IF NOT EXISTS / CREATE OR REPLACE) 작성돼 있어,
-- 이미 적용된 항목이 섞여 있어도 그대로 실행하면 된다.
-- 원본은 supabase/migrations/ 아래 같은 번호의 파일이며, 이 파일은 그 복사본이다.

-- ======================================================================
-- 021_bookclub_applications.sql
-- ======================================================================
-- ============================================================
-- Migration 021: /bookclub IA 재구성 — 신청·대기자 저장
-- ============================================================
-- 이 저장소의 실행 환경은 라이브 Supabase 프로젝트에 대한 아웃바운드 네트워크
-- 접근이 없다(CLAUDE.md에 이미 기록된 기존 제약과 동일) — 운영자가 Supabase
-- 대시보드 SQL 에디터에 그대로 붙여넣어 실행해야 한다. 전부 IF NOT EXISTS/
-- OR REPLACE 패턴이라 여러 번 실행해도 안전하다.
--
-- 설계 메모:
-- - 이 마이그레이션은 기존 landing_book_clubs / landing_book_club_signups
--   (017/020)와 별개다. 신규 /bookclub은 클럽 데이터를 DB가 아니라
--   src/lib/bookclubs.ts 코드에 직접 갖고 있으므로(스펙 §B), FOR UPDATE로 잠글
--   클럽 행 자체가 없다 — 대신 club_slug 문자열에 대한 세션 어드바이저리 락으로
--   동시 신청을 직렬화한다.
-- - capacity(정원)는 이 DB에 없다 — 서버 액션이 src/lib/bookclubs.ts에서 읽어
--   RPC 인자로 넘긴다. RPC는 그 값과 현재 확정 신청 수를 비교해 정원 초과 시
--   자동으로 대기자로 전환한다(클라이언트 숫자로 판단하지 않음, §C-1).

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── 1. 신청 테이블 ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.bookclub_applications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_slug   TEXT NOT NULL,
  name        TEXT NOT NULL,
  phone       TEXT NOT NULL,  -- 숫자만 정규화해서 저장(하이픈 등 제거) — 유니크 판정용
  email       TEXT,
  note        TEXT,
  status      TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'canceled')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS bookclub_applications_slug_idx
  ON public.bookclub_applications (club_slug, status);

-- club_slug + phone 유니크(활성 신청 기준) — 스펙 §C-1 "중복 방지".
CREATE UNIQUE INDEX IF NOT EXISTS bookclub_applications_slug_phone_uidx
  ON public.bookclub_applications (club_slug, phone)
  WHERE status = 'confirmed';

ALTER TABLE public.bookclub_applications ENABLE ROW LEVEL SECURITY;

-- 이름·연락처 원문이 있는 테이블 — 공개 정책 없음. service_role만 접근.
REVOKE ALL ON TABLE public.bookclub_applications FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.bookclub_applications TO service_role;

-- ── 2. 대기자/알림 테이블 ────────────────────────────────────
-- club_slug가 NULL이면 "새 모임 열릴 때 안내"(사이드바 전체 알림).
CREATE TABLE IF NOT EXISTS public.bookclub_waitlist (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_slug    TEXT,
  name         TEXT NOT NULL,
  phone        TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  notified_at  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS bookclub_waitlist_slug_idx
  ON public.bookclub_waitlist (club_slug);

-- club_slug + phone 유니크. club_slug가 NULL인 행끼리도 phone 기준 중복을 막기
-- 위해 coalesce로 빈 문자열과 동일 취급한다(NULL은 유니크 인덱스에서 서로 다른
-- 값으로 취급되므로 그대로 두면 같은 번호로 여러 번 "알림 받기"가 쌓인다).
CREATE UNIQUE INDEX IF NOT EXISTS bookclub_waitlist_slug_phone_uidx
  ON public.bookclub_waitlist (COALESCE(club_slug, ''), phone);

ALTER TABLE public.bookclub_waitlist ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.bookclub_waitlist FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.bookclub_waitlist TO service_role;

-- ── 3. 신청 RPC — 정원 재검증 + 초과 시 자동 대기자 전환 ────────
CREATE OR REPLACE FUNCTION public.apply_to_bookclub(
  p_club_slug TEXT,
  p_capacity  INTEGER,
  p_name      TEXT,
  p_phone     TEXT,
  p_email     TEXT,
  p_note      TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_phone     TEXT;
  v_confirmed INTEGER;
  v_existing  UUID;
BEGIN
  v_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');

  IF p_club_slug IS NULL OR btrim(p_club_slug) = ''
     OR p_name IS NULL OR btrim(p_name) = '' OR char_length(btrim(p_name)) > 80
     OR v_phone = '' OR char_length(v_phone) < 9 OR char_length(v_phone) > 15
     OR p_capacity IS NULL OR p_capacity < 1 THEN
    RAISE EXCEPTION USING MESSAGE = 'invalid_input', ERRCODE = 'P0001';
  END IF;

  -- 같은 club_slug에 대한 동시 신청을 직렬화한다. clubs 테이블 행이 없으므로
  -- 어드바이저리 락으로 대체(트랜잭션 종료 시 자동 해제).
  PERFORM pg_advisory_xact_lock(hashtext(p_club_slug));

  SELECT id INTO v_existing
  FROM public.bookclub_applications
  WHERE club_slug = p_club_slug AND phone = v_phone AND status = 'confirmed';

  IF FOUND THEN
    RETURN jsonb_build_object('kind', 'duplicate');
  END IF;

  SELECT count(*)::INTEGER INTO v_confirmed
  FROM public.bookclub_applications
  WHERE club_slug = p_club_slug AND status = 'confirmed';

  IF v_confirmed < p_capacity THEN
    INSERT INTO public.bookclub_applications (club_slug, name, phone, email, note, status)
    VALUES (p_club_slug, btrim(p_name), v_phone, nullif(btrim(coalesce(p_email, '')), ''), nullif(btrim(coalesce(p_note, '')), ''), 'confirmed');
    RETURN jsonb_build_object('kind', 'confirmed');
  ELSE
    -- 방금 마감된 경우 — 신청이 아니라 대기자로 저장한다(클라이언트 숫자로
    -- 판단하지 않고 서버가 재검증한 결과).
    INSERT INTO public.bookclub_waitlist (club_slug, name, phone)
    VALUES (p_club_slug, btrim(p_name), v_phone)
    ON CONFLICT (COALESCE(club_slug, ''), phone) DO NOTHING;
    RETURN jsonb_build_object('kind', 'just_filled_waitlisted');
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.apply_to_bookclub(TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_to_bookclub(TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT)
  TO service_role;

-- ── 4. 대기자/알림 등록 RPC (이미 마감·책 선정 중·전체 알림) ──────
CREATE OR REPLACE FUNCTION public.join_bookclub_waitlist(
  p_club_slug TEXT, -- NULL이면 전체 알림
  p_name      TEXT,
  p_phone     TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_phone TEXT;
  v_existing UUID;
BEGIN
  v_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');

  IF p_name IS NULL OR btrim(p_name) = '' OR char_length(btrim(p_name)) > 80
     OR v_phone = '' OR char_length(v_phone) < 9 OR char_length(v_phone) > 15 THEN
    RAISE EXCEPTION USING MESSAGE = 'invalid_input', ERRCODE = 'P0001';
  END IF;

  SELECT id INTO v_existing
  FROM public.bookclub_waitlist
  WHERE COALESCE(club_slug, '') = COALESCE(p_club_slug, '') AND phone = v_phone;

  IF FOUND THEN
    RETURN jsonb_build_object('kind', 'duplicate');
  END IF;

  INSERT INTO public.bookclub_waitlist (club_slug, name, phone)
  VALUES (p_club_slug, btrim(p_name), v_phone);

  RETURN jsonb_build_object('kind', 'joined');
END;
$function$;

REVOKE ALL ON FUNCTION public.join_bookclub_waitlist(TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.join_bookclub_waitlist(TEXT, TEXT, TEXT)
  TO service_role;

COMMIT;

-- ======================================================================
-- 023_bookclub_interest_v2.sql
-- ======================================================================
-- 023: "읽고 싶어요" 신청서 확장 — 답변 받을 방법·남기실 말·동의 시각 저장.
-- 021(bookclub_waitlist, join_bookclub_waitlist)을 전제로 하며, 전부 재실행 안전(idempotent).
BEGIN;

ALTER TABLE public.bookclub_waitlist ADD COLUMN IF NOT EXISTS contact_method TEXT;
ALTER TABLE public.bookclub_waitlist ADD COLUMN IF NOT EXISTS memo TEXT;
ALTER TABLE public.bookclub_waitlist ADD COLUMN IF NOT EXISTS consented_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookclub_waitlist_contact_method_chk'
  ) THEN
    ALTER TABLE public.bookclub_waitlist
      ADD CONSTRAINT bookclub_waitlist_contact_method_chk
      CHECK (contact_method IS NULL OR contact_method IN ('sms', 'kakao', 'call'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookclub_waitlist_memo_len_chk'
  ) THEN
    ALTER TABLE public.bookclub_waitlist
      ADD CONSTRAINT bookclub_waitlist_memo_len_chk
      CHECK (memo IS NULL OR char_length(memo) <= 500);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.join_bookclub_interest(
  p_club_slug TEXT,
  p_name      TEXT,
  p_phone     TEXT,
  p_method    TEXT,
  p_memo      TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_phone TEXT;
  v_method TEXT;
  v_memo TEXT;
BEGIN
  v_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_method := coalesce(nullif(btrim(coalesce(p_method, '')), ''), 'sms');
  v_memo := nullif(btrim(coalesce(p_memo, '')), '');

  IF p_club_slug IS NULL OR btrim(p_club_slug) = ''
     OR p_name IS NULL OR btrim(p_name) = '' OR char_length(btrim(p_name)) > 80
     OR v_phone = '' OR char_length(v_phone) < 9 OR char_length(v_phone) > 15
     OR v_method NOT IN ('sms', 'kakao', 'call')
     OR (v_memo IS NOT NULL AND char_length(v_memo) > 500) THEN
    RAISE EXCEPTION USING MESSAGE = 'invalid_input', ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.bookclub_waitlist
    WHERE COALESCE(club_slug, '') = p_club_slug AND phone = v_phone
  ) THEN
    -- 다시 신청하면 연락 방법·남기실 말만 최신으로 갱신
    UPDATE public.bookclub_waitlist
      SET contact_method = v_method,
          memo = COALESCE(v_memo, memo),
          consented_at = now()
      WHERE COALESCE(club_slug, '') = p_club_slug AND phone = v_phone;
    RETURN jsonb_build_object('kind', 'duplicate');
  END IF;

  INSERT INTO public.bookclub_waitlist (club_slug, name, phone, contact_method, memo, consented_at)
  VALUES (p_club_slug, btrim(p_name), v_phone, v_method, v_memo, now());

  RETURN jsonb_build_object('kind', 'joined');
END;
$function$;

REVOKE ALL ON FUNCTION public.join_bookclub_interest(TEXT, TEXT, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.join_bookclub_interest(TEXT, TEXT, TEXT, TEXT, TEXT)
  TO service_role;

COMMIT;

-- ======================================================================
-- 024_reading_journey_interests.sql
-- ======================================================================
-- ============================================================
-- Migration 024: 독서여행(reading journey) 참여 의향 · 관심 표시
-- ============================================================
-- 2026→2027 은하수 히치하이커 독서여행의 "참여 의향 남기기"(journey)와
-- "조용히 읽는 모임 관심 표시"(quiet)를 실제로 저장한다.
-- 일정·장소·참가비가 확정되기 전이라 '예약/신청 확정'이 아니라 '의향'만 받는다.
-- 정식 신청은 확정 후 기존 bookclub_applications(021) 흐름으로 연다.
--
-- 안전성: 신규 테이블·뷰만 생성(IF NOT EXISTS). 기존 데이터 변경 없음.

CREATE TABLE IF NOT EXISTS public.reading_journey_interests (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_slug          TEXT NOT NULL,
  kind                  TEXT NOT NULL CHECK (kind IN ('journey', 'quiet')),
  user_id               UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  notify_channel        TEXT NOT NULL CHECK (notify_channel IN ('email', 'sms', 'call')),
  contact_value         TEXT NOT NULL,
  contact_hash          TEXT NOT NULL,
  contact_name          TEXT,
  privacy_consented_at  TIMESTAMPTZ NOT NULL,
  status                TEXT NOT NULL DEFAULT 'interested'
                        CHECK (status IN ('interested', 'applied', 'confirmed', 'canceled')),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.reading_journey_interests IS
  '독서여행 참여 의향/관심 표시. status: interested(의향) → applied(정식 신청) → confirmed(참가 확정). 연락처 원문은 서비스 롤 전용.';

CREATE UNIQUE INDEX IF NOT EXISTS reading_journey_interest_unique
  ON public.reading_journey_interests (journey_slug, kind, contact_hash)
  WHERE status <> 'canceled';

CREATE INDEX IF NOT EXISTS reading_journey_interest_slug_idx
  ON public.reading_journey_interests (journey_slug, kind) WHERE status <> 'canceled';

ALTER TABLE public.reading_journey_interests ENABLE ROW LEVEL SECURITY;
-- 정책 없음 = anon/authenticated 직접 접근 불가. 저장·조회는 서버 API(서비스 롤)만.
REVOKE ALL ON public.reading_journey_interests FROM anon, authenticated;

-- 공개 집계: 종류별 인원 수만(개인 식별 정보 없음).
CREATE OR REPLACE VIEW public.reading_journey_interest_counts AS
  SELECT journey_slug, kind, count(*)::int AS interest_count
  FROM public.reading_journey_interests
  WHERE status <> 'canceled'
  GROUP BY journey_slug, kind;

notify pgrst, 'reload schema';

-- ======================================================================
-- 026_bookclub_payment.sql — 유료 모임 결제 확인 기록 (2026-10-30 추가)
-- ======================================================================

ALTER TABLE public.bookclub_applications
  -- 결제 완료 시각. NULL이면 아직 확인되지 않은 것(무료 모임도 NULL).
  ADD COLUMN IF NOT EXISTS paid_at      TIMESTAMPTZ,
  -- PayApp 결제요청번호(mul_no) — 취소·대사(對査)에 쓴다. 중복 통보 방지용 키이기도 하다.
  ADD COLUMN IF NOT EXISTS payment_ref  TEXT,
  -- PayApp pay_state 원값(4 결제완료 / 9·64 승인취소 / 10 입금대기 등)을 그대로 남긴다.
  -- 뜻을 해석해 저장하면 나중에 PayApp이 값을 늘렸을 때 사실이 뭉개진다.
  ADD COLUMN IF NOT EXISTS payment_state TEXT;

-- 같은 mul_no로 두 번 통보가 와도 한 줄만 갱신되도록(PayApp은 재시도한다).
CREATE INDEX IF NOT EXISTS bookclub_applications_payment_ref_idx
  ON public.bookclub_applications (payment_ref)
  WHERE payment_ref IS NOT NULL;

-- 결제 확인된 신청만 빠르게 세기 위한 보조 인덱스.
CREATE INDEX IF NOT EXISTS bookclub_applications_paid_idx
  ON public.bookclub_applications (club_slug, paid_at)
  WHERE paid_at IS NOT NULL;

notify pgrst, 'reload schema';
-- ============================================================
-- Migration 027: 출석 기록
-- ============================================================
-- 지금까지 bookclub_applications에는 confirmed/canceled뿐이라 **누가 실제로 왔는지**
-- 를 적을 곳이 없었다. 그래서 세 가지를 못 만들고 있었다.
--   · 재참여율 (리더 중심 전환 같은 판단의 근거)
--   · "지난 모임에 N명이 오셨어요" (노쇼를 가장 크게 줄이는 규범 신호)
--   · 출석 연동 환급·시즌권
--
-- 두 칸을 따로 둔다. 둘 다 NULL이면 **"아직 확인 안 함"**이고, 그것은 노쇼와 다르다.
-- 불리언 하나로 두면 '확인 안 함'과 '안 옴'이 구별되지 않아 집계가 거짓말을 한다.
--
-- 안전성: ADD COLUMN IF NOT EXISTS만. 기존 컬럼·데이터를 건드리지 않는다. 재실행 안전.

ALTER TABLE public.bookclub_applications
  -- 참석 확인 시각. NULL이면 참석으로 기록되지 않은 것.
  ADD COLUMN IF NOT EXISTS attended_at  TIMESTAMPTZ,
  -- 노쇼로 표시한 시각. 참석과 동시에 설정되지 않는다(둘 중 하나만).
  ADD COLUMN IF NOT EXISTS no_show_at   TIMESTAMPTZ;

-- 참석자만 빠르게 세기 위한 보조 인덱스.
CREATE INDEX IF NOT EXISTS bookclub_applications_attended_idx
  ON public.bookclub_applications (club_slug, attended_at)
  WHERE attended_at IS NOT NULL;

-- 재참여 집계는 번호 기준이다(이 테이블에 user_id가 없다).
CREATE INDEX IF NOT EXISTS bookclub_applications_phone_attended_idx
  ON public.bookclub_applications (phone)
  WHERE attended_at IS NOT NULL;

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


-- 033: 가입 오류 수정 + 회원 정보 보호. 재실행 안전. 기존 행은 지우거나 바꾸지 않는다.
--
-- ⚠ 이 파일보다 앱이 먼저 배포돼 있어야 한다(본인 프로필을 서버 권한으로 읽는 코드).
--
-- 1) 가입: profiles.email이 NOT NULL인데 카카오는 이메일이 선택이라, 이메일 없이 동의하면
--    "Database error saving new user"로 가입이 통째로 실패했다(2026-12-15 운영 기록).
ALTER TABLE public.profiles ALTER COLUMN email DROP NOT NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_name text := coalesce(
    nullif(new.raw_user_meta_data->>'nickname', ''),
    nullif(new.raw_user_meta_data->>'name', ''),
    nullif(new.raw_user_meta_data->>'full_name', ''),
    nullif(new.raw_user_meta_data->>'user_name', ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    '새 회원'
  );
BEGIN
  INSERT INTO public.profiles (id, email, name, nickname, avatar_url)
  VALUES (new.id, new.email, v_name, v_name,
          coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'))
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;

-- 2) 회원 정보: 로그인한 회원이 다른 회원의 전화번호·이메일·위치를 읽을 수 있었고,
--    테이블 단위 UPDATE 권한이 남아 있어 자기 행의 is_operator·phone도 고칠 수 있었다.
--    (컬럼 단위 REVOKE는 테이블 단위 GRANT가 있으면 효과가 없다.)
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.profiles FROM anon, authenticated;
GRANT SELECT (id, name, nickname, avatar_url, bio, joined_at, session_count, question_count)
  ON public.profiles TO anon, authenticated;
GRANT UPDATE (name, nickname, avatar_url, bio) ON public.profiles TO authenticated;

-- 3) 예전 사용성 설문: 성함이 든 응답을 누구나 읽을 수 있었다. 화면은 내렸고, 자료도 닫는다.
DO $$
BEGIN
  IF to_regclass('public.ut_responses') IS NOT NULL THEN
    DROP POLICY IF EXISTS "anon can select" ON public.ut_responses;
    DROP POLICY IF EXISTS "anyone can insert" ON public.ut_responses;
    REVOKE ALL ON public.ut_responses FROM anon, authenticated;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';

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
