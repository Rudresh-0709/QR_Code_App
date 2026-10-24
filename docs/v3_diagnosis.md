# V3 art diagnosis

This diagnosis was written before the next art-engine changes. It uses the current v3 comparison, the version 12 / EC L sample settings, the committed sample masks, and the run's selected `reduce crop margin` mask. Finder plates are included in allowed white area. The payload is `https://example.com/c/abc123`.

## Per-block capacity and constraints

At version 12 L there are 2,704 free padding bits after the fixed byte-mode payload, terminator, and alignment. Segno puts those input data bytes into RS blocks sequentially, then interleaves the blocks' data and ECC bytes for placement. The table counts free input bits owned by each RS block against outside-shape module equations assigned to that block after QR codeword interleaving. The final column is the allowed correction budget after the 30% margin; version 12 L has four blocks, each with 8 EC words and a safe budget of 2 word errors.

| Logo | Allowed white area | RS block | Free data bits | Outside RS constraints | Safe error budget |
|---|---:|---:|---:|---:|---:|
| Lotus | 40.9% | 0 | 480 | 576 | 2 |
|  |  | 1 | 736 | 557 | 2 |
|  |  | 2 | 744 | 607 | 2 |
|  |  | 3 | 744 | 592 | 2 |
| Z | 65.0% | 0 | 480 | 338 | 2 |
|  |  | 1 | 736 | 319 | 2 |
|  |  | 2 | 744 | 358 | 2 |
|  |  | 3 | 744 | 507 | 2 |
| Leaf | 69.8% | 0 | 480 | 290 | 2 |
|  |  | 1 | 736 | 280 | 2 |
|  |  | 2 | 744 | 286 | 2 |
|  |  | 3 | 744 | 302 | 2 |

Each outside constraint is a codeword-bit equation, not an independent free variable. The counts alone do not determine rank or solvability, but show the block imbalance: lotus exceeds the free-bit count in blocks 0, 2, and 3; Z's block 3 is the tightest; leaf has the most balanced counts. The actual GF(2) solve at v12 still left 100, 48, and 38 incompatible module equations, respectively. Those erasures exceeded the safe per-block budget in all three cases.

## Why the texture is denser on the left

QR codewords are interleaved and placed in alternating two-column vertical sweeps, starting at the right edge and ending on the left. At v12 L, the ECC portion of the stream lands entirely in the left half: the placement count is 1,022 data bits and 768 ECC bits on the left, versus 1,938 data bits and no ECC bits on the right. Thus a spatial half is not a balanced sample of data and ECC effects.

The current null-space pass walks a deterministic Gaussian-elimination basis and accepts a direction whenever it increases the total number of dark logo modules. It does not impose a per-tile target or penalize spatial variance. That objective can accept a series of changes that darkens one region while leaving another sparse; the column-wise placement and basis ordering make the visible bias stable for these masks. The current PNG measurements, counting dark modules only where the logo mask is white, are:

| Logo | Left density | Right density | Difference |
|---|---:|---:|---:|
| Lotus | 58.5% | 41.2% | 17.3 percentage points |
| Z | 51.3% | 38.9% | 12.4 percentage points |
| Leaf | 53.1% | 37.2% | 15.9 percentage points |

All exceed the requested 8-point limit. The greedy total-density objective is the defect; merely changing QR mask number does not provide a uniformity objective.

## Leaf pattern restoration and decode experiment

The v3 leaf output restored these modules outside the logo: horizontal timing, vertical timing, alignment pattern centered at (34, 6), and alignment pattern centered at (34, 62). The v12 leaf solve also had 38 erased constraints and exceeded its per-block RS budget, so that candidate was not a valid zero-erasure QR. To distinguish data damage from decoder dependence on function patterns, I tested a valid version 12 L QR with the exact URL, no outside constraints, and zero erasures. I independently removed the timing row/column and alignment patterns from copies of that valid matrix, then decoded each 900 px render.

| Version 12 L matrix | Erasures | pyzbar exact | OpenCV exact | zxing-cpp exact |
|---|---:|---:|---:|---:|
| Timing and alignment present | 0 | Pass | Fail | Unavailable |
| Timing removed only | 0 | Fail | Fail | Unavailable |
| Alignment removed only | 0 | Fail | Fail | Unavailable |
| Both removed | 0 | Fail | Fail | Unavailable |

This experiment shows pyzbar needs both timing and alignment patterns in this version 12 test. It does not establish OpenCV's behavior on a valid, unmodified code because OpenCV failed even with all patterns present at this render size. The leaf's no-pattern decode failure therefore had two contributors: the selected v12 matrix exceeded its data-error budget, and removing timing/alignment also prevents the tested pyzbar decoder from finding the QR. The v3 renderer must not restore those patterns outside the white logo; logos whose masks cannot contain required finder/function patterns need a placement decision instead.

## Baseline acceptance

The v3 matrix check and rendered-pixel check found zero dark pixels outside the allowed mask for Lotus, Z, and leaf. Their IoUs were 0.541, 0.596, and 0.562, all below 0.75. The leaf decoded with pyzbar and OpenCV after the listed restoration, but that restored output violates the no-outside-modules requirement; ZXing-C++ was not installed in the Python 3.11 environment. These results do not qualify any v12 logo as accepted art.
