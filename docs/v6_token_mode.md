# V6 steered-token trial

## Payload bit comparison

Prefix: `HTTPS://Q.CO/`; token length: 6; version 20; EC L. The token uses ASCII `0x40`–`0x4F`, with the high nibble fixed to `0x4` and four low-nibble variables per character.

| Segment layout | Fixed payload bits | Free token bits | Steerable padding bits |
|---|---:|---:|---:|
| One byte-mode segment | 160 | 24 | 6,704 |
| Alphanumeric prefix + byte token | 136 | 24 | 6,728 |

Mixed segments save 24 fixed payload bits for this prefix. The token low nibbles are the first 24 solver variables; post-terminator padding variables follow them.

## Synthetic constrained scan

The mixed-segment solver ran with a centered rounded square covering 90% of active modules, finder policy `keep_outside`, and anchor policy `none`.

| Full payload and token | Fixed modules outside | Wrong codewords / budget by block | Erased steerable modules | pyzbar | OpenCV | zxing-cpp | Exact payload | Status |
|---|---:|---|---:|---|---|---|---|---|
| `HTTPS://Q.CO/EOGGBO` (`EOGGBO`) | 14 | `{0: 4, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}` / `{0: 9, 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9}` | 0 | PASS | PASS | PASS | PASS | **PASS** |

This token is the value for the server to register. Separately, a plain standards-generated mixed-segment QR containing `HTTPS://Q.CO/@@@@@@` decoded successfully in pyzbar, OpenCV and zxing-cpp; the `@` character caused no software-decoder failure in that test.

No physical iOS or Android camera was available. The software results do not certify that a camera app will offer the expected URL-opening behavior. The optional mode therefore remains off by default. The seven real-logo candidates are in [v6_results.md](v6_results.md); the token result above is the 90% synthetic feasibility case, not a logo result.
