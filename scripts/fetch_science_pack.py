"""Aggregate verified science plugin outputs into data/science-pack.{json,js}.

Reads raw outputs generated in _tmp/raw/ and 2D SVGs in assets/molecules/
without inventing or hardcoding unverified measurements.
"""

from __future__ import annotations

import csv
import json
import math
import pathlib
import re
from typing import Any

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW = ROOT / "_tmp" / "raw"
MOL_DIR = ROOT / "assets" / "molecules"
DATA_DIR = ROOT / "data"

COMPOUND_META = [
    {
        "id": "aspirin",
        "ko_name": "아스피린 (아세틸살리실산)",
        "en_name": "Aspirin",
        "role": "목표 원료의약품 (API) 및 최종 정제 주성분",
        "process_note": "결정화기에서 과포화로 석출되고, 건조기에서 수분 ≤ 0.5%로 건조된 뒤 분쇄·혼합·타정·방습 포장을 거쳐 완제의약품(100 mg / 500 mg 정제)으로 출하됩니다.",
        "nist_file": "nist_aspirin.json",
    },
    {
        "id": "salicylic_acid",
        "ko_name": "살리실산",
        "en_name": "Salicylic acid",
        "role": "주원료(제한 반응물 후보) 및 가수분해 핵심 불순물",
        "process_note": "반응기에서는 아세틸화 원료로 투입되지만, 건조기·보관 중 습열 가수분해가 일어나면 유리 살리실산(Free SA)이 재생성되어 USP 규격(≤ 0.10%) 불합격의 직접 원인이 됩니다.",
        "nist_file": "nist_salicylic_acid.json",
    },
    {
        "id": "acetic_anhydride",
        "ko_name": "아세트산무수물",
        "en_name": "Acetic anhydride",
        "role": "아세틸화 공여 원료 (수분 민감성 액체)",
        "process_note": "살리실산 1 mol당 통상 1.05~1.12 eq 과량 투입하여 전환율을 확보합니다. 물과 격렬히 반응해 아세트산으로 소모되므로 원료 입고·용해 단계의 수분 차단이 필수적입니다.",
        "nist_file": "nist_acetic_anhydride.json",
    },
    {
        "id": "acetic_acid",
        "ko_name": "아세트산",
        "en_name": "Acetic acid",
        "role": "반응 부산물 (모액 분리·회수 대상)",
        "process_note": "반응 1 mol당 1 mol 생성되며 원자 경제성(75.0%)을 결정합니다. 결정화·여과 단계에서 모액으로 분리되며, 건조가 부족하면 제품에서 식초 냄새(가수분해 징후)가 납니다.",
        "nist_file": "nist_acetic_acid.json",
    },
    {
        "id": "salsalate",
        "ko_name": "살리실살리실산 (Salsalate)",
        "en_name": "Salsalate",
        "role": "고온·촉매 과다 부반응 이량체 불순물",
        "process_note": "반응기 온도 상승(> 92℃)이나 산 촉매 과다 조건에서 살리실산 간 에스테르 축합으로 생성되는 대표 공정 불순물입니다.",
        "nist_file": None,
    },
    {
        "id": "aspirin_anhydride",
        "ko_name": "아스피린 무수물",
        "en_name": "Aspirin anhydride",
        "role": "아세트산무수물 과잉·고온 부반응 불순물",
        "process_note": "아세트산무수물 과잉(> 1.16 eq) 및 고온 조건에서 아스피린 카르복실기가 추가로 탈수 축합될 때 생성되는 불순물입니다.",
        "nist_file": None,
    },
]


def load_json(path: pathlib.Path) -> Any:
    raw_bytes = path.read_bytes()
    if raw_bytes.startswith((b"\xff\xfe", b"\xfe\xff")):
        text = raw_bytes.decode("utf-16")
    else:
        text = raw_bytes.decode("utf-8-sig")
    return json.loads(text)


def parse_sdf_first_conformer(sdf_path: pathlib.Path) -> dict[str, Any]:
    lines = sdf_path.read_text(encoding="utf-8-sig").splitlines()
    counts_line = lines[3]
    n_atoms = int(counts_line[0:3].strip())
    n_bonds = int(counts_line[3:6].strip())
    atoms = []
    for i in range(4, 4 + n_atoms):
        parts = lines[i].split()
        atoms.append({
            "idx": i - 4,
            "x": round(float(parts[0]), 4),
            "y": round(float(parts[1]), 4),
            "z": round(float(parts[2]), 4),
            "elem": parts[3],
        })
    bonds = []
    for i in range(4 + n_atoms, 4 + n_atoms + n_bonds):
        line = lines[i]
        a1 = int(line[0:3].strip()) - 1
        a2 = int(line[3:6].strip()) - 1
        order = int(line[6:9].strip())
        bonds.append([a1, a2, order])
    return {"atoms": atoms, "bonds": bonds}


def parse_pdb_5f19_active_site(cif_path: pathlib.Path) -> dict[str, Any]:
    cols: list[str] = []
    target_residues = {"120", "349", "381", "385", "530"}
    extracted: list[dict[str, Any]] = []
    for ln in cif_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        if ln.startswith("_atom_site."):
            cols.append(ln.strip().split(".", 1)[1])
        elif ln.startswith(("ATOM ", "HETATM ")) and cols:
            sp = ln.split()
            if len(sp) < len(cols):
                continue
            rec = dict(zip(cols, sp))
            if rec.get("auth_asym_id") != "A":
                continue
            aseq = rec.get("auth_seq_id")
            if aseq not in target_residues:
                continue
            atom_name = rec.get("auth_atom_id", "")
            # Keep heavy atoms (skip hydrogens if present)
            elem = rec.get("type_symbol", "C")
            if elem == "H":
                continue
            extracted.append({
                "seq": int(aseq),
                "comp": rec.get("auth_comp_id"),
                "atom": atom_name,
                "elem": elem,
                "x": float(rec["Cartn_x"]),
                "y": float(rec["Cartn_y"]),
                "z": float(rec["Cartn_z"]),
            })

    if not extracted:
        raise ValueError("Failed to extract active site atoms from 5F19 mmCIF")

    # Center coordinates on OAS530 acetyl carbonyl / OG centroid for smooth 3D canvas orbit
    oas_atoms = [a for a in extracted if a["seq"] == 530]
    cx = sum(a["x"] for a in oas_atoms) / len(oas_atoms)
    cy = sum(a["y"] for a in oas_atoms) / len(oas_atoms)
    cz = sum(a["z"] for a in oas_atoms) / len(oas_atoms)

    for a in extracted:
        a["rx"] = round(a["x"] - cx, 3)
        a["ry"] = round(a["y"] - cy, 3)
        a["rz"] = round(a["z"] - cz, 3)

    # Measure key distances in Angstrom
    def find_atom(seq: int, atom_name: str) -> dict[str, Any] | None:
        for a in extracted:
            if a["seq"] == seq and a["atom"] == atom_name:
                return a
        return None

    distances = []
    pairs = [
        ((530, "OG"), (530, "C1A"), "Ser530 Oγ — 아세틸 카보닐(C1A) 공유결합"),
        ((530, "C1A"), (385, "OH"), "아세틸 카보닐(C1A) — Tyr385 페놀 OH"),
        ((530, "OAC"), (385, "OH"), "아세틸 산소(OAC) — Tyr385 페놀 OH"),
        ((120, "NH1"), (349, "CG1"), "입구 Arg120 — 소수성 채널 Val349"),
    ]
    for (s1, n1), (s2, n2), desc in pairs:
        a1 = find_atom(s1, n1)
        a2 = find_atom(s2, n2)
        if a1 and a2:
            d = math.dist((a1["x"], a1["y"], a1["z"]), (a2["x"], a2["y"], a2["z"]))
            distances.append({"label": desc, "distance_angstrom": round(d, 2)})

    # Build simple covalent/residue-internal bonds (< 1.9 A within same residue)
    bonds = []
    for i in range(len(extracted)):
        for j in range(i + 1, len(extracted)):
            if extracted[i]["seq"] != extracted[j]["seq"]:
                continue
            d = math.dist(
                (extracted[i]["x"], extracted[i]["y"], extracted[i]["z"]),
                (extracted[j]["x"], extracted[j]["y"], extracted[j]["z"]),
            )
            if d <= 1.9:
                bonds.append([i, j])

    atoms_compact = [
        {
            "seq": a["seq"],
            "comp": a["comp"],
            "atom": a["atom"],
            "elem": a["elem"],
            "x": a["rx"],
            "y": a["ry"],
            "z": a["rz"],
        }
        for a in extracted
    ]
    return {"atoms": atoms_compact, "bonds": bonds, "distances": distances}


def build_compounds() -> list[dict[str, Any]]:
    rdkit_rows: dict[str, dict[str, str]] = {}
    with (RAW / "rdkit_descriptors.csv").open("r", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            rdkit_rows[row["compound_id"]] = row

    nomen_rows: dict[str, dict[str, Any]] = {}
    for item in load_json(RAW / "nomenclature.json"):
        nomen_rows[item["Compound_ID"]] = item

    out = []
    for meta in COMPOUND_META:
        cid_key = meta["id"]
        props_raw = load_json(RAW / f"pubchem_{cid_key}_props.json")["PropertyTable"]["Properties"][0]
        safety_txt = (RAW / f"pubchem_{cid_key}_safety.json").read_text(encoding="utf-8-sig")
        hcodes = sorted(set(re.findall(r"H[234]\d{2}[A-Za-z+]*(?=[: ])", safety_txt)))[:10]
        signal_word = "Danger" if '"Danger"' in safety_txt else ("Warning" if '"Warning"' in safety_txt else "None")

        nist_data = None
        if meta["nist_file"] and (RAW / meta["nist_file"]).exists():
            nd = load_json(RAW / meta["nist_file"])
            sp = nd.get("summary_properties", {})
            nist_data = {
                "cas": nd.get("cas"),
                "nist_id": nd.get("nist_id"),
                "t_fus_c": round(sp["T_fus_K"] - 273.15, 1) if "T_fus_K" in sp else None,
                "t_boil_c": round(sp["T_boil_K"] - 273.15, 1) if "T_boil_K" in sp else None,
                "df_h_solid_kj_mol": sp.get("dfH_solid_kJ_mol"),
                "df_h_liquid_kj_mol": sp.get("dfH_liquid_kJ_mol"),
                "dvap_h_kj_mol": sp.get("dvapH_kJ_mol"),
                "url": f"https://webbook.nist.gov/cgi/cbook.cgi?ID={nd.get('nist_id')}&Units=SI",
            }

        rd = rdkit_rows[cid_key]
        nom = nomen_rows[cid_key]
        svg_path = MOL_DIR / f"{cid_key}.svg"
        svg_text = svg_path.read_text(encoding="utf-8")

        out.append({
            "id": cid_key,
            "ko_name": meta["ko_name"],
            "en_name": meta["en_name"],
            "role": meta["role"],
            "process_note": meta["process_note"],
            "pubchem_cid": props_raw["CID"],
            "formula": props_raw["MolecularFormula"],
            "smiles": rd["smiles"],
            "exact_mass": float(props_raw["ExactMass"]),
            "mw": float(rd["MW"]),
            "clogp": float(rd["cLogP"]),
            "tpsa": float(rd["TPSA"]),
            "hbd": int(float(rd["HBD"])),
            "hba": int(float(rd["HBA"])),
            "rotb": int(float(rd["RotB"])),
            "fsp3": float(rd["Fsp3"]),
            "heavy_atoms": int(float(rd["HeavyAtoms"])),
            "rings": int(float(rd["Rings"])),
            "qed": float(rd["QED"]),
            "sa_score": float(rd["SA_Score"]),
            "ghs": {
                "signal_word": signal_word,
                "h_codes": hcodes,
            },
            "nist": nist_data,
            "svg_rel": f"./assets/molecules/{cid_key}.svg",
            "svg_inline": svg_text,
            "pubchem_url": f"https://pubchem.ncbi.nlm.nih.gov/compound/{props_raw['CID']}",
            "ring_sizes": nom.get("Ring_Sizes"),
        })
    return out


def build_ms_spectra() -> dict[str, Any]:
    adduct_asp = load_json(RAW / "adduct_aspirin.json")
    adduct_sal = load_json(RAW / "adduct_salicylic_acid.json")
    adduct_sals = load_json(RAW / "adduct_salsalate.json")

    mona_asp = load_json(RAW / "mona_aspirin.json")
    mona_sal = load_json(RAW / "mona_salicylic.json")
    spec_asp = load_json(RAW / "mona_spectrum_aspirin.json")
    spec_sal = load_json(RAW / "mona_spectrum_salicylic.json")
    nl_asp = load_json(RAW / "neutral_loss_aspirin.json")
    nl_sal = load_json(RAW / "neutral_loss_salicylic.json")

    def extract_top_peaks(spec_str: str, nl_json: dict[str, Any], max_peaks: int = 12) -> list[dict[str, Any]]:
        raw_peaks = []
        for tok in spec_str.split():
            if ":" in tok:
                m_s, i_s = tok.split(":", 1)
                raw_peaks.append((float(m_s), float(i_s)))
        max_i = max((p[1] for p in raw_peaks), default=1.0)
        ann_map = {round(x["mz"], 4): x["annotation"] for x in nl_json.get("explained_peaks", [])}
        # Keep top peaks + key explained peaks
        selected = sorted(raw_peaks, key=lambda x: x[1], reverse=True)[:max_peaks]
        selected.sort(key=lambda x: x[0])
        res = []
        for mz, inten in selected:
            rel = round((inten / max_i) * 100.0, 1)
            res.append({
                "mz": round(mz, 4),
                "rel_intensity": rel,
                "annotation": ann_map.get(round(mz, 4), ""),
            })
        return res

    asp_top_hit = mona_asp["hits"][0]
    sal_hit = next(h for h in mona_sal["hits"] if h["spectrum_id"] == "MSn026781")

    return {
        "aspirin": {
            "spectrum_id": asp_top_hit["spectrum_id"],
            "compound_name": asp_top_hit["compound_name"],
            "adduct": "[M-H]-",
            "theoretical_precursor_mz": round(adduct_asp["theoretical_precursor_mz"], 4),
            "library_precursor_mz": asp_top_hit["library_precursor_mz"],
            "instrument": asp_top_hit["instrument"],
            "cosine_score": round(asp_top_hit["cosine_score"], 4),
            "in_silico": asp_top_hit["in_silico"],
            "source_url": asp_top_hit["source_url"],
            "peaks": extract_top_peaks(spec_asp["spectrum"], nl_asp, 10),
            "precursor_losses": nl_asp.get("precursor_losses", []),
            "fragment_pair_losses": nl_asp.get("fragment_pair_losses", [])[:4],
        },
        "salicylic_acid": {
            "spectrum_id": sal_hit["spectrum_id"],
            "compound_name": "Salicylic acid",
            "adduct": "[M-H]-",
            "theoretical_precursor_mz": round(adduct_sal["theoretical_precursor_mz"], 4),
            "library_precursor_mz": sal_hit["library_precursor_mz"],
            "instrument": sal_hit["instrument"],
            "cosine_score": round(sal_hit["cosine_score"], 4),
            "in_silico": sal_hit["in_silico"],
            "source_url": sal_hit["source_url"],
            "peaks": extract_top_peaks(spec_sal["spectrum"], nl_sal, 10),
            "precursor_losses": nl_sal.get("precursor_losses", [])[:2],
            "fragment_pair_losses": nl_sal.get("fragment_pair_losses", [])[:4],
        },
        "salsalate": {
            "spectrum_id": None,
            "compound_name": "Salsalate (이량체 불순물)",
            "adduct": "[M-H]-",
            "theoretical_precursor_mz": round(adduct_sals["theoretical_precursor_mz"], 4),
            "in_silico": None,
            "note": "MoNA 음이온 라이브러리 조회에서 기준 코사인 일치 스펙트럼 미검출(no_matches). adduct-mass 정확 전구이온 257.0455 Da 기준으로 표시합니다.",
        },
    }


def build_openfda() -> dict[str, Any]:
    recalls_raw = load_json(RAW / "openfda_recalls.json").get("results", [])
    curated = []
    seen = set()
    for r in recalls_raw:
        rnum = r.get("recall_number")
        reason = r.get("reason_for_recall", "").strip()
        if not reason or reason.lower() in ("cgmp deviations",):
            continue
        if rnum in seen:
            continue
        seen.add(rnum)
        category = "packaging" if "blister" in reason.lower() or "foil" in reason.lower() else (
            "temperature" if "temperature" in reason.lower() else (
                "tablet" if "tablet" in reason.lower() or "capsule" in reason.lower() else "labeling"
            )
        )
        curated.append({
            "recall_number": rnum,
            "classification": r.get("classification"),
            "report_date": r.get("report_date"),
            "recalling_firm": r.get("recalling_firm"),
            "product_description": r.get("product_description", "")[:140],
            "reason_for_recall": reason,
            "category": category,
        })
        if len(curated) >= 5:
            break

    labels_raw = load_json(RAW / "openfda_label.json").get("results", [])
    storage_notes = []
    for lbl in labels_raw:
        sh = lbl.get("storage_and_handling")
        if sh:
            storage_notes.append(sh[0])

    return {
        "recalls": curated,
        "storage_guidance": storage_notes[:2],
    }


def build_structural_and_pharmacology() -> dict[str, Any]:
    pdb_meta = load_json(RAW / "pdb_metadata.json")["data"]["entries"]
    entries = []
    for e in pdb_meta:
        entries.append({
            "pdb_id": e["rcsb_id"],
            "title": e["struct"]["title"],
            "resolution": e["rcsb_entry_info"]["resolution_combined"][0],
            "method": e["rcsb_entry_info"]["experimental_method"],
            "doi": e["rcsb_primary_citation"]["pdbx_database_id_DOI"],
            "year": e["rcsb_primary_citation"]["year"],
            "url": f"https://www.rcsb.org/structure/{e['rcsb_id']}",
        })

    def summarize_ic50(filename: str) -> dict[str, Any]:
        acts = load_json(RAW / filename).get("activities", [])
        vals = sorted([float(a["normalized_value_nM"]) for a in acts if a.get("normalized_value_nM") is not None])
        notes = [a.get("activity_comment") or a.get("standard_text_value") for a in acts if a.get("activity_comment") or a.get("standard_text_value")]
        return {
            "count": len(acts),
            "min_nM": vals[0] if vals else None,
            "median_nM": vals[len(vals) // 2] if vals else None,
            "values_nM": vals[:6],
            "notes": notes[:2],
        }

    reactome = load_json(RAW / "reactome_analyze.json")
    pathways = []
    for pw in reactome.get("pathways", [])[:4]:
        pathways.append({
            "stId": pw["stId"],
            "name": pw["name"],
            "pValue": pw["entities"]["pValue"],
            "fdr": pw["entities"]["fdr"],
            "found_entities": pw["entities"]["found"],
            "total_entities": pw["entities"]["total"],
            "url": f"https://reactome.org/content/detail/{pw['stId']}",
        })

    return {
        "pdb_entries": entries,
        "cox2_5f19_active_site": parse_pdb_5f19_active_site(RAW / "pdb" / "pdb_00005f19.cif"),
        "aspirin_3d_conformer": parse_sdf_first_conformer(RAW / "aspirin_conformers.sdf"),
        "chembl": {
            "aspirin_id": "CHEMBL25",
            "salicylic_id": "CHEMBL424",
            "aspirin_cox1": summarize_ic50("chembl_aspirin_cox1.json"),
            "aspirin_cox2": summarize_ic50("chembl_aspirin_cox2.json"),
            "salicylic_cox1": summarize_ic50("chembl_salicylic_cox1.json"),
            "salicylic_cox2": summarize_ic50("chembl_salicylic_cox2.json"),
        },
        "reactome_pathways": pathways,
    }


def build_literature() -> list[dict[str, Any]]:
    curated_targets = [
        ("openalex_crystallization_title.json", "https://doi.org/10.1002/crat.201000634", "연속 결정화 및 입도 제어"),
        ("openalex_crystallization_title.json", "https://doi.org/10.1002/jps.20921", "결정화 및 고체상 물리화학적 특성"),
        ("openalex_hydrolysis_title.json", "https://doi.org/10.1039/tf9504600723", "아스피린 가수분해 속도론"),
        ("openalex_crystallization.json", "https://doi.org/10.1016/j.ajps.2014.12.006", "분쇄 입도 조절 및 용출 개선"),
        ("openalex_kinetics.json", "https://doi.org/10.66617/001c.1131", "API-부형제 상호작용 및 제형 안정성"),
    ]
    papers = []
    for fn, target_doi, topic in curated_targets:
        data = load_json(RAW / fn)
        for w in data.get("results", []):
            if w.get("doi") == target_doi:
                src = (w.get("primary_location") or {}).get("source") or {}
                papers.append({
                    "topic": topic,
                    "title": w.get("title"),
                    "year": w.get("publication_year"),
                    "journal": src.get("display_name"),
                    "cited_by_count": w.get("cited_by_count"),
                    "doi_url": target_doi,
                })
                break

    pdb_meta = load_json(RAW / "pdb_metadata.json")["data"]["entries"]
    for e in pdb_meta:
        if e["rcsb_id"] == "5F19":
            cit = e["rcsb_primary_citation"]
            papers.append({
                "topic": "아스피린-COX2 아세틸화 결정 구조 (PDB 5F19)",
                "title": cit["title"],
                "year": cit["year"],
                "journal": "Biochemistry (ACS)",
                "cited_by_count": None,
                "doi_url": f"https://doi.org/{cit['pdbx_database_id_DOI']}",
            })
            break
    return papers


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    pes_rows = []
    with (RAW / "aspirin_pes" / "pes_acetoxy.csv").open("r", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            pes_rows.append({
                "angle_deg": float(row["angle_deg"]),
                "delta_e_kcal_mol": round(float(row["delta_e_kcal_mol"]), 3),
            })

    atom_acet = load_json(RAW / "atom_conservation_acetylation.json")
    atom_hydr = load_json(RAW / "atom_conservation_hydrolysis.json")
    nmr = load_json(RAW / "aspirin_nmr.txt")

    pack = {
        "meta": {
            "version": "2.0.0",
            "generated_at": "2026-12-06T16:05:00+09:00",
            "generator": "scripts/fetch_science_pack.py",
            "baseline_commit": "f1d353e",
        },
        "compounds": build_compounds(),
        "reaction_verification": {
            "acetylation": {
                "status": atom_acet["status"],
                "precursor_formula": atom_acet["precursor_formula"],
                "product_formula": atom_acet["product_formula"],
                "atom_economy_pct": round(180.159 / (138.122 + 102.089) * 100.0, 2),
            },
            "hydrolysis": {
                "status": atom_hydr["status"],
                "precursor_formula": atom_hydr["precursor_formula"],
                "product_formula": atom_hydr["product_formula"],
            },
            "aspirin_nmr_classes": nmr["achiral_classes_by_element"],
            "pes_acetoxy_scan": pes_rows,
            "pes_barrier_kcal_mol": max(r["delta_e_kcal_mol"] for r in pes_rows),
        },
        "mass_spectrometry": build_ms_spectra(),
        "openfda": build_openfda(),
        "structural_biology": build_structural_and_pharmacology(),
        "literature": build_literature(),
    }

    json_path = DATA_DIR / "science-pack.json"
    js_path = DATA_DIR / "science-pack.js"
    json_text = json.dumps(pack, ensure_ascii=False, indent=2, allow_nan=False)
    json_path.write_text(json_text + "\n", encoding="utf-8")
    js_path.write_text(
        "// Auto-generated by scripts/fetch_science_pack.py. Do not edit manually.\n"
        f"window.ASPIRIN_SCIENCE_PACK = {json_text};\n",
        encoding="utf-8",
    )
    print(f"Generated {json_path} ({len(json_text)} bytes) and {js_path}")


if __name__ == "__main__":
    main()
