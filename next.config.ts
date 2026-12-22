import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

// 구 북클럽 한글 슬러그 → 신규 영문 슬러그 308 리다이렉트는 여기(redirects())가 아니라
// middleware.ts에서 처리한다 — /bookclub/[slug] 동적 라우트와 경로가 겹치는 문자열
// redirects()가 이 Next 버전(15.5.18) 프로덕션 서버에서 적용되지 않는 현상이 확인됐다
// (재현: next build && next start 후 구 슬러그 요청 시 308이 아니라 [slug]의
// notFound()가 응답함). middleware.ts의 bookclubRedirect()가 실제 처리를 맡는다.

const nextConfig: NextConfig = {
  // 미리보기 전용 브랜치: 미리보기 배포에는 Supabase 값이 없어 화면이 뜨지 않는다.
  // 접속되지 않는 자리표시 값만 넣어 화면만 보이게 한다(실제 DB에 닿지 않는다).
  env: process.env.VERCEL_ENV === "preview" && !process.env.NEXT_PUBLIC_SUPABASE_URL
    ? { NEXT_PUBLIC_SUPABASE_URL: "https://preview-placeholder.invalid", NEXT_PUBLIC_SUPABASE_ANON_KEY: "preview-placeholder" }
    : {},
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "**.supabase.co" },
    ],
  },
  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:3000", "www.qsapiens.com", "qsapiens.com"],
    },
  },
};

// org/project/auth token이 없으면 소스맵 업로드 등 빌드 플러그인은 조용히 스킵된다.
export default withSentryConfig(nextConfig, {
  silent: true,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  disableLogger: true,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
});
