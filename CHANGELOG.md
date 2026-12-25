# Changelog

## [2.5.0] - 2026-12-06 (Antigravity Studio-Rail Design System)
### Changed
- **사이드-레일 스튜디오(Studio-Rail) 전면 UI 개편 (`index.html`, `styles.css`, `script.js`)**:
  - 기존 상단 헤더 + 가로 탭 바 + 설비 설정 바 3단 적층을 좌측 고정 슬림 내비게이션 레일(`232px` · 6개 번호 탭 `01~06` · 공정 시간/배속 · 실행 버튼 · 프리셋/목표량/부피)로 통합해 작업 화면 세로 공간을 대폭 확장.
  - 스틸 틸(`#0d7490`) · 소프트 뉴트럴(`#f3f5f8`) · 1px 헤어라인 · 무그림자 정밀 디자인 토큰과 수치 고정폭(`tabular-nums`) 전면 적용.
  - 우측 제어 콘솔에 `반응·분리 제어` ↔ `제형·포장 제어` 탭 전환(`switchConsolePane`)을 도입하고, `탐구` 탭에서 후단 조건(포장·보관·타정) 과제를 실행하면 자동으로 해당 제어 탭이 열리도록 연동.
  - `02 전체 흐름도` 우측 인스펙터 폭을 `276px`(기존 대비 2/3)로 압축해 좌측 PFD 캔버스(`854px`)를 확대하고, `03 QC 분석실` CoA 성적서 테이블에 `table-layout: fixed` 및 컬럼 비율(`31/26/26/17%`)을 적용해 가로 스크롤바 제거.

## [2.4.0] - 2026-12-06 (Antigravity 2022 Revised Curriculum 10 Inquiry Tasks)
### Added
- **2022 개정 교육과정 연계 탐구 10선 & 시뮬레이터·3D 뷰어 원클릭 연동**:
  - `화학`(3) · `물질과 에너지`(4) · `화학 반응의 세계`(3) 성취기준에 맞춘 10가지 탐구 과제를 동적 렌더링(`INQUIRY_TASKS`).
  - 과목별 필터(`#inquiryFilterBar`) 및 카드별 원클릭 실험 조건 적용(`launchInquiryTask`)으로 시뮬레이터 프리셋·가속 보관·수동/PID 비교·3D 입체/가수분해 절단 뷰·pH 이온화 곡선으로 즉시 이동.
  - `scripts/verify_simulator.mjs`에 **Scenario J**(10개 탐구 과제 과목 비율·프리셋 매핑 무결성) 추가.

## [2.3.0] - 2026-12-06 (Antigravity 3Dmol WebGL Protein Ribbon & Compact Header UI)
### Changed
- **5번 섹션 3D 엔진 교체 (`3Dmol.js` v2.4.2 WebGL 오프라인 탑재)**: 기존 2D Canvas 3D 뷰어를 `cox2-drug-action`과 동일한 **흰 배경 WebGL 단백질 리본(Cartoon)** 뷰어로 전면 업그레이드. `vendor/3Dmol-min.js` 및 `PDB 5F19` Chain A `HELIX`/`SHEET`/활성부위(`OAS530`, `TYR385`, `ARG120`, `VAL349`, `PHE381`) 데이터(`data/cox2-5f19-ribbon.js`)를 완전 오프라인 번들링하고, **① COX-2 단백질 리본 3D · ② 아스피린 3D 분자(절단선) · ③ 정상 vs 분해 비교 도해** 3모드 전환 제공.
- **시뮬레이터 상단 화면 압축**: 5개 프리셋 버튼 바를 `.setup-controls` 내부 드롭다운(`#presetSelect`)으로 통합하고, 8단계 밸류체인 바를 제목 없는 1줄 슬림 스트립으로 압축해 핵심 공정 카드와 차트 가독성 확보.

## [2.2.3] - 2026-12-06 (Antigravity Intuitive Mechanism & Process-Linked 3D View)
### Changed
- **5번 섹션 직관성 개편 (`분자·화공물성` 탭)**: 둥둥 떠 있는 5개 잔기 스틱 뷰를 **COX-2 효소 단면 3단계 도해(`1단계 통로 진입` · `2단계 Ser530 영구 잠금` · `3단계 정상 아스피린 vs 건조기 가수분해 불량품 비교`)**로 대체해 왜 공정에서 가수분해를 막아야 하는지 즉시 이해할 수 있도록 개선.
- **아스피린 3D 구조 모드 공정 연계**: `🔥 건조기 가수분해 절단 부위` 선택 시 3D 분자의 에스터 `C–O` 결합 위에 `✂ 가수분해 절단 (C–O)` 절단 표시를 직접 렌더링하고 `❄️ 결정화 pH 작용 부위`·`📐 90° 뒤틀린 입체 구조` 강조 기능 제공.

## [2.2.2] - 2026-12-06 (Antigravity UI Simplification & PFD Merge)
### Changed
- 상단 타이틀을 `아스피린 공정 시뮬레이터`로 압축하고, 화면 전반의 장식용 영문 `.eyebrow` 라벨 및 불필요한 안내 문구 제거.
- `전체 흐름도` 탭 하단의 중복 정적 이미지(`process-flow.svg` `<figure>`)를 제거하고, 인터랙티브 14단계 PFD에 5색 범례·OOS 피드백 경로·`흐름도 SVG 저장` 기능을 통합.

## [2.2.1] - 2026-12-06 (Antigravity Preset Calibration & 3D Viewer Clarity)
### Fixed
- **`표준 최적 운전` 실행 시 중반 `출하 반려(OOS)` 문제 해결**: `optimal`, `mszw`, `hydrolysis`, `overdose` 프리셋에서 반응기 PID 자동 제어를 기본 활성화(`pidEnabled: true`)하여, `12 h` 발열 외란 이후에도 60시간 전 구간에서 `QC 적합(출하 승인)` 및 각 시나리오의 독립된 공학 현상을 관찰할 수 있도록 개선(`runaway` 프리셋은 열폭주 인터록 학습용으로 수동 유지).

### Improved
- **오프라인 3D 분자·표적 뷰어 전면 고도화**: 아스피린 3D 분자(아세톡시기·카르복실기·벤젠 고리) 및 PDB `5F19` COX-2 활성 부위(OAS530·TYR385·ARG120·VAL349·PHE381)에 3D 음영·원소 기호·이중결합·효소 포켓 윤곽·결합 거리(`1.37 Å`, `3.08 Å`, `10.23 Å`)·충돌 방지 콜아웃 라벨·작용기/잔기 포커스 버튼·원자 호버 상세 설명·자동 회전/라벨 토글을 추가.
- `scripts/verify_simulator.mjs`에 외란 포함 60시간 프리셋 검증(**Scenario I**) 추가.

## [2.2.0] - 2026-12-06 (Antigravity ChemE Suite Upgrade)
### Added
- **수업용 시나리오 프리셋 5종**: `표준 최적 운전`, `스케일업 열폭주`, `급냉 MSZW 이탈`, `습열 가수분해 OOS`, `비경제 과잉투입` 원클릭 전환.
- **반응기 온도 PID 자동 제어**: 목표 온도(℃) 및 `Kp`/`Ki`/`Kd` 게인 튜닝으로 냉각수 유량을 자동 제어하고 수동 운전과 오버슈트·외란 억제 성능을 비교 가능.
- **후단 제형·포장·Arrhenius 가속 안정성 모델**: 타정 압축력(`6~24 kN` → 경도 kp·붕해시간·캐핑 위험), 포장재(`Alu-Alu PTP`/`PVDC`/`PVC` WVTR), 보관 온도(`15~45℃`)에 따른 예상 유통기한(개월) 실시간 산출.
- **공정 경제성 평가(TEA)**: 원료·유틸리티·폐기물·포장·OOS 폐기 손실을 반영한 정제당 제조원가(원/정), 총원가, 예상 순이익(만원) 계산.
- **다중 배치 A/B 실험 비교함**: `localStorage` 기반 최대 8개 배치 저장·비교 테이블·수율/단가 SVG 비교 차트 및 13열 UTF-8 BOM 비교 CSV 내보내기.

### Changed
- **실험 로그 데이터 시트 확장**: 25열에서 **29열**(`PID모드`, `정제경도(kp)`, `예상유통기한(개월)`, `정제당원가(원/정)` 포함)로 확장하고, 리포트/검증 시나리오를 Scenario A~H로 확대.

## [2.1.0] - 2026-12-06 (Antigravity Data Sheet Update)
### Added
- **실험 로그 데이터 시트 내보내기**: 매 공정시간(`1h~60h`) 누적되는 25개 공정·품질·출하 지표를 리포트 모달 내 스크롤 테이블로 미리보고, **CSV 다운로드(Excel 한글 호환 UTF-8 BOM)** 및 **시트용 복사(TSV)**를 지원. 상단 제어 바에도 운전 중 즉시 내려받을 수 있는 `로그 CSV` 버튼 추가.

### Removed
- 최종 리포트 모달의 `포트폴리오 / 세특 기록 문장` 생성 및 복사 기능 제거.

## [2.0.0] - 2026-12-06 (Antigravity Upgrade)
### Added
- **End-to-End 화학공학 밸류체인 UI**: 상단 8단계 실시간 밸류체인 상태 바 및 14단계 인터랙티브 공정 흐름도(`전체 흐름도` 탭 + 단계별 인스펙터) 추가. 원료 입고~완제의약품 정제(100 mg·500 mg / 30정 PTP) 출하 판정까지 전 과정 추적.
- **실시간 SVG 차트 2종**: 60시간 공정 트렌드 차트, Van 't Hoff 용해도·MSZW 준안정 영역 상평형도.
- **가상 QC 분석실 (`QC 분석실` 탭)**: USP/KP 약전 성적서(CoA), 실측 MoNA 레퍼런스(`FiehnHILIC001404`, `MSn026781`) 기반 인터랙티브 LC-MS/MS 스펙트럼 & MS2Analyzer 중성 소실 주석, 고교 FeCl₃ 정색 시뮬레이터, openFDA 실제 아스피린 리콜 사례 5건 연동.
- **분자·화공물성 심화 (`분자·화공물성` 탭)**: RDKit ACS 1996 2D SVG 6종, PubChem/NIST/GHS 실측 물성, 4단계 아세틸화 및 3단계 가수분해 곡선 화살표(`#E11D48`) 메커니즘, MMFF94s 아세톡시기 PES 회전 장벽(12.463 kcal/mol) 차트, pH 이온화 곡선, 오프라인 HTML5 Canvas 3D 뷰어(아스피린 Conformer ↔ PDB `5F19` COX-2 활성 부위), ChEMBL IC₅₀ & Reactome 경로 비교.
- **빌드·검증·핸드오프 체계**: `scripts/fetch_science_pack.py`, `scripts/build_single_file.py`, `scripts/verify_simulator.mjs`, `AGENTS.md`, `docs/UPGRADE_PLAN.md`, `docs/UPGRADE_LOG.md`, `docs/DATA_PROVENANCE.md`, `.licenses/`.

### Changed
- 건조기 모델을 비현실적인 "<3% 과건조 감점"에서 실제 약전 기준인 **건조감량(LOD ≤ 0.50%) 및 습열 가수분해(유리 살리실산 ≤ 0.10%)** 모델로 교정.
- 결정화기 용해도 모델을 Van 't Hoff 지수 곡선 및 MSZW 이탈 미세결정 폭주(여과 케이크 저항·타정 유동성 연쇄 저하) 모델로 고도화.

## [1.0.0] - 2026-07-29 (Codex Baseline `f1d353e`)
- 바닐라 HTML/CSS/JS 기반 아스피린 4단계 연속 공정 제어 시뮬레이터 최초 공개.

## 2026-12-25 공동 작업 안내

- Codex와 Antigravity의 [작업 기록](WORK_LOG.md)을 추가했습니다. 시뮬레이터 기능과 버전은 그대로입니다.
