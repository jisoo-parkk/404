import { imageUrl } from "../api";
import { formatKst } from "../labels";

export default function PostCard({ post, label }) {
  // 사진 한 장(IMAGE)이면 media_url, 여러 장(CAROUSEL_ALBUM)이면 children
  const photos = post.media_url ? [post.media_url] : (post.children ?? []).map((c) => c.media_url);
  const location = post.sample_extra?.location?.name;
  const time = formatKst(post.derived?.timestamp_kst, post.derived?.weekday_kst);

  return (
    <article className="post-card">
      <div className={`post-photos count-${Math.min(photos.length, 2)}`}>
        {photos.map((src, i) => (
          <img key={src} src={imageUrl(src)} alt={`${label} 사진 ${i + 1}`} loading="lazy" />
        ))}
      </div>
      <div className="post-body">
        <p className="post-label">{label}</p>
        <p className="post-caption">{post.caption || "(글 없음)"}</p>
        <p className="sub">
          {time}
          {location ? ` · 위치 태그: ${location}` : ""}
        </p>
      </div>
    </article>
  );
}
