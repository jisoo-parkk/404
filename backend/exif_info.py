"""사진 파일 속 숨은 정보(EXIF) 읽기.

Claude API는 사진의 화면(픽셀)만 보고 파일 안의 EXIF는 보지 못한다.
그래서 서버가 직접 GPS 위치·촬영 시각을 읽고, 프롬프트에 넣을 짧은 글로 바꿔 준다.

- 정확한 좌표는 AI에게 보내지 않는다. "GPS 위치 있음(건물 단위)"처럼 있는지와 정밀도만 보낸다.
- 위치·촬영 시각이 하나도 없으면 None 을 돌려준다 → build_user_prompt 가 그 줄을 넣지 않음.
"""
from __future__ import annotations

import io
from datetime import datetime, timedelta, timezone
from typing import Optional

KST = timezone(timedelta(hours=9))
WEEKDAY = "월화수목금토일"

# EXIF 태그 번호
EXIF_IFD = 0x8769
GPS_IFD = 0x8825
DATETIME = 0x0132
DATETIME_ORIGINAL = 0x9003
OFFSET_TIME_ORIGINAL = 0x9011
GPS_LAT_REF, GPS_LAT, GPS_LON_REF, GPS_LON = 1, 2, 3, 4

REALTIME_LIMIT = timedelta(hours=3)  # 촬영 후 이 시간 안에 올리면 "실시간"으로 봄


def _to_float(x) -> float:
    try:
        return float(x)
    except (TypeError, ValueError, ZeroDivisionError):
        return 0.0


def _gps_precision(gps: dict) -> Optional[str]:
    """GPS 정보가 있으면 정밀도 설명, 없거나 (0, 0)이면 None."""
    lat, lon = gps.get(GPS_LAT), gps.get(GPS_LON)
    if not lat or not lon or len(lat) != 3 or len(lon) != 3:
        return None
    lat_v = [_to_float(v) for v in lat]
    lon_v = [_to_float(v) for v in lon]
    if not any(lat_v) and not any(lon_v):
        return None
    # 도·분·초 중 어디까지 값이 있는지로 정밀도를 가늠한다
    if lat_v[2] or lon_v[2] or lat_v[1] % 1 or lon_v[1] % 1:
        return "건물 단위로 정확"
    if lat_v[1] or lon_v[1]:
        return "동네 단위(약 2km)"
    return "시·도 단위의 넓은 지역"


def _capture_time(exif) -> Optional[datetime]:
    sub = exif.get_ifd(EXIF_IFD)
    raw = sub.get(DATETIME_ORIGINAL) or exif.get(DATETIME)
    if not raw:
        return None
    try:
        t = datetime.strptime(str(raw).strip("\x00 ")[:19], "%Y:%m:%d %H:%M:%S")
    except ValueError:
        return None
    offset = sub.get(OFFSET_TIME_ORIGINAL)  # 예: "+09:00" (없으면 한국 시간으로 봄)
    try:
        if offset:
            sign = 1 if str(offset)[0] == "+" else -1
            hh, mm = str(offset)[1:6].split(":")
            return t.replace(tzinfo=timezone(sign * timedelta(hours=int(hh), minutes=int(mm))))
    except (ValueError, IndexError):
        pass
    return t.replace(tzinfo=KST)


def _time_slot(t: datetime) -> str:
    t = t.astimezone(KST)
    week = "주말" if t.weekday() >= 5 else "평일"
    h = t.hour
    part = "새벽" if h < 6 else "아침" if h < 9 else "낮" if h < 17 else "저녁" if h < 21 else "밤"
    return f"{week}({WEEKDAY[t.weekday()]}) {part} {h}시대"


def _gap_text(shot: datetime, ref: datetime, ref_label: str) -> str:
    gap = ref - shot
    if gap < timedelta(0):
        return f"촬영 시각이 {ref_label}보다 늦음(시각 정보가 정확하지 않을 수 있음)"
    if gap <= REALTIME_LIMIT:
        minutes = int(gap.total_seconds() // 60)
        when = f"{minutes}분" if minutes < 60 else f"약 {minutes // 60}시간"
        return f"{ref_label} {when} 전 촬영(실시간에 가까움)"
    if gap <= timedelta(days=1):
        return f"{ref_label} 하루 이내 촬영"
    return f"{ref_label}보다 하루 넘게 전에 촬영"


def read_one(data: bytes) -> dict:
    """사진 한 장에서 {'gps': 정밀도 설명 또는 None, 'shot_at': datetime 또는 None}."""
    try:
        from PIL import Image
        with Image.open(io.BytesIO(data)) as img:
            exif = img.getexif()
            gps = dict(exif.get_ifd(GPS_IFD)) if exif else {}
            return {"gps": _gps_precision(gps), "shot_at": _capture_time(exif) if exif else None}
    except Exception:  # 깨진 파일, 지원하지 않는 형식 등 → 정보 없음으로 처리
        return {"gps": None, "shot_at": None}


def exif_summary(images: list[bytes], ref_time: Optional[datetime] = None,
                 ref_label: str = "게시 시각") -> Optional[str]:
    """여러 장의 EXIF를 프롬프트용 글로 정리. 위치·촬영 시각이 하나도 없으면 None.

    ref_time: 게시 시각 (없으면 지금 = 올리기 전 검사). ref_label 은 글에 쓸 이름.
    """
    if ref_time is None:
        ref_time, ref_label = datetime.now(KST), "지금"
    parts = []
    for i, data in enumerate(images, 1):
        info = read_one(data)
        if not info["gps"] and not info["shot_at"]:
            continue
        bits = [f"GPS 위치 있음({info['gps']})" if info["gps"] else "GPS 위치 없음"]
        if info["shot_at"]:
            bits.append(f"촬영 시각 {_time_slot(info['shot_at'])}")
            bits.append(_gap_text(info["shot_at"], ref_time, ref_label))
        parts.append(f"{i}번 사진 - " + ", ".join(bits))
    return " / ".join(parts) if parts else None
