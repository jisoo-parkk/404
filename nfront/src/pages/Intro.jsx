import { THEME } from "../theme";

const DETECTIVE = THEME === "detective";

// 서비스 소개 (대문) — 맨 위 구역
// 메인 배너 → 바로가기 메뉴 → 왜 필요할까요 → 이렇게 점검해요

// ---------- 아이콘 (선 아이콘, 24x24) ----------
const ICONS = {
  account: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 19.5c1.2-3.4 3.8-5 7-5s5.8 1.6 7 5" />
    </>
  ),
  photo: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="M4 17l5-4.5 3.5 3 3-2.5L20 17" />
    </>
  ),
  level: (
    <>
      <path d="M4.5 16a7.5 7.5 0 0 1 15 0" />
      <path d="M12 16l3.5-4.5" />
      <circle cx="12" cy="16" r="1.3" />
    </>
  ),
  checklist: (
    <>
      <rect x="5" y="3.5" width="14" height="17" rx="2.5" />
      <path d="M8.5 9l1.5 1.5L13 7.5M8.5 15l1.5 1.5 3-3M15 10h1M15 16h1" />
    </>
  ),
  pin: (
    <>
      <path d="M12 20.5s-6-5.4-6-10.2a6 6 0 0 1 12 0c0 4.8-6 10.2-6 10.2z" />
      <circle cx="12" cy="10.3" r="2.2" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  link: (
    <>
      <circle cx="6.5" cy="7" r="2.5" />
      <circle cx="17.5" cy="7" r="2.5" />
      <circle cx="12" cy="17.5" r="2.5" />
      <path d="M8.6 8.4l2.3 6.9M15.4 8.4l-2.3 6.9M9 7h6" />
    </>
  ),
  file: (
    <>
      <path d="M7 3.5h7l4 4v13H7z" />
      <path d="M14 3.5v4h4M9.5 13h6M9.5 16.5h4" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.5l7 2.8v5.2c0 4.4-3 7.7-7 9-4-1.3-7-4.6-7-9V6.3z" />
      <path d="M9 12l2.2 2.2L15.5 10" />
    </>
  ),
};

function Icon({ name, size = 24 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name]}
    </svg>
  );
}

// ---------- 메인 배너 그림: 게시물 단서들이 모여 한 사람을 가리킴 ----------
function HeroVisual() {
  return (
    <svg className="hero-visual" viewBox="0 0 460 360" role="img"
      aria-label="게시물 세 개의 단서(역 이름, 출근 시간, 회사 해시태그)가 이어져 한 사람의 생활이 드러나는 그림">
      <defs>
        <linearGradient id="hv-card" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#eef2ff" />
        </linearGradient>
        <filter id="hv-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#1c1f5e" floodOpacity="0.25" />
        </filter>
      </defs>

      {/* 휴대폰 */}
      <g filter="url(#hv-shadow)">
        <rect x="150" y="18" width="170" height="324" rx="28" fill="#1f2340" />
        <rect x="160" y="28" width="150" height="304" rx="20" fill="url(#hv-card)" />
      </g>
      <rect x="213" y="36" width="44" height="7" rx="3.5" fill="#1f2340" />
      {/* 프로필 */}
      <circle cx="190" cy="74" r="15" fill="#c5d0fa" />
      <circle cx="190" cy="70" r="5.5" fill="#fff" />
      <path d="M180 83c2.5-5 17.5-5 20 0" fill="#fff" />
      {DETECTIVE && (
        <g fill="#1b2541">
          <path d="M178 66.5c4-1.6 20-1.6 24 0l-1 2.2c-5-1.2-17-1.2-22 0z" />
          <path d="M183.5 66c0-6 2.5-8.5 6.5-8.5s6.5 2.5 6.5 8.5z" />
          <rect x="183.5" y="63" width="13" height="2.2" fill="#e03131" />
        </g>
      )}
      <rect x="214" y="64" width="62" height="8" rx="4" fill="#33405a" />
      <rect x="214" y="78" width="42" height="6" rx="3" fill="#b8c1d6" />
      {/* 게시물 격자 */}
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => (
          <rect key={`${r}-${c}`} x={170 + c * 44} y={104 + r * 44} width="40" height="40" rx="6"
            fill={["#dbe4ff", "#e5dbff", "#d3f9d8", "#fff3bf", "#dbe4ff", "#ffe3e3", "#e5dbff", "#d3f9d8", "#fff3bf"][r * 3 + c]} />
        )),
      )}
      {/* 단서가 있는 게시물 표시 */}
      <rect x="170" y="104" width="40" height="40" rx="6" fill="none" stroke="#4263eb" strokeWidth="2.5" />
      <rect x="258" y="148" width="40" height="40" rx="6" fill="none" stroke="#4263eb" strokeWidth="2.5" />
      <rect x="214" y="192" width="40" height="40" rx="6" fill="none" stroke="#4263eb" strokeWidth="2.5" />

      {/* 이어지는 선 */}
      <g stroke={DETECTIVE ? "#ff6b6b" : "#ffffff"} strokeWidth={DETECTIVE ? 2.6 : 2}
        strokeDasharray={DETECTIVE ? undefined : "5 5"} fill="none" opacity="0.95">
        <path d="M170 124 C130 120 110 96 96 88" />
        <path d="M298 168 C340 168 356 150 370 138" />
        <path d="M234 232 C234 262 160 262 118 268" />
      </g>

      {/* 단서 카드 3개 */}
      <g filter="url(#hv-shadow)">
        <rect x="8" y="58" width="122" height="46" rx="14" fill="#fff" />
        <rect x="322" y="102" width="130" height="46" rx="14" fill="#fff" />
        <rect x="4" y="250" width="128" height="46" rx="14" fill="#fff" />
      </g>
      <g fill="none" stroke="#4263eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <g transform="translate(20 69)">
          <path d="M12 20.5s-6-5.4-6-10.2a6 6 0 0 1 12 0c0 4.8-6 10.2-6 10.2z" />
          <circle cx="12" cy="10.3" r="2.2" />
        </g>
        <g transform="translate(334 113)">
          <circle cx="12" cy="12" r="8" />
          <path d="M12 7.5V12l3 2" />
        </g>
        <g transform="translate(16 261)">
          <path d="M5 8h14v11H5zM9 8V5.5h6V8" />
        </g>
      </g>
      <g fontFamily="Pretendard Variable, Pretendard, sans-serif" fill="#191f28">
        <text x="50" y="78" fontSize="11" fill="#8b95a1">위치 태그</text>
        <text x="50" y="94" fontSize="14" fontWeight="700">가온역</text>
        <text x="364" y="122" fontSize="11" fill="#8b95a1">올린 시간</text>
        <text x="364" y="138" fontSize="14" fontWeight="700">평일 08시</text>
        <text x="46" y="270" fontSize="11" fill="#8b95a1">해시태그</text>
        <text x="46" y="286" fontSize="14" fontWeight="700">#회사이름</text>
      </g>

      {DETECTIVE && (
        <>
          {/* 빨간 압정 */}
          <g fill="#e03131" stroke="#fff" strokeWidth="2">
            <circle cx="96" cy="58" r="6" />
            <circle cx="372" cy="102" r="6" />
            <circle cx="118" cy="250" r="6" />
          </g>
          {/* 게시물을 살펴보는 돋보기 */}
          <g>
            <circle cx="262" cy="196" r="30" fill="rgba(255,255,255,0.18)" stroke="#f4c95d" strokeWidth="6" />
            <path d="M284 218l24 24" stroke="#f4c95d" strokeWidth="9" strokeLinecap="round" />
            <path d="M246 184a18 18 0 0 1 14-8" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.8" />
          </g>
        </>
      )}

      {/* 결과 알림 */}
      <g filter="url(#hv-shadow)">
        <rect x="276" y="250" width="176" height="62" rx="16" fill="#fff" />
      </g>
      {DETECTIVE && (
        <rect x="282" y="256" width="164" height="50" rx="11" fill="none" stroke="#e03131" strokeWidth="1.5" strokeDasharray="4 3" />
      )}
      <circle cx="303" cy="281" r="15" fill="#fff0f0" />
      <path d="M303 273v9" stroke="#f03e3e" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="303" cy="288" r="1.7" fill="#f03e3e" />
      <g fontFamily="Pretendard Variable, Pretendard, sans-serif">
        <text x="326" y="275" fontSize="11" fill="#8b95a1">합쳐 보면</text>
        <text x="326" y="294" fontSize="14" fontWeight="700" fill="#f03e3e">출근 경로 노출</text>
      </g>
    </svg>
  );
}

// ---------- 내용 ----------
const QUICK = [
  { icon: "account", label: "계정 점검", target: "account" },
  { icon: "photo", label: "사진 점검", target: "photo" },
  { icon: "level", label: "위험도 기준", target: "guide" },
  { icon: "checklist", label: "게시 전 체크리스트", target: "guide" },
];

const WHY = [
  {
    icon: "link",
    tag: "결합 위험",
    title: "한 장씩은 괜찮아도\n모이면 드러나요",
    desc: "역 이름, 출근 시간, 회사 해시태그가 따로는 평범해도 합치면 생활 반경이 보여요.",
  },
  {
    icon: "pin",
    tag: "숨은 정보",
    title: "사진 파일 속\n위치·시각까지",
    desc: "눈에 보이지 않는 GPS 위치와 촬영 시각(EXIF)이 남아 있는지 함께 확인해요.",
  },
  {
    icon: "shield",
    tag: "해결 방법",
    title: "무엇을 고치면 되는지\n순서대로 알려 줘요",
    desc: "삭제·가리기·자르기·공개 범위 줄이기 중 먼저 할 일부터 우선순위로 정리해요.",
  },
];

const STEPS = [
  { num: "01", title: "내 계정 추가", desc: "점검할 본인 계정 아이디를 추가해요" },
  { num: "02", title: "AI 종합 분석", desc: "게시물 하나하나와 계정 전체를 함께 봐요" },
  { num: "03", title: "위험도·해결 방법", desc: "드러나는 정보와 고치는 순서를 확인해요" },
];

export default function Intro({ onGo }) {
  return (
    <div className="intro">
      {/* 메인 배너 */}
      <div className="hero">
        <div className="hero-text">
          <p className="hero-eyebrow">{DETECTIVE ? "CASE FILE · SNS 개인정보 결합 위험 분석" : "SNS 개인정보 결합 위험 분석"}</p>
          <h1 className="hero-title">
            사진 한 장은 괜찮아도,
            <br />
            모이면 <span className="hero-mark">내가 보여요</span>
          </h1>
          <p className="hero-desc">
            AI가 게시물과 계정 전체를 함께 보고, 여러 단서가 합쳐져 무엇이 드러나는지와
            고치는 방법을 알려 드려요.
          </p>
          <div className="hero-buttons">
            <button type="button" className="hero-btn-main" onClick={() => onGo("account")}>
              내 계정 점검하기 <span aria-hidden="true">→</span>
            </button>
            <button type="button" className="hero-btn-sub" onClick={() => onGo("photo")}>
              사진 점검하기
            </button>
          </div>
          <p className="hero-note">본인 계정·본인 게시물만 점검해요 · 올린 사진은 저장하지 않아요</p>
        </div>
        <div className="hero-art">
          <HeroVisual />
        </div>
      </div>

      {/* 바로가기 메뉴 */}
      <nav className="quick" aria-label="바로가기">
        <p className="quick-title">
          <span>빠른 메뉴</span>
          바로 점검하기
        </p>
        <ul className="quick-list">
          {QUICK.map((q) => (
            <li key={q.label}>
              <button type="button" className="quick-item" onClick={() => onGo(q.target)}>
                <span className="quick-icon"><Icon name={q.icon} size={26} /></span>
                {q.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* 왜 필요할까요 */}
      <div className="why">
        <div className="sec-head center">
          <p className="sec-eyebrow">{DETECTIVE ? "Case Notes" : "Why check?"}</p>
          <h2 className="sec-title">왜 올리기 전에 점검해야 할까요?</h2>
        </div>
        <div className="why-list">
          {WHY.map((w) => (
            <article key={w.tag} className="why-card">
              <span className="why-icon"><Icon name={w.icon} size={28} /></span>
              <span className="why-tag">{w.tag}</span>
              <h3 className="why-title">{w.title}</h3>
              <p className="why-desc">{w.desc}</p>
            </article>
          ))}
        </div>
      </div>

      {/* 이렇게 점검해요 */}
      <div className="steps">
        <div className="steps-head">
          <p className="steps-eyebrow">{DETECTIVE ? "Investigation" : "How it works"}</p>
          <p className="steps-title">{DETECTIVE ? "3단계로 끝나는 계정 수사" : "3단계로 끝나는 계정 점검"}</p>
        </div>
        <ol className="steps-list">
          {STEPS.map((s) => (
            <li key={s.num} className="step">
              <span className="step-num">{s.num}</span>
              <strong>{s.title}</strong>
              <span>{s.desc}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
