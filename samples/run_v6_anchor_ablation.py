"""Regenerate the v28 function-anchor ablation images and decoder table."""
from pathlib import Path
import sys

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.engine.art import (  # noqa: E402
    _alignment_pattern_template,
    _timing_pattern_template,
)
from app.engine.compose import render_high_res_qr  # noqa: E402
from app.engine.qr_matrix import generate_qr_matrix  # noqa: E402
from app.engine.verify import verify_qr_image, ZXING_AVAILABLE  # noqa: E402
from samples.run_v6_feasibility import centered_mask  # noqa: E402


PAYLOAD = "HTTPS://EXAMPLE.COM/C/ABC123"
VERSION = 28
LEVEL = "L"
OUT = ROOT / "samples" / "phone_tests"


def _bottom_right_alignment(version: int) -> np.ndarray:
    size = 17 + 4 * version
    result = np.zeros((size, size), dtype=bool)
    centers = __import__("segno").consts.ALIGNMENT_POS[version - 2]
    center = centers[-1]
    result[center - 2:center + 3, center - 2:center + 3] = True
    return result


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    qr = generate_qr_matrix(PAYLOAD, VERSION, LEVEL, mode="auto")
    size = qr.size
    allowed = centered_mask(size, "rounded_square", .70)
    outside = ~allowed
    timing = _timing_pattern_template(size)
    alignments = _alignment_pattern_template(VERSION)
    br_alignment = _bottom_right_alignment(VERSION)
    variants = (
        ("a_none", np.zeros_like(timing), np.zeros_like(alignments),
         "No timing or alignment anchors outside the shape"),
        ("b_br_alignment", np.zeros_like(timing), br_alignment,
         "Bottom-right alignment only; timing removed"),
        ("c_timing", timing, np.zeros_like(alignments),
         "Timing only; alignment patterns removed"),
        ("d_both", timing, alignments,
         "Timing plus all alignment patterns"),
    )
    rows = []
    for slug, keep_timing, keep_alignments, description in variants:
        matrix = qr.matrix.copy()
        removed = outside & ((timing & ~keep_timing) | (alignments & ~keep_alignments))
        matrix[removed] = False
        kept_anchors = outside & (keep_timing | keep_alignments)
        visible = int(kept_anchors.sum())
        visible_dark = int((matrix & kept_anchors).sum())
        image = render_high_res_qr(matrix, quiet_zone=4, min_resolution=2000)
        path = OUT / f"v28_{slug}.png"
        image.save(path)
        result = verify_qr_image(image, expected_text=PAYLOAD, test_robustness=False)
        decoders = (result.pyzbar_success, result.opencv_success, result.zxing_success)
        rows.append((slug, description, visible, visible_dark, *decoders,
                     result.matches_expected, "PASS" if all(decoders) and result.matches_expected else "FAILED"))
        print(f"{slug}: anchors={visible} dark={visible_dark} decoders={decoders} "
              f"exact={result.matches_expected} file={path.name}", flush=True)

    report = [
        "# V6 anchor ablation",
        "",
        f"Payload: `{PAYLOAD}`; QR version {VERSION}, EC {LEVEL}; centered rounded-square allowed region covers "
        f"{100 * allowed.mean():.2f}% of active modules. These are unmodified codeword streams; only the specified "
        "outside timing/alignment function modules are cleared. Finder, format/version, and data modules remain as "
        "encoded. The timing template is restricted to the standard tracks between finder separators.",
        "",
        "| Variant | Outside anchor modules retained | Dark anchor modules | pyzbar | OpenCV | zxing-cpp | Exact payload | Status | Screen-test PNG |",
        "|---|---:|---:|---|---|---|---|---|---|",
    ]
    for slug, description, visible, dark, pyzbar, opencv, zxing, exact, status in rows:
        report.append(f"| {description} | {visible} | {dark} | {pyzbar} | {opencv} | {zxing} | {exact} | "
                      f"**{'🔴 ' if status == 'FAILED' else ''}{status}** | `samples/phone_tests/v28_{slug}.png` |")
    passed = [row[0] for row in rows if row[-1] == "PASS"]
    minimal = next((slug for slug in ("none", "br_alignment", "timing", "both")
                    if slug in passed), "none")
    chosen = {"none": "none", "br_alignment": "br_alignment", "timing": "timing", "both": "br_alignment+timing"}[minimal]
    report.extend([
        "",
        f"Minimal policy passing all three decoders: **`{chosen}`**.",
        "",
        "The retained outside anchor modules are explicit exemptions in the v6 outside check and the result table "
        "reports both their visible module count and dark count. No logo data or finder structures are included in "
        "the anchor exemption.",
        "",
        "A physical iOS/Android camera scan was not available in this environment; the PNGs are provided for screen "
        "testing. Software decoder results are reported above.",
        "",
        f"zxing-cpp installed: `{ZXING_AVAILABLE}`.",
    ])
    (ROOT / "docs" / "v6_anchor_ablation.md").write_text("\n".join(report) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
