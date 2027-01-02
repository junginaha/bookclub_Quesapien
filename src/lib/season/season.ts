// 시즌 코너 — 단일 콘텐츠 출처. 개수·일정은 고정 문구로 쓰지 않는다.

export type SeasonBook = {
  title: string;
  author: string;
  questions: string[];
};

export const INTELLIGENCE_SEASON = {
  slug: "intelligence-2027",
  title: "지능을 묻는 독서 시즌",
  headline: "지능은 어디서 왔고, 누가 만들고 있으며, 그다음엔 무엇이 올까요.",
  intro: "한 권씩 천천히 읽고, 책마다 함께 생각해 볼 질문을 나눕니다. 책을 펼치는 것부터 시작하면 충분해요.",
  books: [
    {
      title: "지능의 기원",
      author: "맥스 베넷",
      questions: [
        "인류의 지능은 어떻게 시작됐을까?",
        "우리 뇌의 어떤 변화가 말과 생각을 가능하게 했을까?",
        "그 긴 진화의 흐름이 지금의 우리에게 무엇을 남겼을까?",
      ],
    },
    {
      title: "인피니티 머신",
      author: "세바스찬 말라비",
      questions: [
        "한 사람의 꿈은 어떻게 회사가 되고 세계를 바꿀까?",
        "기계의 목표는 누가 정할까?",
        "경쟁 속에서 지켜야 할 선은 어디일까?",
      ],
    },
    {
      title: "AI 제국",
      author: "카렌 하오",
      questions: [
        "기술이 만든 이익은 누구의 손에 모일까?",
        "일의 자리는 어디로 옮겨 갈까?",
        "힘을 가진 쪽에게 우리는 무엇을 물어야 할까?",
      ],
    },
    {
      title: "더 커밍 웨이브",
      author: "무스타파 술레이만, 마이클 바스카",
      questions: [
        "빠르게 밀려오는 기술의 파도 앞에서 무엇을 먼저 지켜야 할까?",
        "속도를 조절하는 일은 가능할까?",
        "그 조절은 누가 해야 할까?",
      ],
    },
    {
      title: "마침내 특이점이 시작된다",
      author: "레이 커즈와일",
      questions: [
        "사람과 기계가 합쳐진다면 '나'의 경계는 어디에 있을까?",
        "몸과 기억이 바뀌어도 나는 여전히 나일까?",
        "우리가 그리는 미래는 어떤 모습이어야 할까?",
      ],
    },
    {
      title: "AI, 신의 탄생 인간의 종말",
      author: "엘리에저 유드코스키, 네이트 소아레스",
      questions: [
        "우리가 만든 것이 우리보다 똑똑해진다면 무엇을 먼저 정해야 할까?",
        "가장 위험한 가정은 무엇일까?",
        "이 시즌을 마친 뒤 우리는 무엇을 할 수 있을까?",
      ],
    },
  ] satisfies SeasonBook[],
  priceNote: "참가비는 시즌 구성이 정해지면 가장 먼저 안내드릴게요.",
};

export const HITCHHIKER_NOTICE = {
  slug: "hitchhiker-2027",
  title: "은하수를 여행하는 히치하이커",
  headline: "겨울에 떠나 봄에 돌아오는 독서여행",
  body: [
    "더글러스 애덤스의 『은하수를 여행하는 히치하이커를 위한 안내서』를 중심으로, 네 달 동안 천천히 함께 읽는 독서여행입니다.",
    "일정과 장소는 함께 읽을 분들이 모이면 의논해서 정해요. 먼저 관심을 남겨 주세요.",
  ],
};

export const SINGULAR_NOTICE = {
  slug: "singular-bookclub",
  title: "싱귤러 북클럽",
  headline: "혼자인 사람들이 책으로 이어지는 모임",
  body: [
    "1인 가구와 혼자 지내는 분들이 모여 책을 읽고 서로 의지하는 북클럽입니다.",
    "다음 모임은 함께할 분들이 모이면 의논해서 정해요. 관심 있는 분은 먼저 남겨 주세요.",
  ],
};

export const SEASON_SLUGS = [
  INTELLIGENCE_SEASON.slug,
  HITCHHIKER_NOTICE.slug,
  SINGULAR_NOTICE.slug,
] as const;
