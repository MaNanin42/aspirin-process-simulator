# 아스피린 대량생산 화학공학 공정 시뮬레이터 고도화 계획 (v2.0.0)

- **기준선(Baseline)**: Codex 원본 커밋 `f1d353e` (`2026-07-29`, `Publish aspirin process simulator`)
- **수행 주체**: Antigravity (과학 플러그인 4대군 통합 활용)
- **계획 수립일**: 2026-12-06

## 1. 핵심 설계 철학
1. **화학공학(Chemical Engineering) 중심 & End-to-End 완제의약품 밸류체인**:
   - 단순 합성 실험이 아닌 **"원료 입고 → 용해/정량 공급 → 반응기 → 반응 종료(Quench) → 결정화기 → 여과기 → 건조기 → 품질검사(QC/CoA) → 분쇄/입도 조절 → 부형제 혼합 → 타정 → 방습 포장 → 최종 판매 가능 완제의약품(출하 승인/반려, 100 mg·500 mg 정제 환산)"**까지 전체 화학공학 제조 흐름을 학생이 직관적으로 추적·제어할 수 있도록 구현한다.
2. **GitHub Pages 정적 배포 + 로컬 `file://` + 오프라인 단일 HTML 3중 호환**:
   - 외부 CDN, 원격 폰트, 런타임 외부 API 호출 0건.
   - 모든 경로는 상대경로(`./...`)만 사용.
   - 과학 데이터는 `data/science-pack.json`과 `data/science-pack.js`로 이중 생성하며, `scripts/build_single_file.py`로 `아스피린-공정-시뮬레이터-단일파일.html`을 자동 빌드한다.
3. **로컬 작업 및 다층 검증 완료 후 사용자 확인·배포**: 원격 푸시(`git push`)는 사용자 확인 후 진행한다.
4. **크로스-에이전트(Codex ↔ Antigravity) 양방향 핸드오프**: `AGENTS.md`, `docs/UPGRADE_LOG.md`, `docs/DATA_PROVENANCE.md`, `CHANGELOG.md`를 통해 어떤 과정을 거쳐 업데이트되었는지 전 과정을 기록한다.

## 2. 단계별 실행 계획
- **Phase 0**: `.gitignore`, `.venv` + 격리 `uv` 설치, `.licenses/` 약관 고지 기록
- **Phase 1 (`chemistry` + `literature`)**: PubChem 6종 물성/GHS, RDKit 13종 서술자 & ACS 1996 2D SVG, NIST WebBook 열화학 데이터, 반응 원자 보존/NMR 등가성 검증, 3D Conformer/이면각 PES 스캔, OpenAlex 학술 DOI 수집
- **Phase 2 (`mass-spectrometry` + `openfda`)**: Adduct 정확 질량, MoNA/GNPS 실측 MS/MS 스펙트럼, 중성 소실 주석, openFDA 아스피린 품질 리콜 및 라벨 보관 조건 수집
- **Phase 3 (`structural-biology` + `chembl` + `reactome`)**: RCSB PDB 아세틸화 COX 결정 구조 다운로드 및 Mol* 사이드카 로드·활성 부위 좌표 추출, ChEMBL IC50 비교, Reactome 프로스타글란딘/트롬복산 경로 수집
- **Phase 4**: `scripts/fetch_science_pack.py` 집계 → 6개 탭 End-to-End 화공 UI(`시뮬레이터`, `전체 흐름도`, `QC 분석실`, `분자·화공물성`, `학습`, `탐구`) 구현 → `scripts/build_single_file.py` 단일 HTML 빌드 → `scripts/verify_simulator.mjs` + GitHub Pages 정적 호환성 검사 + 브라우저 실동작 검증 → 핸드오프 문서 완성
