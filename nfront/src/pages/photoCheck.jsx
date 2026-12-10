import { useEffect, useRef, useState } from "react";
import { scrollToSection } from "../scroll";
import toast from "react-hot-toast";
import { analyzePhoto } from "../api";
import PostResult from "../results/result";
import Checklist from "../results/checkList";
import Analyzing from "../results/Analyzing";
import PhotoSlider from "../results/PhotoSlider";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)); // ms만큼 기다리기

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_IMAGES = 5;

export default function PhotoCheck() {
  const [photos, setPhotos] = useState([]); // [{ file, url }]
  const [text, setText] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [result, setResult] = useState(null);
  const [phase, setPhase] = useState(null); // 분석 화면: null(안 보임) / "loading" / "done" / "error"
  const [errorMsg, setErrorMsg] = useState("");
  // result가 있으면 결과 페이지, 없으면 입력 페이지

  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => {
    return () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url));
  }, []);
  function handleFiles(e) {
    const files = [...e.target.files];
    e.target.value = ""; // 같은 사진을 다시 골라도 동작하도록
    const next = [...photos];

    for (const file of files) {
      if (next.length >= MAX_IMAGES) {
        toast.error(`사진은 최대 ${MAX_IMAGES}장까지 올릴 수 있어요.`);
        break;
      }
      if (!ALLOWED_TYPES.includes(file.type)) {
        toast.error(`${file.name}: jpg, png, gif, webp 파일만 올릴 수 있어요.`);
        continue;
      }
      if (file.size > MAX_SIZE) {
        toast.error(`${file.name}: 5MB 이하로 올려 주세요.`);
        continue;
      }
      next.push({ file, url: URL.createObjectURL(file) });
    }
    setPhotos(next);
    setResult(null);
  }

  function removePhoto(index) {
    URL.revokeObjectURL(photos[index].url);
    setPhotos(photos.filter((_, i) => i !== index));
  }

  async function handleAnalyze() {
    if (photos.length === 0 && !text.trim()) {
      toast.error("사진이나 글을 하나 이상 넣어 주세요.");
      return;
    }
    setPhase("loading");
    try {
      const [data] = await Promise.all([
        analyzePhoto({ images: photos.map((p) => p.file), text: text.trim() }),
        wait(1000), // 화면이 깜빡이지 않게 최소 1초
      ]);
      setPhase("done");
      await wait(1800);
      setPhase(null);
      setResult(data);
      scrollToSection("photo", false); // 결과 페이지 맨 위부터
    } catch (err) {
      setErrorMsg(err.message);
      setPhase("error");
    }
  }

  // 결과 페이지 → 입력 페이지 (고른 사진·글은 그대로 남김)
  function backToInput() {
    setResult(null);
    scrollToSection("photo", false);
  }

  // 처음부터 다시 (사진·글·체크 전부 지움)
  function reset() {
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    setPhotos([]);
    setText("");
    setAgreed(false);
    setResult(null);
    scrollToSection("photo", false);
  }

  return (
    <div className="stack">
      <div className="page-title">
        <h1>사진점검</h1>
        <p>올리기 전에, 사진과 글에 담긴 개인정보를 확인해요</p>
      </div>

      {/* ---------- 입력 페이지 ---------- */}
      {!result && (
      <section className="card photo-input">
        <div className="photo-left">
        {/* 사진 고르기 + 미리보기 */}
        {photos.length > 0 && (
          <div className="preview-grid">
            {photos.map((p, i) => (
              <div key={p.url} className="preview">
                <img src={p.url} alt={`선택한 사진 ${i + 1}`} />
                <button type="button" className="btn-remove" onClick={() => removePhoto(i)} aria-label={`사진 ${i + 1} 지우기`}>
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        {photos.length < MAX_IMAGES && (
          <label className="dropzone">
            <input type="file" accept={ALLOWED_TYPES.join(",")} multiple onChange={handleFiles} />
            <span className="dropzone-title">사진을 선택하세요</span>
            <span className="sub">jpg · png · gif · webp, 한 장당 5MB, 최대 {MAX_IMAGES}장</span>
          </label>
        )}
        <p className="sub">분석에만 사용되며, 분석이 끝나면 서버에 저장되지 않습니다</p>
        </div>

        <div className="photo-right">
        {/* 게시글 문구 */}
        <label className="field-label" htmlFor="post-text">
          게시글 문구 <span>(선택)</span>
        </label>
        <textarea
          id="post-text"
          rows={4}
          placeholder="올릴 글, 해시태그, 위치 태그를 적어 주세요"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

        {/* 본인 확인 */}
        <label className="consent">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          이 게시물은 내가 직접 올린(올릴) 본인의 게시물입니다
        </label>

        <button type="button" className="btn-primary" onClick={handleAnalyze} disabled={!agreed || phase !== null}>
          분석하기
        </button>
        </div>
      </section>

      )}

      {/* ---------- 결과 페이지 ---------- */}
      {result && (
        <section className="stack">
          <button type="button" className="btn-text" onClick={backToInput}>
            ← 사진·글 다시 고치기
          </button>
          <h2>분석 결과</h2>

          {/* 분석한 사진과 글 */}
          <div className="card analyzed">
            {photos.length > 0 && (
              <div className="analyzed-photos">
                <PhotoSlider srcs={photos.map((p) => p.url)} label="분석한" />
              </div>
            )}
            <p className="sub">분석한 사진 {photos.length}장{text.trim() ? " · 게시글 문구" : ""}</p>
            {text.trim() && <p className="post-caption">{text.trim()}</p>}
          </div>

          <PostResult result={result} />
          <Checklist />
          <button type="button" className="btn-secondary" onClick={reset}>
            다른 사진 점검하기
          </button>
        </section>
      )}

      {phase && (
        <Analyzing
          key={phase === "error" ? "error" : "run"}
          status={phase}
          title="사진을 분석하고 있어요"
          hint="10~30초 정도 걸려요"
          error={errorMsg}
          onRetry={handleAnalyze}
          onCancel={() => setPhase(null)}
        />
      )}
    </div>
  );
}