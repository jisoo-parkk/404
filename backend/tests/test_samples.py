import json
import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from main import app

SAMPLES = Path(__file__).resolve().parent.parent / "sample_accounts"


@pytest.fixture
def sample_dir(tmp_path, monkeypatch):
    d = tmp_path / "samples"
    shutil.copytree(SAMPLES, d)
    monkeypatch.setenv("SAMPLE_DIR", str(d))
    return d


@pytest.fixture
def client(sample_dir):
    return TestClient(app)


def test_list_accounts(client):
    accs = {a["account_id"]: a for a in client.get("/api/accounts").json()["accounts"]}
    assert accs["acc_test"]["valid"] and accs["acc_test"]["media_count"] == 3
    assert accs["acc_private"]["is_private"] and accs["acc_private"]["thumbnail_url"] is None


def test_account_detail_newest_first_and_derived(client):
    d = client.get("/api/accounts/acc_test").json()
    ids = [m["id"] for m in d["media"]]
    assert ids == ["acc_test_p03", "acc_test_p02", "acc_test_p01"]
    p01 = d["media"][-1]
    assert p01["derived"]["timestamp_kst"].startswith("2026-10-06T07:42")  # UTC 22:42 → KST 다음날 07:42
    assert p01["derived"]["weekday_kst"] == "화"
    assert p01["derived"]["hashtags"] == ["#월요병", "#고2"]
    assert p01["derived"]["mentions"] == ["@minji_0312"]
    assert p01["children"][0]["media_url"] == "/api/samples/acc_test/images/p01_1.jpg"


def test_answer_key_never_exposed(client):
    for path in ["/api/accounts/acc_test", "/api/accounts/acc_test/new-post-candidates"]:
        assert client.get(path).status_code == 200
        body = client.get(path).text
        assert "expected_delta" not in body and "persona" not in body
    assert client.get("/api/samples/acc_test/answer_key.json").status_code == 404
    assert client.get("/api/samples/acc_test/account.json").status_code == 404


def test_private_account(client):
    d = client.get("/api/accounts/acc_private").json()
    assert d["media"] == [] and d["notice"]
    assert client.get("/api/samples/acc_private/images/p01.jpg").status_code == 403


def test_images_and_traversal(client):
    assert client.get("/api/samples/acc_test/images/p02.jpg").status_code == 200
    assert client.get("/api/samples/acc_test/new_posts/images/new_decisive.jpg").status_code == 200
    # 인코딩된 ../ 로 계정 폴더 밖이나 다른 계정 파일에 접근 시도 → 막혀야 함
    assert client.get("/api/samples/acc_test/images/%2e%2e/answer_key.json").status_code == 404
    assert client.get("/api/samples/acc_test/images/%2e%2e/%2e%2e/acc_private/images/p01.jpg").status_code == 404
    assert client.get("/api/samples/acc_test/images/%2e%2e/%2e%2e/%2e%2e/etc/passwd").status_code == 404
    assert client.get("/api/accounts/..").status_code == 404


def test_new_post_candidates(client):
    c = client.get("/api/accounts/acc_test/new-post-candidates").json()["candidates"]
    assert {x["candidate"] for x in c} == {"new_decisive", "new_harmless"}
    assert all(x["id"] == "new" for x in c)
    assert c[0]["media_url"].startswith("/api/samples/acc_test/new_posts/images/")


def test_new_folder_appears_without_restart(client, sample_dir):
    before = len(client.get("/api/accounts").json()["accounts"])
    shutil.copytree(sample_dir / "acc_test", sample_dir / "acc_copy")
    acc = json.loads((sample_dir / "acc_copy/account.json").read_text(encoding="utf-8"))
    for m in acc["media"]:
        m["id"] = m["id"].replace("acc_test", "acc_copy")
        for ch in m.get("children") or []:
            ch["id"] = ch["id"].replace("acc_test", "acc_copy")
    (sample_dir / "acc_copy/account.json").write_text(json.dumps(acc, ensure_ascii=False), encoding="utf-8")
    accs = client.get("/api/accounts").json()["accounts"]
    assert len(accs) == before + 1
    assert next(a for a in accs if a["account_id"] == "acc_copy")["valid"]


@pytest.mark.parametrize("mutate, expect", [
    (lambda a: a["media"][1].update(timestamp="2026-10-07T10:10:00"), "시간대"),
    (lambda a: a["media"][1].update(media_url="images/nope.jpg"), "이미지 파일이 없음"),
    (lambda a: a["media"][1].update(id="acc_test_p01"), "id 중복"),
    (lambda a: a["media"][1].update(id="wrong_p02"), "시작해야 함"),
    (lambda a: a["media"][0].update(children=a["media"][0]["children"][:1]), "children은 2~5개"),
    (lambda a: a["media"][1].update(media_type="VIDEO"), "media_type"),
])
def test_invalid_samples_are_reported(client, sample_dir, mutate, expect):
    path = sample_dir / "acc_test/account.json"
    acc = json.loads(path.read_text(encoding="utf-8"))
    mutate(acc)
    path.write_text(json.dumps(acc, ensure_ascii=False), encoding="utf-8")
    info = next(a for a in client.get("/api/accounts").json()["accounts"] if a["account_id"] == "acc_test")
    assert not info["valid"] and expect in info["error"]
    assert client.get("/api/accounts/acc_test").status_code == 422


def test_broken_json_message(client, sample_dir):
    (sample_dir / "acc_test/account.json").write_text('{"account": {"username": "x",}', encoding="utf-8")
    info = next(a for a in client.get("/api/accounts").json()["accounts"] if a["account_id"] == "acc_test")
    assert "JSON 문법 오류" in info["error"]


def test_text_posts(client, sample_dir):
    # 글만 있는 게시물(TEXT): 사진 없이도 통과, 목록 썸네일은 사진 있는 게시물 중 최신
    accs = {a["account_id"]: a for a in client.get("/api/accounts").json()["accounts"]}
    assert accs["acc_text"]["valid"] and accs["acc_text"]["thumbnail_url"].endswith("/images/p06.jpg")
    media = client.get("/api/accounts/acc_text").json()["media"]
    text_post = next(m for m in media if m["id"] == "acc_text_p08")
    assert text_post["media_type"] == "TEXT" and text_post["derived"]["image_count"] == 0

    # 글만 있는 계정이면 썸네일 없음
    path = sample_dir / "acc_text" / "account.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    data["media"] = [m for m in data["media"] if m["media_type"] == "TEXT"]
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    accs = {a["account_id"]: a for a in client.get("/api/accounts").json()["accounts"]}
    assert accs["acc_text"]["valid"] and accs["acc_text"]["thumbnail_url"] is None

    # TEXT에 사진 주소를 넣거나 글이 비어 있으면 형식 오류
    data["media"][0]["media_url"] = "images/x.jpg"
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    accs = {a["account_id"]: a for a in client.get("/api/accounts").json()["accounts"]}
    assert not accs["acc_text"]["valid"] and "TEXT" in accs["acc_text"]["error"]
