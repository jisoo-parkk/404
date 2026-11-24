"""계정 하나를 분석해서 backend/precomputed/{계정}.json 에 저장 (내 계정 점검 결과).

사용 (backend 폴더에서):
    python scripts/run_analysis.py acc_test           # 저장된 결과가 없을 때만 분석
    python scripts/run_analysis.py acc_test --force   # 프롬프트를 고친 뒤 다시 분석
    python scripts/run_analysis.py --all              # 공개 계정 전부

- backend/.env 에 ANTHROPIC_API_KEY 가 있어야 해요.
- 게시물 수 + 1번 Claude를 호출해요 (게시물 5개면 6번). 사진이 들어가서 1~2분 걸릴 수 있어요.
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from samples.analysis import AnalysisError, analyze_account, load_result, result_path, save_result  # noqa: E402
from samples.source import SampleSource  # noqa: E402


def run_one(account_id: str, force: bool) -> bool:
    if not force and result_path(account_id).is_file():
        existing = load_result(account_id)
        note = " (샘플이 바뀌었어요. --force 로 다시 분석하세요)" if existing["meta"].get("stale") else ""
        print(f"- {account_id}: 저장된 결과가 이미 있어요{note}. 다시 하려면 --force")
        return True
    print(f"- {account_id}: 분석 시작")
    try:
        result = analyze_account(account_id, log=print)
    except AnalysisError as e:
        print(f"  ✗ 실패: {e}")
        return False
    path = save_result(result)
    print(f"  ✓ 저장: {path}")
    print(f"  계정 위험도: {result['overall']['risk_level']} / 결합 위험 {len(result['combined_risks'])}개 / 재시도 {result['meta']['retries']}회")
    for c in result["combined_risks"]:
        print(f"    {c['id']} [{c['risk_level']}] {c['inference']}  ← {', '.join(c['evidence_posts'])}")
    return True


def main() -> int:
    ap = argparse.ArgumentParser(description="가상 계정 분석 (내 계정 점검)")
    ap.add_argument("account_id", nargs="?", help="예: acc_test")
    ap.add_argument("--all", action="store_true", help="공개 계정 전부 분석")
    ap.add_argument("--force", action="store_true", help="저장된 결과가 있어도 다시 분석")
    args = ap.parse_args()
    if args.all:
        ids = [a["account_id"] for a in SampleSource().list_accounts() if a.get("valid") and not a.get("is_private")]
    elif args.account_id:
        ids = [args.account_id]
    else:
        ap.print_help()
        return 1
    ok = all([run_one(i, args.force) for i in ids])
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
