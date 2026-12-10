# AI 기반 SNS 개인정보 유출 위험 분석 서비스

> **나도 모르게 드러나는 내 사생활을 지키는 AI**
> 게시물 하나에 담긴 노출 위험부터, 여러 게시물이 합쳐질 때 드러나는 위험까지 AI가 분석하고 줄이는 방법을 알려 줍니다.

[AI:ON 2026] 명지전문대학 AI 아이디어·프로젝트 경진대회 출품작

![서비스 첫 화면](docs/images/hero.jpg)

---

## 왜 만들었나요?

SNS 이용자가 늘고 게시물이 공개 범위로 다수에게 노출되면서, 일상을 올리는 것만으로 모르는 사람에게까지 사생활 정보가 전해지고 있습니다. 위험은 두 갈래입니다.

| | 내용 | 예시 |
|---|---|---|
| **위험 1** | 게시물 하나로도 드러남 | 사진 속 역 표지판·사원증, 글 속 학교·회사 이름, 사진 파일에 숨은 GPS |
| **위험 2** | 조심해도 여러 게시물이 모이면 추정됨 | 같은 역 반복 + 평일 아침 8시대 + 회사 해시태그 → 직장과 출퇴근 경로 |

2019년 일본에서는 셀카 눈동자에 비친 풍경으로 역을 추정하고, 여러 영상 속 커튼과 창문 빛을 합쳐 집과 방 위치까지 찾아낸 스토킹 사건이 있었습니다. 개인정보 보호법도 다른 정보와 쉽게 결합해 알아볼 수 있는 정보를 개인정보로 봅니다.

---

## 주요 기능

### 1. 계정 점검 — 하나씩은 '중간', 합치면 '높음'
본인 계정의 공개 게시물 전체를 함께 보고, 반복되는 장소·시간대와 게시물을 합쳤을 때 드러나는 위험(결합 위험)을 찾습니다. 근거가 된 게시물을 사진으로 함께 보여 줍니다.

<img src="docs/images/account_result.jpg" width="600" alt="계정 점검 결과 화면">

### 2. 고치는 방법 — 무엇부터 고칠지 순서대로
결합 고리를 가장 크게 끊는 조치를 1순위로 안내합니다. (예: 사원증 회사명 가리기 → 회사 해시태그 삭제 → 역 위치 태그 삭제) 게시물별 · 할 일별 · 전체 순위로 볼 수 있습니다.

<img src="docs/images/fix_order.jpg" width="600" alt="고치는 방법 화면">

### 3. 사진 점검 — 올리기 전에 한 번 더
올릴 사진과 글을 넣으면 사진 속 글자·얼굴·장소 단서와 사진 파일의 GPS·촬영 시각(EXIF)까지 확인합니다. 본인 게시물인지 확인한 뒤 분석하고, 올린 사진은 저장하지 않습니다.

![사진 점검 화면](docs/images/photo_check.jpg)

---

## AI는 이렇게 동작해요 — Claude API 2단계 프롬프트 체인

```
공개 게시물 (사진 · 글 · 해시태그 · 위치 태그 · 게시 시각)
   │
   ▼
[프롬프트 ①] 게시물별 분석 ── backend/prompt.py
   │   게시물마다 위험 항목(detections)과 위험도
   ▼
[서버] 반복 패턴 · EXIF 계산 ── backend/samples/analysis.py, backend/exif_info.py
   │   같은 장소 2회 이상, 같은 시간대(평일/주말 × 새벽~밤) 2회 이상,
   │   GPS 정밀도(동네 단위 등)와 촬영 시각 — 좌표 자체는 AI에 보내지 않음
   ▼
[프롬프트 ②] 계정 종합 분석 ── backend/prompt_summary.py
       결합 위험(combined_risks)과 우선순위별 조치(recommended_actions)
```

- **일관성**: 최신 Claude API는 temperature 설정을 지원하지 않아, 분석 순서·위험도 판단 기준·확신도 값을 프롬프트에 고정했습니다.
- **형식 검증 후 재시도**: AI 응답이 약속한 JSON 형식과 다르면 서버가 최대 2번 다시 요청합니다.
- **AI 오류 대비**: [계정 점검하기]는 매번 AI로 새로 분석하고, 실패하면 저장해 둔 결과(`backend/precomputed/`)를 대신 보여 줍니다.
- **개인정보 최소 처리**: GPS 좌표는 AI에 보내지 않고, 사진점검에 올린 사진은 저장하지 않습니다.

---

## 검증 — 정답표를 만들고 3번씩 다시 돌렸어요

실제 계정을 수집하지 않고, 인스타그램 게시물 구조를 본뜬 **가상 계정**을 직접 만들었습니다. 계정마다 **정답표**(`answer_key.json`, 채점용이며 AI에는 보내지 않음)를 두고 AI 결과와 비교했습니다.

![가상 계정과 정답표](docs/images/verification.jpg)

| 계정 | 설명 | 정답 |
|---|---|---|
| `doyun.daily` (acc_core) | 가상 직장인. 게시물 5개는 각각 '중간'이지만 합치면 회사와 출퇴근 경로가 드러남 | 계정 종합 **높음**, 결합 위험 1개 |
| `haru.trip` (acc_control) | 대조군. 여행 사진뿐이고 위치 태그는 시·도 단위 | 계정 종합 **낮음**, 결합 위험 0개 |

**결과 (두 계정 × 3회 반복, 프롬프트 post-v6 / summary-v7)**

| 항목 | 결과 |
|---|---|
| 게시물 위험도 정답 일치 | **30 / 30** |
| 계정 종합 위험도 정답 일치 | **6 / 6** |
| 찾아야 할 단서를 찾은 비율 | **42 / 42** |
| 3회 반복 시 같은 위험도 | **10 / 10** |
| 대조군 과잉 경고 · 금지된 추정 (사는 곳 단정, 실명 등) | **0건** |

**프롬프트 개선 사례 (v6 → v7)**: 반복 검증에서 결합 근거가 아닌 위험 게시물(사진 GPS)의 조치가 매번 빠지는 문제(0/3)를 발견해 규칙을 추가했고, 수정 후 3/3 모두 포함되면서 기존 정확도는 그대로 유지했습니다.

검증 스크립트: `python scripts/consistency_check.py acc_core` (backend 폴더에서)

---

## 실행 방법

### 준비물
- Python 3.11 이상 권장, Node.js 20 이상 (화면을 다시 빌드할 때만)
- Anthropic API 키

### 1. 백엔드
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate   /   macOS·Linux: source .venv/bin/activate
pip install -r requirements.txt
```
`backend/.env.example`을 복사해 `backend/.env`를 만들고 키를 넣습니다. (`.env`는 깃에 올라가지 않습니다)
```
ANTHROPIC_API_KEY=여기에_키
```

### 2. 프론트 빌드 (화면 코드를 고쳤을 때만)
```bash
cd nfront
npm install
npm run build
```

### 3. 실행
```bash
cd backend
uvicorn main:app --port 8000
```
브라우저에서 http://127.0.0.1:8000 을 엽니다. 시연용 계정 아이디는 `doyun.daily`, `haru.trip`입니다.
API 키가 없어도 저장된 결과로 계정 점검 화면을 볼 수 있습니다.

### 유용한 명령 (backend 폴더에서)
| 명령 | 하는 일 |
|---|---|
| `python scripts/validate_samples.py` | 가상 계정 데이터 형식 검사 |
| `python scripts/run_analysis.py acc_core --force` | 계정을 다시 분석해 저장 결과 갱신 |
| `python scripts/consistency_check.py acc_core` | 3회 반복 분석 후 정답표와 비교 |
| `python -m pytest -q` | 테스트 실행 |

---

## 폴더 구조

```
backend/
  main.py                 FastAPI 서버 (사진점검 API, 화면 제공)
  prompt.py               프롬프트 ① 게시물별 분석
  prompt_summary.py       프롬프트 ② 계정 종합 분석
  exif_info.py            사진 EXIF(GPS 정밀도·촬영 시각) 읽기
  samples/                가상 계정 API, 분석 파이프라인, 결과 형식 검사
  sample_accounts/        가상 계정 데이터 (account.json, answer_key.json, images/)
  precomputed/            저장된 분석 결과 (AI 오류 시 대체용) · runs/ 반복 검증 결과
  scripts/                분석 · 검증 · 데이터 검사 스크립트
  tests/                  테스트
nfront/                   React(Vite) 화면 — 빌드 결과(dist)를 백엔드가 제공
```

---

## 기술 스택
Claude API (claude-sonnet-5-5) · Python · FastAPI · Pydantic · Pillow · React · Vite

## 팀
| 이름 | 역할 |
|---|---|
| 박지수 | 팀장 · 기획 · 결과 JSON 설계 · 가상 계정/정답표 설계와 검증 |
| 최유림 | AI · 위험도 기준과 프롬프트 설계·개선, EXIF 분석 |
| 고다연 | 백엔드 · FastAPI 서버와 분석 API |
| 안정연 | 프론트 · 업로드·본인 확인·결과 화면 |

## 앞으로
본인 게시물 직접 점검, 올리기 직전 게시물과 기존 계정의 결합 분석, 객체 인식으로 얼굴·글자 자동 가리기와 위치 정보 제거, SNS 플랫폼 제휴(게시 직전 경고), 청소년·기업 보안 교육으로 확장할 계획입니다.

> 모든 시연 데이터는 팀이 직접 만든 가상 데이터이며, 실제 인물·회사·계정과 관련이 없습니다.
