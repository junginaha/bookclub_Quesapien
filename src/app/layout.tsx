import NavProgress from "@/components/common/NavProgress";
import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR, Noto_Serif_KR, EB_Garamond } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import { Toaster } from "sonner";
import { AuthProvider } from "@/contexts/AuthContext";
import { JsonLd } from "@/components/seo/JsonLd";
import { orgSchema, websiteSchema } from "@/lib/schema";
import KeycapSound from "@/components/common/KeycapSound";

const notoSansKR = Noto_Sans_KR({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"], variable: "--font-noto-sans-kr", display: "swap" });
const notoSerifKR = Noto_Serif_KR({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700", "900"], variable: "--font-noto-serif-kr", display: "swap" });
const ebGaramond = EB_Garamond({ subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], variable: "--font-eb-garamond", display: "swap" });
// 배민 주아체 — 키캡 버튼(.btn-keycap) 전용. 예전 jsDelivr CSS 링크는 404였고 렌더를
// 막고 있었다. 자체 호스팅 + preload 끔: 키캡이 있는 페이지에서만 내려받는다.
// 나눔펜 — 대출카드에 이름이 "적히는" 자리 전용(예약 완료 화면). BMJUA와 같은 이유로
// 자체 호스팅한다: Google Fonts의 CSS2 기본 응답에는 이 폰트의 한글 글리프가 없어서
// next/font로 받으면 한글이 폴백 고딕으로 떨어진다(헤드리스 브라우저로 확인).
// korean 서브셋 woff2만 두고, 이 화면에서만 내려받도록 preload는 끈다.
const nanumPen = localFont({ src: "../../public/fonts/NanumPenScript-korean.woff2", variable: "--font-nanum-pen", display: "swap", preload: false });
const bmjua = localFont({ src: "../../public/fonts/BMJUA.woff", variable: "--font-bmjua", display: "swap", preload: false });
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.qsapiens.com";

// 검색엔진 소유 확인 — 값이 있는 것만 출력한다(빈 메타 태그 방지).
const GOOGLE_VERIFICATION = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
// 네이버 서치어드바이저 소유확인 코드 (qsapiens.com, www.qsapiens.com 각각)
const NAVER_SITE_VERIFICATIONS = [
  "919b17d2492ff96ee5e3ff46f592885a0e11e6d6", // qsapiens.com
  "5df430b3e20d4215d49e3edb19f53886e4ebdeb8", // www.qsapiens.com
  ...(process.env.NEXT_PUBLIC_NAVER_SITE_VERIFICATION ? [process.env.NEXT_PUBLIC_NAVER_SITE_VERIFICATION] : []),
];
const verificationOther: Record<string, string | string[]> = {};
verificationOther["naver-site-verification"] = Array.from(new Set(NAVER_SITE_VERIFICATIONS));
if (process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION) verificationOther["msvalidate.01"] = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "질문하는 사람들 — 미래혁신형 북클럽", template: "%s | 질문하는 사람들" },
  description: "질문하는 사람들은 질문을 중심으로 사람과 책을 연결하는 오프라인 북토크 커뮤니티입니다. 서초구 선정 미래혁신형 북클럽. 질문 → 책 → 대화 → 사람 → 성장.",
  authors: [{ name: "질문하는 사람들" }],
  // iOS가 사업자등록번호(561-40-01548)를 전화번호로, 이메일을 주소로 자동 인식해
  // 링크·밑줄을 입히고 있었다 — 법정 기재사항이 화면에서 제일 튀는 요소가 됐다.
  formatDetection: { telephone: false, email: false, address: false },
  creator: "질문하는 사람들", publisher: "질문하는 사람들", category: "education",
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large", "max-video-preview": -1 } },
  openGraph: { title: "질문하는 사람들 — 미래혁신형 북클럽", description: "질문하는 사람들은 질문을 중심으로 사람과 책을 연결하는 오프라인 북토크 커뮤니티입니다.", type: "website", locale: "ko_KR", siteName: "질문하는 사람들", url: SITE_URL },
  twitter: { card: "summary_large_image", title: "질문하는 사람들 — 미래혁신형 북클럽", description: "질문으로 연결되는 지적 커뮤니티. 서초구 선정 미래혁신형 북클럽.", creator: "@qsapiens", site: "@qsapiens" },
  alternates: { canonical: SITE_URL, types: { "text/plain": `${SITE_URL}/llms.txt` } },
  ...(GOOGLE_VERIFICATION || Object.keys(verificationOther).length
    ? { verification: { ...(GOOGLE_VERIFICATION ? { google: GOOGLE_VERIFICATION } : {}), ...(Object.keys(verificationOther).length ? { other: verificationOther } : {}) } }
    : {}),
  other: { "application-name": "질문하는 사람들", "mobile-web-app-capable": "yes", "apple-mobile-web-app-capable": "yes", "apple-mobile-web-app-status-bar-style": "default", "apple-mobile-web-app-title": "질문하는 사람들" },
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width", initialScale: 1, maximumScale: 5,
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F4EFE5" }, { media: "(prefers-color-scheme: dark)", color: "#1C1F26" }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ko" className={`${notoSansKR.variable} ${notoSerifKR.variable} ${ebGaramond.variable} ${nanumPen.variable} ${bmjua.variable}`}>
    <body className="min-h-screen antialiased">
      <JsonLd data={orgSchema()} />
      <JsonLd data={websiteSchema()} />
      <script dangerouslySetInnerHTML={{ __html: `if('serviceWorker' in navigator){navigator.serviceWorker.register('/sw.js').catch(()=>{})}` }} />
      {/* 방문 통계 — Vercel Web Analytics(무료, 쿠키 없음). 패키지 없이 Vercel이 제공하는 스크립트를 쓴다.
          대시보드에서 Analytics를 켜야 수집된다. 운영 주소에서만 불러온다. */}
      {process.env.VERCEL_ENV === "production" && (
        <>
          <script dangerouslySetInnerHTML={{ __html: `window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};` }} />
          <script defer src="/_vercel/insights/script.js" />
        </>
      )}
      <NavProgress />
      <KeycapSound />
      <AuthProvider>{children}</AuthProvider>
      <Toaster position="bottom-center" toastOptions={{ style: { background: "#1C1F26", color: "#ECE3CF", border: "none", borderRadius: "12px", fontFamily: "var(--font-noto-sans-kr)" } }} />
    </body>
  </html>;
}
