import PostCard from "./PostCard";

export default function AccountProfile({ account, onAnalyze, onBack, loading }) {
  const { account: info, media = [], media_count, notice } = account;

  // 게시물 번호: 오래된 것부터 1, 2, 3 (결과 화면과 같은 번호)
  const oldestFirst = [...media].reverse();
  const numberOf = (id) => oldestFirst.findIndex((m) => m.id === id) + 1;

  return (
    <section className="stack">
      <button type="button" className="btn-text" onClick={onBack}>
        ← 내 계정 목록
      </button>

      <div className="card profile">
        <strong className="profile-name">{info.display_name ?? info.username}</strong>
        <span className="sub">@{info.username} · 게시물 {media_count}개</span>
      </div>

      {/* 비공개 계정은 게시물을 보여주거나 점검하지 않음 */}
      {info.is_private ? (
        <p className="limit">{notice ?? "비공개 계정이라 점검할 수 없어요."}</p>
      ) : (
        <>
          <h2>공개 게시물 <span className="h2-note">(최신순)</span></h2>
          <div className="post-grid">
            {media.map((post) => (
              <PostCard key={post.id} post={post} label={`게시물 ${numberOf(post.id)}`} />
            ))}
          </div>

          <div className="card">
            <p className="sub">
              게시물을 하나씩 보는 것보다, 여러 게시물을 합쳤을 때 드러나는 위험(같은 장소·같은 시간대 반복 등)을 함께 점검해요.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={onAnalyze}
              disabled={loading}
            >
              {loading ? "점검 중…" : "계정 점검하기"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
