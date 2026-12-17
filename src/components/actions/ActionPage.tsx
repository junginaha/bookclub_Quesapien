import Header from "@/components/common/Header";
import Footer from "@/components/common/Footer";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema } from "@/lib/schema";
import "@/components/home/v3/home-v3.css";
import "@/app/guide/guide.css";
import "./actions.css";

/** 찾기·지원·개설·기록 화면이 함께 쓰는 틀 — 안내 글(/guide)과 같은 종이·서체를 입는다. */
export default function ActionPage({ title, lead, path, children }: { title: string; lead: string; path: string; children: React.ReactNode }) {
  return (
    <div className="qv3">
      <Header />
      <main className="qv3-guide qa">
        <JsonLd data={breadcrumbSchema([{ name: "홈", href: "/" }, { name: title, href: path }])} />
        <h1>{title}</h1>
        <p className="qv3-guide-lead">{lead}</p>
        {children}
      </main>
      <Footer />
    </div>
  );
}
