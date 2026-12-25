# 업그레이드 및 크로스-에이전트 작업 이력 (UPGRADE_LOG)

Codex와 Antigravity 간 저장소를 클론·인수인계하며 수행한 모든 기술적 의사결정, 실행 도구, 데이터 수집, 한계 및 검증 결과를 기록합니다.

---

## [Entry 01] 2026-07-29 — Codex Baseline (v1.0.0)
- **수행 주체**: Codex (`MaNanin42` 저장소)
- **기준 커밋**: `f1d353e12efe2c3366273a600085f6799a5ff551` (`Publish aspirin process simulator`)
- **구성**: `index.html`, `styles.css`, `script.js`, `process-flow.svg`, `README.md`, `아스피린-공정-시뮬레이터-단일파일.html`
- **특징**: 외부 의존성 없는 바닐라 HTML/CSS/JS 기반 4단계 연속 공정(반응기-결정화기-여과기-건조기) 교육용 정규화 시뮬레이터, 인터록/비상 냉각, 학습·탐구·흐름도 탭, 포트폴리오 문장 생성.

---

## [Entry 02] 2026-12-06 — Antigravity Phase 1~3 극한 고도화 (v2.0.0)
- **수행 주체**: Antigravity
- **기준선**: 커밋 `f1d353e` 로컬 클론
- **핵심 방향**:
  1. 단순 아스피린 합성에서 **원료 입고 → 반응 → 결정화 → 여과 → 건조 → 약전 QC → 분쇄·혼합·타정 → 방습 포장 → 완제의약품 출하(100/500 mg 정제 환산)**까지의 End-to-End 화학공학 밸류체인 중심으로 고도화.
  2. Antigravity 과학 플러그인 4대군(`chemistry`, `mass-spectrometry`, `structural-biology`, `scientific-literature`)을 **빌드 타임**에 실행해 실측 데이터를 추출하고, GitHub Pages 및 로컬 `file://` 오프라인 환경을 해치지 않도록 정적 번들(`data/science-pack.{json,js}`)로 내장.

### A. 실행 환경 격리 및 라이선스 기록
- `.gitignore` 작성(`.venv/`, `_tmp/`, `__pycache__/`, `*.pyc`).
- 프로젝트 격리 가상환경 `.venv` (Python 3.13.3) 생성 후 내부에 `uv 0.13.13` 설치 (시스템 홈 미오염).
- `.licenses/` 디렉터리에 사용 스킬별 이용약관 고지 10건 기록.

### B. 플러그인별 실행 과정 및 수집 결과 (모두 `_tmp/raw/`에 원천 저장 후 `scripts/fetch_science_pack.py`로 집계)
1. **`chemistry` 플러그인**:
   - `pubchem-database` (`pubchem_api.py`): 6종 화합물(`aspirin` CID 2244, `salicylic_acid` CID 338, `acetic_anhydride` CID 7918, `acetic_acid` CID 176, `salsalate` CID 5161, `aspirin_anhydride` CID 15110)의 물성 및 GHS 유해성 문구(H-code) 조회.
   - `cheminformatics-core` (`descriptors.py`, `nist_webbook_fetcher.py`): 13종 표준 RDKit 서술자(MW, cLogP, TPSA, HBD/HBA, RotB, Fsp3, QED, SA_Score 등) 산출. NIST WebBook 실측 열화학·상변화 데이터 수집(아세트산은 SMILES 매칭 시 중수소화체 C1186523 오매칭이 발생하여 `--cas 64-19-7`로 재조회해 정밀 보정).
   - `rdkit-general` (`draw_molecules.py`, `verify_chemical_nomenclature.py`): 6종 ACS 1996 스타일 2D 벡터 SVG(`assets/molecules/*.svg`) 생성 및 분자식·고리 크기 검증.
   - `cheminformatics-reactions` (`verify_atom_conservation.py`, `prochirality.py`): 아세틸화(`C7H6O3 + C4H6O3 -> C9H8O4 + C2H4O2`, 원자경제성 75.00%) 및 가수분해(`C9H8O4 + H2O -> C7H6O3 + C2H4O2`) 엄격 수소 보존 `PASSED` 검증. 아스피린 $^1\text{H}/^{13}\text{C}$ NMR 등가 클래스(`C:9, O:4, H:6`) 확인.
   - `cheminformatics-physics` (`generate_3d_conformers.py`, `torsion_drive_scanner.py`): ETKDGv3 3D conformer 생성 및 아세톡시기 이면각 `(1, 3, 4, 9)` 15° 간격 Wavefront PES 스캔 완료(회전 장벽 `12.463 kcal/mol`).
   - `chembl-database` (`chembl_api.py`): 아스피린(`CHEMBL25`) 인간 COX-1(`CHEMBL221` 최소 `350 nM`, 중앙값 `11,400 nM`) / COX-2(`CHEMBL230` `2,400 nM`) vs 가수분해 산물 살리실산(`CHEMBL424`, COX-1 `500,000 nM` / Not active @ 10 μM) 실측 비교 데이터 확보.
2. **`mass-spectrometry` 플러그인**:
   - `adduct-mass` (`adduct_mass.py`): `[M-H]-` 정확 $m/z$ 산출(아스피린 `179.0350`, 살리실산 `137.0244`, 살리실살리실산 `257.0455`).
   - `mona-spectral-search` (`mona_search.py`): 아스피린(`FiehnHILIC001404`, cosine `0.9775`, `in_silico: false`, 23 peaks) 및 살리실산(`MSn026781`, cosine `0.9465`, `in_silico: false`, 21 peaks) 실측 MS2 스펙트럼 확보. (Salsalate는 MoNA `[M-H]-` 검색에서 기준 미달 `no_matches` → UI에 투명하게 전구이온만 표기).
   - `neutral-loss-lookup` (`lookup_losses.py`): 확보된 MoNA 실측 피크에 대해 케텐(`-C2H2O`, 오차 +0.20 mDa), 이산화탄소(`-CO2`, 오차 +0.19 mDa), 일산화탄소(`-CO`, 오차 -0.06 mDa) 등 중성 소실 주석 산출.
3. **`structural-biology` 플러그인**:
   - `pdb-database` (`fetch_pdb_metadata.py`, `download_coordinate_files.py`): `1PTH` (3.4 Å), `5F19` (2.04 Å, 인간 아스피린 아세틸화 COX-2), `5IKR` (2.342 Å) mmCIF 다운로드 (Windows Python SSL 루트 인증서 해결을 위해 `certifi`를 `SSL_CERT_FILE`로 지정). `5F19` Chain A 활성 부위(`OAS530`, `TYR385`, `ARG120`, `VAL349`, `PHE381`) 50원자·47결합 좌표 및 실측 거리(`Ser530 Oγ–C1A 1.37 Å`, `C1A–Tyr385 OH 3.80 Å`, `OAC–Tyr385 OH 3.08 Å`, `Arg120–Val349 10.23 Å`) 추출.
   - `biomolecular-structure-viewer`: Antigravity Mol* 3D 사이드카에 `5F19` 로드 및 `Ser530(OAS)`, `Tyr385`, `Arg120` 3종 주석 등록.
   - `reactome-database` (`reactome_analysis.py`): `PTGS1, PTGS2` 경로 분석(`R-HSA-2162123`, `R-HSA-2142753`) 확보.
4. **`scientific-literature` 플러그인**:
   - `openfda-database` (`openfda_query.py`): `drug/enforcement` 아스피린 리콜 15건 중 대표 5건(`D-0058-2025` 블리스터 포일 분리, `D-0170-2024` 보관 온도 이탈, `D-1282-2022` 정제/캡슐 파손 등) 및 `drug/label` 보관 기준(`15~30℃`) 추출.
   - `literature-search-openalex` (`openalex_cli.py`): 연속 결정화(`10.1002/crat.201000634`), 결정화/물성(`10.1002/jps.20921`), 가수분해(`10.1039/tf9504600723`), 분쇄/용출(`10.1016/j.ajps.2014.12.006`), 부형제 안정성(`10.66617/001c.1131`) 등 실제 DOI 큐레이션.

### C. 로컬 환경 한계 및 투명한 대안
- `magma` (`run_magma.py`): Windows Python에서 POSIX 전용 `fcntl` 모듈 미지원(`ModuleNotFoundError`)으로 실행 불가 → 우회하지 않고 `adduct_mass.py` + MoNA 실측 피크 + `lookup_losses.py` 조합으로 대체.
- `pdflatex` / `pymol` 미설치: `rdkit-general`로 생성한 정식 ACS 1996 SVG + `#E11D48` 크림슨 Bézier 전자이동 메커니즘 인터랙티브 뷰어와 HTML5 Canvas 오프라인 3D 뷰어(실제 `5F19` PDB 좌표 기반)를 웹앱에 탑재하고, Antigravity 내에서는 Mol* 사이드카로 풀 3D 구조를 제공.

### D. 주요 공학 모델 개선 및 캘리브레이션
- **기존 문제점**: 건조기 잔류 수분 < 3%를 과건조 감점으로 처리(실제 USP 기준 ≤ 0.5%와 모순), 단일 감점 부반응, QC/제형/출하 모델 부재.
- **개선 및 캘리브레이션**:
  - 건조기 모델을 **USP 건조감량(LOD ≤ 0.50%) + 습열 가수분해(고온+수분 → 유리 살리실산 > 0.10% OOS)**로 교정.
  - 결정화 Van 't Hoff 용해도 + MSZW 이탈 시 미세결정(`finesFraction`) 급증 → 여과 케이크 비저항 상승 → 후단 타정 유동성 저하로 연쇄 연동.
  - 기본 운전(55 kg/h, 냉각수 62%, 건조 68℃) 시 API 1,356 kg, 함량 99.88%, 유리 살리실산 0.0434%, LOD 0.274%, 전 장치 안전 운전 창(40~70%) 및 MSZW 준안정대 유지로 **QC 적합 및 100 mg 정제 13,017,367정 출하 승인**이 달성되도록 캘리브레이션(`scripts/verify_simulator.mjs`로 4대 시나리오 + 브라우저 실동작 검증 완료).

---

## [향후 Codex / 타 에이전트 작업 기록 템플릿]
```markdown
## [Entry XX] YYYY-MM-DD — <에이전트명> <작업 요약> (vX.Y.Z)
- **기준 커밋**: `<commit-hash>`
- **변경 파일**:
- **수행한 빌드/검증 명령 및 결과**:
  - `node scripts/verify_simulator.mjs`: PASS / FAIL
  - `python scripts/build_single_file.py`: 완료
- **다음 에이전트 인계 사항**:
```

---

## [Entry 03] 2026-12-06 — Antigravity v2.1.0 (세특 문장 제거 및 실험 로그 데이터 시트 내보내기)
- **기준선**: v2.0.0 로컬 작업본
- **변경 요약**:
  - 최종 리포트에서 `포트폴리오 / 세특 기록 문장` 섹션과 관련 코드(`studentRecordText`, `copyRecordBtn`)를 완전 제거.
  - 매 시간(`1h~60h`) 누적되는 25개 공정·제어·품질·완제의약품 출하 변수를 리포트 내 데이터 시트 테이블(`#dataSheetTableHead`/`#dataSheetTableBody`)로 제공하고, Excel 호환 UTF-8 BOM CSV 다운로드(`downloadExperimentCsv`) 및 엑셀·구글시트 바로 붙여넣기용 TSV 복사(`copyExperimentTsv`) 구현. 상단 제어 바에 즉시 다운로드용 `로그 CSV` 버튼 추가.
- **검증 결과**:
  - `scripts/build_single_file.py`: 단일 HTML(`308,322 bytes`) 재빌드 완료.
  - `node --check data/science-pack.js`, `node --check script.js`: PASS.
  - `node scripts/verify_simulator.mjs`: Scenario A~E (5개 시나리오 — 데이터 시트 25컬럼×60행 UTF-8 BOM CSV/TSV 및 세특 문장 제거 확인 포함) 전체 PASS.

---

## [Entry 04] 2026-12-06 — Antigravity v2.2.0 (화공 고도화 5종 패키지: 프리셋 · PID · 후단제형/유통기한 · TEA · A/B 배치 비교)
- **기준선**: v2.1.0 로컬 작업본 (`aspirin-process-simulator`)
- **변경 파일**: `index.html`, `styles.css`, `script.js`, `scripts/verify_simulator.mjs`, `아스피린-공정-시뮬레이터-단일파일.html`, `docs/UPGRADE_LOG.md`, `CHANGELOG.md`, `README.md`
- **주요 구현 내용**:
  1. **수업 시나리오 프리셋 5종 (`PRESETS`)**: 원클릭으로 `표준 최적 운전`, `스케일업 열폭주`, `급냉 MSZW 이탈`, `습열 가수분해 OOS`, `비경제 과잉투입` 조건 전환.
  2. **반응기 온도 PID 자동 제어 vs 수동 제어 (`computePidCooling`)**: 목표 온도(60~90℃), 게인(`Kp`/`Ki`/`Kd`), 안티와인드업 적분 제한(`±40`), 최대 오버슈트 추적, 활성 시 냉각수 유량 슬라이더 자동 추종 및 수동 조작 잠금.
  3. **후단 제형·포장·Arrhenius 가속 안정성 (`evaluateFormulationAndStability`)**: 타정 압축력(`6~24 kN` → 경도 kp·붕해시간·캐핑 위험 및 제형 수율 반영), 방습 포장재(`Alu-Alu PTP` / `PVDC` / `일반 PVC` WVTR), 유통 보관 온도(`15~45℃`) 연동 예상 유통기한(개월) 실시간 산출.
  4. **공정 경제성 평가 TEA (`evaluateTechnoEconomics`)**: 원료비·유틸리티·폐수/폐기 처리비·포장재비·OOS 폐기/재작업 손실을 합산해 정제당 제조원가(원/정), 총원가·순이익(만원), 흑자/적자/OOS 폐기 손실 상태를 실시간(t=0h 1시간 기준 프리뷰 포함) 및 최종 리포트에 표시.
  5. **다중 배치 A/B 실험 비교함 (`localStorage` + SVG 차트 + 비교 CSV)**: `aspirin_sim_runs_v22` 로컬 저장소에 최대 8개 배치 저장(PID 전환 시에도 프리셋명 유지), 비교 테이블 및 수율(%)/단가(원/정) SVG 막대 차트, 13열 UTF-8 BOM 비교 CSV 내보내기(`buildBatchComparisonCsv`). 실험 로그 데이터 시트도 25열 → **29열**(`PID모드`, `정제경도(kp)`, `예상유통기한(개월)`, `정제당원가(원/정)` 추가)로 확장.
- **수행한 빌드/검증 명령 및 결과**:
  - `node --check data/science-pack.js`, `node --check script.js`: PASS.
  - `node scripts/verify_simulator.mjs`: Scenario A~H (8개 시나리오) 전체 PASS (Scenario F: PID 활성 시 열외란 최고온도 `91.33℃` vs 수동 `107.74℃`; Scenario G: Alu-Alu 25℃ `49개월` vs PVC 40℃ `3개월`; Scenario H: 최적 단가 `5.89원/정` / `+15762만원` vs OOS `-7768만원` 및 `t=0h` TEA 프리뷰 검증 포함).
  - `.\.venv\Scripts\python.exe scripts/build_single_file.py`: `아스피린-공정-시뮬레이터-단일파일.html` (`339,284 bytes`) 빌드 및 아티팩트 동기화 완료.
  - 정적 배포 감사(`Select-String` 외부 CDN·로컬 절대경로 검사): 0건 검출.
  - 헤드리스 브라우저 검증(`http://127.0.0.1:8765/index.html`): 콘솔/페이지 에러 `0건`, 5개 프리셋·PID 자동 추종·29열 데이터 시트·`studentRecordText` 부재·`00h` TEA(`6.02 원/정`, `+242 만원`, `흑자 운전`)·다중 배치 A/B 저장(`Batch-1 (표준 최적 운전)` + `PID자동`)·6개 탭 전환 정상 확인 후 임시 서버 종료 완료.
- **다음 에이전트 인계 사항**:
  - 모든 파일은 로컬 작업본에만 반영되어 있으며 원격 저장소 `git push`는 사용자 확인 후 진행하도록 보류됨.
  - 후속 수정 시 `script.js` 상단 순수 함수 계층과 `scripts/verify_simulator.mjs` (Scenario A~H)를 함께 유지하고 `scripts/build_single_file.py`로 단일 HTML을 재빌드할 것.

---

## [Entry 05] 2026-12-06 — Antigravity v2.2.1 (표준 최적 프리셋 60h 외란 통과 교정 & 오프라인 3D 분자/표적 뷰어 시각화 고도화)
- **기준선**: v2.2.0 로컬 작업본 (`aspirin-process-simulator`)
- **원인 분석 및 해결**:
  1. **`표준 최적 운전` 실행 중 `출하 반려` 발생 해결**:
     - 원인: `PRESETS.optimal`에 `pidEnabled: false`가 지정되어 있어, 시뮬레이션 중 `12h` 예정 외란(`반응기 발열 증가`, 발열 1.42배) 발생 시 냉각수가 62%에 고정된 채 온도가 `103.7℃`까지 올라 `25h`경 부반응 불순물이 `0.161%`(기준 ≤ 0.15%)로 이탈하며 출하 반려가 발생함.
     - 해결: `optimal`, `mszw`, `hydrolysis`, `overdose` 프리셋에 `pidEnabled: true`를 적용(`runaway` 프리셋은 열폭주 인터록 학습용으로 `pidEnabled: false` 유지)하고, `applyControlsObject()`에서 PID 목표온도/게인 입력값도 함께 초기화하도록 개선. 이로써 `표준 최적 운전`은 60시간 전체 외란(`12h` 발열·`28h` 여과·`43h` 결정화)을 거치며 전 구간 `QC 적합`(100 mg 약 12,963,025정 출하 승인, 순이익 +15,686만원)을 유지하고, `mszw`/`hydrolysis` 프리셋도 열폭주와 분리된 순수 현상만 관찰 가능.
  2. **오프라인 3D 분자·표적 뷰어 가독성 극대화 (`index.html`, `styles.css`, `script.js`)**:
     - 기본 모드를 `아스피린 3D 분자 (기능기·공정)`로 전환하고(`PDB 5F19 COX-2 활성 부위`와 즉시 전환 가능), 이중결합·3D 음영 구/원소 기호(`C`, `O`, `N`)·반투명 COX-2 포켓 윤곽선을 추가.
     - 회전 연동 리더 라인 콜아웃 라벨(`아세톡시기 -OCOCH₃ · 가수분해/약효`, `카르복실기 -COOH · pKa 3.49`, `벤젠 고리 · 90° 직교` / `OAS530`, `TYR385`, `ARG120`, `VAL349`, `PHE381` 및 `1.37 Å`, `3.08 Å`, `10.23 Å` 점선 거리 태그) + 방사형 충돌 방지 배치 구현.
     - 작용기/잔기별 포커스 하이라이트 바(`#viewer3dFocusBar`), 원자 호버 상세 역할 인스펙터(`#viewer3dHoverTip`), `라벨 ON/OFF` & `자동 회전` 버튼 추가.
- **수행한 빌드/검증 명령 및 결과**:
  - `node --check data/science-pack.js`, `node --check script.js`: PASS.
  - `node scripts/verify_simulator.mjs`: Scenario A~I (9개 시나리오, `Scenario I`: `optimal` 60h 예정 외란 통과 `12,963,025정`, `mszw` 온도 `95.6℃` 열폭주 분리 확인 포함) 전체 PASS.
  - `.\.venv\Scripts\python.exe scripts/build_single_file.py`: `아스피린-공정-시뮬레이터-단일파일.html` (`363,643 bytes`) 재빌드 및 아티팩트 동기화 완료.
  - 헤드리스 브라우저 검증(`http://127.0.0.1:8765/index.html`): 콘솔/페이지 에러 `0건`, `표준 최적 운전` 4x 운전 33h 돌파 시 `완제의약품 출하 가능 (QC 적합)` (`유리SA 0.029%`, `단가 5.87 원/정`, `순이익 +8,812 만원`) 확인 및 아스피린/COX-2 3D 뷰어 라벨 무겹침 시각 검증 완료 후 임시 서버 종료.

---

## [Entry 06] 2026-12-06 — Antigravity v2.2.2 (사용자 아티팩트 댓글 6건 반영: UI 문구 압축·중복 정적 흐름도 통합)
- **기준선**: v2.2.1 로컬 작업본 (`aspirin-process-simulator`)
- **변경 요약**:
  1. **헤더 압축 및 장식용 영문/안내 문구 일괄 제거**: `<title>` 및 상단 `<h1>`을 `아스피린 공정 시뮬레이터`로 압축하고, 상단·각 탭·인스펙터·리포트 모달의 불필요한 영문 `.eyebrow` 라벨(12건)과 중복 안내 문구(`각 공정 블록을 클릭하면...`, `시뮬레이터 운전 결과가 실시간으로...` 등)를 제거.
  2. **중복 공정 흐름도 통합 (`#flowTab`)**: 하단 중복 정적 이미지(`process-flow.svg` `<figure>`)를 제거하고, 상단 인터랙티브 14단계 PFD(`#interactivePfdSvg`)에 5색 공정 유형 범례, OOS 발생 시 건조·반응 조건 재조정 피드백 루프, `흐름도 SVG 저장` 버튼(`#downloadPfdSvgBtn`)을 통합.
- **수행한 빌드/검증 명령 및 결과**:
  - `node --check data/science-pack.js`, `node --check script.js`: PASS.
  - `node scripts/verify_simulator.mjs`: Scenario A~I 전체 PASS.
  - `.\.venv\Scripts\python.exe scripts/build_single_file.py`: `아스피린-공정-시뮬레이터-단일파일.html` (`352,201 bytes`) 빌드 및 아티팩트 동기화 완료.
  - 헤드리스 브라우저 검증(`http://127.0.0.1:8765/index.html?v=222b`): 콘솔/페이지 에러 `0건`, `.eyebrow` 0건, `.flow-figure` 0건, 통합 PFD 범례·14단계 클릭 인스펙터(`STEP 14 · 방습 포장·출하`)·`흐름도 SVG 저장` 버튼 정상 동작 확인 후 임시 서버 종료.

---

## [Entry 07] 2026-12-06 — Antigravity v2.2.3 (5번 섹션 직관성 전면 개편: COX-2 자물쇠-열쇠 비교 도해 & 가수분해 절단 3D 뷰어)
- **기준선**: v2.2.2 로컬 작업본 (`aspirin-process-simulator`)
- **배경**: 어두운 캔버스 위에 5개 잔기 스틱 모델만 떠 있어 학생 입장에서 무엇을 뜻하는지 직관적으로 파악하기 어렵다는 사용자 피드백 반영.
- **변경 내용 (`index.html`, `styles.css`, `script.js`)**:
  1. **제목 및 모드 재구성**: 섹션 5를 `5. 아스피린 입체 구조와 약효 작용 원리 (왜 가수분해를 막아야 할까?)`로 개편하고 기본 모드를 `① 몸속 작용 원리 (정상 vs 분해 비교)` SVG 도해로 전환(`② 아스피린 3D 구조 (공정 취약 부위)` 3D 캔버스와 토글).
  2. **직관적 3단계 COX-2 효소 단면 도해 (`renderCoxMechanismSvg`)**:
     - `1단계: 통로 진입` — 아스피린의 `-COOH`가 입구 `Arg120`에 고정되고 `-COCH₃` 열쇠가 `Ser530`을 향하는 단면도(통로 폭 `10.23 Å`, `Val349·Phe381` 벽, 깊은 `Tyr385` 염증 생성 부위 명시).
     - `2단계: Ser530 영구 잠금` — 아세틸기가 `Ser530`에 `1.37 Å` 공유결합(`OAS530`)을 형성해 아라키돈산 통로를 완전히 봉쇄하는 과정 시각화(`Tyr385`와 `3.08 Å`).
     - `3단계: 분해 불량품(OOS) 비교` — 좌측 **정상 아스피린(QC 적합: 아라키돈산 차단·출하 승인)** vs 우측 **건조기 가수분해 불량품(유리 살리실산 OOS: 열쇠 탈락 → 아라키돈산 통과 → 약효 상실·출하 반려)** 나란히 비교 카드 구현.
  3. **아스피린 3D 구조 모드 공정 연계 강화**: 포커스 버튼을 공정 기준으로 재명명(`🔥 건조기 가수분해 절단 부위`, `❄️ 결정화 pH 작용 부위`, `📐 90° 뒤틀린 입체 구조`)하고, `🔥 건조기 가수분해 절단 부위` 선택 시 에스터 `C–O` 결합을 가로지르는 점선 절단선 + **`✂ 가수분해 절단 (C–O)`** 배지를 3D 분자 위에 직접 표시.
- **수행한 빌드/검증 명령 및 결과**:
  - `node --check data/science-pack.js`, `node --check script.js`: PASS.
  - `node scripts/verify_simulator.mjs`: Scenario A~I 전체 PASS.
  - `.\.venv\Scripts\python.exe scripts/build_single_file.py`: `아스피린-공정-시뮬레이터-단일파일.html` (`365,494 bytes`) 빌드 및 아티팩트 동기화 완료.
  - 헤드리스 브라우저 검증(`http://127.0.0.1:8765/index.html?v=223b`): 콘솔/페이지 에러 `0건`, Step 1·2·3 SVG 및 아스피린 3D 가수분해 절단 뷰 텍스트 겹침·박스 넘침 `0건` 확인 후 임시 서버 종료.

---

## [Entry 08] 2026-12-06 — Antigravity v2.3.0 (`3Dmol.js` WebGL COX-2 단백질 리본 업그레이드 & 상단 프리셋/밸류체인 UI 압축)
- **기준선**: v2.2.3 로컬 작업본 (`aspirin-process-simulator`)
- **사용자 피드백 및 개선 내용**:
  1. **5번 섹션 3D 뷰어를 `3Dmol.js` v2.4.2 WebGL 단백질 리본(`PDB 5F19`)으로 업그레이드**:
     - `science-simulators/docs/cox2-drug-action/index.html`에서 검증된 `3Dmol-min.js` v2.4.2를 오프라인 로컬 파일(`vendor/3Dmol-min.js`, `513,567 bytes`, BSD-3-Clause `.licenses/3Dmol-min.js.LICENSE.txt`)로 추출하고, `scripts/build_3d_assets.py`를 통해 인간 COX-2 실측 `PDB 5F19` Chain A의 `HELIX`/`SHEET`/전 구간 골격 + 활성부위 측쇄(`2,264 atoms`, `OAS530 CONECT` 포함)를 `data/cox2-5f19-ribbon.js`(`188,879 bytes`)로 내장.
     - 밝은 흰 배경(`#ffffff`) WebGL 위에 COX-2 알파 나선·베타 시트 리본(`#bbcbd1`), 아세틸화 `OAS530` (`#b41466`), 촉매 `TYR385` (`#008698`), 입구 앵커 `ARG120` (`#c26a0a`), 점선 결합 거리(`1.37 Å`, `3.08 Å`, `10.23 Å`), `리본 숨기기`/`라벨 ON`/`거리 ON`/`전체 단백질`/`활성 부위 맞춤` 제어를 구현.
     - `② 아스피린 3D 분자 (공정 취약 부위)`(V2000 SDF 이중결합·3D 가수분해 절단선) 및 `③ 정상 vs 분해 비교 도해`(3단계 SVG)와 즉시 전환 가능.
  2. **시뮬레이터 상단 화면 낭비 압축 (`index.html`, `styles.css`, `script.js`)**:
     - 5개 프리셋 버튼 바(`.preset-bar`)를 제거하고 `.setup-controls` 내부 드롭다운(`#presetSelect`)으로 통합.
     - 8단계 밸류체인 패널(`.valuechain-panel`)에서 중복 제목 `<h2>`를 제거하고 `#valueChainBar`와 `#releaseBadge`를 1줄 슬림 스트립으로 압축.
- **수행한 빌드/검증 명령 및 결과**:
  - `.\.venv\Scripts\python.exe scripts/build_3d_assets.py`: `vendor/3Dmol-min.js`, `.licenses/3Dmol-min.js.LICENSE.txt`, `data/cox2-5f19-ribbon.js` 생성.
  - `node --check data/cox2-5f19-ribbon.js`, `node --check data/science-pack.js`, `node --check script.js`: PASS.
  - `node scripts/verify_simulator.mjs`: Scenario A~I (9개 시나리오) 전체 PASS.
  - `.\.venv\Scripts\python.exe scripts/build_single_file.py`: `아스피린-공정-시뮬레이터-단일파일.html` (`1,070,203 bytes`) 빌드 및 아티팩트 동기화 완료.
  - 정적 배포 감사(`Select-String` CDN·로컬 절대경로 검사): 0건 검출.
  - 헤드리스 브라우저 검증(`http://127.0.0.1:8765/index.html?v=230`): 콘솔/페이지 에러 `0건`, `.viewer3d-error` `0건`, `#presetSelect` 연동 PID 자동 활성화, 1줄 8단계 밸류체인 바, `3Dmol.js` WebGL COX-2 리본(`691×410` CSS px / `1727×1025` backing px) 및 전체 단백질 줌·아스피린 절단 3D·비교 SVG 도해 렌더링 시각 검증 완료 후 임시 서버 종료.

---

## [Entry 09] 2026-12-06 — Antigravity v2.4.0 (2022 개정 교육과정 연계 탐구 10선 & 시뮬레이터·3D 뷰어 원클릭 연동)
- **기준선**: v2.3.0 로컬 작업본 (`aspirin-process-simulator`)
- **변경 내용 (`index.html`, `styles.css`, `script.js`, `scripts/verify_simulator.mjs`)**:
  1. **2022 개정 교육과정 연계 `INQUIRY_TASKS` 10선 구축**:
     - **일반 선택 『화학』 (3)**: `[12화학01]` 한계 반응물과 원자 경제성(E-factor), `[12화학02]` 오쏘(1,2-) 입체 장애와 90° 직교 3D 구조, `[12화학03-01, 04]` 가역 반응과 건조기 습열 가수분해 평형 이동.
     - **진로 선택 『물질과 에너지』 (4)**: `[12물에03-01]` 발열 반응 엔탈피와 스케일업 열폭주, `[12물에04-03, 04]` 촉매·온도와 PID 제어 비교, `[12물에02]` Van 't Hoff 용해도와 MSZW 이탈 연쇄 병목, `[12물에04-04]` 유통 온도·방습 포장과 Arrhenius 가속 안정성.
     - **진로 선택 『화학 반응의 세계』 (3)**: `[12반응01-02]` 약산 pKa 차이와 산성 결정화 설계, `[12반응03-01, 02]` 에스터화↔가수분해 작용기 변환 및 FeCl₃·MoNA MS/MS 검증, `[12반응03-04]` 원료→완제 전주기 품질·약리·경제성 통합 최적화.
  2. **과목 필터 및 원클릭 연동 (`renderInquiryTab`, `launchInquiryTask`, `activateTab`)**:
     - `#inquiryFilterBar` (`전체 10` · `화학 3` · `물질과 에너지 4` · `화학 반응의 세계 3`) 구현.
     - 카드별 원클릭 버튼 클릭 시 프리셋/커스텀 공정 조건(`PVC·40℃`, `수동 PID OFF` 등)을 즉시 적용하고 `시뮬레이터` 또는 `분자·화공물성` 탭(특정 3D 포커스·pH 차트 스크롤 포함)으로 자동 이동.
- **수행한 빌드/검증 명령 및 결과**:
  - `node --check data/cox2-5f19-ribbon.js`, `data/science-pack.js`, `script.js`: PASS.
  - `node scripts/verify_simulator.mjs`: Scenario A~J (10개 시나리오, `Scenario J`: 10개 탐구 과제 과목 분포 `3/4/3` 및 프리셋 참조 무결성 검증 포함) 전체 PASS.
  - `.\.venv\Scripts\python.exe scripts/build_single_file.py`: `아스피린-공정-시뮬레이터-단일파일.html` (`1,082,442 bytes`) 재빌드 및 아티팩트 동기화 완료.
  - 헤드리스 브라우저 검증(`http://127.0.0.1:8765/index.html?v=240`): 콘솔/페이지 에러 `0건`, 10/3/4/3 필터, `탐구 7` → `#simulatorTab`(`pvc`, `40℃`, `3개월`), `탐구 9` → `#scienceTab`(`aspirin` + `acetoxy` 3Dmol WebGL `691×410`) 확인 후 임시 서버 종료.

---

## [Entry 10] 2026-12-06 — Antigravity v2.4.0 (GitHub 배포 전 보안·경로 정화 및 최종 점검)
- **기준 커밋**: `f1d353e` (`origin/main`) → `v2.4.0` 로컬 전체 업그레이드 반영
- **변경 요약**:
  - **로컬 경로·사용자명 제거 (`scripts/build_3d_assets.py`)**: 하드코딩되어 있던 개발 PC 절대경로 2건을 제거하고 `--ref-html` (`COX2_REF_HTML`) / `--cif` (`PDB_5F19_CIF`) CLI 옵션 및 환경변수 입력 방식으로 리팩터링(미지정 시 사용법 안내 후 종료 코드 2 반환).
  - **문서 정합성 반영 (`README.md`, `AGENTS.md`, `docs/UPGRADE_LOG.md`)**: `v2.4` 표기, `3Dmol-min.js`/`cox2-5f19-ribbon.js` 생성 규칙, `Scenario A~J` 검증 명령을 최신 상태로 동기화.
- **전수 점검 및 검증 결과**:
  - `.\.venv\Scripts\python.exe -m py_compile scripts\build_3d_assets.py`: PASS.
  - 추적·신규 파일 37종 전체 및 기존 커밋(`f1d353e`) 이력에 대한 민감정보(API 키·토큰·개인정보) 및 로컬 PC 경로(`Users`, `Vibe`, `brain/` 등) 전수 스캔 수행 → 정화 후 `0건` 확인.
  - `node --check data\cox2-5f19-ribbon.js`, `data\science-pack.js`, `script.js` & `node scripts\verify_simulator.mjs` (Scenario A~J): 전체 PASS.
- **다음 에이전트 인계 사항**:
  - `.gitignore`로 `.venv/`, `_tmp/`, `__pycache__/`, `*.pyc`가 제외되며, `index.html`의 상대경로 자산(`./styles.css`, `./vendor/3Dmol-min.js`, `./data/cox2-5f19-ribbon.js`, `./data/science-pack.js`, `./script.js`)로 GitHub Pages 정적 호스팅에 즉시 호환됩니다.

---

## [Entry 11] 2026-12-06 — Antigravity v2.5.0 (사이드-레일 스튜디오 UI/UX 전면 개편 & 흐름도·QC 레이아웃 개선)
- **기준 커밋**: `d8c7c07` (`origin/main`)
- **사용자 선택**: 5종 디자인 시안(로컬 비교 프로토타입) 중 **시안 5(사이드-레일 스튜디오)** 채택 및 본 프로젝트 전면 적용 + `02 전체 흐름도`·`03 QC 분석실` 피드백 반영.
- **변경 파일**: `index.html`, `styles.css`, `script.js`, `아스피린-공정-시뮬레이터-단일파일.html`, `README.md`, `CHANGELOG.md`, `docs/UPGRADE_LOG.md`
- **주요 변경 내용**:
  1. 좌측 고정 사이드-레일(`.studio-rail`, `232px`)에 앱 타이틀(`v2.5`), 번호형 6대 탭(`01~06`), 시간·배속·실행 2×2 버튼, 시나리오 프리셋·목표량·부피 설정을 통합하고 기존 상단 적층 `.topbar`·`.setup-panel` 제거(ID 100% 보존).
  2. 스틸 틸(`#0d7490`) + 1px 헤어라인 무그림자 디자인 토큰 및 `tabular-nums` 수치 정렬 적용, `1180px`/`980px`/`620px` 반응형 1열·그리드 탭 재배치.
  3. 우측 제어 콘솔에 `#consoleTabBar`(`반응·분리 제어` ↔ `제형·포장 제어`) 및 `switchConsolePane()` 추가, `launchInquiryTask()` 실행 시 대상 파라미터에 맞춰 제어 콘솔 탭 자동 전환 연동.
  4. `02 전체 흐름도` `.pfd-interactive-grid` 인스펙터 폭을 `276px`(기존 대비 2/3)로 축소해 좌측 PFD 캔버스(`854.40px`)를 확대하고, `03 QC 분석실` CoA 성적서 `.model-table`에 `min-width: 0; table-layout: fixed;`(컬럼 비율 `31/26/26/17%`)를 적용해 가로 스크롤바 제거.
- **수행한 빌드/검증 명령 및 결과**:
  - `node --check data\cox2-5f19-ribbon.js`, `data\science-pack.js`, `script.js`: PASS.
  - `node scripts\verify_simulator.mjs`: Scenario A~J (10개 시나리오) 전체 PASS.
  - `.\.venv\Scripts\python.exe scripts\build_single_file.py`: `아스피린-공정-시뮬레이터-단일파일.html` (`1,087,910 bytes`) 재빌드 및 아티팩트 동기화 완료.
  - 로컬 브라우저 검증(`1440×900` & `900×900`): 콘솔/페이지 에러 `0건`, 가로 오버플로 `0건`, `.studio-rail`·콘솔 탭·`탐구 7` 연동(`pvc`, `40℃`, `3개월`)·`3Dmol.js` COX-2 리본(`650×410`, `.viewer3d-error` 0건)·PFD 인스펙터(`276px`)·QC CoA 테이블 무스크롤(`527px`) 확인 후 임시 서버 종료.

## 2026-12-25 — Codex 공동 작업 문서 정리

- 기준 커밋 `e092e25`. Git과 Python으로 원격 기준을 대조하고 공동 지침과 [작업 기록](../WORK_LOG.md)을 추가했습니다.
- 문서 경로와 담당 표기를 검토했습니다. 공정 계산과 실행 파일은 변경하지 않았으며 시뮬레이터 동작은 재검증하지 않았습니다.
- 다음 작업자는 기존 업그레이드 기록과 변경 이력을 유지하고 공동 작업 기록에도 인계 내용을 요약합니다.
