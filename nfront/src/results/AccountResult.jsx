import LevelBadge from "./Level";
import PostResult from "./result";
import Checklist from "./checkList";
import { imageUrl } from "../api";
import { ACTION, CATEGORY, LEVEL, certainty, formatKst, norm } from "../labels";

export default function AccountResult({ analysis, account, onBack, onReset }) {
  const {
    post_ids = [],
    patterns = {},
    overall = {},
    combined_risks = [],
    recommended_actions = [],
    limitations,
    post_results = [],
    meta = {},
  } = analysis;

  // ---------- 게시물 id ↔ 게시물 정보 연결 ----------
  const mediaById = Object.fromEntries((account?.media ?? []).map((m) => [m.id, m]));
  const numberOf = (postId) => post_ids.indexOf(postId) + 1; // 게시물 1, 2, 3 (오래된 순)

  function postTitle(postId) {
    const m = mediaById[postId];
    const time = m ? formatKst(m.derived?.timestamp_kst, m.derived?.weekday_kst) : "";
    return `게시물 ${numberOf(postId) || "?"}${time ? ` · ${time}` : ""}`;
  }

  function thumbOf(postId) {
    const m = mediaById[postId];
    return m ? m.media_url ?? m.children?.[0]?.media_url : null;
  }

  // "acc_test_p03:d2" → "게시물 3 · 위치"
  function detectionLabel(globalId) {
    const cut = globalId.lastIndexOf(":");
    if (cut < 0) return globalId;
    const postId = globalId.slice(0, cut);
    const detId = globalId.slice(cut + 1);
    const post = post_results.find((p) => p.post_id === postId);
    const det = post?.detections?.find((d) => d.id === detId);
    const kind = det ? CATEGORY[norm(det.category)] ?? det.category : detId;
    return `게시물 ${numberOf(postId) || "?"} · ${kind}`;
  }

  // 근거 게시물 작은 사진들
  function renderThumbs(ids) {
    return (
      <div className="thumbs">
        {ids.map((id) => (
          <span key={id} className="thumb">
            {thumbOf(id) && <img src={imageUrl(thumbOf(id))} alt="" />}
            <span>게시물 {numberOf(id) || "?"}</span>
          </span>
        ))}
      </div>
    );
  }

  const actions = [...recommended_actions].sort((a, b) => a.priority - b.priority);
  const overallLevel = norm(overall.risk_level);
  const locations = patterns.repeated_locations ?? [];
  const timeSlots = patterns.time_slots ?? [];

  return (
    <section className="stack">
      <button type="button" className="btn-text" onClick={onBack}>
        ← 게시물 다시 보기
      </button>

      {meta.stale && (
        <p className="limit">게시물이 바뀌어서 이 결과는 오래된 결과일 수 있어요.</p>
      )}

      {/* 1. 계정 전체 위험도 */}
      <div className={`summary level-${overallLevel}`}>
        <p className="summary-title">계정 전체 위험도 · {LEVEL[overallLevel] ?? "-"}</p>
        <p className="sub-dark">게시물 {post_ids.length}개를 함께 점검했어요</p>
        <p>{overall.summary}</p>
      </div>

      {/* 2. 반복 패턴 (서버가 계산: 2번 이상 반복된 위치 태그·시간대) */}
      {(locations.length > 0 || timeSlots.length > 0) && (
        <>
          <h2>반복되는 패턴</h2>
          {locations.map((p) => (
            <article key={`loc-${p.name}`} className="card item">
              <div className="item-head">
                <span className="chip">같은 장소</span>
                <strong>{p.name}</strong>
                <span className="badge plain">{p.count}회</span>
              </div>
              {renderThumbs(p.post_ids)}
            </article>
          ))}
          {timeSlots.map((p) => (
            <article key={`time-${p.slot}`} className="card item">
              <div className="item-head">
                <span className="chip">같은 시간대</span>
                <strong>{p.label}</strong>
                <span className="badge plain">{p.count}회</span>
              </div>
              {renderThumbs(p.post_ids)}
            </article>
          ))}
        </>
      )}

      {/* 3. 게시물을 합치면 드러나는 위험 */}
      {combined_risks.length > 0 && (
        <>
          <h2>게시물을 합치면 드러나는 위험</h2>
          {combined_risks.map((c) => (
            <article key={c.id} className="card item combined">
              <div className="item-head">
                <LevelBadge level={c.risk_level} />
                {certainty(c.confidence) && <span className="badge plain">{certainty(c.confidence)}</span>}
              </div>
              <p>{c.inference}</p>
              <p className="sub">예상 피해: {c.secondary_harm}</p>
              <p className="sub">근거가 된 게시물</p>
              {renderThumbs(c.evidence_posts ?? [])}
            </article>
          ))}
        </>
      )}

      {/* 4. 이렇게 고쳐보세요 (계정 전체 기준, priority 순서) */}
      {actions.length > 0 && (
        <>
          <h2>이렇게 고쳐보세요</h2>
          <ol className="actions">
            {actions.map((a, i) => (
              <li key={i} className="card">
                <span className="num">{i + 1}</span>
                <div>
                  <strong>
                    {ACTION[norm(a.action)] ?? a.action}
                    <span className="target"> · {detectionLabel(a.target)}</span>
                  </strong>
                  <p>{a.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}

      {/* 5. 분석 한계 */}
      {limitations && (
        <p className="limit">
          {limitations} AI가 모든 위험을 찾지는 못하니 아래 체크리스트도 확인해 주세요.
        </p>
      )}

      {/* 6. 게시물별 결과 (눌러서 펼치기) */}
      {post_results.length > 0 && (
        <>
          <h2>게시물별 결과</h2>
          {post_results.map((p) => (
            <details key={p.post_id} className="card post-detail">
              <summary>
                {thumbOf(p.post_id) && <img src={imageUrl(thumbOf(p.post_id))} alt="" />}
                <span className="post-detail-title">
                  <strong>{postTitle(p.post_id)}</strong>
                  <span className="sub">{mediaById[p.post_id]?.caption}</span>
                </span>
                <LevelBadge level={p.overall?.risk_level} />
              </summary>
              <p>{p.overall?.summary}</p>
              <PostResult result={p} showSummary={false} />
            </details>
          ))}
        </>
      )}

      {/* 7. 게시 전 체크리스트 */}
      <Checklist />

      <button type="button" className="btn-secondary" onClick={onReset}>
        내 계정 목록으로
      </button>
    </section>
  );
}