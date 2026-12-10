"""계정 분석 (내 계정 점검): ① 게시물별 분석 → 반복 패턴 계산 → ② 계정 종합 분석 → 저장.

    python scripts/run_analysis.py acc_test          # 결과가 없으면 분석해서 저장
    python scripts/run_analysis.py acc_test --force  # 프롬프트를 고친 뒤 다시 분석

결과는 backend/precomputed/{account_id}.json 에 저장된다 ("2단계 결과 JSON 확정안"의 ② 형식).
Claude 호출은 caller 함수로 분리해 두어, 테스트에서는 가짜 응답을 넣어 API 키 없이 돌릴 수 있다.
"""
from __future__ import annotations

import base64
import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
import os
import sys
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from typing import Callable, Optional

from pydantic import BaseModel, ValidationError

from .models import Media
from .result_models import PostResultAI, SummaryAI, max_risk
from .source import KST, SampleSource, parse_caption

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:  # prompt.py, prompt_summary.py 를 불러오기 위해
    sys.path.insert(0, str(BACKEND_DIR))

from exif_info import exif_summary  # noqa: E402
from prompt import POST_PROMPT_VERSION, SYSTEM_PROMPT, build_user_prompt  # noqa: E402
from prompt_summary import PROMPT_VERSION, SUMMARY_SYSTEM_PROMPT, build_summary_prompt  # noqa: E402

MAX_RETRIES = 2  # 형식이 깨지면 최대 2번 더 요청 (총 3번)
MEDIA_TYPES = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}
WEEKDAY = "월화수목금토일"
SLOTS = [(0, 6, "dawn", "새벽 (00~06시)"), (6, 9, "morning", "아침 (06~09시)"),
         (9, 17, "day", "낮 (09~17시)"), (17, 21, "evening", "저녁 (17~21시)"), (21, 24, "night", "밤 (21~24시)")]

# caller(system, messages) -> 응답 텍스트
Caller = Callable[[str, list], str]


class AnalysisError(Exception):
    """AI 응답이 재시도 후에도 형식에 맞지 않거나, 분석을 할 수 없을 때."""


def default_precomputed_dir() -> Path:
    env = os.environ.get("PRECOMPUTED_DIR")
    return Path(env) if env else BACKEND_DIR / "precomputed"


def live_dir() -> Path:
    """웹에서 [계정 점검하기]로 새로 분석한 결과를 두는 곳 (깃에 올리지 않음).
    precomputed/{계정}.json 은 AI가 실패할 때 쓰는 '보험'이라 웹 점검이 덮어쓰지 않아요."""
    return default_precomputed_dir() / "live"


def model_name() -> str:
    return os.getenv("CLAUDE_MODEL", "claude-sonnet-5-5")


LAST_STOP: dict = {}  # 마지막으로 비정상 종료된 응답의 stop_reason (진단용)


def anthropic_caller() -> Caller:
    """실제 Claude API 호출 (main.py 의 /api/analyze 와 같은 방식)."""
    if not os.getenv("ANTHROPIC_API_KEY"):
        try:
            from dotenv import load_dotenv
            load_dotenv(BACKEND_DIR / ".env")
        except ImportError:
            pass
    if not os.getenv("ANTHROPIC_API_KEY"):
        raise AnalysisError("backend/.env 에 ANTHROPIC_API_KEY 가 없어요.")
    import anthropic
    client = anthropic.Anthropic()

    def call(system: str, messages: list) -> str:
        try:
            # 참고: 최신 Claude API는 temperature 설정을 받지 않아요 (보내면 오류).
            # 그래서 일관성은 프롬프트 규칙(분석 순서·판단 사다리·확신도 고정)과 반복 실행 검증으로 확보해요.
            # 게시물이 많은 계정은 종합 분석 응답이 길어서 넉넉하게 둠
            resp = client.messages.create(model=model_name(), max_tokens=8000, system=system, messages=messages)
        except anthropic.AnthropicError as e:
            raise AnalysisError(f"Claude API 오류: {e}")
        text = "".join(b.text for b in resp.content if b.type == "text")
        # 형식 오류가 났을 때 원인을 알 수 있게, 응답이 끝난 이유를 함께 남김
        if resp.stop_reason not in ("end_turn", "stop_sequence"):
            LAST_STOP["reason"] = resp.stop_reason
        return text

    return call


# ---------- 공통: JSON 꺼내기 + 형식 검사 + 재시도 ----------
def _parse_json(raw: str) -> dict:
    cleaned = raw.replace("```json", "").replace("```", "").strip()
    start, end = cleaned.find("{"), cleaned.rfind("}")
    if start < 0 or end <= start:
        raise ValueError("JSON 객체를 찾지 못함")
    return json.loads(cleaned[start:end + 1])


def _short_error(e: Exception) -> str:
    if isinstance(e, ValidationError):
        parts = []
        for err in e.errors()[:4]:
            loc = ".".join(str(x) for x in err["loc"])
            parts.append(f"[{loc}] {err['msg']}")
        return " / ".join(parts)
    return str(e)[:300]


def _ask(caller: Caller, system: str, content, check: Callable[[dict], BaseModel]) -> tuple[BaseModel, int]:
    """AI에게 묻고 형식을 검사한다. 틀리면 무엇이 틀렸는지 알려 주며 다시 묻는다."""
    messages = [{"role": "user", "content": content}]
    last_error = ""
    for attempt in range(MAX_RETRIES + 1):
        raw = caller(system, messages)
        try:
            return check(_parse_json(raw)), attempt
        except (ValueError, ValidationError) as e:  # json.JSONDecodeError 는 ValueError
            last_error = _short_error(e)
            stop = LAST_STOP.pop("reason", None)
            if stop:
                last_error += f" (응답 종료 이유: {stop})"
            if not raw.strip():
                last_error += " (빈 응답)"
            elif "{" not in raw:
                last_error += f" (응답 앞부분: {raw.strip()[:80]!r})"
            messages = messages + [
                {"role": "assistant", "content": raw or "(빈 응답)"},
                {"role": "user", "content": f"이전 응답이 정해진 형식에 맞지 않았어: {last_error}\n같은 형식의 JSON 하나만 다시 출력해."},
            ]
    raise AnalysisError(f"{MAX_RETRIES + 1}번 시도했지만 형식이 맞지 않음: {last_error}")


# ---------- ① 게시물별 분석 ----------
def _kst_text(m: Media) -> str:
    t = m.timestamp.astimezone(KST)
    return f"{t:%Y-%m-%d}({WEEKDAY[t.weekday()]}) {t:%H:%M}"


def _location(m: Media) -> str:
    loc = m.sample_extra.location if m.sample_extra else None
    return loc.name if loc else ""


def _image_blocks(folder: Path, m: Media) -> list[dict]:
    blocks = []
    for rel in m.image_paths():
        p = folder / rel
        blocks.append({"type": "image", "source": {
            "type": "base64",
            "media_type": MEDIA_TYPES[p.suffix.lower()],
            "data": base64.standard_b64encode(p.read_bytes()).decode("utf-8"),
        }})
    return blocks


def analyze_post(caller: Caller, folder: Path, username: str, m: Media) -> tuple[dict, int]:
    content = _image_blocks(folder, m)
    # 사진 파일 속 위치·촬영 시각(EXIF). 실제 인스타그램은 올릴 때 지우지만, 샘플에 넣어 두면 함께 분석됨
    exif = exif_summary([(folder / rel).read_bytes() for rel in m.image_paths()], ref_time=m.timestamp)
    content.append({"type": "text", "text": build_user_prompt(
        username, m.caption, len(m.image_paths()), location=_location(m), posted_at=_kst_text(m), exif=exif)})
    result, retries = _ask(caller, SYSTEM_PROMPT, content, PostResultAI.model_validate)
    data = result.model_dump()
    data["recommended_actions"].sort(key=lambda a: a["priority"])
    # 게시물 위험도는 프롬프트의 overall 규칙(항목·결합 위험 중 가장 높은 등급)대로 서버가 다시 계산해요.
    # AI가 결합 위험은 high로 써 놓고 overall만 medium으로 적는 경우가 있어서 (계정 종합 위험도와 같은 방식)
    levels = [d["risk_level"] for d in data["detections"]] + [c["risk_level"] for c in data["combined_risks"]]
    data["overall"]["risk_level"] = max_risk(levels)
    return {"post_id": m.id, **data}, retries


# ---------- 반복 패턴 (서버 계산) ----------
def compute_patterns(media: list[Media]) -> dict:
    locs: dict[str, list[str]] = defaultdict(list)
    slots: dict[tuple[str, str, str], list[str]] = defaultdict(list)
    for m in sorted(media, key=lambda x: x.timestamp):
        name = _location(m)
        if name:
            locs[name].append(m.id)
        t = m.timestamp.astimezone(KST)
        week, week_label = ("weekend", "주말") if t.weekday() >= 5 else ("weekday", "평일")
        for lo, hi, key, label in SLOTS:
            if lo <= t.hour < hi:
                slots[(f"{week}_{key}", f"{week_label} {label}", key)].append(m.id)
    return {
        "repeated_locations": [
            {"name": n, "count": len(ids), "post_ids": ids}
            for n, ids in sorted(locs.items(), key=lambda kv: -len(kv[1])) if len(ids) >= 2
        ],
        "time_slots": [
            {"slot": slot, "label": label, "count": len(ids), "post_ids": ids}
            for (slot, label, _), ids in sorted(slots.items(), key=lambda kv: -len(kv[1])) if len(ids) >= 2
        ],
    }


# ---------- ② 계정 종합 분석 ----------
def _posts_block(media: list[Media], post_results: list[dict]) -> str:
    by_id = {r["post_id"]: r for r in post_results}
    lines = []
    for m in sorted(media, key=lambda x: x.timestamp):
        tags, mentions = parse_caption(m.caption)
        r = by_id[m.id]
        lines.append(
            f"- {m.id} | {_kst_text(m)} | 위치 태그: {_location(m) or '없음'} | "
            f"해시태그: {' '.join(tags) or '없음'} | 멘션 {len(mentions)}개 | 게시물 위험도: {r['overall']['risk_level']}")
        if not r["detections"]:
            lines.append("    (찾은 항목 없음)")
        for d in r["detections"]:
            lines.append(f"    {m.id}:{d['id']} [{d['category']}, {d['risk_level']}] {d['found']}")
    return "\n".join(lines)


def _patterns_block(p: dict) -> str:
    lines = [f"- 반복 장소: {x['name']} {x['count']}회 ({', '.join(x['post_ids'])})" for x in p["repeated_locations"]]
    lines += [f"- 반복 시간대: {x['label']} {x['count']}회 ({', '.join(x['post_ids'])})" for x in p["time_slots"]]
    return "\n".join(lines) or "- 2번 이상 반복된 장소나 시간대 없음"


def summarize(caller: Caller, username: str, media: list[Media], post_results: list[dict],
              patterns: dict) -> tuple[SummaryAI, int]:
    post_ids = {m.id for m in media}
    det_ids = {f"{r['post_id']}:{d['id']}" for r in post_results for d in r["detections"]}

    def check(data: dict) -> SummaryAI:
        s = SummaryAI.model_validate(data)
        s.check_references(post_ids, det_ids)
        return s

    text = build_summary_prompt(username, _posts_block(media, post_results), _patterns_block(patterns))
    return _ask(caller, SUMMARY_SYSTEM_PROMPT, text, check)


# ---------- 전체 실행 ----------
def source_fingerprint(folder: Path) -> str:
    """account.json 과 사진이 바뀌었는지 알아보기 위한 지문. 바뀌면 저장된 결과는 오래된 것(stale)."""
    h = hashlib.sha256((folder / "account.json").read_bytes())
    for p in sorted((folder / "images").rglob("*")) if (folder / "images").is_dir() else []:
        if p.is_file():
            h.update(p.name.encode())
            h.update(p.read_bytes())
    return h.hexdigest()[:16]


def analyze_account(account_id: str, caller: Optional[Caller] = None,
                    source: Optional[SampleSource] = None, log: Callable[[str], None] = lambda s: None) -> dict:
    source = source or SampleSource()
    folder = source.sample_dir / account_id
    info = source.get_account(account_id)["account"]  # 형식 검사도 여기서 함께 됨
    if info["is_private"]:
        raise AnalysisError("비공개 계정은 분석하지 않아요.")
    media = sorted(source.get_public_media(account_id), key=lambda m: m.timestamp)
    if not media:
        raise AnalysisError("공개 게시물이 없어요.")
    caller = caller or anthropic_caller()

    # 게시물별 분석은 서로 상관없어서 3개씩 동시에 보내요 (기다리는 시간 단축). 순서는 그대로 유지.
    for i, m in enumerate(media, 1):
        log(f"  ① 게시물별 분석 {i}/{len(media)}: {m.id}")
    with ThreadPoolExecutor(max_workers=3) as pool:
        done = list(pool.map(lambda m: analyze_post(caller, folder, info["username"], m), media))
    post_results = [r for r, _ in done]
    retries = sum(n for _, n in done)
    patterns = compute_patterns(media)
    log("  ② 계정 종합 분석")
    summary, n = summarize(caller, info["username"], media, post_results, patterns)
    retries += n

    s = summary.model_dump()
    s["recommended_actions"].sort(key=lambda a: a["priority"])
    levels = [r["overall"]["risk_level"] for r in post_results] + [c["risk_level"] for c in s["combined_risks"]]
    return {
        "account_id": account_id,
        "post_ids": [m.id for m in media],
        "patterns": patterns,
        "overall": {"risk_level": max_risk(levels), "summary": s["overall"]["summary"]},
        "combined_risks": s["combined_risks"],
        "recommended_actions": s["recommended_actions"],
        "limitations": s["limitations"],
        "post_results": post_results,
        "meta": {
            "generated_at": datetime.now(KST).isoformat(timespec="seconds"),
            "prompt_version": PROMPT_VERSION,
            "post_prompt_version": POST_PROMPT_VERSION,
            "model": model_name(),
            "retries": retries,
            "source_fingerprint": source_fingerprint(folder),
        },
    }


def result_path(account_id: str, out_dir: Optional[Path] = None) -> Path:
    return (out_dir or default_precomputed_dir()) / f"{account_id}.json"


def save_result(result: dict, out_dir: Optional[Path] = None) -> Path:
    path = result_path(result["account_id"], out_dir)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    return path


def load_result(account_id: str, source: Optional[SampleSource] = None,
                out_dir: Optional[Path] = None) -> Optional[dict]:
    """저장된 결과를 읽는다. 샘플이 바뀌었으면 meta.stale = true 를 붙여 준다."""
    path = result_path(account_id, out_dir)
    if not path.is_file():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    source = source or SampleSource()
    folder = source.sample_dir / account_id
    if folder.is_dir():
        data.setdefault("meta", {})["stale"] = data["meta"].get("source_fingerprint") != source_fingerprint(folder)
    return data
