# 과학 데이터 출처 및 라이선스 명세 (DATA_PROVENANCE)

본 프로젝트(`v2.0.0`)의 `data/science-pack.json` 및 `data/science-pack.js`에 포함된 모든 물성, 스펙트럼, 구조, 규제, 문헌 데이터는 빌드 시점에 아래 공식 공개 데이터베이스와 검증 도구를 통해 수집·산출되었습니다.

| 도메인 | 사용 도구 / 데이터베이스 | 조회 식별자 / 산출물 | 라이선스 / 이용약관 |
|---|---|---|---|
| **분자 물성 · 유해성** | PubChem PUG REST / PUG View | CID `2244`(아스피린), `338`(살리실산), `7918`(아세트산무수물), `176`(아세트산), `5161`(살리실살리실산), `15110`(아스피린 무수물) | [PubChem Citation Guidelines](https://pubchem.ncbi.nlm.nih.gov/docs/citation-guidelines) |
| **물리화학 서술자 · 2D 구조** | RDKit (`descriptors.py`, `draw_molecules.py`, `verify_chemical_nomenclature.py`) | 13종 표준 서술자, ACS 1996 2D SVG 6종(`assets/molecules/*.svg`) | BSD 3-Clause License |
| **열화학 · 상변화 실측** | NIST Chemistry WebBook (`nist_webbook_fetcher.py`) | CAS `50-78-2`, `69-72-7`, `108-24-7`, `64-19-7` | [NIST WebBook](https://webbook.nist.gov/chemistry/) |
| **반응 검증 · NMR · 3D PES** | `verify_atom_conservation.py`, `prochirality.py`, `generate_3d_conformers.py`, `torsion_drive_scanner.py` | 아세틸화·가수분해 원자 보존 `PASSED`, NMR C9/O4/H6, MMFF94s 회전 장벽 `12.463 kcal/mol` | BSD 3-Clause License |
| **정확 질량 · MS/MS · 중성 소실** | `adduct-mass`, MoNA (`mona_search.py`), MS2Analyzer (`lookup_losses.py`) | 아스피린 `FiehnHILIC001404` ([MoNA](https://mona.fiehnlab.ucdavis.edu/spectra/display/FiehnHILIC001404)), 살리실산 `MSn026781` ([MoNA](https://mona.fiehnlab.ucdavis.edu/spectra/display/MSn026781)) | [MoNA License](https://mona.fiehnlab.ucdavis.edu/documentation/license), Ma et al. *Anal. Chem.* 2014 |
| **FDA 리콜 · 라벨 보관** | openFDA (`openfda_query.py`) | `D-0058-2025`, `D-0170-2024`, `D-1424-2022`, `D-1282-2022`, `D-0641-2024`, 공식 라벨 보관 기준 `15~30℃` | [openFDA License](https://open.fda.gov/license) |
| **단백질 표적 3D 구조** | RCSB PDB (`fetch_pdb_metadata.py`, `download_coordinate_files.py`) | `5F19` (Human COX-2 + OAS530, 2.04 Å, `10.1021/acs.biochem.5b01378`), `1PTH` (COX-1 + SAL, 3.4 Å) | [RCSB PDB Usage Policy](https://www.rcsb.org/pages/usage-policy) |
| **생물활성 (IC₅₀)** | ChEMBL (`chembl_api.py`) | `CHEMBL25`(아스피린), `CHEMBL424`(살리실산), 표적 `CHEMBL221`(COX-1), `CHEMBL230`(COX-2) | CC BY-SA 3.0 ([ChEMBL](https://chembl.gitbook.io/chembl-interface-documentation/about)) |
| **대사·신호경로** | Reactome (`reactome_analysis.py`) | `R-HSA-2162123`, `R-HSA-2142753` | [Reactome License](https://reactome.org/license) (CC BY 4.0) |
| **학술 문헌 색인** | OpenAlex (`openalex_cli.py`) | DOI `10.1002/crat.201000634`, `10.1002/jps.20921`, `10.1039/tf9504600723`, `10.1016/j.ajps.2014.12.006`, `10.66617/001c.1131` | CC0 Metadata ([OpenAlex](https://help.openalex.org/)) |
