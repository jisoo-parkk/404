"""샘플 계정 형식 검사. 샘플을 추가·수정한 뒤 반드시 실행.

사용: python scripts/validate_samples.py
검사 항목
- account.json 형식 (인스타그램 형식, 시간대, 이미지 개수, id 규칙, 이미지 파일 존재)
- new_posts/*.json 형식 (id는 "new")
- answer_key.json의 post_id / evidence_posts가 실제 게시물 id를 가리키는지
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from samples.source import SampleError, SampleSource  # noqa: E402


def check_answer_key(folder: Path, media_ids: set[str], candidates: set[str]) -> list[str]:
    path = folder / "answer_key.json"
    if not path.is_file():
        return ["(경고) answer_key.json 없음 — 검증 단계 전까지 작성 필요"]
    try:
        key = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        return [f"answer_key.json JSON 문법 오류: {e.lineno}번째 줄 ({e.msg})"]
    errs = []
    valid = media_ids | {"new"}
    for item in key.get("post_level", []):
        if item.get("post_id") not in media_ids:
            errs.append(f"answer_key post_level: 없는 게시물 id {item.get('post_id')}")
    for item in key.get("combined", []):
        for pid in item.get("evidence_posts", []):
            if pid not in media_ids:
                errs.append(f"answer_key combined: 없는 게시물 id {pid}")
    for name, c in (key.get("new_post_candidates") or {}).items():
        if name not in candidates:
            errs.append(f"answer_key new_post_candidates: new_posts/{name}.json 파일이 없음")
        for pid in (c.get("expected_delta") or {}).get("evidence_posts", []):
            if pid not in valid:
                errs.append(f"answer_key {name}: 없는 게시물 id {pid}")
    return errs


def main() -> int:
    src = SampleSource()
    print(f"샘플 폴더: {src.sample_dir}\n")
    failed = 0
    for info in src.list_accounts():
        aid = info["account_id"]
        if not info["valid"]:
            print(f"✗ {aid}: {info['error']}")
            failed += 1
            continue
        problems: list[str] = []
        folder = src.sample_dir / aid
        media_ids = {m.id for m in src._load(folder).data.media}
        candidates: set[str] = set()
        try:
            candidates = {c["candidate"] for c in src.new_post_candidates(aid)}
        except SampleError as e:
            problems.append(str(e))
        if not info["is_private"]:
            problems += check_answer_key(folder, media_ids, candidates)
        hard = [p for p in problems if not p.startswith("(경고)")]
        mark = "✗" if hard else "✓"
        extra = " (비공개 계정)" if info["is_private"] else f", 새 게시물 후보 {len(candidates)}개"
        print(f"{mark} {aid}: 게시물 {info['media_count']}개{extra}")
        for p in problems:
            print(f"    - {p}")
        failed += bool(hard)
    print(f"\n{'모두 통과' if not failed else f'{failed}개 계정에 오류'}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
