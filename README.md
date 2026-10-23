# Logo QR Card — Core Conversion Engine & API (Phase 1 Revision)

Logo QR Card converts a user's logo into a recognizable, logo-shaped QR code linked to a saveable contact card or short URL when scanned.

---

## What's New in Phase 1 Revision

1. **New Render Style "contrast" (Default)**:
   - **Zero module deletion**: Every single QR code module is retained, preventing Reed-Solomon error correction exhaustion.
   - **Inside logo mask**: Modules are drawn at full size (scale 1.0) with dark color.
   - **Outside logo mask**: Rendered as smaller centered dots (size = `bg_module_scale`, default 0.45, range 0.3–0.8) or as a lighter tint (`bg_style = "dots" | "tint"`).
   - **Reserved patterns**: The 3 finder patterns (with 1-module separators), timing patterns, alignment patterns, and format/version info are always full size and full dark.
   - **"cutout" style**: The module-omission style remains available as an optional mode, recommended for bold shapes with short payloads.
2. **Preprocessing & Alignment**:
   - Logos are automatically cropped to their content bounding box plus ~8% margin and scaled to fill the active QR area.
   - Anti-aliased mask sampling with module-cell coverage threshold > 50% counted as "inside".
   - Optional `thicken_pixels` step (dilation by $N$ px) ensures fine petals and slender lines remain clearly visible at module resolution.
3. **Payload Modes**:
   - **Short URL payload (Default)**: Encodes URLs like `https://example.com/c/abc123` (~30 characters), yielding compact QR codes (Version 4, 33×33 modules) with large, bold, distinct shapes.
   - **Full vCard payload (Optional)**: Available via `payload_mode = "vcard"`. Warns when data size pushes QR version above 12.
4. **Auto-Tune with Shape Visibility Floor**:
   - Mathematical shape visibility metric defined as the Pearson correlation ($r$) between the rendered QR code's smoothed local density map and the logo mask.
   - Strict floor: requires `shape_visibility >= 0.60`.
   - Optimization order: first increases `bg_module_scale` (more robust scanning), then increments the QR version.
   - If scannability and visibility cannot both be achieved, returns a clear warning rather than silently degrading the shape.
5. **Enhanced Verification & Simulated Phone-Camera Test**:
   - Primary decoding via both **pyzbar** and **OpenCV `QRCodeDetector`**.
   - Robustness test suite:
     - 300px downscale
     - Gaussian blur
     - 3.5° rotation
     - **Simulated phone-camera test**: Handheld perspective tilt + camera sensor noise + JPEG compression at quality 60.

---

## Visual Comparison Sheet

The script `samples/run_demo.py` generates `/samples/comparison.png` displaying side-by-side:

| Original Logo | B&W Mask | Plain QR | Contrast Style (Default) | Cutout Style |
| :---: | :---: | :---: | :---: | :---: |
| Input image | Cropped + 8% margin | Standard square QR | **Recognizable Logo ($r \ge 0.6$)** | Omitted data modules |

---

## Verification & Robustness Summary Table

Results produced by `python samples/run_demo.py` with payload `https://example.com/c/abc123`:

| Logo | Style | QR Version | Parameters | Primary Scan | Shape Visibility | 300px Scale | Blur | 3.5° Rot | Phone Cam |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Lotus Logo** | **contrast** | **Ver 4 (33×33)** | `scale=0.45` | **PASS** | **0.782** | **OK** | **OK** | **OK** | **OK** |
| Lotus Logo | cutout | Ver 4 (33×33) | `strength=1.0` | FAIL | 0.816 | FAIL | FAIL | FAIL | FAIL |
| **Letter 'Z'** | **contrast** | **Ver 4 (33×33)** | `scale=0.45` | **PASS** | **0.811** | **OK** | **OK** | **OK** | **OK** |
| Letter 'Z' | cutout | Ver 4 (33×33) | `strength=1.0` | FAIL | 0.857 | FAIL | FAIL | FAIL | FAIL |
| **Leaf Logo** | **contrast** | **Ver 4 (33×33)** | `scale=0.45` | **PASS** | **0.744** | **OK** | **OK** | **OK** | **OK** |
| Leaf Logo | cutout | Ver 4 (33×33) | `strength=1.0` | FAIL | 0.804 | FAIL | FAIL | FAIL | FAIL |

*Notice: In contrast style, all three logos achieve `shape_visibility >= 0.74` (well above the 0.60 threshold) and pass all robustness tests including the simulated phone-camera capture.*

---

## Installation & Setup

```powershell
# Create and activate virtual environment
python -m venv .venv
.venv\Scripts\Activate.ps1

# Install requirements
pip install -r requirements.txt
```

---

## Running the Demo

To process all test logos (`lotus.png`, `letter_z.png`, `leaf.png`), generate contrast and cutout outputs, and create the comparison sheet:

```bash
python samples/run_demo.py
```

Generated deliverables:
- `samples/output_lotus_contrast.png`
- `samples/output_lotus_cutout.png`
- `samples/output_z_contrast.png`
- `samples/output_z_cutout.png`
- `samples/output_leaf_contrast.png`
- `samples/output_leaf_cutout.png`
- `samples/comparison.png`
- `output.png` (high-res lotus contrast QR, $\ge 1500\text{px}$)

---

## Running the API

Start FastAPI:
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Endpoints

#### 1. `GET /api/health`
Returns `{"status": "ok", "service": "logo-qr-card", "version": "1.1.0"}`.

#### 2. `POST /api/generate` (Multipart Form)
- `logo`: File (PNG, JPG, WEBP, or SVG)
- `payload_mode`: `"url"` (default) or `"vcard"`
- `url`: `"https://example.com/c/abc123"` (default URL)
- `render_style`: `"contrast"` (default) or `"cutout"`
- `bg_style`: `"dots"` (default) or `"tint"`
- `bg_module_scale`: `0.45` (default, range 0.3–0.8)
- `thicken_pixels`: `0` (default, dilation for fine lines)
- `threshold`: int (optional, 0–255, None for Otsu)
- `invert`: bool (default false)
- `shape_strength`: float (cutout style strength, default 1.0)
- `min_resolution`: int (default 1500)
- `format`: `"json"` (optional, returns JSON with base64 PNG)

**Response Headers (PNG mode)**:
- `X-QR-Scannable`: `"true"`
- `X-QR-Shape-Visibility`: e.g. `"0.782"`
- `X-QR-Metadata`: JSON string with `{scannable, shape_visibility, decoded_text, params_used, robustness}`.

---

## Running the Test Suite

Execute pytest across all 34 unit and integration tests:
```bash
pytest -v
```
All 34 tests pass covering:
- RFC 2426 vCard escaping & validation
- Image loading (PNG, JPG, SVG) & alpha channel handling
- Content bounding box cropping + 8% margin & dilation
- Segno Level H QR matrix generation & reserved pattern extraction
- Contrast style rendering (dots & tint) & cutout style
- Pearson correlation shape visibility calculations
- Primary pyzbar/OpenCV decoding & 4-way robustness suite (300px, blur, rotation, phone-camera)
- Auto-tuning parameter optimization & visibility enforcement
- FastAPI health and generation endpoints
