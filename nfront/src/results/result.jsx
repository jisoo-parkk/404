import { useState } from "react";
import LevelBadge from "./Level";
import { ACTION, CATEGORY, LEVEL, certainty, norm } from "../labels";


export default function PostResult({ result, showSummary = true }) {
  const [fixView, setFixView] = useState("action"); // 이렇게 고쳐보세요: "action" 할 일별 / "all" 전체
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

  // 노출된 정보 종류별 개수: [["위치", 2], ["학교·직장", 2], ...] (많은 것부터)
  const kindCounts = Object.entries(
    detections.reduce((acc, d) => {
      const kind = CATEGORY[norm(d.category)] ?? d.category;
      acc[kind] = (acc[kind] ?? 0) + 1;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);

  // "위치 태그 삭제 → 추정이 어려워짐" → ["위치 태그 삭제", "추정이 어려워짐"] (→ 가 없으면 한 덩어리)
  function splitDetail(text = "") {
    const cut = text.indexOf("→");
    return cut < 0 ? [text, ""] : [text.slice(0, cut).trim(), text.slice(cut + 1).trim()];
  }

  // 할 일별로 묶기 (삭제 / 가리기 / 자르기 ...): 가장 급한 할 일이 있는 묶음부터
  const fixGroups = [];
  actions.forEach((a, i) => {
    const key = norm(a.action);
    let g = fixGroups.find((x) => x.key === key);
    if (!g) {
      g = { key, items: [] };
      fixGroups.push(g);
    }
    g.items.push({ ...a, rank: i + 1 });
  });
  const fixAll = actions.map((a, i) => ({ ...a, rank: i + 1 }));

  // 할 일 한 줄: [번호] ([삭제]) [위치] / 무엇을 / → 그러면
  // 번호는 순서대로 1, 2, 3… 붙인 임시 번호 (순위 표시는 나중에 정해지면 넣기)
  function renderFix(a, rank, showAction) {
    const [what, effect] = splitDetail(a.detail);
    return (
      <li key={a.rank} className="fix-item">
        <span className="num">{rank}</span>
        <div className="fix-text">
          <div className="item-head">
            {showAction && <span className="badge fix-action">{ACTION[norm(a.action)] ?? a.action}</span>}
            <span className="chip">{labelOf(a.target)}</span>
          </div>
          <p className="fix-what">{what}</p>
          {effect && <p className="sub">→ {effect}</p>}
        </div>
      </li>
    );
  }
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

      {/* 2. 노출된 정보: 길어서 접어 둠. 제목줄에 종류별 개수를 보여 주고, 누르면 펼침 */}
      {detections.length === 0 ? (
        <>
          <h3>노출된 정보 0개</h3>
          <p className="muted">발견된 노출 정보가 없어요.</p>
        </>
      ) : (
        <details className="fold">
          <summary>
            <span className="fold-title">노출된 정보 {detections.length}개</span>
            <span className="fold-kinds">
              {kindCounts.map(([kind, n]) => (
                <span key={kind} className="chip">
                  {kind} {n}
                </span>
              ))}
            </span>
            <span className="fold-hint" aria-hidden="true">펼치기 ▾</span>
          </summary>
          <div className="fold-body">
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
          </div>
        </details>
      )}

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

      {/* 4. 이렇게 고쳐보세요: [할 일별 | 전체] 탭
          번호는 둘 다 순서대로 1, 2, 3… (임시 번호) */}
      {actions.length > 0 && (
        <>
          <h3>이렇게 고쳐보세요</h3>
          <div className="view-toggle" role="group" aria-label="묶는 방법">
            <button type="button" aria-pressed={fixView === "action"} onClick={() => setFixView("action")}>
              할 일별
            </button>
            <button type="button" aria-pressed={fixView === "all"} onClick={() => setFixView("all")}>
              전체
            </button>
          </div>

          {fixView === "action" &&
            fixGroups.map((g) => (
              <article key={g.key} className="card fix-group">
                <div className="fix-group-head">
                  <span className="badge fix-action big">{ACTION[g.key] ?? g.key}</span>
                  <span className="sub">{g.items.length}개</span>
                </div>
                <ol className="fix-list">{g.items.map((a, i) => renderFix(a, i + 1, false))}</ol>
              </article>
            ))}

          {fixView === "all" && (
            <article className="card fix-group">
              <ol className="fix-list">{fixAll.map((a, i) => renderFix(a, i + 1, true))}</ol>
            </article>
          )}
        </>
      )}

      {/* 5. 분석 한계 */}
      {limitations && <p className="limit">{limitations}</p>}
    </div>
  );
}