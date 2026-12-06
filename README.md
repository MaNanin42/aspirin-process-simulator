# 아스피린 공정 시뮬레이터 (v2.4)

원료 입고부터 아세틸화 반응(PID 자동 제어/수동 제어)·결정화·여과·건조, 약전 품질검사(QC/CoA), 분쇄·혼합·타정·방습 포장(PTP·Arrhenius 가속 안정성), **공정 경제성 평가(TEA) 및 다중 배치 A/B 비교**를 거쳐 **최종 판매 가능 완제의약품(100 mg · 500 mg 정제) 출하 승인/반려**까지 전체 화학공학 제조 흐름을 학습·탐구하는 정적 웹앱입니다.

- **외부 CDN · 런타임 API 호출 0건**: `3Dmol.js` v2.4.2 WebGL 런타임(`vendor/3Dmol-min.js`)과 `PDB 5F19` 리본 좌표를 포함해 GitHub Pages 정적 배포, 로컬 `file://` 직접 열기, 단일 HTML 파일(`아스피린-공정-시뮬레이터-단일파일.html`) 3가지 방식 모두 100% 오프라인 동작합니다.
- **실측 과학 데이터 번들링**: PubChem, NIST WebBook, RDKit, MoNA MS/MS, MS2Analyzer, openFDA, RCSB PDB(`5F19`, `1PTH`), ChEMBL, Reactome, OpenAlex 데이터를 빌드 시점에 추출해 `data/science-pack.{json,js}` 및 `data/cox2-5f19-ribbon.js`에 내장했습니다.

## 주요 화면 (6개 탭)
1. **시뮬레이터**: 드롭다운 프리셋 5종(`#presetSelect`), 1줄 8단계 밸류체인 바, 반응기 PID 자동 제어(`Kp`/`Ki`/`Kd`), 4단계 공정 카드, 후단 QC/타정·유통기한/공정 경제성(TEA) 3단 패널, 60시간 트렌드 & MSZW 차트, 다중 배치 A/B 비교함, **29열 실험 로그 데이터 시트(CSV/TSV)**
2. **전체 흐름도**: 원료 입고~방습 포장 출하까지 14단계 통합 인터랙티브 PFD(5색 범례·OOS 피드백 경로·`흐름도 SVG 저장`) 및 단계별 화학공학 인스펙터
3. **QC 분석실**: USP/KP 성적서(CoA), MoNA 실측 기반 인터랙티브 LC-MS/MS 스펙트럼, 고교 FeCl₃ 정색 시험 시뮬레이션, openFDA 실제 품질 리콜 사례
4. **분자·화공물성**: 6종 ACS 1996 2D 구조 및 실측 물성, 곡선 화살표 메커니즘, PES 회전 장벽(12.463 kcal/mol), pH 이온화 곡선, **흰 배경 `3Dmol.js` WebGL COX-2 단백질 리본(`PDB 5F19` · `OAS530`) & 아스피린 3D·비교 도해 뷰어**, ChEMBL IC₅₀ & Reactome 경로
5. **학습**: 반응공학·열수지·MSZW·Darcy 여과·습열 가수분해·제형/타정/포장 공학 이론 및 DOI 참고문헌
6. **탐구**: 2022 개정 교육과정 **화학(3)·물질과 에너지(4)·화학 반응의 세계(3)** 성취기준 연계 **10대 탐구 과제**(과목 필터 + 시뮬레이터/3D 뷰어 원클릭 조건 적용)

## 실행 및 GitHub Pages 배포 방법
- **GitHub Pages 배포**: 저장소 루트(`main` 브랜치 `/`)를 GitHub Pages 소스로 지정하면 `index.html` 및 상대경로 자산(`./styles.css`, `./vendor/3Dmol-min.js`, `./data/cox2-5f19-ribbon.js`, `./data/science-pack.js`, `./script.js`)이 즉시 정적 호스팅됩니다.
- **로컬 실행**: `index.html` 또는 `아스피린-공정-시뮬레이터-단일파일.html`을 브라우저에서 직접 엽니다.

## 유지보수 · 빌드 · 검증 (Codex ↔ Antigravity 공용)
소스(`index.html`, `styles.css`, `script.js`) 수정 후 아래 명령으로 단일 HTML 재생성 및 검증을 수행합니다.

```powershell
# (선택) 로컬 참조 HTML 또는 PDB 5F19 mmCIF에서 3D 자산 재생성 시
# .\.venv\Scripts\python.exe scripts\build_3d_assets.py --ref-html <path-to-ref.html> --cif <path-to-5f19.cif>
.\.venv\Scripts\python.exe scripts\build_single_file.py
node --check data\cox2-5f19-ribbon.js
node --check data\science-pack.js
node --check script.js
node scripts\verify_simulator.mjs
```

상세한 업그레이드 과정과 데이터 출처는 [AGENTS.md](./AGENTS.md), [docs/UPGRADE_LOG.md](./docs/UPGRADE_LOG.md), [docs/DATA_PROVENANCE.md](./docs/DATA_PROVENANCE.md)를 참고하십시오.
