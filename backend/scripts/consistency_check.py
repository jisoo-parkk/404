"""같은 계정을 여러 번 분석해서 결과가 똑같이 나오는지(일관성) + 정답표와 맞는지 확인.

사용 (backend 폴더에서):
    python scripts/consistency_check.py acc_core            # 3번 분석
    python scripts/consistency_check.py acc_core -n 2       # 2번만
    python scripts/consistency_check.py acc_core --compare  # 새로 돌리지 않고, 이미 저장된 반복 결과만 비교

- 반복 결과는 backend/precomputed/runs/ 에 저장돼요. (시연용 precomputed/{계정}.json 은 건드리지 않아요)
- 한 번에 (게시물 수 + 1)번 Claude를 불러요. 게시물 5개 × 3번이면 18번이에요.
- answer_key.json 은 채점에만 쓰고 AI에게 보내지 않아요.
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from samples.analysis import AnalysisError, analyze_account  # noqa: E402
from samples.source import SampleSource  # noqa: E402

RUNS_DIR = Path(__file__).resolve().parent.parent / "precomputed" / "runs"
LEVEL_KO = {"high": "높음", "medium": "중간", "low": "낮음"}


def post_level(pr: dict) -> str:
    ov = pr.get("overall")
    return ov.get("risk_level") if isinstance(ov, dict) else ov


def load_runs(account_id: str) -> list[dict]:
    return [json.loads(p.read_text(encoding="utf-8")) for p in sorted(RUNS_DIR.glob(f"{account_id}_run*.json"))]


def report(account_id: str, runs: list[dict]) -> None:
    key_path = SampleSource().sample_dir / account_id / "answer_key.json"
    key = json.loads(key_path.read_text(encoding="utf-8")) if key_path.is_file() else None
    expected = {p["post_id"]: p for p in key["post_level"]} if key else {}
    n = len(runs)
    print(f"\n===== {account_id}: {n}번 분석 비교 =====")
    if not n:
        print("저장된 반복 결과가 없어요.")
        return

    post_ids = runs[0]["post_ids"]
    same_posts = hit_posts = total_hit = total_need = 0
    print("게시물별 위험도 (실행마다)  →  같음? / 정답")
    for pid in post_ids:
        levels = []
        for r in runs:
            pr = next((x for x in r["post_results"] if x.get("post_id") == pid), {})
            levels.append(post_level(pr))
        same = len(set(levels)) == 1
        same_posts += same
        exp = expected.get(pid, {})
        want = exp.get("expected_overall")
        ok = sum(lv == want for lv in levels)
        hit_posts += ok
        need = len(exp.get("expected_detections", []))
        found = []
        for r in runs:
            pr = next((x for x in r["post_results"] if x.get("post_id") == pid), {})
            cats = [d.get("category") for d in pr.get("detections", [])]
            got = 0
            for d in exp.get("expected_detections", []):
                if d["category"] in cats:
                    cats.remove(d["category"])
                    got += 1
            found.append(got)
            total_hit += got
            total_need += need
        lv_text = " / ".join(LEVEL_KO.get(x, str(x)) for x in levels)
        print(f"  {pid}: {lv_text}  →  {'같음' if same else '다름!'} / 정답 {LEVEL_KO.get(want, '-')} ({ok}/{n})"
              + (f"  단서 {found} / {need}개" if need else ""))

    overall = [r["overall"]["risk_level"] for r in runs]
    combined = [len(r.get("combined_risks", [])) for r in runs]
    print(f"계정 종합: {' / '.join(LEVEL_KO.get(x, x) for x in overall)}  →  "
          f"{'같음' if len(set(overall)) == 1 else '다름!'} / 정답 {LEVEL_KO.get(key.get('expected_overall'), '-') if key else '-'}")
    print(f"결합 위험 개수: {combined}  (정답 {len(key.get('combined', [])) if key else '-'}개)")
    # 위험도 중간 이상인 게시물마다 '고칠 것'이 최소 1개 있는지 (summary-v7 규칙)
    missing = []
    for r in runs:
        targets = {a.get("target", "").split(":")[0] for a in r.get("recommended_actions", [])}
        miss = [pr["post_id"] for pr in r["post_results"]
                if post_level(pr) in ("medium", "high") and pr["post_id"] not in targets]
        missing.append(miss)
    print(f"중간 이상인데 고칠 것이 없는 게시물: {missing}")
    vers = {(r.get("meta", {}).get("post_prompt_version"), r.get("meta", {}).get("prompt_version")) for r in runs}
    print(f"프롬프트 버전: {vers}")

    print("\n[보고서용 요약]")
    print(f"- 게시물 위험도가 {n}번 모두 같은 비율: {same_posts}/{len(post_ids)}")
    print(f"- 중간 이상 게시물에 고칠 것이 모두 있는 실행: {sum(not m for m in missing)}/{n}")
    if key:
        print(f"- 게시물 위험도 정답 일치: {hit_posts}/{len(post_ids) * n}")
        print(f"- 계정 종합 정답 일치: {sum(x == key.get('expected_overall') for x in overall)}/{n}")
        if total_need:
            print(f"- 정답 단서(종류 기준) 찾은 비율: {total_hit}/{total_need}")
        print("- '하면 안 되는 추정'은 결과 문장을 직접 읽고 확인하세요:")
        for s in key.get("should_not_infer", []):
            print(f"    · {s}")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("account_id")
    ap.add_argument("-n", type=int, default=3, help="반복 횟수 (기본 3)")
    ap.add_argument("--compare", action="store_true", help="새로 분석하지 않고 저장된 반복 결과만 비교")
    args = ap.parse_args()

    if not args.compare:
        RUNS_DIR.mkdir(parents=True, exist_ok=True)
        for old in RUNS_DIR.glob(f"{args.account_id}_run*.json"):
            old.unlink()  # 이전 반복 결과는 지우고 새로 시작
        for i in range(1, args.n + 1):
            print(f"- {i}/{args.n}번째 분석 중...")
            try:
                result = analyze_account(args.account_id, log=print)
            except AnalysisError as e:
                print(f"  실패: {e}")
                return 1
            out = RUNS_DIR / f"{args.account_id}_run{i}.json"
            out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"  저장: {out.name}")

    report(args.account_id, load_runs(args.account_id))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
