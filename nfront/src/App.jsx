import { useState } from "react";
import { Toaster } from "react-hot-toast";
import AccountCheck from "./pages/accCheck";
import PhotoCheck from "./pages/photoCheck";
import Guide from "./pages/guid";
import "./App.css";
import Start from "./pages/Start";
import { LogoMark } from "./results/Drawings";

const MENUS = [
  { key: "account", label: "계정점검" },
  { key: "photo", label: "사진점검" },
  { key: "guide", label: "가이드" },
];

export default function App() {
  const [started, setStarted] = useState(false);
  const [menu, setMenu] = useState("account"); // 처음 화면: 계정점검

  function goTo(key) {
    setMenu(key);
    window.scrollTo({ top: 0 });
  }
  if (!started) {
    return <Start onStart={() => setStarted(true)} />;
  }

  return (
    <>
      <Toaster position="top-center" />

      <header className="topbar">
        <div className="topbar-inner">
                  <button type="button" className="brand" onClick={() => setStarted(false)}>
              <LogoMark size={26} />
              게시물 개인정보 분석 서비스
          </button>
          <nav className="menu" aria-label="메뉴">
            {MENUS.map((m) => (
              <button
                key={m.key}
                type="button"
                className={menu === m.key ? "menu-item active" : "menu-item"}
                aria-current={menu === m.key ? "page" : undefined}
                onClick={() => goTo(m.key)}
              >
                {m.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="page">
        {menu === "account" && <AccountCheck />}
        {menu === "photo" && <PhotoCheck />}
        {menu === "guide" && <Guide />}
      </main>
    </>
  );
}
