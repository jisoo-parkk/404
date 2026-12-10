import { useEffect, useState } from "react";
import { Toaster } from "react-hot-toast";
import AccountCheck from "./pages/accCheck";
import PhotoCheck from "./pages/photoCheck";
import Guide from "./pages/guid";
import Intro from "./pages/Intro";
import "./App.css";
import { LogoMark } from "./results/Drawings";
import { scrollToSection } from "./scroll";
import "./theme";

// 한 페이지 안의 구역들 (위에서부터 이 순서로 보여요)
const SECTIONS = [
  { id: "intro", label: "서비스 소개" },
  { id: "account", label: "계정점검" },
  { id: "photo", label: "사진점검" },
  { id: "guide", label: "가이드" },
];

export default function App() {
  const [active, setActive] = useState("intro");

  // 지금 화면에 보이는 구역을 메뉴에 표시
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.id);
        });
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <Toaster position="top-center" />

      <header className="topbar">
        <div className="topbar-inner">
          <button type="button" className="brand" onClick={() => scrollToSection("intro")}>
            <LogoMark size={34} />
            <span className="brand-name">
              게시물 개인정보 분석
              <small>SNS Privacy Check</small>
            </span>
          </button>
          <nav className="menu" aria-label="메뉴">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={active === s.id ? "menu-item active" : "menu-item"}
                aria-current={active === s.id ? "true" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(s.id);
                }}
              >
                {s.label}
              </a>
            ))}
          </nav>
          <button type="button" className="topbar-cta" onClick={() => scrollToSection("account")}>
            점검 시작하기
          </button>
        </div>
      </header>

      <section id="intro" className="section section-intro">
        <Intro onGo={scrollToSection} />
      </section>

      <section id="account" className="section section-soft">
        <div className="page">
          <AccountCheck />
        </div>
      </section>

      <section id="photo" className="section">
        <div className="page">
          <PhotoCheck />
        </div>
      </section>

      <section id="guide" className="section section-soft">
        <div className="page">
          <Guide />
        </div>
      </section>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <LogoMark size={28} onDark />
            <strong>게시물 개인정보 분석 서비스</strong>
          </div>
          <p>본인 계정·본인 게시물만 점검해요 · 올린 사진은 분석에만 쓰고 저장하지 않아요</p>
          <p>AI 분석 결과는 참고용이에요. 최종 판단은 직접 확인해 주세요.</p>
          <div className="footer-bottom">
            <span>© 2026 게시물 개인정보 분석 서비스</span>
            <nav aria-label="바닥 메뉴">
              {SECTIONS.map((s) => (
                <a key={s.id} href={`#${s.id}`} onClick={(e) => { e.preventDefault(); scrollToSection(s.id); }}>
                  {s.label}
                </a>
              ))}
            </nav>
          </div>
        </div>
      </footer>
    </>
  );
}
