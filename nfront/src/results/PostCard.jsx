import PhotoSlider from "./PhotoSlider";
import { formatKst } from "../labels";

// 인스타그램 게시물 한 개 (사진, 글, 올린 시각, 위치 태그)
// 사진은 PhotoSlider: 자르지 않고, 여러 장이면 옆으로 넘김
export default function PostCard({ post, label, start = 0 }) {
  const location = post.sample_extra?.location?.name;
  const time = formatKst(post.derived?.timestamp_kst, post.derived?.weekday_kst);

  return (
    <article className="post-card">
      <PhotoSlider post={post} label={label} start={start} />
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
