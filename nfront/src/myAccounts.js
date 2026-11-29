const KEY = "myAccounts";

export function loadMyAccounts() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? [];
  } catch {
    return []; // 저장소를 못 쓰는 브라우저(시크릿 창 등)면 빈 목록
  }
}

export function saveMyAccounts(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // 저장이 안 돼도 화면은 그대로 동작
  }
}