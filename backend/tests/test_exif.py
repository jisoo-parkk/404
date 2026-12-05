"""exif_info: 사진 파일 속 GPS·촬영 시각을 읽어 프롬프트용 글로 바꾸는지 확인 (사진은 메모리에서 만듦)."""
import io
from datetime import datetime

from PIL import Image

from exif_info import KST, exif_summary
from prompt import build_user_prompt


def _jpeg(gps=None, shot="2026:03:03 07:30:00"):
    img = Image.new("RGB", (8, 8))
    exif = img.getexif()
    if shot:
        exif.get_ifd(0x8769)[0x9003] = shot
    if gps:
        exif.get_ifd(0x8825).update(gps)
    buf = io.BytesIO()
    img.save(buf, "JPEG", exif=exif)
    return buf.getvalue()


PRECISE = {1: "N", 2: (37.0, 33.0, 12.34), 3: "E", 4: (126.0, 58.0, 45.67)}
COARSE = {1: "N", 2: (37.0, 33.0, 0.0), 3: "E", 4: (126.0, 58.0, 0.0)}


def test_gps_and_realtime():
    posted = datetime(2026, 3, 3, 7, 42, tzinfo=KST)
    text = exif_summary([_jpeg(PRECISE)], ref_time=posted)
    assert "1번 사진" in text and "건물 단위" in text and "실시간" in text
    assert "37" not in text and "126" not in text  # 좌표는 AI에게 보내지 않음


def test_coarse_gps():
    assert "동네 단위" in exif_summary([_jpeg(COARSE, shot=None)])


def test_no_exif_returns_none():
    assert exif_summary([_jpeg(shot=None)]) is None
    assert exif_summary([b"not an image"]) is None


def test_prompt_line_only_when_exif():
    assert "사진 파일 정보(EXIF)" not in build_user_prompt("a", "t", 1)
    assert "사진 파일 정보(EXIF): 1번 사진" in build_user_prompt("a", "t", 1, exif="1번 사진 - GPS 위치 있음")
