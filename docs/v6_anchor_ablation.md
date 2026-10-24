# V6 anchor ablation

Payload: `HTTPS://EXAMPLE.COM/C/ABC123`; QR version 28, EC L; centered rounded-square allowed region covers 69.98% of active modules. These are unmodified codeword streams; only the specified outside timing/alignment function modules are cleared. Finder, format/version, and data modules remain as encoded. The timing template is restricted to the standard tracks between finder separators.

| Variant | Outside anchor modules retained | Dark anchor modules | pyzbar | OpenCV | zxing-cpp | Exact payload | Status | Screen-test PNG |
|---|---:|---:|---|---|---|---|---|---|
| No timing or alignment anchors outside the shape | 0 | 0 | True | True | True | True | **PASS** | `samples/phone_tests/v28_a_none.png` |
| Bottom-right alignment only; timing removed | 25 | 17 | True | True | True | True | **PASS** | `samples/phone_tests/v28_b_br_alignment.png` |
| Timing only; alignment patterns removed | 226 | 90 | True | True | True | True | **PASS** | `samples/phone_tests/v28_c_timing.png` |
| Timing plus all alignment patterns | 611 | 379 | True | True | True | True | **PASS** | `samples/phone_tests/v28_d_both.png` |

Minimal policy passing all three decoders: **`none`**.

The retained outside anchor modules are explicit exemptions in the v6 outside check and the result table reports both their visible module count and dark count. No logo data or finder structures are included in the anchor exemption.

A physical iOS/Android camera scan was not available in this environment; the PNGs are provided for screen testing. Software decoder results are reported above.

zxing-cpp installed: `True`.
