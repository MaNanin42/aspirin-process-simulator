# AGENTS.md — Codex ↔ Antigravity 공용 프로젝트 운영 지침

이 저장소(`aspirin-process-simulator`)는 **Codex**와 **Antigravity**가 번갈아 클론·업그레이드하며 유지보수하는 **GitHub Pages 정적 배포용 교육 화학공학 시뮬레이터**입니다. 아래 규칙을 반드시 준수하십시오.

## 1. 프로젝트 정체성 및 핵심 설계 원칙
1. **화학공학(Chemical Engineering) & End-to-End 완제의약품 중심**:
   - 단순 실험실 합성이 아니라 **원료 입고 → 용해·정량 공급 → 반응기 → 결정화기 → 여과기 → 건조기 → 약전 QC(CoA·MoNA MS/MS·FeCl₃) → 분쇄·혼합·타정 → 방습 포장 → 완제의약품 출하(100 mg·500 mg 정제 환산 및 승인/반려)** 전 흐름을 다룹니다.
2. **GitHub Pages + 로컬 `file://` + 단일 HTML 3중 호환**:
   - 외부 CDN, 원격 폰트, 런타임 외부 API 호출을 절대 추가하지 마십시오.
   - 모든 자산 참조는 상대경로(`./styles.css`, `./data/science-pack.js`, `./script.js`, `./process-flow.svg`)만 사용하십시오. 루트 절대경로(`/assets/...`)는 GitHub Pages 하위 경로 배포를 깨뜨립니다.
   - 과학 데이터는 `data/science-pack.json`(원천)과 `data/science-pack.js`(`window.ASPIRIN_SCIENCE_PACK`, `file://` CORS 무오류)로 이중 유지합니다.
3. **로컬 PC 경로·개인정보·비밀값 커밋 금지**:
   - 커밋 대상 소스·문서에 로컬 PC 절대경로, API 키, 토큰을 절대 기재하지 마십시오.

## 2. 원본 파일 vs 자동 생성 파일 구분
| 구분 | 경로 | 수정 방법 |
|---|---|---|
| **소스 (직접 수정)** | `index.html`, `styles.css`, `script.js`, `process-flow.svg` | 직접 편집 후 단일 HTML 재빌드 |
| **빌드/검증 스크립트 (직접 수정)** | `scripts/fetch_science_pack.py`, `scripts/build_3d_assets.py`, `scripts/build_single_file.py`, `scripts/verify_simulator.mjs` | 직접 편집 |
| **자동 생성물 (직접 편집 금지)** | `data/science-pack.json`, `data/science-pack.js` | `scripts/fetch_science_pack.py` 실행으로 재생성 |
| **자동 생성물 (직접 편집 금지)** | `vendor/3Dmol-min.js`, `data/cox2-5f19-ribbon.js` | `scripts/build_3d_assets.py --ref-html <path> --cif <path>` 실행으로 재생성 |
| **자동 생성물 (직접 편집 금지)** | `아스피린-공정-시뮬레이터-단일파일.html` | `scripts/build_single_file.py` 실행으로 재생성 |
| **비추적 로컬 환경 (`.gitignore`)** | `.venv/`, `_tmp/`, `__pycache__/` | 커밋 금지 |

## 3. 표준 빌드 및 검증 명령
소스를 수정한 뒤에는 반드시 아래 순서를 실행하십시오.
1. 과학 데이터 팩 재생성 (`_tmp/raw/` 존재 시):
   `./.venv/Scripts/python.exe scripts/fetch_science_pack.py`
2. (선택) 3D 런타임 및 `PDB 5F19` 리본 PDB 재생성 (로컬 원본 경로 명시 필요):
   `./.venv/Scripts/python.exe scripts/build_3d_assets.py --ref-html <path-to-ref.html> --cif <path-to-5f19.cif>`
3. 단일 오프라인 HTML 재빌드:
   `./.venv/Scripts/python.exe scripts/build_single_file.py`
4. 구문 및 10대 화공·교육과정 시나리오(`Scenario A~J`) 자동 검증:
   `node --check data/cox2-5f19-ribbon.js`
   `node --check data/science-pack.js`
   `node --check script.js`
   `node scripts/verify_simulator.mjs`

## 4. 에이전트 간(Codex ↔ Antigravity) 핸드오프 규칙
- 작업을 수행한 에이전트는 완료 시 반드시 다음 2곳을 갱신해야 합니다:
  1. `docs/UPGRADE_LOG.md`: 기준 커밋, 사용한 도구/플러그인/스크립트, 변경 요약, 검증 결과, 다음 에이전트를 위한 주의사항을 시간순으로 추가합니다.
  2. `CHANGELOG.md`: 사용자 관점의 버전 변경 이력을 추가합니다.
- `git push` 및 원격 배포는 사용자가 로컬 확인 후 직접 승인·수행합니다.

## 아스피린 연속 생산 공정 공동 작업

Codex와 Antigravity가 함께 관리합니다. 작업 전 [공동 작업 기록](WORK_LOG.md)에서 직전 담당과 다음 작업을 읽고 GitHub `main`과 현재 브랜치를 대조하세요. 동시에 작업할 때는 담당 파일과 브랜치를 나누세요. 작업을 넘길 때는 담당 도구명, 기준 커밋, 변경과 검증 결과, 남은 일을 기록하고 커밋 제목에 담당명을 표시하세요.
