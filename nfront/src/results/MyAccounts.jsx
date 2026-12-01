
import { imageUrl } from "../api";
import LevelBadge from "./Level";

export default function MyAccounts({ accounts, onAdd, onSelect, onRemove, loading }) {
  return (
    <section className="stack">
      <button type="button" className="btn-add" onClick={onAdd}>
        + 계정 추가하기
      </button>

      {accounts.length === 0 ? (
        <p className="empty">아직 추가한 계정이 없어요. 내 계정을 추가하고 점검해 보세요.</p>
      ) : (
        <div className="my-list">
          {accounts.map((a) => (
            <div key={a.account_id} className="my-item">
              <button
                type="button"
                className="account-card"
                onClick={() => onSelect(a.account_id)}
                disabled={loading}
              >
                {a.thumbnail_url ? (
                  <img src={imageUrl(a.thumbnail_url)} alt="" className="account-thumb" />
                ) : (
                  <span className="account-thumb empty" aria-hidden="true">
                    {a.is_private ? "비공개" : ""}
                  </span>
                )}
                <span className="account-info">
                  <strong>{a.display_name ?? a.username}</strong>
                  <span className="sub">@{a.username}</span>
                  {a.lastCheck ? (
                    <span className="last-check">
                      마지막 점검 {new Date(a.lastCheck.at).toLocaleDateString("ko-KR")}{" "}
                      <LevelBadge level={a.lastCheck.level} />
                      <span className="see-result">결과 보기 →</span>
                    </span>
                  ) : (
                    <span className="sub">아직 점검하지 않았어요</span>
                  )}
                </span>
              </button>
              <button
                type="button"
                className="btn-remove-item"
                onClick={() => onRemove(a.account_id)}
                aria-label={`@${a.username} 목록에서 지우기`}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}