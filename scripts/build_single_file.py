"""Build standalone single-file offline HTML from index.html, styles.css, science-pack.js, and script.js."""

from __future__ import annotations

import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT_FILE = ROOT / "아스피린-공정-시뮬레이터-단일파일.html"


def build() -> pathlib.Path:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "styles.css").read_text(encoding="utf-8")
    pack_js = (ROOT / "data" / "science-pack.js").read_text(encoding="utf-8")
    app_js = (ROOT / "script.js").read_text(encoding="utf-8")

    # Inline stylesheet
    css_tag = '<link rel="stylesheet" href="./styles.css" />'
    if css_tag not in html:
        raise RuntimeError(f"Expected tag not found: {css_tag}")
    html = html.replace(css_tag, f"<style>\n{css}\n</style>", 1)

    # Inline 3Dmol vendor runtime & COX-2 5F19 ribbon PDB data
    for rel_path in ("./vendor/3Dmol-min.js", "./data/cox2-5f19-ribbon.js", "./data/science-pack.js", "./script.js"):
        tag = f'<script src="{rel_path}"></script>'
        src_path = ROOT / rel_path.lstrip("./")
        if tag not in html:
            raise RuntimeError(f"Expected tag not found: {tag}")
        content = src_path.read_text(encoding="utf-8")
        html = html.replace(tag, f"<script>\n{content}\n</script>", 1)

    # Embed process-flow.svg inline if referenced
    svg_img = '<img src="./process-flow.svg" alt="아스피린 대량생산 전체 공정 정적 도해" />'
    if svg_img in html and (ROOT / "process-flow.svg").exists():
        pfd_svg = (ROOT / "process-flow.svg").read_text(encoding="utf-8")
        html = html.replace(svg_img, pfd_svg, 1)

    OUT_FILE.write_text(html, encoding="utf-8")
    print(f"Built single-file HTML: {OUT_FILE} ({OUT_FILE.stat().st_size} bytes)")
    return OUT_FILE


if __name__ == "__main__":
    build()
