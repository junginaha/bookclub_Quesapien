// 운영 중인 사이트 목록 — /admin의 '내 사이트'에서 상태를 확인하고 각 관리 화면으로 간다.
export interface OwnedSite { id: string; name: string; url: string; about: string; admin?: { href: string; label: string; login: string } }

export const OWNED_SITES: OwnedSite[] = [
  { id: "qsapiens", name: "질문하는 사람들", url: "https://www.qsapiens.com", about: "북클럽", admin: { href: "/admin", label: "지금 이 화면", login: "" } },
  { id: "onedaybooks", name: "원데이북스", url: "https://www.onedaybooks.org", about: "출간 상담 · 문의 · 견적", admin: { href: "https://www.onedaybooks.org/studio", label: "출간 운영실", login: "운영자 접근키로 로그인" } },
  { id: "keywordtrip", name: "키워드트립", url: "https://keywordtrip.com", about: "알림 신청자 · 클릭 · 검색어", admin: { href: "https://keywordtrip.com/api/admin-subscribers", label: "구독자·통계", login: "관리자 키로 로그인" } },
  { id: "jinju", name: "진주", url: "https://xn--o55b9n.kr", about: "글 · 신고 검토", admin: { href: "https://xn--o55b9n.kr/admin", label: "글 관리", login: "관리자 비밀번호로 로그인" } },
  { id: "papyrussolution", name: "파피루스솔루션", url: "https://papyrussolution.com", about: "회사 소개" },
  { id: "toroom19", name: "To Room 19", url: "https://toroom19.com", about: "개인 브랜드" },
];
