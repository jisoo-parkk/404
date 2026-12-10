// 디자인 시안 고르기
//   "basic"     : 기본안 (파랑·보라 그라데이션)
//   "detective" : 탐정 포인트안 (남색 + 빨간 실·도장·돋보기 포인트)
// 아래 한 줄만 바꾸면 화면 전체 시안이 바뀌어요.
export const THEME = "detective";

document.documentElement.dataset.theme = THEME;
