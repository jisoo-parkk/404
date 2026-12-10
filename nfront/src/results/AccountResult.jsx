import { useState } from "react";
import LevelBadge from "./Level";
import PostPopup from "./PostPopup";
import PostResult from "./result";
import Checklist from "./checkList";
import { imageUrl } from "../api";
import { ACTION, CATEGORY, LEVEL, certainty, formatKst, norm } from "../labels";

export default function AccountResult({ analysis, account, onBack, onReset }) {
  // 크게 보기 창: { id: 게시물 id, start: 몇 번째 사진부터, fromDetail: 게시물별 결과에서 열었는지 } (null = 닫힘)
  const [popup, setPopup] = useState(null);
  const [fixView, setFixView] = useState("post"); // 이렇게 고쳐보세요: "post" 게시물별 / "action" 할 일별 / "all" 전체 순위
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

  // 창에서 [이 게시물 분석 보기]: 창을 닫고, 아래 게시물별 결과로 내려가서 펼치기
  function showResult(postId) {
    setPopup(null);
    const el = document.getElementById(`detail-${postId}`);
    if (el) {
      el.open = true;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  // 게시물별 결과 안: 그 게시물의 사진을 전부 작게 (누르면 그 사진부터 크게 보기)
  function renderPostPhotos(postId) {
    const m = mediaById[postId];
    const photos = m.media_url ? [m.media_url] : (m.children ?? []).map((c) => c.media_url);
    if (photos.length === 0) return null; // 글만 있는 게시물
    return (
      <div className="thumbs">
        {photos.map((src, i) => (
          <button key={src} type="button" className="thumb" onClick={() => setPopup({ id: postId, start: i, fromDetail: true })}
            aria-label={`사진 ${i + 1} 크게 보기`}>
            <img src={imageUrl(src)} alt="" />
            <span>사진 {i + 1}</span>
          </button>
        ))}
      </div>
    );
  }

  // 근거 게시물 작은 사진들
  function renderThumbs(ids) {
    return (
      <div className="thumbs">
        {ids.map((id) => (
          <button key={id} type="button" className="thumb" onClick={() => setPopup({ id, start: 0, fromDetail: false })}
            aria-label={`게시물 ${numberOf(id) || "?"} 크게 보기`}>
            {thumbOf(id) ? <img src={imageUrl(thumbOf(id))} alt="" />
              : <span className="thumb-text">{mediaById[id]?.caption?.slice(0, 18) || "글"}</span>}
            <span>게시물 {numberOf(id) || "?"}</span>
          </button>
        ))}
      </div>
    );
  }

  const actions = [...recommended_actions].sort((a, b) => a.priority - b.priority);

  // ---------- 이렇게 고쳐보세요: 묶어서 보여 주기 ----------
  // "acc_test_p03:d2" → { postId: "acc_test_p03", detId: "d2" }
  function splitTarget(target = "") {
    const cut = target.lastIndexOf(":");
    return cut < 0 ? { postId: target, detId: "" } : { postId: target.slice(0, cut), detId: target.slice(cut + 1) };
  }
  // 고칠 대상이 어떤 정보인지 (위치, 학교·직장 등)
  function kindOf(target) {
    const { postId, detId } = splitTarget(target);
    const det = post_results.find((p) => p.post_id === postId)?.detections?.find((d) => d.id === detId);
    return det ? CATEGORY[norm(det.category)] ?? det.category : "";
  }
  // "위치 태그 삭제 → 통학 경로 추정이 어려워짐" → ["위치 태그 삭제", "통학 경로 추정이 어려워짐"]
  function splitDetail(text = "") {
    const cut = text.indexOf("→");
    return cut < 0 ? [text, ""] : [text.slice(0, cut).trim(), text.slice(cut + 1).trim()];
  }
  // 묶기: 순서는 가장 급한 할 일이 있는 묶음부터
  function groupBy(keyOf) {
    const groups = [];
    actions.forEach((a, i) => {
      const key = keyOf(a);
      let g = groups.find((x) => x.key === key);
      if (!g) {
        g = { key, items: [] };
        groups.push(g);
      }
      g.items.push({ ...a, rank: i + 1 });
    });
    return groups;
  }
  const fixByPost = groupBy((a) => splitTarget(a.target).postId);
  const fixByAction = groupBy((a) => norm(a.action));

  // 할 일 한 줄: [순위] [삭제] [위치] (게시물 N) / 무엇을 / → 그러면
  // 순위: 게시물별·할 일별은 그 묶음 안에서 1, 2, 3… / 전체 순위는 백엔드 priority 그대로
  function renderFix(a, showPost, rank) {
    const [what, effect] = splitDetail(a.detail);
    const kind = kindOf(a.target);
    return (
      <li key={a.rank} className="fix-item">
        <span className="fix-rank">{rank}순위</span>
        <div className="fix-text">
          <div className="item-head">
            <span className="badge fix-action">{ACTION[norm(a.action)] ?? a.action}</span>
            {showPost && <span className="chip">게시물 {numberOf(splitTarget(a.target).postId) || "?"}</span>}
            {kind && <span className="chip">{kind}</span>}
          </div>
          <p className="fix-what">{what}</p>
          {effect && <p className="sub">→ {effect}</p>}
        </div>
      </li>
    );
  }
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

      {/* 4. 이렇게 고쳐보세요 (게시물별 / 할 일별로 묶어서, 급한 것부터) */}
      {actions.length > 0 && (
        <>
          <h2>이렇게 고쳐보세요</h2>
          <div className="view-toggle" role="group" aria-label="묶는 방법">
            <button type="button" aria-pressed={fixView === "post"} onClick={() => setFixView("post")}>
              게시물별
            </button>
            <button type="button" aria-pressed={fixView === "action"} onClick={() => setFixView("action")}>
              할 일별
            </button>
            <button type="button" aria-pressed={fixView === "all"} onClick={() => setFixView("all")}>
              전체 순위
            </button>
          </div>
          <p className="sub">
            {fixView === "post" && "게시물마다 먼저 고칠 것부터 순위를 매겼어요."}
            {fixView === "action" && "같은 할 일끼리 모아서, 그 안에서 먼저 할 것부터 순위를 매겼어요."}
            {fixView === "all" && "계정 전체에서 위험을 가장 빨리 줄이는 순서예요."}
          </p>

          {fixView === "post" &&
            fixByPost.map((g) => (
              <article key={g.key} className="card fix-group">
                <div className="fix-group-head">
                  {thumbOf(g.key) && (
                    <button type="button" className="thumb" onClick={() => setPopup({ id: g.key, start: 0, fromDetail: true })}
                      aria-label={`게시물 ${numberOf(g.key) || "?"} 크게 보기`}>
                      <img src={imageUrl(thumbOf(g.key))} alt="" />
                    </button>
                  )}
                  <div className="post-detail-title">
                    <strong>{postTitle(g.key)}</strong>
                    <span className="sub">고칠 것 {g.items.length}개</span>
                  </div>
                </div>
                <ol className="fix-list">{g.items.map((a, i) => renderFix(a, false, i + 1))}</ol>
              </article>
            ))}

          {fixView === "action" &&
            fixByAction.map((g) => (
              <article key={g.key} className="card fix-group">
                <div className="fix-group-head">
                  <span className="badge fix-action big">{ACTION[g.key] ?? g.key}</span>
                  <span className="sub">{g.items.length}개</span>
                </div>
                <ol className="fix-list">{g.items.map((a, i) => renderFix(a, true, i + 1))}</ol>
              </article>
            ))}

          {fixView === "all" && (
            <article className="card fix-group">
              <ol className="fix-list">{actions.map((a, i) => renderFix({ ...a, rank: i + 1 }, true, a.priority))}</ol>
            </article>
          )}
        </>
      )}

      {/* 5. 분석 한계 */}
      {limitations && (
        <p className="limit">
          {/[.!?。]$/.test(limitations.trim()) ? limitations.trim() : `${limitations.trim()}.`} AI가 모든 위험을 찾지는
          못하니 아래 체크리스트도 확인해 주세요.
        </p>
      )}

      {/* 6. 게시물별 결과 (눌러서 펼치기) */}
      {post_results.length > 0 && (
        <>
          <h2>게시물별 결과</h2>
          {post_results.map((p) => (
            <details key={p.post_id} id={`detail-${p.post_id}`} className="card post-detail">
              <summary>
                {thumbOf(p.post_id) && <img src={imageUrl(thumbOf(p.post_id))} alt="" />}
                <span className="post-detail-title">
                  <strong>{postTitle(p.post_id)}</strong>
                  <span className="sub">{mediaById[p.post_id]?.caption}</span>
                </span>
                <LevelBadge level={p.overall?.risk_level} />
              </summary>
              {/* 이 게시물의 사진들 (누르면 크게 보기 창) */}
              {mediaById[p.post_id] && renderPostPhotos(p.post_id)}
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

      {/* 작은 사진을 눌렀을 때 뜨는 창 */}
      {popup && mediaById[popup.id] && (
        <PostPopup
          post={mediaById[popup.id]}
          label={`게시물 ${numberOf(popup.id) || "?"}`}
          start={popup.start}
          onClose={() => setPopup(null)}
          onShowResult={popup.fromDetail ? undefined : () => showResult(popup.id)}
        />
      )}
    </section>
  );
}