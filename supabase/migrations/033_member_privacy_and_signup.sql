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
