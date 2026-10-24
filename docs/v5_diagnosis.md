# V5 diagnosis: v4 art candidates

This file is the requested pre-change diagnosis for the v5 direction. Measurements use the five committed sample logos, `process_logo_mask(crop_margin=0.08, thicken_pixels=1)`, grid coverage threshold 0.42, and the current v12/L v4 renders. The exact payload is `https://example.com/c/abc123`. The finder policy in the measured renders is `keep_outside`; finder exceptions are excluded from the outside-clean count. The v12 candidates are diagnostics, not accepted QR outputs.

## Version 12 L: free bits and outside constraints

The byte-mode payload fixes 256 bits; the first free bit is byte-aligned at bit 256. Version 12 L has 2,960 data bits and 4 RS blocks. Free bits belong to each block's raw data region. Constraints count unreserved QR data modules outside the logo, assigned to their interleaved RS codeword block. These are equations, so their counts are not ranks or a proof of inconsistency by themselves.

| Logo | White area | RS block | Free data bits | Outside constraints | Free minus constraints |
|---|---:|---:|---:|---:|---:|
| Lotus | 25.4% | 0 | 480 | 663 | -183 |
|  |  | 1 | 736 | 692 | +44 |
|  |  | 2 | 744 | 667 | +77 |
|  |  | 3 | 744 | 661 | +83 |
| Leaf | 49.2% | 0 | 480 | 457 | +23 |
|  |  | 1 | 736 | 429 | +307 |
|  |  | 2 | 744 | 420 | +324 |
|  |  | 3 | 744 | 437 | +307 |
| Z | 51.3% | 0 | 480 | 452 | +28 |
|  |  | 1 | 736 | 378 | +358 |
|  |  | 2 | 744 | 463 | +281 |
|  |  | 3 | 744 | 502 | +242 |
| N | 38.7% | 0 | 480 | 534 | -54 |
|  |  | 1 | 736 | 516 | +220 |
|  |  | 2 | 744 | 530 | +214 |
|  |  | 3 | 744 | 558 | +186 |
| H | 37.5% | 0 | 480 | 571 | -91 |
|  |  | 1 | 736 | 543 | +193 |
|  |  | 2 | 744 | 527 | +217 |
|  |  | 3 | 744 | 553 | +191 |

The actual v12 solver results show the practical shortfall. In every v4 sample, the conflict set maps to more than the safe budget in RS block 0: lotus 29 words, leaf 19, Z 22, N 22, and H 20, versus an 8-word budget. The render erases 103, 65, 70, 65, and 63 individual modules respectively. These edits break codewords, and none of the five candidates decodes. Increasing the version adds free bits, but does not automatically cure the rank/geometry imbalance; the exploratory lotus sweep still exceeded block 0's safe budget through v27.

## Why density is uneven

QR places interleaved codeword bits in alternating two-column vertical sweeps, starting at the right edge and moving left. Data codewords are placed before the error-correction portion; much of that latter stream therefore lands in the left-side columns. Free padding bits influence their owning data block and its parity block, so the available changes are spatially structured rather than independent per module.

The earlier greedy null-space pass started with one particular solution, tried basis directions in elimination order, and kept a direction only when total inside darkness increased. It optimized one global count, not per-column or per-tile uniformity. The v4 pass replaced that objective with a deterministic target-pattern score over only the first 64 null-space directions; that still leaves a basis-order bias and does not enforce the requested texture metrics. The v5 request to remove greedy darkening and add inside target equations after outside constraints addresses this defect.

For transparency, the following are the measured dark-module percentages in each of the 65 columns, left to right. `--` means the logo has no allowed modules in that column. These profiles exclude neither the data pattern nor local mask geometry; they make the vertical striping visible in the measurement itself.

```text
lotus: --,--,--,--,--,100,50,50,60,57,29,42,54,21,43,25,47,47,52,44,63,55,48,55,25,60,52,52,28,38,58,51,46,56,56,59,61,10,17,44,43,45,52,52,52,52,48,47,59,50,36,50,46,50,43,71,40,50,50,0,--,--,--,--,--
leaf: --,--,--,--,--,100,67,25,60,33,50,63,48,61,52,49,53,44,55,50,66,48,54,50,52,58,51,37,57,46,55,40,40,33,46,33,33,35,35,31,35,33,33,33,38,34,36,32,35,37,40,36,44,33,42,40,50,41,37,--,--,--,--,--,--
Z: --,--,--,--,44,28,59,40,55,56,46,55,50,69,44,54,42,55,56,45,32,60,45,44,57,36,44,84,18,0,100,13,20,80,34,0,100,0,2,98,2,0,100,0,2,95,3,3,97,14,14,91,12,15,88,13,32,63,38,14,88,--,--,--,--
N: --,--,--,--,--,--,--,--,--,--,53,54,58,47,53,65,46,49,46,54,52,43,67,45,62,62,65,43,67,48,67,55,57,52,60,48,50,52,48,50,52,48,50,48,51,47,47,44,58,53,44,51,58,47,--,--,--,--,--,--,--,--,--,--
H: --,--,--,--,--,--,--,--,--,49,46,56,56,46,56,54,42,61,46,47,49,40,50,30,40,60,80,50,70,50,70,50,50,30,70,60,40,60,60,60,40,50,60,49,51,46,51,44,58,53,44,51,58,47,44,--,--,--,--,--,--,--
```

Left/right dark-density differences are 0.02pp (lotus), 14.61pp (leaf), 9.51pp (Z), 3.24pp (N), and 1.14pp (H). The Z columns show repeated near-0% / near-100% runs, so a single half-width statistic would miss the vertical stripes. This is why v5 also measures 8×8 tile variation, longest same-color runs, and autocorrelation.

## Zero-erasure timing/alignment experiment

To isolate functional-pattern removal from the v12 art erasures, each logo got a standard, unmodified v12 L QR with the exact payload. One copy retained all patterns. In the second copy, timing and alignment modules that fell outside that logo mask were set light; the rest of the QR payload and its codewords were unchanged. Results were identical for the five shapes:

| Pattern condition | pyzbar exact | OpenCV exact | zxing-cpp exact |
|---|---:|---:|---:|
| Timing/alignment retained | Pass | Pass | Unavailable |
| Outside timing/alignment removed | Fail | Fail | Unavailable |

In this experiment both available decoders needed at least some of the removed outside timing/alignment information. It does not identify which individual pattern is necessary; a v5 follow-up should ablate timing and alignment separately and restore only a minimum set if policy permits. The v5 policy explicitly forbids restoring those outside the allowed region, so a logo/policy combination that cannot decode must remain labeled failed.

zxing-cpp is listed in the project requirements but is unavailable in this Python 3.11 environment. Installation was attempted with `pip install zxing-cpp`; pip could not resolve the package index (`getaddrinfo failed` for `/simple/zxing-cpp/`) and reported no matching distribution because it received no index response.

## V5 fixed-policy candidate results (2026-10-23)

These are diagnostic renders from `samples/comparison_v5.png`, not successful deliverables. They use crisp, unmodified module squares; each candidate was checked for exact payload decoding, outside cleanliness, squint IoU, texture limits, and robustness. All candidates are labeled `FAILED` because every candidate has erased modules and neither available decoder returns the exact payload. The outside checks pass for all seven rendered candidates (zero dark modules and zero dark pixels outside their configured allowed region). zxing-cpp is unavailable, so it cannot pass the three-decoder gate.

| Logo / policy | Version / EC | White area | Constraints | Erased | RS errors / budget | IoU | L/R diff | 8×8 tile SD | Longest run | Autocorrelation | pyzbar / OpenCV / zxing | Robustness 600 / 300 / blur / rotation / camera | Status |
|---|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---|---|---|
| Z / inside_logo | 12 / L | 66.0% | 1314/1363 | 49 | `{0:17,1:0,2:0,3:0}` / `{0:8,1:8,2:8,3:8}` | 0.692 | 0.50 pp | 5.30 pp | 9 | 0.050 | fail / fail / unavailable | fail / fail / fail / fail / fail | FAILED |
| N / inside_logo | 12 / L | 38.7% | 2073/2138 | 65 | `{0:22,1:0,2:0,3:0}` / `{0:8,1:8,2:8,3:8}` | 0.682 | 4.89 pp | 9.32 pp | 12 | 0.087 | fail / fail / unavailable | fail / fail / fail / fail / fail | FAILED |
| H / inside_logo | 12 / L | 37.5% | 2131/2194 | 63 | `{0:20,1:0,2:0,3:0}` / `{0:8,1:8,2:8,3:8}` | 0.685 | 0.00 pp | 8.76 pp | 11 | 0.117 | fail / fail / unavailable | fail / fail / fail / fail / fail | FAILED |
| Lotus / Strategy A minimal_eyes | 28 / L | 25.2% | 11233/11343 | 110 | `{0:30,1:0,…}` / `{0:10,1:10,…}` | 0.881 | 0.36 pp | 12.67 pp | 12 | 0.022 | fail / fail / unavailable | fail / fail / fail / fail / fail | FAILED |
| Lotus / Strategy B negative_space | 12 / L | 49.9% | 1956/1994 | 38 | `{0:16,1:0,2:0,3:0}` / `{0:8,1:8,2:8,3:8}` | 0.449 | 0.61 pp | 14.42 pp | 12 | 0.114 | fail / fail / unavailable | fail / fail / fail / fail / fail | FAILED |
| Leaf / Strategy A minimal_eyes | 28 / L | 49.1% | 7486/7574 | 88 | `{0:24,1:0,…}` / `{0:10,1:10,…}` | 0.949 | 0.42 pp | 8.77 pp | 14 | 0.028 | fail / fail / unavailable | fail / fail / fail / fail / fail | FAILED |
| Leaf / Strategy B negative_space | 12 / L | 33.7% | 2502/2571 | 69 | `{0:21,1:0,2:0,3:0}` / `{0:8,1:8,2:8,3:8}` | 0.705 | 3.03 pp | 14.06 pp | 8 | 0.113 | fail / fail / unavailable | fail / fail / fail / fail / fail | FAILED |

The sparse lotus A candidate misses the requested tile-density standard by 4.67 pp and has a 12-module run; lotus B and leaf B also exceed the 8 pp tile-density limit. The Strategy B cutout IoUs are 0.449 for lotus and 0.705 for leaf, below 0.75. Leaf A's longest run is 14. The remaining texture limits do not compensate for the codeword damage: erased modules exceed the safe RS budget in block 0 for every row. The fit search did not find a placement satisfying the finder/format/version requirement for N or H at v12, so those previews deliberately omit the outside finder structures and cannot be treated as scan-ready.

The initial automatic sweep used a per-version deadline shorter than the measured solve at v12 and spent that deadline inside the finder-placement search. This was corrected by bounding placement separately, disabling its exhaustive retry when a deadline is supplied, and scaling each version's solve allowance. The CSV sweep records both solved candidates and versions that were not reached before the overall time cap; it does not imply that a skipped version passed.

The follow-up ran a separate v36–v40 continuation for all five logos. No candidate passed; the best erased-module counts in that range were Z 65, N 71, H 46, lotus 30, and leaf 59. This continuation exposed an off-by-one in Segno's alignment-position table lookup: its tuple starts at QR version 2, and version 40 previously indexed past the end. The engine now indexes version `v` at `v - 2`; unit coverage checks the alignment grids at versions 2 and 40. The combined sweep table is in `v5_version_sweep.csv`, and the final fixed-render measurements are in `v5_render_results.csv`.
