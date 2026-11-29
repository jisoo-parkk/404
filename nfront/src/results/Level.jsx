import { LEVEL, norm } from "../labels";

// 위험도 배지 (높음·중간·낮음 + 색상)
export default function LevelBadge({ level }) {
  const key = norm(level);
  return <span className={`badge level-${key}`}>{LEVEL[key] ?? level}</span>;
}