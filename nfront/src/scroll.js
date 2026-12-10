// 한 페이지 안의 구역(section id)으로 스크롤
// smooth: 메뉴를 눌렀을 때는 부드럽게, 단계가 바뀔 때는 바로 이동
export function scrollToSection(id, smooth = true) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: smooth && !reduce ? "smooth" : "auto", block: "start" });
}
