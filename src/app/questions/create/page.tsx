import type { Metadata } from "next";
import Header from "@/components/common/Header";
import Footer from "@/components/common/Footer";
import { buildMetadata } from "@/lib/metadata";
import { getViewer } from "@/lib/viewer";
import CreateClient from "./CreateClient";

export const metadata: Metadata = buildMetadata({
  title: "질문 남기기",
  description: "책을 읽다 생긴 질문을 남겨 주세요.",
  path: "/questions/create",
  noIndex: true,
});
export const dynamic = "force-dynamic";

export default async function CreateQuestionPage() {
  const viewer = await getViewer();
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)" }}>
      <Header />
      <main style={{ flex: 1 }}><CreateClient defaultName={viewer?.name ?? ""} /></main>
      <Footer />
    </div>
  );
}
