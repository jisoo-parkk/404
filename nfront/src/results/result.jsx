import LevelBadge from "./Level";
import { ACTION, CATEGORY, LEVEL, certainty, norm } from "../labels";

export default function PostResult({ result, showSummary = true }) {
  // AI가 값을 빼먹거나 null로 보내도 화면이 멈추지 않게 기본값을 채움
  const overall = result.overall ?? {};
  const detections = result.detections ?? [];
  const combined_risks = result.combined_risks ?? [];
  const recommended_actions = result.recommended_actions ?? [];
  const limitations = result.limitations;

  // d1, d2 같은 id를 "위치" 같은 이름으로 바꿈
  function labelOf(id) {
    const d = detections.find((item) => item.id === id);
    return d ? CATEGORY[norm(d.category)] ?? d.category : id;
  }

  const actions = [...recommended_actions].sort((a, b) => a.priority - b.priority);
  const overallLevel = norm(overall.risk_level);

  return (
    <div className="post-result">
      {/* 1. 전체 위험도 */}
      {showSummary && (
        <div className={`summary level-${overallLevel}`}>
          <p className="summary-title">위험도 · {LEVEL[overallLevel] ?? "-"}</p>
          <p>{overall.summary}</p>
        </div>
      )}

      {/* 2. 노출된 정보 */}
      <h3>노출된 정보 {detections.length}개</h3>
      {detections.length === 0 && <p className="muted">발견된 노출 정보가 없어요.</p>}
      {detections.map((d) => (
        <article key={d.id} className="card item">
          <div className="item-head">
            <strong>{CATEGORY[norm(d.category)] ?? d.category}</strong>
            <LevelBadge level={d.risk_level} />
            {certainty(d.confidence) && <span className="badge plain">{certainty(d.confidence)}</span>}
          </div>
          <p>{d.found}</p>
          <p className="sub">근거: {d.evidence}</p>
        </article>
      ))}

      {/* 3. 결합 위험 (이 게시물 안에서) */}
      {combined_risks.length > 0 && (
        <>
          <h3>함께 보면 위험해요</h3>
          {combined_risks.map((c, i) => (
            <article key={i} className="card item combined">
              <div className="item-head">
                {(c.involves ?? []).map((id) => (
                  <span key={id} className="chip">{labelOf(id)}</span>
                ))}
                <LevelBadge level={c.risk_level} />
              </div>
              <p>{c.inference}</p>
              <p className="sub">예상 피해: {c.secondary_harm}</p>
            </article>
          ))}
        </>
      )}

      {/* 4. 수정 방법 (priority 순서) */}
      {actions.length > 0 && (
        <>
          <h3>이렇게 고쳐보세요</h3>
          <ol className="actions">
            {actions.map((a, i) => (
              <li key={i} className="card">
                <span className="num">{i + 1}</span>
                <div>
                  <strong>
                    {ACTION[norm(a.action)] ?? a.action}
                    <span className="target"> · {labelOf(a.target)}</span>
                  </strong>
                  <p>{a.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}

      {/* 5. 분석 한계 */}
      {limitations && <p className="limit">{limitations}</p>}
    </div>
  );
}