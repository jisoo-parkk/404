import Checklist from "../results/checkList";
import { ACTION, LEVEL } from "../labels";
import { LogoMark } from "../results/Drawings";

// 위험도 설명 (AI 프롬프트의 기준과 같게)
const LEVEL_HELP = {
  high: "그 정보만으로 누구인지, 연락처, 사는 곳을 알 수 있어요. (선명한 얼굴, 전화번호, 집 주소, 송장 등)",
  medium: "다른 정보와 합쳐지면 누구인지 알 수 있어요. (학교, 동네 간판, 교복, 위치 태그 등)",
  low: "보이긴 하지만 누구인지 알기는 어려워요. (흐린 얼굴, 일부만 보이는 글자 등)",
};

// 우리 서비스가 개인정보를 다루는 방식
const PRIVACY = [
  { title: "사진은 저장하지 않아요", desc: "사진점검에 올린 사진은 분석에만 쓰고 서버에 남기지 않아요." },
  { title: "위치 좌표는 AI에 보내지 않아요", desc: "사진 속 GPS는 '동네 단위' 같은 정밀도로만 바꿔서 전달해요." },
  { title: "본인 게시물만 점검해요", desc: "본인 계정·본인 게시물인지 확인한 뒤에만 분석해요." },
  { title: "사람을 알아보지 않아요", desc: "사진 속 사람이 누구인지는 판단하지도, 알려 주지도 않아요." },
];

// 수정 방법 설명
const ACTION_HELP = {
  delete: "위치 태그, 해시태그, 문구 등을 지워요.",
  mask: "그 부분을 모자이크하거나 가려요.",
  crop: "사진을 잘라서 그 부분을 빼요.",
  private: "공개 범위를 친구 공개나 비공개로 줄여요.",
  dont_post: "가려도 위험이 남으면 사진을 올리지 않아요.",
};

export default function Guide() {
  return (
    <div className="stack">
      <div className="page-title">
        <h1>가이드</h1>
        <p>사진 한 장은 괜찮아 보여도, 여러 게시물이 합쳐지면 생활 반경이 드러날 수 있어요</p>
      </div>

      <section className="card">
        <h3>이렇게 사용해요</h3>
        <p>
          <strong>계정점검</strong>: 계정을 고르면 공개 게시물을 모두 함께 보고, 같은 장소·같은 시간대처럼 반복되는 패턴과
          게시물을 합쳤을 때 드러나는 위험을 알려 줘요.
        </p>
        <p>
          <strong>사진점검</strong>: 올리기 전 사진과 글을 넣으면, 그 게시물 안에 담긴 개인정보와 고치는 방법을 알려 줘요.
        </p>
        <p className="sub">두 기능 모두 본인 계정·본인 게시물만 점검할 수 있어요. 사진 속 사람이 누구인지는 알려 주지 않아요.</p>
      </section>

      <section className="card">
        <h3>위험도는 이렇게 나눠요</h3>
        {Object.keys(LEVEL).map((key) => (
          <div key={key} className="guide-row">
            <span className={`badge level-${key}`}>{LEVEL[key]}</span>
            <p>{LEVEL_HELP[key]}</p>
          </div>
        ))}
      </section>

      <div className="guide-col">
        <section className="card">
          <h3>고치는 방법</h3>
          {Object.keys(ACTION).map((key) => (
            <div key={key} className="guide-row">
              <strong className="guide-key">{ACTION[key]}</strong>
              <p>{ACTION_HELP[key]}</p>
            </div>
          ))}
        </section>

        {/* 우리 서비스가 개인정보를 다루는 방식 */}
        <section className="card privacy-card">
          <div className="privacy-head">
            <LogoMark size={36} />
            <h3>개인정보는 이렇게 다뤄요</h3>
          </div>
          <ul className="privacy-list">
            {PRIVACY.map((item) => (
              <li key={item.title}>
                <strong>{item.title}</strong>
                <span>{item.desc}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <Checklist />
    </div>
  );
}