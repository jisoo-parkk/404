// 위험도 (risk_level)
export const LEVEL = {
  high: "높음",
  medium: "중간",
  low: "낮음",
};

// 개인정보 종류 (category)
export const CATEGORY = {
  face: "얼굴",
  name: "이름",
  school_work: "학교·직장",
  location: "위치",
  contact: "연락처",
  qr_code: "QR코드",
  other: "기타",
};

// 수정 방법 (action)
export const ACTION = {
  delete: "삭제",
  mask: "가리기",
  crop: "자르기",
  private: "공개 범위 줄이기",
  dont_post: "올리지 않기",
};

// 게시 전 체크리스트 (AI 결과와 상관없이 항상 보여주는 고정 문구)
export const CHECKLIST = [
  "이름표·송장·티켓 등 글자 정보를 가렸나요?",
  "간판·창밖 풍경·역 이름 등 위치 단서를 확인했나요?",
  "위치 태그를 지우거나 넓은 지역으로 바꿨나요?",
  "눈동자·선글라스·창문 반사를 확인했나요?",
  "실시간 대신 장소를 떠난 뒤에 올리나요?",
  "같은 장소·시간대에 반복해서 올리고 있지 않나요?",
  "다른 사람·아이 얼굴은 동의를 받았나요?",
  "게시물 공개 범위를 확인했나요?",
];

// "High"처럼 대문자로 와도 "high"로 맞춰서 읽음
export function norm(value) {
  return String(value ?? "").toLowerCase();
}

// 확신도 숫자 → 화면 표시
export function certainty(confidence) {
  if (typeof confidence !== "number") return null;
  return confidence >= 0.8 ? "확실" : "추정";
}

// "2026-10-09T07:38:00+09:00" + "금" → "10/9(금) 07:38"
export function formatKst(timestampKst, weekday) {
  if (!timestampKst) return "";
  const [date, time] = timestampKst.split("T");
  const [, month, day] = date.split("-");
  return `${Number(month)}/${Number(day)}(${weekday}) ${time.slice(0, 5)}`;
}