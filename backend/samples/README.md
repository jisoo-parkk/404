# 가상 계정(샘플) API

`backend/sample_accounts/`에 넣어 둔 가상 계정을 인스타그램 게시물 형식으로 읽어서 API로 보여줍니다.
분석(Claude 호출)과는 아직 연결하지 않았고, 이후 새 게시물 결합 분석에서 이 데이터를 받아 씁니다.

## 실행

```bash
cd backend
pip install -r requirements.txt -r requirements-dev.txt
uvicorn main:app --reload       # http://127.0.0.1:8000/docs 에서 API 확인
python -m pytest -q tests       # 테스트
```

`main.py`에 `app.include_router(samples_router)`로 붙어 있습니다.
맨 아래 프론트 화면 `mount("/")`보다 **먼저** 붙어 있어야 합니다 (뒤에 붙이면 프론트가 주소를 가로챔).

## API

| 메서드 | 주소 | 내용 |
|---|---|---|
| GET | `/api/accounts` | 계정 목록 (형식이 깨진 계정은 `valid: false`와 오류 메시지) |
| GET | `/api/accounts/{id}` | 계정 정보와 공개 게시물 (최신순). 비공개 계정은 게시물 없이 안내 문구 |
| GET | `/api/accounts/{id}/new-post-candidates` | 시연용 새 게시물 후보 (정답은 포함 안 함) |
| GET | `/api/samples/{id}/images/...` | 샘플 사진 (비공개 계정은 403) |

게시물에는 서버가 계산한 `derived`가 붙습니다: 해시태그, 멘션, 한국 시간, 요일, 사진 수.

## 프론트에서 쓸 때

응답의 `media_url`은 `/api/samples/...`처럼 서버 기준 경로입니다. 앞에 서버 주소를 붙여 쓰세요.

```jsx
<img src={`${import.meta.env.VITE_API_URL}${media.media_url}`} />
```

## 폴더 구조

```
backend/
  samples/                ← 코드 (models.py 형식 검사, source.py 불러오기, router.py API)
  sample_accounts/
    acc_01/               ← 폴더 이름 = 계정 id (영문 소문자·숫자·밑줄)
      account.json        ← 게시물 데이터
      answer_key.json     ← 정답표 (API로 절대 나가지 않음)
      images/
      new_posts/          ← 새 게시물 후보 (id는 "new")
        new_decisive.json
        new_harmless.json
        images/
  scripts/                ← 형식 검사, 임시 이미지 생성
  tests/
```

`_`나 `.`로 시작하는 폴더는 무시합니다 (작업 중인 계정은 `_acc_04`처럼 두면 목록에 안 나옴).

## 새 계정 추가하는 순서

1. `acc_test` 폴더를 복사해서 이름 변경 (예: `acc_01`)
2. `account.json` 수정 — 아래 규칙 확인
3. 사진을 `images/`에 넣기 (아직 없으면 `python scripts/make_placeholder_images.py`로 임시 그림 생성)
4. **`python scripts/validate_samples.py` 실행 → 모두 통과 확인**
5. 서버 재시작 없이 바로 `/api/accounts`에 나타남

## account.json 규칙

- 인스타그램 API 필드 이름을 그대로 씀: `id`, `media_type`, `caption`, `timestamp`, `username`, `permalink`, `media_url`, `children`
- `media_type`: 사진 한 장은 `IMAGE` + `media_url`, 여러 장은 `CAROUSEL_ALBUM` + `children` 2~5개. `VIDEO`는 이번 범위에서 제외
- 글만 있는 게시물(X·스레드처럼)은 `TEXT`: `media_url`·`children` 없이 `caption`만 씀 (인스타그램 API에는 없는 값). 예시는 `acc_text`
- `timestamp`는 **UTC**로, 시간대까지 적기: `"2026-10-05T22:42:00+0000"` = 한국 시간 10/6(화) 07:42
  (한국 시간에서 9시간 빼기. 아침 7시대 게시물은 전날 22시대 UTC). 요일은 달력으로 꼭 확인
- 해시태그·멘션은 별도 칸 없이 `caption` 안에 (서버가 추출)
- 게시물 id는 `{폴더이름}_p01`, 여러 장짜리의 각 사진은 `{폴더이름}_p01_1`
- 실제 API에 없는 값은 `sample_extra` 안에만: `location` (`{"name": "새솔역"}` 또는 `null`), `alt_text`
- 비공개 테스트는 계정 단위: `"is_private": true`
- 사람 얼굴·실제 이름·실제 학교·실제 연락처는 쓰지 않기 (모두 가상)

## 데이터 불러오기 계층

`samples/source.py`의 `SampleSource`가 폴더에서 데이터를 읽습니다.
나중에 본인 인증 후 실제 인스타그램 API로 받아오려면 같은 메서드를 가진 클래스로 바꿔 끼우면 됩니다.
요청마다 파일을 다시 읽으므로 파일을 고치면 바로 반영됩니다 (캐시 없음).

## 계정 분석 (내 계정 점검)

게시물마다 프롬프트 ①(`prompt.py`)로 분석하고, 결과를 모아 프롬프트 ②(`prompt_summary.py`)로 계정 전체를 분석해
`backend/precomputed/{계정}.json`에 저장합니다. 형식은 "2단계 결과 JSON 확정안" 문서의 ②입니다.

```bash
cd backend
python scripts/run_analysis.py acc_test           # 저장된 결과가 없을 때만 분석
python scripts/run_analysis.py acc_test --force   # 프롬프트를 고친 뒤 다시 분석
python scripts/run_analysis.py --all              # 공개 계정 전부
```

- `backend/.env`에 `ANTHROPIC_API_KEY`가 필요합니다. 게시물 수 + 1번 호출합니다 (게시물 5개면 6번).
- AI 응답이 형식에 맞지 않으면 무엇이 틀렸는지 알려 주며 최대 2번 더 요청합니다. 횟수는 `meta.retries`에 남습니다.
- 서버가 계산하는 값: `post_id`, `patterns`(2회 이상 반복된 위치 태그·시간대), 계정 전체 `overall.risk_level`, `meta`
- 샘플을 고치면 저장된 결과에 `meta.stale: true`가 붙습니다. `--force`로 다시 분석하세요.
- API: `GET /api/accounts/{id}/analysis` — 저장된 결과를 AI 호출 없이 돌려줍니다. 없으면 그 자리에서 분석해 저장합니다.
- `precomputed/` 폴더는 깃허브에 같이 올려 두면 시연 때 API 키 없이도 결과를 보여줄 수 있습니다.

**AI 담당 작업 순서:** `prompt.py`(①) 또는 `prompt_summary.py`(②)를 고친다 → ②를 고쳤다면 `PROMPT_VERSION` 숫자를 올린다 →
`python scripts/run_analysis.py acc_test --force` → `precomputed/acc_test.json`을 열어 결과 확인
