import { redirect } from "next/navigation";

// M1 잔존 화면 — 등록된 모임이 없어 빈 화면만 보였다. 근처 찾기는 /bookclub 지도로 보낸다.
export default function ClubsPage() {
  redirect("/bookclub?view=map");
}
