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
def account_analysis(account_id: str):
    """내 계정 점검 결과 (② 계정 종합 결과).

    저장된 결과(backend/precomputed/)가 있으면 AI 호출 없이 바로 돌려준다.
    없으면 그 자리에서 분석해 저장한다 (게시물 수 + 1번 호출, 시간이 걸림).
    샘플이 바뀌어 결과가 오래됐으면 meta.stale = true.
    """
    from .analysis import AnalysisError, analyze_account, load_result, save_result

    src = get_source()
    try:
        info = src.get_account(account_id)
    except FileNotFoundError:
        raise _not_found(account_id)
    except SampleError as e:
        raise HTTPException(422, detail=f"샘플 형식 오류: {e}")
    if info["account"]["is_private"]:
        raise HTTPException(403, detail="비공개 계정은 분석하지 않아요.")

    saved = load_result(account_id, source=src)
    if saved is not None:
        return saved
    try:
        result = analyze_account(account_id, source=src)
    except AnalysisError as e:
        raise HTTPException(503, detail=f"분석할 수 없어요: {e}")
    save_result(result)
    return load_result(account_id, source=src)


@router.get("/samples/{account_id}/{rel_path:path}")
def sample_image(account_id: str, rel_path: str):
    """샘플 사진 (images/, new_posts/images/ 안의 파일만)"""
    try:
        return FileResponse(get_source().image_file(account_id, rel_path))
    except PermissionError:
        raise HTTPException(403, detail="비공개 계정의 사진은 볼 수 없음")
    except (FileNotFoundError, SampleError):
        raise HTTPException(404, detail="이미지를 찾을 수 없음")
