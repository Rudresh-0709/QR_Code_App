# V5 art results

The v5 renders are diagnostic; all seven fixed-policy outputs are labeled `FAILED`. The automatic version search used bounded 90-second L and M passes from v12 through v35, then a second bounded pass from v36 through v40. The CSV stores every version row, including finder-placement failures, solver timeouts, and per-version candidates. Repeated versions represent different mask mitigations or finder policies.

| Logo | L highest reached | L best erased | M highest reached | M best erased | Accepted art |
|---|---:|---:|---:|---:|---|
| Z | 40 | 41 | 40 | 14 | No |
| N | 40 | 38 | 40 | 71 | No |
| H | 40 | 42 | 40 | 46 | No |
| LOTUS | 40 | 27 | 40 | 30 | No |
| LEAF | 40 | 42 | 40 | 59 | No |

All 247 solved candidates with nonzero erasures are marked `FAILED`; no row is `PASS`. At least one candidate reached v40 for every logo. Z still has v34/L and v35/L rows marked unattempted after its first per-level deadline. Every attempted v36–v40 candidate either retained erasures or timed out. The exact fixed-policy render table is `v5_render_results.csv`; it includes actual and estimated minimum white area, outside checks, per-block budgets, decoder and robustness checks, texture, IoU, dropped patterns, and print pitch.

The best erasure counts for Z, N, H, lotus and leaf remain 14, 38, 42, 27 and 42 respectively, all above zero. Many rows also exceeded their per-block RS budgets. None can be presented as a successful art QR. For N and H, no placement met the 85% retention rule while containing all finder, format and version regions; their v28+ fallback candidates still failed.

The “estimated minimum white area” is a heuristic: it adds eight modules per RS word over the safe budget to the measured mask area. It is useful for comparing mitigation attempts, but it is not a guarantee that enlarging the mask by that amount will make the system solvable.

zxing-cpp is unavailable in this environment. pyzbar and OpenCV both failed exact payload decoding for all seven fixed-policy renders; robustness transforms were run and also failed. The v5 comparison image labels every failed fixed candidate in red.

To retry just the high range with a longer budget: `python samples/run_comparison_v5.py --sweep-only --start-version 36 --sweep-seconds 180`. The sweep writes the CSV after each logo.
