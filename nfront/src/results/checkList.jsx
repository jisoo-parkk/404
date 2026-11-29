import { CHECKLIST } from "../labels";

// 게시 전 체크리스트 (AI가 놓칠 수 있는 부분을 사용자가 직접 확인)
export default function Checklist() {
  return (
    <div className="card">
      <h3>게시 전 체크리스트</h3>
      {CHECKLIST.map((item) => (
        <label key={item} className="check">
          <input type="checkbox" />
          {item}
        </label>
      ))}
    </div>
  );
}