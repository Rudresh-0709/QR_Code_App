# Logo QR Card — QR Art Engine

The engine makes QR codes from short URLs and logo masks. The v6 work updates payload encoding, codeword accounting, finder placement and anchor diagnostics. The UI is unchanged.

## Payload encoding and steering

`payload_encoding=auto` selects QR alphanumeric mode when the complete URL uses the QR alphabet; otherwise it uses byte mode. Uppercase URLs such as `HTTPS://EXAMPLE.COM/C/ABC123` use fewer fixed bits than the lowercase byte-mode URL. At version 20 / EC L, the example uses 176 fixed bits in alphanumeric mode versus 256 in byte mode. `HTTPS://Q.CO/ABC123` uses 128 versus 184.

After the fixed payload, ordinary art mode steers QR padding bits to satisfy outside-light constraints and then fits a balanced texture inside the logo. Remainder modules are rendered light and excluded from the constraints and Reed–Solomon counts.

Dark fixed payload modules outside the logo are whitened and counted as actual altered codewords. Over-constrained steerable rows are removed from the system in whole codewords, starting with the codeword with the most outside constraints. The engine rebuilds the rendered codewords after whitening and requires each RS block to stay at or below `floor(0.70 × floor(ecc_codewords / 2))`. The limit is checked separately for every block.

## Placement, finders and anchors

For `inside_logo`, the source mask uses `crop_margin=0`. The placement search checks 0°, 90°, 180° and 270° rotations, keeps all three 7×7 finder patterns within the logo, thickens fitted stems to at least 11 modules, and scores fixed dark payload modules and format/version dark modules outside the logo. Mirroring is not used. Outside format/version modules required by the QR standard are recorded as explicit exemptions and listed in the report.

`anchor_policy` accepts `none`, `br_alignment`, `timing`, `br_alignment+timing`, `all_alignment`, and `all_alignment+timing`. The v28 ablation found `none` was sufficient for the tested rounded-square shape across pyzbar, OpenCV and zxing-cpp, so it is the default. Each run reports the visible anchor module count and dark anchor module count. The exemption is applied to both matrix and rendered-pixel outside checks.

`minimal_eyes` is Strategy A for v28+, with three finder eyes and their separator plates. `negative_space` is Strategy B, which uses a QR plate with the logo cut out. Each policy is still subject to the same decoder, per-block error, outside, texture, IoU and robustness checks.

## Optional steered token

`token_mode=steered` treats the submitted URL as an uppercase alphanumeric prefix ending in `/`, then appends a token of 1–32 characters from ASCII `@` through `O`. The token is encoded in a byte segment after the alphanumeric prefix. Its high nibble is fixed at `0x4`; the four low-nibble bits per character are solver variables. The post-terminator padding bits are also solver variables, as in ordinary art mode. The resulting token and full payload are included in `params_used` so the server can register the token.

For `HTTPS://Q.CO/` with a six-character token at version 20 / EC L, the mixed-segment option has 136 fixed payload bits, 24 free token bits and 6,728 steerable padding bits. A single byte-mode segment would have 160 fixed payload bits, the same 24 free token bits and 6,704 steerable padding bits. The successful synthetic token `EOGGBO` and decoder results are in [`docs/v6_token_mode.md`](docs/v6_token_mode.md). A plain mixed-segment `@` QR decoded with all three software decoders. The logo-constrained token trial is separately reported in the diagnosis; it does not become a pass unless all codeword budgets and decoders pass. No physical iOS or Android camera was available here; device-camera behavior remains unverified, so the default remains fixed Tier 1 mode.

## Verification and status

`PASS` requires all three software decoders to return the exact payload, per-block codeword budgets to pass, no unexempted dark modules or pixels outside the allowed region, IoU of at least 0.75, and the texture and robustness checks to pass. The robustness suite tests 600 px and 300 px output, blur, slight rotation, and a perspective/noise/JPEG camera simulation. That simulation is not a physical phone scan.

All seven fixed v6 comparison candidates currently report `FAILED`; the reasons and measurements are in [`docs/v6_results.md`](docs/v6_results.md). No failure is hidden or counted as a pass because a decoder happens to scan it.

## API parameters

`POST /api/generate` accepts `payload_mode=url|vcard`, `render_style=art|contrast|cutout`, `payload_encoding=auto|byte|alphanumeric`, `token_mode=fixed|steered`, `token_length` (1–32), `error_level=L|M`, `finder_policy=inside_logo|corner_plates|minimal_eyes|negative_space|keep_outside`, and the `anchor_policy` values above. In steered-token mode, provide the uppercase URL prefix ending with `/`. The response metadata includes the selected payload and token.

## V6 diagnosis and comparisons

```powershell
python samples/run_v6_feasibility.py
python samples/run_v6_anchor_ablation.py
python samples/run_comparison_v6.py
```

The first command runs the synthetic feasibility curve; use `--refresh-existing` to refresh decoder and budget status from the saved curve without rerunning it. The second writes four v28 screen-test images to `samples/phone_tests/` and the all-decoder anchor report. The third writes [`samples/comparison_v6.png`](samples/comparison_v6.png), the seven-candidate table in `docs/v6_render_results.csv`, and the summary in `docs/v6_results.md`. The diagnosis is in [`docs/v6_diagnosis.md`](docs/v6_diagnosis.md).

The older v5 comparison and version sweep remain available for historical reference:

```powershell
python samples/run_comparison_v5.py
python samples/run_comparison_v5.py --sweep
```

## Tests

```powershell
pytest -v
```

Tests cover QR construction and payload modes, mixed-segment steered tokens, GF(2) solving, whole-codeword sacrifices, remainder and anchor handling, texture metrics, finder placement, outside-pixel checks, rendering, decoder verification and API behavior. Install project dependencies with `pip install -r requirements.txt`.
