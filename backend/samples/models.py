"""가상 계정 데이터 형식 (인스타그램 API의 IG Media 필드를 따름).

- account.json = { "account": {...}, "media": [ ... ] }
- 실제 API에 없는 값(위치 태그, 대체 텍스트)은 sample_extra 안에만 둔다.
  나중에 실제 연동을 하면 sample_extra가 비어도 동작해야 한다.
"""
from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

MAX_CHILDREN = 5  # 1단계와 같은 "한 게시물 사진 5장까지"


class Location(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1)
    lat: Optional[float] = None
    lng: Optional[float] = None


class SampleExtra(BaseModel):
    model_config = ConfigDict(extra="forbid")
    location: Optional[Location] = None
    alt_text: Optional[str] = None


class Child(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    media_type: Literal["IMAGE"]
    media_url: str


class Media(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    # VIDEO는 이번 범위에서 제외 (영상 분석은 이후 계획)
    # TEXT: 사진 없이 글만 있는 게시물 (X·스레드 같은 글 위주 SNS). 인스타그램 API에는 없는 값
    media_type: Literal["IMAGE", "CAROUSEL_ALBUM", "TEXT"]
    caption: str = ""
    timestamp: datetime
    username: str
    permalink: str
    media_url: Optional[str] = None
    children: Optional[list[Child]] = None
    sample_extra: Optional[SampleExtra] = None

    @field_validator("timestamp")
    @classmethod
    def must_have_timezone(cls, v: datetime) -> datetime:
        if v.tzinfo is None:
            raise ValueError('timestamp에 시간대가 없음. 예: "2026-10-05T22:42:00+0000" (UTC)')
        return v

    @model_validator(mode="after")
    def check_shape(self) -> "Media":
        if self.media_type == "TEXT":
            if self.media_url or self.children:
                raise ValueError(f"{self.id}: TEXT(글만 있는 게시물)에는 media_url·children을 쓰지 않음")
            if not self.caption.strip():
                raise ValueError(f"{self.id}: TEXT 게시물에는 caption(글)이 필요함")
        elif self.media_type == "IMAGE":
            if not self.media_url:
                raise ValueError(f"{self.id}: IMAGE에는 media_url이 필요함")
            if self.children:
                raise ValueError(f"{self.id}: IMAGE에는 children을 쓰지 않음 (여러 장이면 CAROUSEL_ALBUM)")
        else:
            if self.media_url:
                raise ValueError(f"{self.id}: CAROUSEL_ALBUM에는 media_url 대신 children을 씀")
            if not self.children or not (2 <= len(self.children) <= MAX_CHILDREN):
                raise ValueError(f"{self.id}: CAROUSEL_ALBUM의 children은 2~{MAX_CHILDREN}개")
        return self

    def image_paths(self) -> list[str]:
        if self.media_type == "TEXT":
            return []
        if self.media_type == "IMAGE":
            return [self.media_url]  # type: ignore[list-item]
        return [c.media_url for c in self.children or []]


class AccountInfo(BaseModel):
    model_config = ConfigDict(extra="forbid")
    username: str
    is_private: bool = False
    display_name: Optional[str] = None


class AccountFile(BaseModel):
    model_config = ConfigDict(extra="forbid")
    account: AccountInfo
    media: list[Media]
