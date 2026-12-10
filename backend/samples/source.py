"""데이터 불러오기 계층.

지금은 SampleSource(서버 폴더의 샘플 파일)를 쓴다.
나중에 본인 인증 후 인스타그램 API로 받아오려면 같은 메서드
(list_accounts, get_account, new_post_candidates, image_file)를 가진
InstagramSource를 만들어 바꿔 끼우면 뒤쪽(분석)은 그대로 동작한다.

- 요청마다 폴더를 다시 읽는다 → 폴더를 추가·수정하면 서버 재시작 없이 반영
- answer_key.json은 절대 읽어서 내보내지 않는다 (평가 전용)
"""
from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass
from datetime import timedelta, timezone
from pathlib import Path
from typing import Optional

from pydantic import ValidationError

from .models import AccountFile, Media

KST = timezone(timedelta(hours=9), "KST")
ALLOWED_IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp"}
ID_PATTERN = re.compile(r"^[a-z0-9_]+$")
HASHTAG_RE = re.compile(r"#(\w+)")
MENTION_RE = re.compile(r"(?<![\w])@([\w.]+)")


def default_sample_dir() -> Path:
    env = os.environ.get("SAMPLE_DIR")
    if env:
        return Path(env)
    return Path(__file__).resolve().parent.parent / "sample_accounts"


class SampleError(Exception):
    """샘플 파일 형식 오류 (팀원이 고칠 수 있게 메시지를 한국어로)."""


@dataclass
class LoadedAccount:
    account_id: str
    folder: Path
    data: AccountFile


def parse_caption(caption: str) -> tuple[list[str], list[str]]:
    """인스타그램처럼 해시태그·멘션은 캡션 안에 있으므로 서버가 뽑아낸다."""
    tags = [f"#{t}" for t in HASHTAG_RE.findall(caption)]
    mentions = [f"@{m.rstrip('.')}" for m in MENTION_RE.findall(caption)]
    return tags, mentions


def _read_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise SampleError(f"{path.name} JSON 문법 오류: {e.lineno}번째 줄 {e.colno}번째 칸 근처 ({e.msg})")


def _format_validation(e: ValidationError) -> str:
    parts = []
    for err in e.errors()[:5]:
        loc = ".".join(str(x) for x in err["loc"])
        parts.append(f"[{loc}] {err['msg']}")
    return " / ".join(parts)


def _check_images(folder: Path, media: Media, base: Path) -> None:
    for rel in media.image_paths():
        p = (base / rel).resolve()
        if base.resolve() not in p.parents:
            raise SampleError(f"{media.id}: 이미지 경로가 계정 폴더 밖을 가리킴 ({rel})")
        if p.suffix.lower() not in ALLOWED_IMAGE_EXT:
            raise SampleError(f"{media.id}: 지원하지 않는 이미지 형식 ({rel})")
        if not p.is_file():
            raise SampleError(f"{media.id}: 이미지 파일이 없음 ({rel})")


class SampleSource:
    def __init__(self, sample_dir: Optional[Path] = None):
        self.sample_dir = Path(sample_dir) if sample_dir else default_sample_dir()

    # ---------- 폴더 탐색 ----------
    def _account_folders(self) -> list[Path]:
        if not self.sample_dir.is_dir():
            return []
        return sorted(
            p for p in self.sample_dir.iterdir()
            if p.is_dir() and not p.name.startswith((".", "_"))
        )

    def _load(self, folder: Path) -> LoadedAccount:
        account_id = folder.name
        if not ID_PATTERN.match(account_id):
            raise SampleError("폴더 이름은 영문 소문자·숫자·밑줄만 사용 (예: acc_01)")
        path = folder / "account.json"
        if not path.is_file():
            raise SampleError("account.json이 없음")
        try:
            data = AccountFile.model_validate(_read_json(path))
        except ValidationError as e:
            raise SampleError(f"account.json 형식 오류: {_format_validation(e)}")

        seen: set[str] = set()
        for m in data.media:
            if not m.id.startswith(account_id + "_"):
                raise SampleError(f"{m.id}: 게시물 id는 '{account_id}_'로 시작해야 함")
            ids = [m.id] + [c.id for c in m.children or []]
            for i in ids:
                if i in seen:
                    raise SampleError(f"id 중복: {i}")
                seen.add(i)
            if m.username != data.account.username:
                raise SampleError(f"{m.id}: username이 계정의 username과 다름")
            _check_images(folder, m, folder)
        return LoadedAccount(account_id, folder, data)

    # ---------- 공개 메서드 ----------
    def list_accounts(self) -> list[dict]:
        out = []
        for folder in self._account_folders():
            try:
                acc = self._load(folder)
                out.append({
                    "account_id": acc.account_id,
                    "username": acc.data.account.username,
                    "display_name": acc.data.account.display_name,
                    "is_private": acc.data.account.is_private,
                    "media_count": len(acc.data.media),
                    "thumbnail_url": self._thumbnail(acc),
                    "valid": True,
                })
            except SampleError as e:
                # 형식이 깨진 계정도 목록에 보여줘서 팀원이 바로 알 수 있게 함
                out.append({"account_id": folder.name, "valid": False, "error": str(e)})
        return out

    def get_account(self, account_id: str) -> dict:
        acc = self._load(self._folder(account_id))
        info = acc.data.account
        media = [] if info.is_private else [
            self._serialize(acc.account_id, m) for m in sorted(acc.data.media, key=lambda m: m.timestamp, reverse=True)
        ]
        return {
            "account_id": acc.account_id,
            "account": info.model_dump(),
            "media_count": len(acc.data.media),
            "media": media,
            "notice": "비공개 계정이라 게시물을 불러오거나 분석할 수 없습니다." if info.is_private else None,
        }

    def get_public_media(self, account_id: str) -> list[Media]:
        """분석 단계에서 쓸 원본 모델 (비공개 계정이면 빈 목록)."""
        acc = self._load(self._folder(account_id))
        return [] if acc.data.account.is_private else list(acc.data.media)

    def new_post_candidates(self, account_id: str) -> list[dict]:
        """시연용 새 게시물 후보 (new_posts/*.json). 정답(expected_delta)은 포함하지 않음."""
        folder = self._folder(account_id)
        acc = self._load(folder)
        if acc.data.account.is_private:
            return []
        out = []
        base = folder / "new_posts"
        if not base.is_dir():
            return out
        for path in sorted(base.glob("*.json")):
            try:
                m = Media.model_validate(_read_json(path))
            except ValidationError as e:
                raise SampleError(f"new_posts/{path.name} 형식 오류: {_format_validation(e)}")
            if m.id != "new":
                raise SampleError(f"new_posts/{path.name}: 새 게시물 id는 \"new\"로 고정")
            _check_images(base, m, base)
            item = self._serialize(account_id, m, prefix="new_posts/")
            item["candidate"] = path.stem
            out.append(item)
        return out

    def image_file(self, account_id: str, rel_path: str) -> Path:
        folder = self._folder(account_id)
        acc = self._load(folder)
        if acc.data.account.is_private:
            raise PermissionError("비공개 계정")
        p = (folder / rel_path).resolve()
        allowed_roots = [(folder / "images").resolve(), (folder / "new_posts" / "images").resolve()]
        if not any(root in p.parents for root in allowed_roots):
            raise FileNotFoundError(rel_path)
        if p.suffix.lower() not in ALLOWED_IMAGE_EXT or not p.is_file():
            raise FileNotFoundError(rel_path)
        return p

    # ---------- 내부 ----------
    def _folder(self, account_id: str) -> Path:
        if not ID_PATTERN.match(account_id):
            raise FileNotFoundError(account_id)
        folder = self.sample_dir / account_id
        if not folder.is_dir() or account_id.startswith("_"):
            raise FileNotFoundError(account_id)
        return folder

    def _thumbnail(self, acc) -> Optional[str]:
        """계정 목록 썸네일: 사진이 있는 게시물 중 가장 최근 것. 글만 있는 계정이면 None."""
        if acc.data.account.is_private:
            return None
        with_photo = [m for m in acc.data.media if m.image_paths()]
        return self._image_url(acc.account_id, _newest(with_photo).image_paths()[0]) if with_photo else None

    @staticmethod
    def _image_url(account_id: str, rel: str, prefix: str = "") -> str:
        return f"/api/samples/{account_id}/{prefix}{rel}"

    def _serialize(self, account_id: str, m: Media, prefix: str = "") -> dict:
        d = m.model_dump(mode="json", exclude_none=True)
        if m.media_url:
            d["media_url"] = self._image_url(account_id, m.media_url, prefix)
        if m.children:
            for c in d["children"]:
                c["media_url"] = self._image_url(account_id, c["media_url"], prefix)
        tags, mentions = parse_caption(m.caption)
        # 서버가 계산해 붙이는 값 (원본 형식과 구분되게 derived에 모음)
        d["derived"] = {
            "hashtags": tags,
            "mentions": mentions,
            "timestamp_kst": m.timestamp.astimezone(KST).isoformat(),
            "weekday_kst": "월화수목금토일"[m.timestamp.astimezone(KST).weekday()],
            "image_count": len(m.image_paths()),
        }
        return d


def _newest(media: list[Media]) -> Media:
    return max(media, key=lambda m: m.timestamp)
