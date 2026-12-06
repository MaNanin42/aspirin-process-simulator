"""Build local offline 3Dmol.js runtime and human COX-2 (PDB 5F19) ribbon PDB data."""

from __future__ import annotations

import argparse
import html as html_lib
import json
import os
import pathlib
import re
import shlex
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

ACTIVE_SITE_RESI = {120, 349, 352, 381, 385, 387, 522, 523, 526, 527, 530, 531}
BACKBONE_ATOMS = {"N", "CA", "C", "O"}


def parse_cif_loops(cif_text: str) -> dict[str, tuple[list[str], list[list[str]]]]:
    """Parse needed mmCIF loops by header prefix."""
    targets = ("_struct_conf.", "_struct_sheet_range.", "_atom_site.")
    lines = cif_text.splitlines()
    results: dict[str, tuple[list[str], list[list[str]]]] = {}
    i = 0
    n = len(lines)
    while i < n:
        if lines[i].strip() == "loop_":
            j = i + 1
            headers: list[str] = []
            while j < n and lines[j].lstrip().startswith("_"):
                headers.append(lines[j].strip())
                j += 1
            matched = next((t for t in targets if headers and headers[0].startswith(t)), None)
            rows: list[list[str]] = []
            while j < n:
                s = lines[j].strip()
                if not s or s == "#" or s == "loop_" or s.startswith("_") or s.startswith("data_"):
                    break
                if matched:
                    if s.startswith(";"):
                        j += 1
                        continue
                    try:
                        tokens = shlex.split(s)
                    except ValueError:
                        tokens = s.split()
                    if len(tokens) == len(headers):
                        rows.append(tokens)
                j += 1
            if matched:
                results[matched] = (headers, rows)
            i = j
        else:
            i += 1
    return results


def format_pdb_atom_name(atom: str, elem: str) -> str:
    if len(atom) >= 4:
        return atom[:4]
    if len(elem) == 2:
        return f"{atom:<4s}"
    return f" {atom:<3s}"


def extract_vendor_and_license(ref_html: pathlib.Path) -> None:
    if not ref_html.exists():
        raise FileNotFoundError(f"Reference HTML not found: {ref_html}")
    raw_html = ref_html.read_text(encoding="utf-8")

    js_match = re.search(
        r"<script>(/\*! For license information please see 3Dmol-min\.js\.LICENSE\.txt \*/[\s\S]*?)</script>",
        raw_html,
    )
    if not js_match:
        raise RuntimeError("Could not locate 3Dmol-min.js block in reference HTML")

    vendor_dir = ROOT / "vendor"
    vendor_dir.mkdir(parents=True, exist_ok=True)
    vendor_js = vendor_dir / "3Dmol-min.js"
    vendor_js.write_text(js_match.group(1).strip() + "\n", encoding="utf-8")
    print(f"Wrote {vendor_js} ({vendor_js.stat().st_size} bytes)")

    lic_match = re.search(
        r"<pre class=\"license\">([\s\S]*?3Dmol\.js incorporates code[\s\S]*?)</pre>",
        raw_html,
    )
    if lic_match:
        lic_dir = ROOT / ".licenses"
        lic_dir.mkdir(parents=True, exist_ok=True)
        lic_file = lic_dir / "3Dmol-min.js.LICENSE.txt"
        lic_file.write_text(html_lib.unescape(lic_match.group(1)).strip() + "\n", encoding="utf-8")
        print(f"Wrote {lic_file} ({lic_file.stat().st_size} bytes)")


def build_cox2_5f19_pdb(cif_path: pathlib.Path) -> None:
    if not cif_path.exists():
        raise FileNotFoundError(f"PDB 5F19 mmCIF not found: {cif_path}")
    cif_text = cif_path.read_text(encoding="utf-8")
    loops = parse_cif_loops(cif_text)

    pdb_lines: list[str] = [
        "HEADER    PROSTAGLANDIN G/H SYNTHASE 2 (HUMAN COX-2)    04-JAN-16   5F19",
        "TITLE     HUMAN CYCLOOXYGENASE-2 INHIBITED BY ASPIRIN (SER530->OAS530)",
    ]

    # 1. HELIX records (Chain A)
    if "_struct_conf." in loops:
        h_cols, h_rows = loops["_struct_conf."]
        idx = {name: h_cols.index(name) for name in h_cols}
        serial = 1
        for row in h_rows:
            if row[idx["_struct_conf.beg_auth_asym_id"]] != "A":
                continue
            conf_type = row[idx["_struct_conf.conf_type_id"]]
            if not conf_type.startswith("HELX"):
                continue
            beg_res = row[idx["_struct_conf.beg_auth_comp_id"]]
            beg_seq = int(row[idx["_struct_conf.beg_auth_seq_id"]])
            end_res = row[idx["_struct_conf.end_auth_comp_id"]]
            end_seq = int(row[idx["_struct_conf.end_auth_seq_id"]])
            length = max(1, end_seq - beg_seq + 1)
            helix_cls = row[idx["_struct_conf.pdbx_PDB_helix_class"]]
            cls_num = int(helix_cls) if helix_cls.isdigit() else 1
            pdb_lines.append(
                f"HELIX  {serial:3d} {serial:3d} {beg_res:>3s} A {beg_seq:4d}  "
                f"{end_res:>3s} A {end_seq:4d} {cls_num:2d}{' ':31s}{length:5d}"
            )
            serial += 1

    # 2. SHEET records (Chain A)
    if "_struct_sheet_range." in loops:
        s_cols, s_rows = loops["_struct_sheet_range."]
        idx = {name: s_cols.index(name) for name in s_cols}
        sheet_counts: dict[str, int] = {}
        chain_rows = [r for r in s_rows if r[idx["_struct_sheet_range.beg_auth_asym_id"]] == "A"]
        for r in chain_rows:
            sid = r[idx["_struct_sheet_range.sheet_id"]][:3]
            sheet_counts[sid] = sheet_counts.get(sid, 0) + 1
        strand_idx: dict[str, int] = {}
        for r in chain_rows:
            sid = r[idx["_struct_sheet_range.sheet_id"]][:3]
            strand_idx[sid] = strand_idx.get(sid, 0) + 1
            st_no = strand_idx[sid]
            total = sheet_counts[sid]
            beg_res = r[idx["_struct_sheet_range.beg_auth_comp_id"]]
            beg_seq = int(r[idx["_struct_sheet_range.beg_auth_seq_id"]])
            end_res = r[idx["_struct_sheet_range.end_auth_comp_id"]]
            end_seq = int(r[idx["_struct_sheet_range.end_auth_seq_id"]])
            pdb_lines.append(
                f"SHEET  {st_no:3d} {sid:>3s}{total:2d} {beg_res:>3s} A{beg_seq:4d}  "
                f"{end_res:>3s} A{end_seq:4d}  0"
            )

    # 3. ATOM records (Chain A backbone + active site sidechains, keeping OAS 530 in polymer)
    a_cols, a_rows = loops["_atom_site."]
    a_idx = {name: a_cols.index(name) for name in a_cols}
    serial = 1
    oas_serials: dict[str, int] = {}
    prev_c_serial: int | None = None
    oas_n_serial: int | None = None
    oas_c_serial: int | None = None
    next_n_serial: int | None = None

    for row in a_rows:
        if row[a_idx["_atom_site.auth_asym_id"]] != "A":
            continue
        alt = row[a_idx["_atom_site.label_alt_id"]]
        if alt not in (".", "A"):
            continue
        seq_str = row[a_idx["_atom_site.auth_seq_id"]]
        if not seq_str.lstrip("-").isdigit():
            continue
        seq_id = int(seq_str)
        comp = row[a_idx["_atom_site.auth_comp_id"]]
        group_pdb = row[a_idx["_atom_site.group_PDB"]]
        if group_pdb == "HETATM" and not (comp == "OAS" and seq_id == 530):
            continue

        atom = row[a_idx["_atom_site.auth_atom_id"]]
        elem = row[a_idx["_atom_site.type_symbol"]]
        if elem == "H":
            continue
        if atom not in BACKBONE_ATOMS and seq_id not in ACTIVE_SITE_RESI:
            continue

        x = float(row[a_idx["_atom_site.Cartn_x"]])
        y = float(row[a_idx["_atom_site.Cartn_y"]])
        z = float(row[a_idx["_atom_site.Cartn_z"]])
        bfac = float(row[a_idx["_atom_site.B_iso_or_equiv"]])
        atom_fmt = format_pdb_atom_name(atom, elem)

        pdb_lines.append(
            f"ATOM  {serial:5d} {atom_fmt} {comp:>3s} A{seq_id:4d}    "
            f"{x:8.3f}{y:8.3f}{z:8.3f}  1.00{bfac:6.2f}          {elem:>2s}  "
        )

        if seq_id == 529 and atom == "C":
            prev_c_serial = serial
        elif seq_id == 530:
            oas_serials[atom] = serial
            if atom == "N":
                oas_n_serial = serial
            elif atom == "C":
                oas_c_serial = serial
        elif seq_id == 531 and atom == "N":
            next_n_serial = serial

        serial += 1

    pdb_lines.append("TER")

    # Explicit CONECT bonds for OAS 530 acetylated sidechain and peptide joins
    oas_bonds = [
        ("N", "CA"),
        ("CA", "C"),
        ("C", "O"),
        ("CA", "CB"),
        ("CB", "OG"),
        ("OG", "C1A"),
        ("C1A", "OAC"),
        ("C1A", "C2A"),
    ]
    for a1, a2 in oas_bonds:
        if a1 in oas_serials and a2 in oas_serials:
            s1, s2 = oas_serials[a1], oas_serials[a2]
            pdb_lines.append(f"CONECT{s1:5d}{s2:5d}")
    if prev_c_serial and oas_n_serial:
        pdb_lines.append(f"CONECT{prev_c_serial:5d}{oas_n_serial:5d}")
    if oas_c_serial and next_n_serial:
        pdb_lines.append(f"CONECT{oas_c_serial:5d}{next_n_serial:5d}")
    pdb_lines.append("END")

    pdb_text = "\n".join(pdb_lines) + "\n"
    out_js = ROOT / "data" / "cox2-5f19-ribbon.js"
    out_js.write_text(
        "// Human COX-2 (PDB 5F19, Chain A) backbone + active-site sidechains for offline 3Dmol ribbon rendering\n"
        f"window.ASPIRIN_COX2_5F19_PDB = {json.dumps(pdb_text)};\n",
        encoding="utf-8",
    )
    print(f"Wrote {out_js} ({out_js.stat().st_size} bytes, {serial - 1} atoms)")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Build local offline 3Dmol.js runtime and human COX-2 (PDB 5F19) ribbon PDB data."
    )
    parser.add_argument(
        "--ref-html",
        default=os.environ.get("COX2_REF_HTML"),
        help="Path to reference HTML containing 3Dmol-min.js (or set COX2_REF_HTML env var).",
    )
    parser.add_argument(
        "--cif",
        default=os.environ.get("PDB_5F19_CIF"),
        help="Path to PDB 5F19 mmCIF file (or set PDB_5F19_CIF env var).",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    if not args.ref_html and not args.cif:
        print(
            "Error: Provide at least one of --ref-html (or COX2_REF_HTML) or --cif (or PDB_5F19_CIF).",
            file=sys.stderr,
        )
        sys.exit(2)
    if args.ref_html:
        extract_vendor_and_license(pathlib.Path(args.ref_html))
    if args.cif:
        build_cox2_5f19_pdb(pathlib.Path(args.cif))
