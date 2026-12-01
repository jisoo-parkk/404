import { DetectiveHero } from "../results/Drawings";

export default function Start({ onStart }) {
  return (
    <div className="start-screen">
      <div className="start-box">
        <DetectiveHero />
        <p className="start-logo">게시물 개인정보 분석 서비스</p>
        <p className="start-desc">
          올리기 전에,
          <br />
          내 게시물이 무엇을 드러내는지 확인하세요
        </p>
        <button type="button" className="btn-primary start-btn" onClick={onStart}>
          시작하기
        </button>
        <p className="start-note">본인 계정·본인 게시물만 점검해요</p>
      </div>
    </div>
  );
}