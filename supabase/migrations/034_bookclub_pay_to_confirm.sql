-- ============================================================
-- Migration 034: 결제해야 확정 · 24시간 미결제 시 자리 반납 · 취소·환불 기록
-- ============================================================
-- 약관(/terms#refund)은 "결제가 확인되면 참여가 확정"이라고 하는데, 지금까지는
-- 유료 모임도 신청하는 순간 status='confirmed'로 저장됐다. 결제하지 않은 사람이
-- 자리를 계속 차지했고, 취소·환불을 적을 칸도 없었다.
--
-- 이 마이그레이션이 하는 일
--   1. 상태에 'pending'(결제 대기)을 더한다. 유료 모임 신청은 pending으로 들어가고,
--      hold_expires_at(신청 후 24시간, 모임 시작이 더 빠르면 시작 시각)까지 자리를 잡아 둔다.
--   2. 결제 통보(PayApp pay_state=4)가 오면 pending → confirmed.
--   3. 시간이 지나도 결제가 없으면 자리를 돌려준다(status='canceled', cancel_reason='unpaid').
--      신청·결제·관리 화면이 열릴 때마다 release_unpaid_bookclub_holds()가 정리하고,
--      정원 계산은 만료된 pending을 아예 세지 않으므로 정리 전에도 자리는 이미 비어 있다.
--   4. 취소 사유·환불 상태·환불 금액·운영 메모 칸을 만든다.
--   5. 027(출석 기록) 칸이 운영 DB에 빠져 있어 함께 넣는다(같은 문장, 재실행 안전).
--
-- 안전성
--   - 기존 행·값은 바꾸지 않는다. 이미 confirmed인 예약은 그대로 confirmed다.
--   - ADD COLUMN IF NOT EXISTS / CREATE OR REPLACE / IF NOT EXISTS만 쓴다. 재실행 안전.
--   - 기존 apply_to_bookclub(021)는 지우지 않는다. 지금 운영 중인 앱이 배포 전까지
--     그것을 계속 부르기 때문이다. 새 앱은 apply_to_bookclub_v2를 부른다.
--   - 021을 다시 실행해도(.github/workflows/migrate.yml) 이 파일의 함수는 덮어쓰이지 않는다.

BEGIN;

-- ── 1. 칸 ─────────────────────────────────────────────────────
ALTER TABLE public.bookclub_applications
  ADD COLUMN IF NOT EXISTS attended_at     TIMESTAMPTZ,   -- 027과 같음
  ADD COLUMN IF NOT EXISTS no_show_at      TIMESTAMPTZ,   -- 027과 같음
  ADD COLUMN IF NOT EXISTS fee             INTEGER,       -- 신청 당시 참여비(원). NULL이면 기록 전 신청
  ADD COLUMN IF NOT EXISTS hold_expires_at TIMESTAMPTZ,   -- pending 자리가 풀리는 시각
  ADD COLUMN IF NOT EXISTS canceled_at     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancel_reason   TEXT,          -- member / unpaid / admin / payment_canceled
  ADD COLUMN IF NOT EXISTS refund_state    TEXT,          -- needed / done / partial
  ADD COLUMN IF NOT EXISTS refund_amount   INTEGER,       -- 실제로 돌려준 금액(원)
  ADD COLUMN IF NOT EXISTS refunded_at     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS admin_memo      TEXT;

-- 상태에 pending 추가. 이름이 정해진 CHECK만 바꾼다.
ALTER TABLE public.bookclub_applications
  DROP CONSTRAINT IF EXISTS bookclub_applications_status_check;
ALTER TABLE public.bookclub_applications
  ADD CONSTRAINT bookclub_applications_status_check
  CHECK (status IN ('pending', 'confirmed', 'canceled'));

ALTER TABLE public.bookclub_applications
  DROP CONSTRAINT IF EXISTS bookclub_applications_cancel_reason_check;
ALTER TABLE public.bookclub_applications
  ADD CONSTRAINT bookclub_applications_cancel_reason_check
  CHECK (cancel_reason IS NULL OR cancel_reason IN ('member', 'unpaid', 'admin', 'payment_canceled'));

ALTER TABLE public.bookclub_applications
  DROP CONSTRAINT IF EXISTS bookclub_applications_refund_state_check;
ALTER TABLE public.bookclub_applications
  ADD CONSTRAINT bookclub_applications_refund_state_check
  CHECK (refund_state IS NULL OR refund_state IN ('needed', 'done', 'partial'));

-- 한 사람(번호)이 한 모임에 살아 있는 신청은 하나만 — 결제 대기 포함.
CREATE UNIQUE INDEX IF NOT EXISTS bookclub_applications_active_uidx
  ON public.bookclub_applications (club_slug, phone)
  WHERE status IN ('pending', 'confirmed');
-- 위 인덱스가 confirmed까지 덮으므로 옛 인덱스는 필요 없다.
DROP INDEX IF EXISTS public.bookclub_applications_slug_phone_uidx;

CREATE INDEX IF NOT EXISTS bookclub_applications_hold_idx
  ON public.bookclub_applications (hold_expires_at)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS bookclub_applications_attended_idx
  ON public.bookclub_applications (club_slug, attended_at)
  WHERE attended_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS bookclub_applications_phone_attended_idx
  ON public.bookclub_applications (phone)
  WHERE attended_at IS NOT NULL;

-- ── 2. 시간이 지난 결제 대기 자리 돌려주기 ───────────────────────
CREATE OR REPLACE FUNCTION public.release_unpaid_bookclub_holds(p_club_slug TEXT DEFAULT NULL)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE public.bookclub_applications
     SET status = 'canceled',
         canceled_at = hold_expires_at,
         cancel_reason = 'unpaid'
   WHERE status = 'pending'
     AND paid_at IS NULL
     AND hold_expires_at IS NOT NULL
     AND hold_expires_at <= now()
     AND (p_club_slug IS NULL OR club_slug = p_club_slug);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.release_unpaid_bookclub_holds(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_unpaid_bookclub_holds(TEXT) TO service_role;

-- 자리를 차지하는 신청 수 — 확정 + 아직 만료되지 않은 결제 대기.
CREATE OR REPLACE FUNCTION public.bookclub_taken_seats(p_club_slug TEXT)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT count(*)::INTEGER
    FROM public.bookclub_applications
   WHERE club_slug = p_club_slug
     AND (status = 'confirmed'
          OR (status = 'pending' AND (hold_expires_at IS NULL OR hold_expires_at > now())));
$function$;

REVOKE ALL ON FUNCTION public.bookclub_taken_seats(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bookclub_taken_seats(TEXT) TO service_role;

-- ── 3. 신청 v2 — 유료면 결제 대기로 자리만 잡는다 ────────────────
CREATE OR REPLACE FUNCTION public.apply_to_bookclub_v2(
  p_club_slug  TEXT,
  p_capacity   INTEGER,
  p_fee        INTEGER,
  p_hold_until TIMESTAMPTZ,
  p_name       TEXT,
  p_phone      TEXT,
  p_email      TEXT,
  p_note       TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_phone    TEXT;
  v_taken    INTEGER;
  v_row      public.bookclub_applications%ROWTYPE;
  v_paid     BOOLEAN;
BEGIN
  v_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_paid  := coalesce(p_fee, 0) > 0;

  IF p_club_slug IS NULL OR btrim(p_club_slug) = ''
     OR p_name IS NULL OR btrim(p_name) = '' OR char_length(btrim(p_name)) > 80
     OR v_phone = '' OR char_length(v_phone) < 9 OR char_length(v_phone) > 15
     OR p_capacity IS NULL OR p_capacity < 1
     OR (v_paid AND (p_hold_until IS NULL OR p_hold_until <= now())) THEN
    RAISE EXCEPTION USING MESSAGE = 'invalid_input', ERRCODE = 'P0001';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_club_slug));
  PERFORM public.release_unpaid_bookclub_holds(p_club_slug);

  SELECT * INTO v_row
    FROM public.bookclub_applications
   WHERE club_slug = p_club_slug AND phone = v_phone AND status IN ('pending', 'confirmed')
   LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('kind', 'duplicate', 'status', v_row.status,
                              'hold_expires_at', v_row.hold_expires_at,
                              'paid', v_row.paid_at IS NOT NULL);
  END IF;

  v_taken := public.bookclub_taken_seats(p_club_slug);

  IF v_taken < p_capacity THEN
    INSERT INTO public.bookclub_applications
      (club_slug, name, phone, email, note, status, fee, hold_expires_at)
    VALUES
      (p_club_slug, btrim(p_name), v_phone,
       nullif(btrim(coalesce(p_email, '')), ''), nullif(btrim(coalesce(p_note, '')), ''),
       CASE WHEN v_paid THEN 'pending' ELSE 'confirmed' END,
       coalesce(p_fee, 0),
       CASE WHEN v_paid THEN p_hold_until ELSE NULL END)
    RETURNING * INTO v_row;
    IF v_paid THEN
      RETURN jsonb_build_object('kind', 'pending', 'hold_expires_at', v_row.hold_expires_at);
    END IF;
    RETURN jsonb_build_object('kind', 'confirmed');
  END IF;

  INSERT INTO public.bookclub_waitlist (club_slug, name, phone)
  VALUES (p_club_slug, btrim(p_name), v_phone)
  ON CONFLICT (COALESCE(club_slug, ''), phone) DO NOTHING;
  RETURN jsonb_build_object('kind', 'just_filled_waitlisted');
END;
$function$;

REVOKE ALL ON FUNCTION public.apply_to_bookclub_v2(TEXT, INTEGER, INTEGER, TIMESTAMPTZ, TEXT, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_to_bookclub_v2(TEXT, INTEGER, INTEGER, TIMESTAMPTZ, TEXT, TEXT, TEXT, TEXT)
  TO service_role;

-- ── 4. 결제 통보 기록 — PayApp feedbackurl이 부른다 ───────────────
-- p_state: PayApp pay_state 원값. 4 결제완료 / 9·64 승인취소(전액) / 70·71 부분취소 / 그 밖은 기록만.
-- 돌려주는 kind:
--   confirmed     결제 대기 → 확정
--   paid          이미 확정된 예약(옛 방식)에 결제 기록만 더함
--   already       같은 결제번호로 이미 기록됨(PayApp 재시도)
--   revived       자리가 풀린 뒤 결제가 들어왔고 자리가 남아 다시 확정
--   paid_no_seat  자리가 풀린 뒤 결제가 들어왔는데 자리가 없음 → 환불 필요
--   paid_canceled 취소한 신청에 결제가 들어옴 → 환불 필요
--   refunded / partial_refund / recorded / not_found
CREATE OR REPLACE FUNCTION public.record_bookclub_payment(
  p_club_slug TEXT,
  p_phone     TEXT,
  p_capacity  INTEGER,
  p_mul_no    TEXT,
  p_state     TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_phone TEXT := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_row   public.bookclub_applications%ROWTYPE;
  v_state TEXT := btrim(coalesce(p_state, ''));
BEGIN
  IF p_club_slug IS NULL OR v_phone = '' THEN
    RETURN jsonb_build_object('kind', 'not_found');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_club_slug));
  -- 시간이 지난 결제 대기를 먼저 정리한다. 그래야 늦게 들어온 결제가 그사이
  -- 다른 사람에게 넘어간 자리를 다시 차지하지 않는다(아래 revived 판단).
  PERFORM public.release_unpaid_bookclub_holds(p_club_slug);

  -- 어느 신청인가: 같은 결제번호 → 살아 있는 신청 → 가장 최근에 취소된 신청 순.
  SELECT * INTO v_row FROM public.bookclub_applications
   WHERE club_slug = p_club_slug AND phone = v_phone
     AND p_mul_no IS NOT NULL AND payment_ref = p_mul_no
   ORDER BY created_at DESC LIMIT 1;
  IF NOT FOUND THEN
    SELECT * INTO v_row FROM public.bookclub_applications
     WHERE club_slug = p_club_slug AND phone = v_phone AND status IN ('pending', 'confirmed')
     ORDER BY created_at DESC LIMIT 1;
  END IF;
  IF NOT FOUND THEN
    SELECT * INTO v_row FROM public.bookclub_applications
     WHERE club_slug = p_club_slug AND phone = v_phone AND status = 'canceled'
     ORDER BY coalesce(canceled_at, created_at) DESC LIMIT 1;
  END IF;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('kind', 'not_found');
  END IF;

  -- 결제 완료
  IF v_state = '4' THEN
    IF v_row.paid_at IS NOT NULL AND v_row.payment_ref IS NOT DISTINCT FROM p_mul_no THEN
      RETURN jsonb_build_object('kind', 'already', 'id', v_row.id);
    END IF;

    UPDATE public.bookclub_applications
       SET paid_at = coalesce(paid_at, now()), payment_ref = p_mul_no, payment_state = v_state
     WHERE id = v_row.id;

    IF v_row.status = 'pending' THEN
      UPDATE public.bookclub_applications
         SET status = 'confirmed', hold_expires_at = NULL
       WHERE id = v_row.id;
      RETURN jsonb_build_object('kind', 'confirmed', 'id', v_row.id);
    ELSIF v_row.status = 'confirmed' THEN
      RETURN jsonb_build_object('kind', 'paid', 'id', v_row.id);
    ELSIF v_row.cancel_reason = 'unpaid'
          AND public.bookclub_taken_seats(p_club_slug) < coalesce(p_capacity, 0) THEN
      UPDATE public.bookclub_applications
         SET status = 'confirmed', canceled_at = NULL, cancel_reason = NULL, hold_expires_at = NULL
       WHERE id = v_row.id;
      RETURN jsonb_build_object('kind', 'revived', 'id', v_row.id);
    ELSE
      UPDATE public.bookclub_applications SET refund_state = 'needed' WHERE id = v_row.id;
      RETURN jsonb_build_object('kind',
        CASE WHEN v_row.cancel_reason = 'unpaid' THEN 'paid_no_seat' ELSE 'paid_canceled' END,
        'id', v_row.id);
    END IF;
  END IF;

  -- 전액 승인취소 = 환불 완료. 살아 있던 신청이면 자리도 돌려준다.
  IF v_state IN ('9', '64') THEN
    UPDATE public.bookclub_applications
       SET payment_state = v_state,
           payment_ref = coalesce(payment_ref, p_mul_no),
           refund_state = 'done',
           refund_amount = coalesce(refund_amount, fee),
           refunded_at = coalesce(refunded_at, now()),
           status = 'canceled',
           canceled_at = coalesce(canceled_at, now()),
           cancel_reason = coalesce(cancel_reason, 'payment_canceled'),
           hold_expires_at = NULL
     WHERE id = v_row.id;
    RETURN jsonb_build_object('kind', 'refunded', 'id', v_row.id);
  END IF;

  -- 부분취소 — 금액은 운영자가 관리 화면에서 적는다. 참석 여부는 바꾸지 않는다.
  IF v_state IN ('70', '71') THEN
    UPDATE public.bookclub_applications
       SET payment_state = v_state,
           payment_ref = coalesce(payment_ref, p_mul_no),
           refund_state = 'partial',
           refunded_at = coalesce(refunded_at, now())
     WHERE id = v_row.id;
    RETURN jsonb_build_object('kind', 'partial_refund', 'id', v_row.id);
  END IF;

  -- 그 밖(1 요청 / 8·32 요청취소 / 10 입금대기 등)은 사실만 남긴다.
  UPDATE public.bookclub_applications
     SET payment_state = v_state,
         payment_ref = coalesce(payment_ref, p_mul_no)
   WHERE id = v_row.id AND paid_at IS NULL;
  RETURN jsonb_build_object('kind', 'recorded', 'id', v_row.id);
END;
$function$;

REVOKE ALL ON FUNCTION public.record_bookclub_payment(TEXT, TEXT, INTEGER, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_bookclub_payment(TEXT, TEXT, INTEGER, TEXT, TEXT)
  TO service_role;

-- ── 5. 로그인 실패 기록 — 원인을 나중에 확인할 수 있게 ─────────────
-- 개인정보는 남기지 않는다(이메일·이름·IP 없음). 공급자와 오류 문구, 화면 경로만.
CREATE TABLE IF NOT EXISTS public.auth_failures (
  id          BIGSERIAL PRIMARY KEY,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  provider    TEXT,
  stage       TEXT NOT NULL,          -- provider(공급자가 돌려준 오류) / exchange(코드 교환 실패) / no_code
  reason      TEXT,
  user_agent  TEXT
);
ALTER TABLE public.auth_failures ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.auth_failures FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.auth_failures TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.auth_failures_id_seq TO service_role;

-- ── 6. 보안 경고 정리(우리 쪽에서 고칠 수 있는 것만) ───────────────
-- 검색 경로가 고정되지 않은 함수 세 개. 동작은 그대로다.
-- (spatial_ref_sys·st_estimatedextent 경고는 PostGIS 소유 객체라 이 계정 권한으로는
--  바꿀 수 없다 — REVOKE가 아무 일도 하지 않는다. CLAUDE.md 2026-12-23 기록 참고.)
ALTER FUNCTION public.touch_updated_at() SET search_path = pg_catalog, public;
ALTER FUNCTION public.increment_answers_count() SET search_path = pg_catalog, public;
DO $$
BEGIN
  IF to_regprocedure('public.nearby_book_clubs(double precision,double precision,double precision)') IS NOT NULL THEN
    EXECUTE 'ALTER FUNCTION public.nearby_book_clubs(double precision,double precision,double precision) SET search_path = pg_catalog, public';
  END IF;
END $$;

COMMIT;
