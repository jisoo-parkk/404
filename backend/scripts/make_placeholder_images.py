"""테스트용 임시 이미지 생성 (실제 샘플 사진이 준비되기 전까지 사용).

사용: python scripts/make_placeholder_images.py
account.json / new_posts/*.json에 적힌 이미지 중 없는 파일만 단색 그림으로 만든다.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent / "sample_accounts"
COLORS = [(120, 160, 200), (200, 150, 120), (140, 190, 140), (190, 140, 190), (210, 190, 120)]


def paths_in(media: dict) -> list[str]:
    if media.get("media_url"):
        return [media["media_url"]]
    return [c["media_url"] for c in media.get("children") or []]


def make(path: Path, label: str, color) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    img = Image.new("RGB", (800, 800), color)
    d = ImageDraw.Draw(img)
    d.rectangle([20, 20, 780, 780], outline=(255, 255, 255), width=6)
    d.text((40, 380), f"PLACEHOLDER  {label}", fill=(255, 255, 255))
    img.save(path, "JPEG", quality=80)
    print("created", path.relative_to(ROOT))


def main() -> int:
    n = 0
    for folder in sorted(p for p in ROOT.iterdir() if p.is_dir() and not p.name.startswith((".", "_"))):
        jobs = []
        acc = folder / "account.json"
        if acc.is_file():
            for m in json.loads(acc.read_text(encoding="utf-8")).get("media", []):
                jobs += [(folder, rel) for rel in paths_in(m)]
        for nf in sorted((folder / "new_posts").glob("*.json")):
            jobs += [(folder / "new_posts", rel) for rel in paths_in(json.loads(nf.read_text(encoding="utf-8")))]
        for base, rel in jobs:
            target = base / rel
            if not target.exists():
                make(target, f"{folder.name}/{rel}", COLORS[n % len(COLORS)])
                n += 1
    print(f"{n} image(s) created")
    return 0


if __name__ == "__main__":
    sys.exit(main())
