#!/usr/bin/env python3
"""Render LinkedIn 1080x1350 cards/carousels from a JSON manifest.

Usage:
  python3 scripts/local/content-studio/render-linkedin-cards.py [manifest.json]

Requires: rsvg-convert (librsvg) and magick (ImageMagick) on PATH.
Outputs PNG per slide; carousels also get a combined PDF (slides order).
"""
from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[3]
DEFAULT_MANIFEST = ROOT / "scripts/local/content-studio/data/linkedin-media.json"

W, H = 1080, 1350
MARGIN = 84
CONTENT_W = W - 2 * MARGIN
BG = "#09090b"
WHITE = "#ffffff"
GRAY = "#a1a1aa"
DIM = "#71717a"
FAINT = "#52525b"
EMERALD = "#10b981"
RULE = "#27272a"
FONT_HEAD = "Avenir Next, Helvetica Neue, Helvetica, Arial, sans-serif"
FONT_BODY = "Helvetica Neue, Avenir Next, Helvetica, Arial, sans-serif"


def text_width(text: str, size: float, factor: float = 0.57) -> float:
    return len(text) * factor * size


def wrap_text(text: str, size: float, max_width: float, factor: float = 0.52) -> list[str]:
    lines: list[str] = []
    for paragraph in str(text).split("\n"):
        paragraph = paragraph.strip()
        if not paragraph:
            lines.append("")
            continue
        words = paragraph.split()
        current = ""
        for word in words:
            candidate = word if not current else f"{current} {word}"
            if text_width(candidate, size, factor) <= max_width or not current:
                current = candidate
            else:
                lines.append(current)
                current = word
        if current:
            lines.append(current)
    return lines


def fit_headline(lines: list[str], max_width: float = CONTENT_W, base: int = 100, min_size: int = 54) -> int:
    size = base
    while size >= min_size:
        if all(text_width(line, size, 0.56) <= max_width for line in lines):
            return size
        size -= 2
    return min_size


def network_svg(seed: str) -> str:
    """Deterministic geometric connection motif, kept away from the main text block."""
    digest = hashlib.sha256(seed.encode()).digest()
    points = []
    for i in range(9):
        a = digest[(i * 2) % len(digest)]
        b = digest[(i * 2 + 1) % len(digest)]
        x = 610 + (a % 380)
        y = 760 + (b % 360)
        points.append((x, y))
    edges = [(0, 1), (1, 2), (2, 3), (1, 4), (4, 5), (5, 6), (3, 7), (7, 8), (4, 8), (0, 8)]
    parts = ['<g opacity="0.9">']
    for i, j in edges:
        x1, y1 = points[i]
        x2, y2 = points[j]
        parts.append(
            f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{EMERALD}" '
            f'stroke-width="1.6" opacity="0.22"/>'
        )
    for idx, (x, y) in enumerate(points):
        r = 5 if idx % 3 else 7
        color = EMERALD if idx % 2 == 0 else "#e4e4e7"
        parts.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}" opacity="0.42"/>')
    parts.append("</g>")
    return "\n".join(parts)


def card_svg(
    *,
    seed: str,
    account: str,
    eyebrow: str,
    headline: str | list[str],
    subline: str = "",
    footer: str = "",
    footer2: str = "",
    label: str = "",
    show_swipe: bool = False,
) -> str:
    brand = "MARCO DEL TORO" if account == "founder" else "PANDORA'S"

    if isinstance(headline, list):
        head_lines = [str(x) for x in headline]
    else:
        if headline and str(headline)[0].islower():
            headline = str(headline)[0].upper() + str(headline)[1:]
        # Wrap DB titles at a base size first, then fit.
        probe_size = 92
        max_chars = max(12, int(CONTENT_W / (0.56 * probe_size)))
        raw_words = str(headline).split()
        head_lines = []
        cur = ""
        for word in raw_words:
            cand = word if not cur else f"{cur} {word}"
            if len(cand) <= max_chars or not cur:
                cur = cand
            else:
                head_lines.append(cur)
                cur = word
        if cur:
            head_lines.append(cur)
        # Prefer balanced short lines (2-3 lines) when possible.
        if len(head_lines) > 3:
            half = len(raw_words) // 2
            head_lines = [" ".join(raw_words[:half]), " ".join(raw_words[half:])]

    size = fit_headline(head_lines)
    line_h = size * 1.12
    start_y = 380 if len(head_lines) <= 2 else 360
    # Shift up slightly when many lines so the subline keeps room.
    if len(head_lines) >= 4:
        start_y = 330

    head_svg = []
    y = start_y
    for line in head_lines:
        head_svg.append(
            f'<text x="{MARGIN}" y="{y:.0f}" font-family="{FONT_HEAD}" font-size="{size}" '
            f'font-weight="700" fill="{WHITE}">{escape(line)}</text>'
        )
        y += line_h
    last_baseline = y - line_h

    sub_svg = []
    sub_size = 37
    sub_y = last_baseline + 92
    if subline:
        sub_lines = wrap_text(subline, sub_size, CONTENT_W - 10, 0.51)
        # Keep the subline from colliding with the footer motif area.
        max_sub_lines = 5
        if len(sub_lines) > max_sub_lines:
            sub_lines = sub_lines[:max_sub_lines]
        for i, line in enumerate(sub_lines):
            if not line:
                continue
            sub_svg.append(
                f'<text x="{MARGIN}" y="{sub_y + i * 52:.0f}" font-family="{FONT_BODY}" '
                f'font-size="{sub_size}" font-weight="400" fill="{GRAY}">{escape(line)}</text>'
            )

    accent_y = last_baseline + 36
    swipe = ""
    if show_swipe:
        swipe = (
            f'<text x="{W - MARGIN}" y="1136" text-anchor="end" font-family="{FONT_BODY}" '
            f'font-size="20" font-weight="600" letter-spacing="3" fill="{EMERALD}">DESLIZA →</text>'
        )

    footer_svg = ""
    if footer:
        footer_svg += (
            f'<text x="{MARGIN}" y="1232" font-family="{FONT_BODY}" font-size="20" '
            f'font-weight="600" letter-spacing="2.4" fill="{DIM}">{escape(footer)}</text>'
        )
    if footer2:
        footer_svg += (
            f'<text x="{MARGIN}" y="1268" font-family="{FONT_BODY}" font-size="17" '
            f'font-weight="500" letter-spacing="2.0" fill="{FAINT}">{escape(footer2)}</text>'
        )

    top_label = label or ""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <defs>
    <radialGradient id="glow" cx="78%" cy="18%" r="55%">
      <stop offset="0%" stop-color="{EMERALD}" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="{EMERALD}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid" width="90" height="90" patternUnits="userSpaceOnUse">
      <path d="M 90 0 L 0 0 0 90" fill="none" stroke="{WHITE}" stroke-opacity="0.028" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="{W}" height="{H}" fill="{BG}"/>
  <rect width="{W}" height="{H}" fill="url(#grid)"/>
  <rect width="{W}" height="{H}" fill="url(#glow)"/>
  {network_svg(seed)}
  <rect x="{MARGIN}" y="82" width="14" height="14" fill="{EMERALD}"/>
  <text x="{MARGIN + 30}" y="97" font-family="{FONT_BODY}" font-size="21" font-weight="700"
        letter-spacing="4.2" fill="{WHITE}">{escape(brand)}</text>
  <text x="{W - MARGIN}" y="97" text-anchor="end" font-family="{FONT_BODY}" font-size="19"
        font-weight="500" letter-spacing="2.6" fill="{DIM}">{escape(top_label)}</text>
  <line x1="{MARGIN}" y1="140" x2="{W - MARGIN}" y2="140" stroke="{RULE}" stroke-width="1"/>
  <text x="{MARGIN}" y="246" font-family="{FONT_BODY}" font-size="22" font-weight="700"
        letter-spacing="4.4" fill="{EMERALD}">{escape(eyebrow.upper())}</text>
  {''.join(head_svg)}
  <rect x="{MARGIN}" y="{accent_y:.0f}" width="92" height="6" fill="{EMERALD}"/>
  {''.join(sub_svg)}
  {swipe}
  <line x1="{MARGIN}" y1="1178" x2="{W - MARGIN}" y2="1178" stroke="{RULE}" stroke-width="1"/>
  {footer_svg}
</svg>
'''


def render_png(svg: str, svg_path: Path, png_path: Path) -> None:
    svg_path.parent.mkdir(parents=True, exist_ok=True)
    png_path.parent.mkdir(parents=True, exist_ok=True)
    svg_path.write_text(svg, encoding="utf-8")
    subprocess.run(
        ["rsvg-convert", "-w", str(W), "-h", str(H), str(svg_path), "-o", str(png_path)],
        check=True,
    )


def main() -> int:
    manifest_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_MANIFEST
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    rendered = []
    for piece in manifest["pieces"]:
        out_dir = ROOT / piece["out_dir"]
        src_dir = out_dir / "src"
        base = piece["basename"]
        pid = piece["id"]
        account = piece.get("account", "page")
        footer = piece.get("footer", "")
        footer2 = piece.get("footer2", "")
        pngs: list[Path] = []

        if piece["kind"] == "static":
            label = f"{pid} · LINKEDIN"
            svg = card_svg(
                seed=f"{pid}:{base}",
                account=account,
                eyebrow=piece.get("eyebrow", ""),
                headline=piece.get("headline", ""),
                subline=piece.get("subline", ""),
                footer=footer,
                footer2=footer2,
                label=label,
            )
            svg_path = src_dir / f"{base}.svg"
            png_path = out_dir / f"{base}.png"
            render_png(svg, svg_path, png_path)
            pngs.append(png_path)
            rendered.append(str(png_path.relative_to(ROOT)))
        elif piece["kind"] == "carousel":
            slides = piece.get("slides", [])
            total = len(slides) + 1
            # Cover
            cover_label = f"{pid} · 01/{total:02d}"
            svg = card_svg(
                seed=f"{pid}:cover",
                account=account,
                eyebrow=piece.get("eyebrow", ""),
                headline=piece.get("headline", ""),
                subline=piece.get("subline", ""),
                footer=footer,
                footer2=footer2,
                label=cover_label,
                show_swipe=True,
            )
            svg_path = src_dir / f"{base}_01.svg"
            png_path = out_dir / f"{base}_01.png"
            render_png(svg, svg_path, png_path)
            pngs.append(png_path)
            for idx, slide in enumerate(slides, start=2):
                label = f"{pid} · {idx:02d}/{total:02d}"
                svg = card_svg(
                    seed=f"{pid}:slide:{idx}",
                    account=account,
                    eyebrow=slide.get("eyebrow", ""),
                    headline=slide.get("headline", ""),
                    subline=slide.get("subline", ""),
                    footer=footer,
                    footer2=footer2,
                    label=label,
                    show_swipe=idx < total,
                )
                svg_path = src_dir / f"{base}_{idx:02d}.svg"
                png_path = out_dir / f"{base}_{idx:02d}.png"
                render_png(svg, svg_path, png_path)
                pngs.append(png_path)
            pdf_name = piece.get("pdf")
            if pdf_name:
                pdf_path = out_dir / pdf_name
                subprocess.run(
                    ["magick", *[str(p) for p in pngs], str(pdf_path)],
                    check=True,
                )
                rendered.append(str(pdf_path.relative_to(ROOT)))
            for p in pngs:
                rendered.append(str(p.relative_to(ROOT)))
        else:
            raise ValueError(f"Unknown kind: {piece['kind']}")

    print(f"rendered {len(rendered)} files")
    for r in rendered:
        print(r)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
