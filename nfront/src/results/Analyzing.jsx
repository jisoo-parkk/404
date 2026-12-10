// ============================================================
// Analyzing.jsx : 분석 중 화면 (화면 전체를 덮음)
//
// status = "loading" : 🔍 + "분석하고 있어요" + 로딩바
// status = "done"    : ✅ "분석 완료" (로딩바 100%)
// status = "error"   : ⚠️ 오류 이유 + [다시 시도] [돌아가기]
//
// 로딩바는 진짜 진행률이 아님 (AI는 다 끝난 뒤 한 번에 답을 줌)
// → 처음엔 빠르게 차고 90% 근처에서 천천히, 답이 오면 100%
// 화면 전체를 덮어서 분석 중에 다른 메뉴로 못 가게 함 (가면 결과가 사라짐)
// ============================================================
import { useEffect, useState } from "react";
import { MagnifierDone, MagnifierTrail, PhotoError } from "./Drawings";

export default function Analyzing({ status, title, hint, error, onRetry, onCancel, pace = 0.07 }) {
  const [progress, setProgress] = useState(0);

  // 0.3초마다 남은 거리의 pace(기본 7%)씩 채움 → 90%에 가까워질수록 느려짐
  // 계정 점검은 1분 정도 걸려서 pace를 작게 (천천히 차오름)
  useEffect(() => {
    if (status !== "loading") return;
    const timer = setInterval(() => {
      setProgress((p) => p + (90 - p) * pace);
    }, 300);
    return () => clearInterval(timer);
  }, [status, pace]);

  const percent = status === "done" ? 100 : Math.round(progress);

  return (
    <div className="analyzing" role="dialog" aria-modal="true" aria-label={title}>
      <div className="analyzing-box" role="status" aria-live="polite">
        {status === "error" ? (
          <>
            <span className="analyzing-icon" aria-hidden="true"><PhotoError /></span>
            <p className="analyzing-title">분석하지 못했어요</p>
            <p className="analyzing-hint">{error}</p>
            <div className="analyzing-buttons">
              <button type="button" className="btn-secondary" onClick={onCancel}>
                돌아가기
              </button>
              <button type="button" className="btn-primary" onClick={onRetry}>
                다시 시도
              </button>
            </div>
          </>
        ) : (
          <>
            <span className={status === "done" ? "analyzing-icon" : "analyzing-icon searching"} aria-hidden="true">
                            {status === "done" ? <MagnifierDone /> : <MagnifierTrail />}
            </span>
            <p className="analyzing-title">{status === "done" ? "분석 완료" : title}</p>
            <div className="progress" aria-hidden="true">
              <div className="progress-fill" style={{ width: `${percent}%` }} />
            </div>
            <p className="analyzing-hint">{status === "done" ? "결과를 보여 드릴게요" : `${percent}% · ${hint}`}</p>
          </>
        )}
      </div>
    </div>
  );
}
