"""가상 계정(샘플) 조회 API.

main.py에서 app.include_router(samples_router) 로 붙인다.
주소는 기존 API와 맞춰 모두 /api 로 시작한다.
"""
from __future__ import annotations

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from .source import SampleError, SampleSource

router = APIRouter(prefix="/api", tags=["samples"])


def get_source() -> SampleSource:
    # 요청마다 새로 만들어 폴더 추가·수정이 서버 재시작 없이 반영되게 함
    return SampleSource()


def _not_found(account_id: str) -> HTTPException:
    return HTTPException(404, detail=f"계정을 찾을 수 없음: {account_id}")


@router.get("/accounts")
def list_accounts():
    """계정 목록 (형식이 깨진 계정은 valid: false 와 오류 메시지)"""
    return {"accounts": get_source().list_accounts()}


@router.get("/accounts/{account_id}")
def get_account(account_id: str):
    """계정 정보와 공개 게시물 (최신순)"""
    try:
        return get_source().get_account(account_id)
    except FileNotFoundError:
        raise _not_found(account_id)
    except SampleError as e:
        raise HTTPException(422, detail=f"샘플 형식 오류: {e}")


@router.get("/accounts/{account_id}/new-post-candidates")
def new_post_candidates(account_id: str):
    """시연용 새 게시물 후보 (정답은 포함하지 않음)"""
    try:
        return {"candidates": get_source().new_post_candidates(account_id)}
    except FileNotFoundError:
        raise _not_found(account_id)
    except SampleError as e:
        raise HTTPException(422, detail=f"샘플 형식 오류: {e}")


@router.get("/accounts/{account_id}/analysis")
def account_analysis(account_id: str, fresh: bool = False):
    """내 계정 점검 결과 (② 계정 종합 결과).

    fresh=true ([계정 점검하기] 버튼): 항상 AI로 새로 분석해서 precomputed/live/ 에 저장하고 돌려준다.
        AI가 실패하면(키 없음, API 오류, 형식 오류) 저장해 둔 precomputed/{계정}.json 을 대신 돌려준다 (보험).
        화면에는 어느 쪽 결과인지 따로 표시하지 않는다.
    fresh=false (지난 결과 다시 보기): 마지막 점검 결과(live) → 없으면 저장된 결과 → 없으면 새로 분석.
    샘플이 바뀌어 결과가 오래됐으면 meta.stale = true.
    """
    import logging

    from .analysis import AnalysisError, analyze_account, live_dir, load_result, save_result

    src = get_source()
    try:
        info = src.get_account(account_id)
    except FileNotFoundError:
        raise _not_found(account_id)
    except SampleError as e:
        raise HTTPException(422, detail=f"샘플 형식 오류: {e}")
    if info["account"]["is_private"]:
        raise HTTPException(403, detail="비공개 계정은 분석하지 않아요.")

    if not fresh:
        latest = load_result(account_id, source=src, out_dir=live_dir()) or load_result(account_id, source=src)
        if latest is not None:
            return latest
    try:
        result = analyze_account(account_id, source=src)
    except Exception as e:  # AI 쪽 어떤 실패든 보험 결과로
        saved = load_result(account_id, source=src)
        if saved is not None:
            logging.getLogger("uvicorn.error").warning("%s 새 분석 실패 → 저장된 결과로 대신 보여 줌: %s", account_id, e)
            return saved
        if isinstance(e, AnalysisError):
            raise HTTPException(503, detail=f"분석할 수 없어요: {e}")
        raise
    save_result(result, out_dir=live_dir())
    if load_result(account_id, source=src) is None:
        save_result(result)  # 처음 분석한 계정이면 보험으로도 남겨 둠
    return load_result(account_id, source=src, out_dir=live_dir())


@router.get("/samples/{account_id}/{rel_path:path}")
def sample_image(account_id: str, rel_path: str):
    """샘플 사진 (images/, new_posts/images/ 안의 파일만)"""
    try:
        return FileResponse(get_source().image_file(account_id, rel_path))
    except PermissionError:
        raise HTTPException(403, detail="비공개 계정의 사진은 볼 수 없음")
    except (FileNotFoundError, SampleError):
        raise HTTPException(404, detail="이미지를 찾을 수 없음")
