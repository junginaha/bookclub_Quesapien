import { notFound } from "next/navigation";
import DemoClient from "./DemoClient";

// 미리보기 전용 화면 — 운영 사이트에는 없다(이 브랜치는 합치지 않는다).
// 표시되는 이름·번호는 화면 확인용 예시다.
export const dynamic = "force-dynamic";

export default async function DemoPage({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const { v } = await searchParams;
  return <DemoClient view={v ?? "done"} />;
}
