"""계정 분석 파이프라인 테스트 (가짜 Claude 응답 사용, API 키 필요 없음)."""
import json
import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from prompt import build_user_prompt
from prompt_summary import PROMPT_VERSION, SUMMARY_SYSTEM_PROMPT
from samples import analysis
from samples.analysis import AnalysisError, analyze_account, compute_patterns, load_result, save_result
from samples.source import SampleSource

SAMPLES = Path(__file__).resolve().parent.parent / "sample_accounts"


def det(i, cat, lvl):
    return {"id": i, "category": cat, "risk_level": lvl, "found": "…", "evidence": "…", "confidence": 0.8}


POST_RESPONSES = {
    "오늘도 지각 직전": {
        "overall": {"risk_level": "medium", "summary": "학년과 역 위치 태그"},
        "detections": [det("d1", "other", "medium"), det("d2", "location", "medium"), det("d3", "contact", "low")],
        "combined_risks": [{"involves": ["d1", "d2"], "inference": "…", "secondary_harm": "…", "risk_level": "medium"}],
        "recommended_actions": [
            {"priority": 2, "action": "delete", "target": "d1", "detail": "…"},
            {"priority": 1, "action": "delete", "target": "d2", "detail": "…"},
        ],
        "limitations": "특이사항 없음",
    },
    "하체 끝": {
        "overall": {"risk_level": "low", "summary": "노출 없음"},
        "detections": [], "combined_risks": [], "recommended_actions": [], "limitations": "특이사항 없음",
    },
    "비 오는 등굣길": {
        "overall": {"risk_level": "medium", "summary": "역 위치 태그"},
        "detections": [det("d1", "location", "medium")],
        "combined_risks": [],
        "recommended_actions": [{"priority": 1, "action": "delete", "target": "d1", "detail": "…"}],
        "limitations": "특이사항 없음",
    },
}

GOOD_SUMMARY = {
    "overall": {"risk_level": "low", "summary": "평일 아침 같은 역 반복"},  # risk_level 은 서버가 덮어써야 함
    "combined_risks": [{
        "id": "c1", "inference": "통학 경로와 시간 추정", "secondary_harm": "등굣길 대기", "risk_level": "high",
        "evidence_posts": ["acc_test_p01", "acc_test_p03"],
        "evidence_detections": ["acc_test_p01:d2", "acc_test_p03:d1"], "confidence": 0.8,
    }],
    "recommended_actions": [{"priority": 1, "action": "delete", "target": "acc_test_p03:d1", "detail": "…"}],
    "limitations": "특이사항 없음",
}


class FakeClaude:
    def __init__(self, summary_replies=None, post_replies=None):
        self.summary_replies = list(summary_replies or [json.dumps(GOOD_SUMMARY, ensure_ascii=False)])
        self.post_replies = post_replies or {}
        self.calls = []

    def __call__(self, system, messages):
        self.calls.append((system, messages))
        if system == SUMMARY_SYSTEM_PROMPT:
            return self.summary_replies.pop(0) if len(self.summary_replies) > 1 else self.summary_replies[0]
        first = messages[0]["content"]
        text = next(b["text"] for b in first if b["type"] == "text")
        for key, resp in POST_RESPONSES.items():
            if key in text:
                queue = self.post_replies.get(key)
                if queue:
                    return queue.pop(0)
                return json.dumps(resp, ensure_ascii=False)
        raise AssertionError("unknown post")


@pytest.fixture
def env(tmp_path, monkeypatch):
    d = tmp_path / "samples"
    shutil.copytree(SAMPLES, d)
    out = tmp_path / "precomputed"
    monkeypatch.setenv("SAMPLE_DIR", str(d))
    monkeypatch.setenv("PRECOMPUTED_DIR", str(out))
    return d, out


def test_prompt1_unchanged_for_stage1():
    # 1단계 /api/analyze 는 location/posted_at 없이 부르므로 예전과 똑같은 문장이어야 함
    assert build_user_prompt("a", "t", 1) == (
        "SNS 계정: a\n첨부한 사진 수: 1장\n게시글 문구(본문, 해시태그, 멘션, 태그 포함):\nt\n\n"
        "위 사진과 문구를 분석해서 정해진 JSON 형식으로만 응답해.")
    assert "위치 태그: 없음" in build_user_prompt("a", "t", 1, location="", posted_at="x")


def test_patterns(env):
    media = SampleSource().get_public_media("acc_test")
    p = compute_patterns(media)
    assert p["repeated_locations"] == [{"name": "새솔역", "count": 2, "post_ids": ["acc_test_p01", "acc_test_p03"]}]
    assert p["time_slots"] == [{"slot": "weekday_morning", "label": "평일 아침 (06~09시)", "count": 2,
                                "post_ids": ["acc_test_p01", "acc_test_p03"]}]


def test_full_analysis(env):
    fake = FakeClaude()
    r = analyze_account("acc_test", caller=fake)
    assert len(fake.calls) == 4  # 게시물 3 + 종합 1
    # ① 호출에 사진, 위치 태그, 한국 시간이 들어감
    # 게시물 분석은 동시에 보내서 호출 순서가 바뀔 수 있음 → 내용으로 p01 호출을 찾음
    post_msgs = [m[0]["content"] for s, m in fake.calls if s != SUMMARY_SYSTEM_PROMPT]
    p01_msg = next(c for c in post_msgs if "2026-10-06(화) 07:42" in c[-1]["text"])
    assert sum(b["type"] == "image" for b in p01_msg) == 2
    assert "위치 태그: 새솔역" in p01_msg[-1]["text"] and "2026-10-06(화) 07:42" in p01_msg[-1]["text"]
    # ② 호출에는 사진이 없고 전역 탐지 id와 반복 패턴이 들어감
    summary_text = fake.calls[-1][1][0]["content"]
    assert isinstance(summary_text, str) and "acc_test_p01:d2" in summary_text and "새솔역 2회" in summary_text
    # 결과 형식
    assert r["post_ids"] == ["acc_test_p01", "acc_test_p02", "acc_test_p03"]
    assert r["overall"]["risk_level"] == "high"  # AI가 쓴 low 가 아니라 서버 계산값
    assert [x["post_id"] for x in r["post_results"]] == r["post_ids"]
    assert r["post_results"][0]["recommended_actions"][0]["priority"] == 1  # 정렬됨
    assert r["meta"]["retries"] == 0 and r["meta"]["prompt_version"] == PROMPT_VERSION


def test_retry_on_broken_json(env):
    fake = FakeClaude(post_replies={"하체 끝": ["이건 JSON이 아님"]})
    r = analyze_account("acc_test", caller=fake)
    assert r["meta"]["retries"] == 1
    retry_msgs = [m for s, m in fake.calls if len(m) == 3]
    assert "형식에 맞지 않았어" in retry_msgs[0][2]["content"]


def test_retry_on_bad_reference_then_give_up(env):
    bad = dict(GOOD_SUMMARY, combined_risks=[dict(GOOD_SUMMARY["combined_risks"][0], evidence_posts=["acc_test_p01", "acc_test_p09"])])
    fake = FakeClaude(summary_replies=[json.dumps(bad, ensure_ascii=False)])
    with pytest.raises(AnalysisError, match="없는 게시물 id"):
        analyze_account("acc_test", caller=fake)
    assert sum(1 for s, _ in fake.calls if s == SUMMARY_SYSTEM_PROMPT) == 3  # 총 3번 시도


def test_single_post_combined_risk_rejected(env):
    bad = dict(GOOD_SUMMARY, combined_risks=[dict(GOOD_SUMMARY["combined_risks"][0], evidence_posts=["acc_test_p01"])])
    good = json.dumps(GOOD_SUMMARY, ensure_ascii=False)
    fake = FakeClaude(summary_replies=[json.dumps(bad, ensure_ascii=False), good])
    r = analyze_account("acc_test", caller=fake)
    assert r["meta"]["retries"] == 1


def test_private_account_not_analyzed(env):
    with pytest.raises(AnalysisError, match="비공개"):
        analyze_account("acc_private", caller=FakeClaude())


def test_save_load_and_stale(env):
    d, out = env
    save_result(analyze_account("acc_test", caller=FakeClaude()))
    assert load_result("acc_test")["meta"]["stale"] is False
    acc = d / "acc_test" / "account.json"
    acc.write_text(acc.read_text(encoding="utf-8").replace("하체 끝", "하체 끝!"), encoding="utf-8")
    assert load_result("acc_test")["meta"]["stale"] is True


def test_api_returns_saved_result(env, monkeypatch):
    from main import app
    save_result(analyze_account("acc_test", caller=FakeClaude()))
    monkeypatch.setattr(analysis, "anthropic_caller", lambda: (_ for _ in ()).throw(AssertionError("AI 호출하면 안 됨")))
    c = TestClient(app)
    r = c.get("/api/accounts/acc_test/analysis")
    assert r.status_code == 200 and r.json()["combined_risks"][0]["id"] == "c1"
    assert c.get("/api/accounts/acc_private/analysis").status_code == 403
    assert c.get("/api/accounts/nope/analysis").status_code == 404


def test_api_without_saved_result_and_no_key(env, monkeypatch):
    from main import app
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.setattr(analysis, "BACKEND_DIR", Path("/nonexistent"))  # .env 를 못 찾게
    r = TestClient(app).get("/api/accounts/acc_test/analysis")
    assert r.status_code == 503 and "ANTHROPIC_API_KEY" in r.json()["detail"]


def test_api_fresh_runs_ai_and_keeps_insurance(env, monkeypatch):
    # [계정 점검하기] = fresh: 저장된 결과가 있어도 AI를 새로 돌리고, 보험 파일은 그대로 둠
    from main import app
    d, out = env
    save_result(analyze_account("acc_test", caller=FakeClaude()))
    insurance = (out / "acc_test.json").read_text(encoding="utf-8")
    fake = FakeClaude()
    monkeypatch.setattr(analysis, "anthropic_caller", lambda: fake)
    r = TestClient(app).get("/api/accounts/acc_test/analysis?fresh=true")
    assert r.status_code == 200 and len(fake.calls) == 4
    assert (out / "live" / "acc_test.json").is_file()
    assert (out / "acc_test.json").read_text(encoding="utf-8") == insurance
    # 다시 보기(fresh 없음)는 마지막 점검 결과를 AI 없이 돌려줌
    monkeypatch.setattr(analysis, "anthropic_caller", lambda: (_ for _ in ()).throw(AssertionError("AI 호출하면 안 됨")))
    assert TestClient(app).get("/api/accounts/acc_test/analysis").status_code == 200


def test_api_fresh_falls_back_to_saved_when_ai_fails(env, monkeypatch):
    from main import app
    save_result(analyze_account("acc_test", caller=FakeClaude()))

    def broken(system, messages):
        raise AnalysisError("Claude API 오류: 연결 실패")
    monkeypatch.setattr(analysis, "anthropic_caller", lambda: broken)
    r = TestClient(app).get("/api/accounts/acc_test/analysis?fresh=true")
    assert r.status_code == 200 and r.json()["combined_risks"][0]["id"] == "c1"  # 보험 결과


def test_api_fresh_first_time_saves_insurance_too(env, monkeypatch):
    from main import app
    d, out = env
    monkeypatch.setattr(analysis, "anthropic_caller", lambda: FakeClaude())
    assert TestClient(app).get("/api/accounts/acc_test/analysis?fresh=true").status_code == 200
    assert (out / "acc_test.json").is_file() and (out / "live" / "acc_test.json").is_file()


def test_text_post_has_no_image_blocks(env):
    # 글만 있는 게시물은 사진 없이 문구만 보내고, 사진 수 0장으로 알려 줌
    d, _ = env
    m = next(x for x in SampleSource().get_public_media("acc_text") if x.id == "acc_text_p08")
    calls = []

    def caller(system, messages):
        calls.append(messages[0]["content"])
        return json.dumps({"overall": {"risk_level": "low", "summary": "없음"}, "detections": [],
                           "combined_risks": [], "recommended_actions": [], "limitations": "특이사항 없음"})

    r, _ = analysis.analyze_post(caller, d / "acc_text", "jinnie.txt", m)
    assert r["post_id"] == "acc_text_p08"
    blocks = calls[0]
    assert [b["type"] for b in blocks] == ["text"]
    assert "첨부한 사진 수: 0장" in blocks[0]["text"] and "EXIF" not in blocks[0]["text"]


def test_post_overall_recomputed_by_server(env):
    # AI가 결합 위험은 high로 쓰고 overall은 medium으로 적어도, 서버가 규칙대로 high로 고침
    d, _ = env
    m = next(x for x in SampleSource().get_public_media("acc_text") if x.id == "acc_text_p01")

    def caller(system, messages):
        return json.dumps({
            "overall": {"risk_level": "medium", "summary": "요약"},
            "detections": [det("d1", "school_work", "medium"), det("d2", "other", "medium")],
            "combined_risks": [{"involves": ["d1", "d2"], "inference": "추정", "secondary_harm": "피해", "risk_level": "high"}],
            "recommended_actions": [{"priority": 1, "action": "delete", "target": "d1", "detail": "삭제"},
                                    {"priority": 2, "action": "private", "target": "d2", "detail": "제한"}],
            "limitations": "특이사항 없음"}, ensure_ascii=False)

    r, _ = analysis.analyze_post(caller, d / "acc_text", "jinnie.txt", m)
    assert r["overall"]["risk_level"] == "high"
