import { useEffect, useRef, useState } from "react";
import { imageUrl } from "../api";

// 게시물 사진 넘기기 (게시물 카드, 크게 보기 창, 게시물별 결과에서 같이 씀)
// - 사진을 자르지 않고 정사각형 칸 안에 보여 줌
// - 여러 장이면 옆으로 밀거나(스와이프) 화살표로 넘기고, "1 / 2" 표시
// post  : 백엔드 게시물 (사진 주소에 서버 주소를 붙여서 씀)
// srcs  : 바로 쓸 수 있는 사진 주소 목록 (사진점검에서 내가 고른 사진 미리보기 등). 있으면 post 대신 씀
export default function PhotoSlider({ post, srcs, label, start = 0 }) {
  // 사진 한 장(IMAGE)이면 media_url, 여러 장(CAROUSEL_ALBUM)이면 children
  const photos =
    srcs ?? (post.media_url ? [post.media_url] : (post.children ?? []).map((c) => c.media_url)).map(imageUrl);
  const [index, setIndex] = useState(start); // 지금 보이는 사진 번호 (0부터)
  const trackRef = useRef(null);

  // 처음 열릴 때 start번째 사진부터 보여 줌 (눌렀던 사진이 바로 보이게)
  useEffect(() => {
    const track = trackRef.current;
    if (track && start > 0) track.scrollLeft = start * track.clientWidth;
  }, [start]);

  // 화살표: i번째 사진으로 부드럽게 이동
  function goTo(i) {
    const track = trackRef.current;
    if (track) track.scrollTo({ left: i * track.clientWidth, behavior: "smooth" });
  }

  // 손가락으로 밀었을 때도 지금 몇 번째 사진인지 맞춤
  function handleScroll(e) {
    const track = e.currentTarget;
    setIndex(Math.round(track.scrollLeft / track.clientWidth));
  }

  // 글만 있는 게시물(TEXT)은 사진 칸 없이 글만 보여 줌
  if (photos.length === 0) return null;

  return (
    <div className="post-photos">
      <div className="photo-track" ref={trackRef} onScroll={handleScroll}>
        {photos.map((src, i) => (
          <img key={src} src={src} alt={`${label} 사진 ${i + 1}`} loading="lazy" />
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <button type="button" className="photo-arrow prev" onClick={() => goTo(index - 1)}
            disabled={index === 0} aria-label="이전 사진">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <button type="button" className="photo-arrow next" onClick={() => goTo(index + 1)}
            disabled={index === photos.length - 1} aria-label="다음 사진">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
          </button>
          <span className="photo-count">{index + 1} / {photos.length}</span>
        </>
      )}
    </div>
  );
}

