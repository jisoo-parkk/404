export const API_URL =
  import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://127.0.0.1:8000" : "");

// 오류 코드별 안내 문구
const ERROR_MESSAGES = {
  400: "입력을 확인해 주세요.",
  403: "비공개 계정은 점검할 수 없어요.",
  404: "계정을 찾을 수 없어요.",
  413: "사진이 너무 커요. 5MB 이하로 올려 주세요.",
  422: "데이터 형식에 문제가 있어요. 백엔드 담당에게 알려 주세요.",
  500: "일시적인 오류예요. 잠시 후 다시 시도해 주세요.",
  502: "AI 분석 중 문제가 생겼어요. 다시 시도해 주세요.",
  503: "지금은 분석할 수 없어요. 잠시 후 다시 시도해 주세요.",
};

// 공통 요청 함수: 성공하면 JSON, 실패하면 안내 문구와 함께 오류
async function request(path, options) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, options);
  } catch {
    throw new Error("서버에 연결할 수 없어요. 백엔드 서버가 켜져 있는지 확인해 주세요.");
  }

  if (!res.ok) {
    let detail = "";
    try {
      detail = (await res.json()).detail;
    } catch {
      // 응답이 JSON이 아니면 무시
    }
    // 400·403·404 는 서버가 보낸 한국어 안내를 그대로 보여줌
    const useDetail = [400, 403, 404].includes(res.status) && typeof detail === "string" && detail;
    throw new Error(useDetail || ERROR_MESSAGES[res.status] || ERROR_MESSAGES[500]);
  }

  return res.json();
}

// 사진 주소: 백엔드가 "/api/samples/..." 처럼 주면 앞에 서버 주소를 붙임
export function imageUrl(path) {
  return path ? `${API_URL}${path}` : "";
}

// ---------- 계정점검 ----------
// 계정 목록
export async function getAccounts() {
  const data = await request("/api/accounts");
  return data.accounts;
}

// 계정 정보 + 게시물 (최신순)
export function getAccount(accountId) {
  return request(`/api/accounts/${accountId}`);
}

// 계정 점검 결과
// fresh = true  : [계정 점검하기] → AI로 새로 분석 (AI가 실패하면 서버가 저장된 결과를 대신 줌)
// fresh = false : 지난 결과 다시 보기 → 마지막 점검 결과를 바로 불러옴
export function getAccountAnalysis(accountId, fresh = false) {
  return request(`/api/accounts/${accountId}/analysis${fresh ? "?fresh=true" : ""}`);
}

// ---------- 사진점검 ----------
// 사진(최대 5장) + 글을 보내서 게시물 하나를 분석
export function analyzePhoto({ images, text }) {
  const formData = new FormData();
  images.forEach((file) => formData.append("images", file));
  if (text) formData.append("text", text);
  formData.append("consent", "true");
  return request("/api/analyze", { method: "POST", body: formData });
}
