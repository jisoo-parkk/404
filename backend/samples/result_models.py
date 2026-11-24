"""AI 응답 형식 검사 ("2단계 결과 JSON 확정안" 문서 기준).

- PostResultAI: 프롬프트 ① 응답 (1단계 형식 그대로)
- SummaryAI: 프롬프트 ② 응답 (AI가 쓰는 필드만)
서버가 계산하는 필드(post_id, patterns, overall.risk_level 등)는 여기서 검사하지 않는다.
AI가 그런 필드를 써 보내도 무시(extra="ignore")하고 서버 값으로 덮어쓴다.
"""
from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

RiskLevel = Literal["high", "medium", "low"]
Category = Literal["face", "name", "school_work", "location", "contact", "qr_code", "other"]
Action = Literal["delete", "mask", "crop", "private", "dont_post"]

RISK_ORDER = {"low": 0, "medium": 1, "high": 2}
DET_ID = re.compile(r"^d[1-9][0-9]*$")
COMBINED_ID = re.compile(r"^c[1-9][0-9]*$")


def max_risk(levels: list[str]) -> str:
    return max(levels, key=lambda x: RISK_ORDER[x]) if levels else "low"


class _AI(BaseModel):
    model_config = ConfigDict(extra="ignore")


# ---------- ① 게시물별 결과 ----------
class Overall(_AI):
    risk_level: RiskLevel
    summary: str


class Detection(_AI):
    id: str
    category: Category
    risk_level: RiskLevel
    found: str
    evidence: str
    confidence: float = Field(ge=0, le=1)


class PostCombinedRisk(_AI):
    involves: list[str]
    inference: str
    secondary_harm: str
    risk_level: RiskLevel


class RecommendedAction(_AI):
    priority: int = Field(ge=1)
    action: Action
    target: str
    detail: str


class PostResultAI(_AI):
    overall: Overall
    detections: list[Detection]
    combined_risks: list[PostCombinedRisk]
    recommended_actions: list[RecommendedAction]
    limitations: str

    @model_validator(mode="after")
    def check_ids(self) -> "PostResultAI":
        ids = [d.id for d in self.detections]
        bad = [i for i in ids if not DET_ID.match(i)]
        if bad:
            raise ValueError(f"detections id는 d1, d2 형식이어야 함: {bad}")
        if len(set(ids)) != len(ids):
            raise ValueError(f"detections id가 겹침: {ids}")
        known = set(ids)
        for c in self.combined_risks:
            missing = [i for i in c.involves if i not in known]
            if missing:
                raise ValueError(f"combined_risks.involves에 없는 탐지 id: {missing}")
        for a in self.recommended_actions:
            if a.target not in known:
                raise ValueError(f"recommended_actions.target에 없는 탐지 id: {a.target}")
        return self


# ---------- ② 계정 종합 결과 (AI 필드만) ----------
class SummaryOverallAI(_AI):
    summary: str


class AccountCombinedRisk(_AI):
    id: str
    inference: str
    secondary_harm: str
    risk_level: RiskLevel
    evidence_posts: list[str]
    evidence_detections: list[str] = []
    confidence: float = Field(ge=0, le=1)


class SummaryAI(_AI):
    overall: SummaryOverallAI
    combined_risks: list[AccountCombinedRisk]
    recommended_actions: list[RecommendedAction]
    limitations: str

    def check_references(self, post_ids: set[str], detection_ids: set[str]) -> None:
        """입력으로 보낸 게시물 id·전역 탐지 id만 썼는지 검사 (문서의 검증 규칙 5, 6)."""
        seen: set[str] = set()
        for c in self.combined_risks:
            if not COMBINED_ID.match(c.id):
                raise ValueError(f"combined_risks id는 c1, c2 형식이어야 함: {c.id}")
            if c.id in seen:
                raise ValueError(f"combined_risks id가 겹침: {c.id}")
            seen.add(c.id)
            unknown = [p for p in c.evidence_posts if p not in post_ids]
            if unknown:
                raise ValueError(f"{c.id}.evidence_posts에 없는 게시물 id: {unknown}")
            if len(set(c.evidence_posts)) < 2:
                raise ValueError(f"{c.id}: 결합 위험은 서로 다른 게시물 2개 이상이 근거여야 함")
            unknown_d = [d for d in c.evidence_detections if d not in detection_ids]
            if unknown_d:
                raise ValueError(f"{c.id}.evidence_detections에 없는 탐지 id: {unknown_d}")
        for a in self.recommended_actions:
            if a.target not in detection_ids:
                raise ValueError(f"recommended_actions.target에 없는 탐지 id: {a.target}")
