// 관리자 화면(/admin → 문구)에서 고칠 수 있는 문구 목록. fallback이 처음 값이고,
// 고친 값은 site_edits(035)에 담긴다. 항목을 늘리려면 여기에 한 줄 더하고 화면에서 읽으면 된다.

export const SITE_TEXTS = {
  "home.title": { page: "홈", label: "큰 제목", fallback: "책 이야기만\n하려고 *했는데요.*", lines: 2, max: 60, hint: "줄을 바꾸면 화면에서도 바뀝니다. *별표* 사이는 빨간색으로 나옵니다", path: "/" },
  "home.intro": { page: "홈", label: "제목 아래 소개", fallback: "같은 책을 읽고도 이렇게 다를 줄이야\n책 한 권과 질문 하나를 사이에 두고\n두 시간쯤 이야기합니다", lines: 3, max: 200, hint: "", path: "/" },
  "clubs.title": { page: "북클럽 목록", label: "제목", fallback: "지금 열리는 서울 북클럽", lines: 1, max: 40, hint: "", path: "/bookclub" },
  "clubs.lead": { page: "북클럽 목록", label: "제목 아래 안내", fallback: "함께 읽을 책과 날짜를 고르세요", lines: 1, max: 80, hint: "", path: "/bookclub" },
  "journey.status": { page: "은하수 독서여행", label: "모집 상태", fallback: "추천·모집 중", lines: 1, max: 20, hint: "", path: "/reading-journey/2026-2027-hitchhiker" },
  "journey.label": { page: "은하수 독서여행", label: "제목 위 작은 글씨", fallback: "READING JOURNEY 2026 → 2027", lines: 1, max: 40, hint: "", path: "/reading-journey/2026-2027-hitchhiker" },
  "journey.headline": { page: "은하수 독서여행", label: "큰 제목", fallback: "2026년의 끝, 지구를 잠시 떠나볼까요?", lines: 2, max: 60, hint: "", path: "/reading-journey/2026-2027-hitchhiker" },
  "journey.sub": { page: "은하수 독서여행", label: "제목 아래 소개", fallback: "함께 떠나는\n4개월간의 특별한 독서 여행", lines: 2, max: 120, hint: "", path: "/reading-journey/2026-2027-hitchhiker" },
  "journey.period": { page: "은하수 독서여행", label: "기간", fallback: "미정", lines: 1, max: 60, hint: "", path: "/reading-journey/2026-2027-hitchhiker" },
  "journey.method": { page: "은하수 독서여행", label: "방식", fallback: "4개월 함께 읽기 · 조용히 읽는 시간 포함", lines: 1, max: 80, hint: "", path: "/reading-journey/2026-2027-hitchhiker" },
} as const;

export type SiteTextKey = keyof typeof SITE_TEXTS;
export type SiteTexts = Record<SiteTextKey, string>;

export const isSiteTextKey = (k: string): k is SiteTextKey => Object.prototype.hasOwnProperty.call(SITE_TEXTS, k);

export const DEFAULT_TEXTS = Object.fromEntries(
  Object.entries(SITE_TEXTS).map(([k, v]) => [k, v.fallback]),
) as SiteTexts;
