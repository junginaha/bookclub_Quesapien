import { create } from "zustand";

/** 머리글에 보여 줄 로그인 회원. 세션의 주인은 Supabase 쿠키이고 여기는 화면용 사본이다(저장하지 않는다). */
export interface CurrentUser {
  id: string;
  email: string;
  name: string;
  avatar_url?: string;
}

export const useAppStore = create<{
  currentUser: CurrentUser | null;
  setCurrentUser: (user: CurrentUser | null) => void;
}>()((set) => ({
  currentUser: null,
  setCurrentUser: (currentUser) => set({ currentUser }),
}));
