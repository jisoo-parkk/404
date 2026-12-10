import { THEME } from "../theme";

const DETECTIVE = THEME === "detective";
const INK = DETECTIVE ? "#1B2541" : "#33405A";
const THREAD = DETECTIVE ? "#E03131" : "#4263EB";
const PAPER = "#FFFFFF";

// 선 효과 자리 (지금은 떨림 없이 깔끔한 선. 손그림 느낌을 원하면 scale 값을 2 정도로)
function Rough({ id }) {
  return (
    <defs>
      <filter id={id}>
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
        <feDisplacementMap in="SourceGraphic" scale={0} />
      </filter>
    </defs>
  );
}

// 로고: 둥근 사각형 안의 돋보기 (그라데이션)
// 탐정안: 선으로 그린 중절모 + 돋보기 (남색 선 + 노랑 띠). 어두운 바탕에서는 onDark 로 흰 선
export function LogoMark({ size = 28, onDark = false }) {
  if (DETECTIVE) {
    const line = onDark ? "#FFFFFF" : "#1B2541";
    return (
      <svg aria-hidden="true" width={size} height={size} viewBox="0 0 64 64" fill="none" stroke={line}
        strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 30 Q32 23 56 30" />
        <path d="M17 28 C16 14 22 9 32 9 C42 9 48 14 47 28" />
        <path d="M24 12 Q32 17 40 12" />
        <path d="M17 23 Q32 27 47 23" stroke="#F4C95D" strokeWidth="5" />
        <circle cx="34" cy="44" r="9" />
        <path d="M27 51 L19 59" strokeWidth="5.2" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32">
      <defs>
        <linearGradient id="logo-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4C6EF5" />
          <stop offset="1" stopColor="#7048E8" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#logo-grad)" />
      <circle cx="14.5" cy="14.5" r="6.2" fill="none" stroke="#fff" strokeWidth="2.6" />
      <path d="M19.2 19.2l4.8 4.8" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="14.5" cy="14.5" r="2" fill="#FFD43B" />
    </svg>
  );
}

// 시작 화면: 탐정이 돋보기로 빨간 실에 이어진 사진 세 장을 살펴봄
export function DetectiveHero() {
  return (
    <svg className="hero-drawing" role="img" viewBox="0 0 600 310"
      aria-label="탐정이 돋보기로 빨간 실로 이어진 사진 세 장을 살펴보는 그림">
      <Rough id="rough-hero" scale={2.2} />
      <g fill="none" stroke={INK} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" filter="url(#rough-hero)">
        <g transform="rotate(-6 440 66)">
          <rect x="400" y="20" width="84" height="96" fill={PAPER} />
          <rect x="408" y="28" width="68" height="60" />
          <rect x="420" y="44" width="44" height="18" rx="3" />
          <path d="M428 53h28M442 62v18" />
        </g>
        <g transform="rotate(5 540 126)">
          <rect x="500" y="80" width="84" height="96" fill={PAPER} />
          <rect x="508" y="88" width="68" height="60" />
          <circle cx="542" cy="118" r="20" />
          <path d="M542 118v-12M542 118l9 6" />
        </g>
        <g transform="rotate(-3 470 238)">
          <rect x="430" y="192" width="84" height="96" fill={PAPER} />
          <rect x="438" y="200" width="68" height="60" />
          <path d="M456 204l16 14 16-14M472 218l-6 10 6 26 6-26z" />
        </g>
        <path d="M442 26 L540 84 L472 196 Z" stroke={THREAD} strokeWidth="2.6" />
        <circle cx="442" cy="26" r="5" fill={THREAD} stroke={THREAD} />
        <circle cx="540" cy="84" r="5" fill={THREAD} stroke={THREAD} />
        <circle cx="472" cy="196" r="5" fill={THREAD} stroke={THREAD} />
        <path d="M104 112 Q170 96 240 112" />
        <path d="M130 107 C128 70 142 58 172 58 C204 58 216 72 214 107" />
        <path d="M150 64 Q172 76 194 64" />
        <path d="M131 94 Q172 101 213 94" />
        <path d="M140 112 C138 136 152 154 172 156 C192 154 206 136 204 112" />
        <path d="M144 146 L126 188 L160 172" />
        <path d="M200 146 L218 188 L184 172" />
        <path d="M126 188 C108 196 98 216 94 256 L88 306" />
        <path d="M160 172 L172 260 L184 172" />
        <path d="M172 260 L172 306" />
        <path d="M218 188 C232 194 240 204 244 222" />
        <path d="M236 262 L242 306" />
        <path d="M244 210 C276 216 302 204 322 178" />
        <path d="M236 250 C278 256 310 238 334 204" />
        <path d="M322 178 C330 170 344 174 346 186 C348 198 340 206 334 204" />
        <path d="M344 180 L364 158" strokeWidth="5.5" />
        <circle cx="384" cy="138" r="28" fill={PAPER} fillOpacity=".4" />
        <path d="M368 126 Q376 116 388 116" strokeWidth="2.2" />
      </g>
    </svg>
  );
}

// 분석 중: 발자국을 따라가는 돋보기
export function MagnifierTrail() {
  return (
    <svg aria-hidden="true" width="150" height="110" viewBox="0 0 120 90">
      <Rough id="rough-trail" scale={1.6} />
      <g fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" filter="url(#rough-trail)">
        <g transform="rotate(-25 26 66)">
          <path d="M20 54 C20 46 32 46 32 54 L31 64 C30 68 22 68 21 64 Z" />
          <path d="M22 72 C22 69 30 69 30 72 L29 78 C28 80 24 80 23 78 Z" />
        </g>
        <g transform="rotate(-25 50 42)">
          <path d="M44 30 C44 22 56 22 56 30 L55 40 C54 44 46 44 45 40 Z" />
          <path d="M46 48 C46 45 54 45 54 48 L53 54 C52 56 48 56 47 54 Z" />
        </g>
        <g className="lens">
          <circle cx="88" cy="34" r="17" fill={PAPER} fillOpacity=".6" />
          <path d="M76 46 L64 58" strokeWidth="4.4" />
          <path d="M80 27 Q84 21 92 21" strokeWidth="1.8" />
        </g>
      </g>
    </svg>
  );
}

// 분석 완료: 돋보기 안에 체크
export function MagnifierDone() {
  return (
    <svg aria-hidden="true" width="110" height="110" viewBox="0 0 90 90">
      <Rough id="rough-done" scale={1.6} />
      <g fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" filter="url(#rough-done)">
        <circle cx="40" cy="38" r="24" fill={PAPER} fillOpacity=".6" />
        <path d="M57 56 L74 73" strokeWidth="5" />
        <path d="M29 39 L37 47 L52 30" strokeWidth="3.6" />
      </g>
    </svg>
  );
}

// 오류: X 표시된 사진 + 돋보기
export function PhotoError() {
  return (
    <svg aria-hidden="true" width="140" height="105" viewBox="0 0 120 90">
      <Rough id="rough-error" scale={1.6} />
      <g fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" filter="url(#rough-error)">
        <g transform="rotate(-6 46 46)">
          <rect x="18" y="14" width="56" height="64" fill={PAPER} />
          <rect x="24" y="20" width="44" height="40" />
          <path d="M30 26 L62 54 M62 26 L30 54" stroke={THREAD} strokeWidth="2.8" />
        </g>
        <circle cx="88" cy="50" r="15" fill={PAPER} fillOpacity=".6" />
        <path d="M99 61 L110 72" strokeWidth="4.4" />
      </g>
    </svg>
  );
}