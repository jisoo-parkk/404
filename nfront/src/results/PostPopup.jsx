// ============================================================
// PostPopup.jsx : 작은 사진을 누르면 그 게시물을 크게 보여 주는 창
// - 바깥(어두운 부분)이나 [닫기], Esc 키로 닫힘
// - [이 게시물 분석 보기] → 아래 "게시물별 결과"로 내려가서 그 게시물을 펼침
//   (게시물별 결과 안에서 연 창에는 이 버튼이 없음: onShowResult를 안 넘김)
// ============================================================
import { useEffect } from "react";
import PostCard from "./PostCard";

export default function PostPopup({ post, label, start = 0, onClose, onShowResult }) {
  // Esc 키로 닫기
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="popup-bg" onClick={onClose}>
      <div className="popup" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <PostCard post={post} label={label} start={start} />
        <div className="popup-buttons">
          <button type="button" className="btn-secondary" onClick={onClose}>
            닫기
          </button>
          {onShowResult && (
            <button type="button" className="btn-primary" onClick={onShowResult}>
              이 게시물 분석 보기
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
