# V6 feasibility diagnosis

Run date: 2026-10-23. The synthetic percentages below mean the fraction of active QR modules
covered by the centered allowed shape; modules outside it are forced light. This makes the
geometry reproducible and exposes the codeword damage as coverage shrinks.

## Fixed payload hypothesis

**Verified for the seven v5 comparison renders.** The v5 payload was byte mode and its fixed
stream was 256 bits (32 data codewords). At versions 12 and 28, those source data codewords
belong to RS block 0. Every v5 data-module violation was a fixed payload/header bit; no
steerable data bit or ECC bit was reported as a solver conflict. The observed fixed-dark counts
track the estimate `0.5 × fixed outside positions`.

| Candidate | Fixed stream bits | Fixed positions outside | Fixed dark outside | Estimate | Erased data modules | Violation counts by class | Distinct codewords by class / RS block |
|---|---:|---:|---:|---:|---:|---|---|
| Z | 256 | 115 | 49 | 57.5 | 49 | `{'fixed payload/header bit': 49, 'function pattern': 45}` | `{'fixed payload/header bit': {0: 17}}` (total `{0: 17}`) |
| N | 256 | 158 | 65 | 79.0 | 65 | `{'fixed payload/header bit': 65, 'function pattern': 216, 'format/version info': 36}` | `{'fixed payload/header bit': {0: 22}}` (total `{0: 22}`) |
| H | 256 | 146 | 63 | 73.0 | 63 | `{'fixed payload/header bit': 63, 'function pattern': 215, 'format/version info': 35}` | `{'fixed payload/header bit': {0: 20}}` (total `{0: 20}`) |
| Lotus A | 256 | 233 | 108 | 116.5 | 108 | `{'fixed payload/header bit': 108, 'remainder bit': 2, 'format/version info': 38, 'function pattern': 539}` | `{'fixed payload/header bit': {0: 30}}` (total `{0: 30}`) |
| Lotus B | 256 | 105 | 38 | 52.5 | 38 | `{'fixed payload/header bit': 38, 'function pattern': 82, 'format/version info': 4}` | `{'fixed payload/header bit': {0: 16}}` (total `{0: 16}`) |
| Leaf A | 256 | 187 | 86 | 93.5 | 86 | `{'fixed payload/header bit': 86, 'remainder bit': 2, 'format/version info': 38, 'function pattern': 399}` | `{'fixed payload/header bit': {0: 24}}` (total `{0: 24}`) |
| Leaf B | 256 | 158 | 69 | 79.0 | 69 | `{'fixed payload/header bit': 69, 'function pattern': 124, 'format/version info': 17}` | `{'fixed payload/header bit': {0: 21}}` (total `{0: 21}`) |

The v5 v28 lotus/leaf Strategy A rows had two additional remainder modules in the old erased
count (110 vs 108 and 88 vs 86). Remainder modules occur after the final codeword bits; they
are now explicitly rendered light and excluded from constraint and RS counts. Function-pattern
removals were separate from these data violations and are included by class in the table above.

## Payload encoding and remainder bits

`payload_encoding=auto` now uses QR alphanumeric mode when every character is supported; lowercase
URLs continue in byte mode. For a version 20, EC L data stream:

| URL | Byte-mode fixed stream bits | Alphanumeric fixed stream bits | Reduction | Free bits, byte / alphanumeric |
|---|---:|---:|---:|---:|
| `HTTPS://EXAMPLE.COM/C/ABC123` | 256 | 176 | 80 | 6632 / 6712 |
| `HTTPS://Q.CO/ABC123` | 184 | 128 | 56 | 6704 / 6760 |

The fixed count includes the mode/count header, payload, terminator and byte alignment before
steerable padding. Versions 20 and 28 have three remainder bits; versions 36 and 40 have none.
Remainder modules are set light and excluded from outside constraints, erasure totals and RS
codeword counts.

## Synthetic feasibility curve

The curve uses the v5 byte-mode URL, EC L, finder policy `keep_outside`, and the timing anchor setting used
during Step 0. The later v28 anchor ablation found that `none` is sufficient for the tested shape.
`zero_erasure` is true only when no data module had to be lightened; fixed payload bits mean these rows are
expected to be false even when all decoders scan. A scan pass requires the exact payload from all three.

| Shape | Allowed area | Version | Zero erasures | Erased modules | Wrong codewords / budget | Mask | pyzbar / OpenCV / zxing-cpp | Decoder pass | Budget pass | Status |
|---|---:|---:|---:|---:|---|---:|---|---|---|---|
| rounded_square | 90% | 20 | False | 14 | `{0: 4, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 1 | True / True / True | True | True | PASS |
| rounded_square | 80% | 20 | False | 29 | `{0: 9, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 1 | True / True / True | True | True | PASS |
| rounded_square | 70% | 20 | False | 37 | `{0: 11, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 2 | True / True / True | True | False | 🔴 FAILED |
| rounded_square | 60% | 20 | False | 48 | `{0: 17, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 5 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 50% | 20 | False | 70 | `{0: 24, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 5 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 40% | 20 | False | 99 | `{0: 29, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 5 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 30% | 20 | False | 111 | `{0: 32, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 5 | False / False / False | False | False | 🔴 FAILED |
| disc | 90% | 20 | False | 11 | `{0: 4, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 3 | True / True / True | True | True | PASS |
| disc | 80% | 20 | False | 31 | `{0: 11, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 2 | True / False / True | False | False | 🔴 FAILED |
| disc | 70% | 20 | False | 46 | `{0: 16, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 5 | False / False / False | False | False | 🔴 FAILED |
| disc | 60% | 20 | False | 74 | `{0: 24, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 5 | False / False / False | False | False | 🔴 FAILED |
| disc | 50% | 20 | False | 85 | `{0: 26, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 5 | False / False / False | False | False | 🔴 FAILED |
| disc | 40% | 20 | False | 94 | `{0: 28, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 5 | False / False / False | False | False | 🔴 FAILED |
| disc | 30% | 20 | False | 103 | `{0: 31, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 5 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 90% | 28 | False | 16 | `{0: 7, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10}` | 2 | True / True / True | True | True | PASS |
| rounded_square | 80% | 28 | False | 33 | `{0: 11, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10}` | 2 | False / True / True | False | False | 🔴 FAILED |
| rounded_square | 70% | 28 | False | 53 | `{0: 16, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10}` | 2 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 60% | 28 | False | 72 | `{0: 20, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10}` | 2 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 50% | 28 | False | 93 | `{0: 26, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10}` | 2 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 40% | 28 | False | 110 | `{0: 30, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10}` | 2 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 30% | 28 | False | 119 | `{0: 32, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10}` | 2 | False / False / False | False | False | 🔴 FAILED |
| disc | 90% | 28 | False | 22 | `{0: 8, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10}` | 2 | True / True / True | True | True | PASS |
| disc | 80% | 28 | False | 44 | `{0: 13, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10}` | 2 | True / True / True | True | False | 🔴 FAILED |
| disc | 70% | 28 | False | 52 | `{0: 17, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10}` | 2 | False / False / False | False | False | 🔴 FAILED |
| disc | 60% | 28 | False | 80 | `{0: 23, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10}` | 2 | False / False / False | False | False | 🔴 FAILED |
| disc | 50% | 28 | False | 95 | `{0: 26, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10}` | 2 | False / False / False | False | False | 🔴 FAILED |
| disc | 40% | 28 | False | 105 | `{0: 28, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10}` | 2 | False / False / False | False | False | 🔴 FAILED |
| disc | 30% | 28 | False | 115 | `{0: 31, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10}` | 2 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 90% | 36 | False | 13 | `{0: 4, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10}` | 7 | True / True / True | True | True | PASS |
| rounded_square | 80% | 36 | False | 23 | `{0: 7, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10}` | 0 | True / True / True | True | True | PASS |
| rounded_square | 70% | 36 | False | 40 | `{0: 13, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10}` | 0 | True / True / True | True | False | 🔴 FAILED |
| rounded_square | 60% | 36 | False | 64 | `{0: 18, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10}` | 4 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 50% | 36 | False | 85 | `{0: 23, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10}` | 4 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 40% | 36 | False | 108 | `{0: 29, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10}` | 3 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 30% | 36 | False | 113 | `{0: 31, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10}` | 3 | False / False / False | False | False | 🔴 FAILED |
| disc | 90% | 36 | False | 13 | `{0: 4, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10}` | 7 | True / True / True | True | True | PASS |
| disc | 80% | 36 | False | 16 | `{0: 6, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10}` | 0 | True / False / True | False | True | 🔴 FAILED |
| disc | 70% | 36 | False | 46 | `{0: 15, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10}` | 0 | True / True / True | True | False | 🔴 FAILED |
| disc | 60% | 36 | False | 82 | `{0: 24, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10}` | 7 | False / False / False | False | False | 🔴 FAILED |
| disc | 50% | 36 | False | 108 | `{0: 29, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10}` | 3 | False / False / False | False | False | 🔴 FAILED |
| disc | 40% | 36 | False | 108 | `{0: 29, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10}` | 3 | False / False / False | False | False | 🔴 FAILED |
| disc | 30% | 36 | False | 110 | `{0: 30, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10}` | 3 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 90% | 40 | False | 16 | `{0: 6, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10, 23: 10, 24: 10}` | 2 | True / True / True | True | True | PASS |
| rounded_square | 80% | 40 | False | 39 | `{0: 12, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10, 23: 10, 24: 10}` | 2 | True / False / True | False | False | 🔴 FAILED |
| rounded_square | 70% | 40 | False | 57 | `{0: 15, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10, 23: 10, 24: 10}` | 4 | True / False / True | False | False | 🔴 FAILED |
| rounded_square | 60% | 40 | False | 73 | `{0: 21, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10, 23: 10, 24: 10}` | 4 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 50% | 40 | False | 85 | `{0: 25, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10, 23: 10, 24: 10}` | 4 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 40% | 40 | False | 99 | `{0: 29, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10, 23: 10, 24: 10}` | 4 | False / False / False | False | False | 🔴 FAILED |
| rounded_square | 30% | 40 | False | 111 | `{0: 32, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10, 23: 10, 24: 10}` | 4 | False / False / False | False | False | 🔴 FAILED |
| disc | 90% | 40 | False | 26 | `{0: 7, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10, 23: 10, 24: 10}` | 3 | True / True / True | True | True | PASS |
| disc | 80% | 40 | False | 41 | `{0: 12, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10, 23: 10, 24: 10}` | 6 | True / False / True | False | False | 🔴 FAILED |
| disc | 70% | 40 | False | 62 | `{0: 19, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10, 23: 10, 24: 10}` | 6 | False / False / False | False | False | 🔴 FAILED |
| disc | 60% | 40 | False | 73 | `{0: 21, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10, 23: 10, 24: 10}` | 4 | False / False / False | False | False | 🔴 FAILED |
| disc | 50% | 40 | False | 86 | `{0: 25, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10, 23: 10, 24: 10}` | 4 | False / False / False | False | False | 🔴 FAILED |
| disc | 40% | 40 | False | 101 | `{0: 30, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10, 23: 10, 24: 10}` | 4 | False / False / False | False | False | 🔴 FAILED |
| disc | 30% | 40 | False | 109 | `{0: 32, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0}` / `{0: 10, 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10, 17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10, 23: 10, 24: 10}` | 4 | False / False / False | False | False | 🔴 FAILED |

The 90% rows are the explicit baseline gate. Decoder and per-block budget checks are reported separately.

90% gate failures: 0 of 8.

The complete machine-readable curve is [v6_feasibility_curve.csv](../samples/v6_feasibility_curve.csv).

The v28 anchor experiment and screen-test PNGs are in [v6_anchor_ablation.md](v6_anchor_ablation.md).

The optional mixed-segment token comparison and successful synthetic token are in [v6_token_mode.md](v6_token_mode.md).
