import Link from "next/link";
import BusinessInfo from "@/components/common/BusinessInfo";
import "./header.css";

const LINKS = [
  { href: "/bookclub", label: "북클럽 일정" },
  { href: "/find", label: "내게 맞는 북클럽 찾기" },
  { href: "/guide", label: "처음 오시는 분께" },
  { href: "/gangnam-bookclub", label: "강남 북클럽" },
  { href: "/questions", label: "질문" },
  { href: "/archive", label: "아카이빙" },
  { href: "/host", label: "파트너 모집" },
  { href: "/open", label: "북클럽 개설 신청하기" },
  { href: "/invite", label: "친구 초대하기" },
  { href: "https://www.onedaybooks.org/", label: "내 책 출간하기 · 원데이북스" },
];

export default function Footer() {
  return (
    <footer className="qf">
      <div className="qf-in">
        <div className="qf-top">
          <div className="qf-brand">질문하는 사람들<p>서울 독서 커뮤니티<br />서초구 선정 미래혁신형 북클럽</p></div>
          <ul className="qf-links">{LINKS.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul>
        </div>
        <div className="qf-base">
          <Link href="/terms">이용약관</Link>
          <Link href="/privacy">개인정보처리방침</Link>
          <a href="mailto:junginaha@qsapiens.com">문의</a>
          <a href="https://toroom19.com" target="_blank" rel="noopener">Founder, To Room 19 Press ↗</a>
          {/* 전자상거래법 제10조 표시 항목 — 접어 둔다(BusinessInfo 주석 참조). */}
          <BusinessInfo />
        </div>
      </div>
    </footer>
  );
}
