# Logo QR Card — Phase 1 Core Conversion Engine & API

Logo QR Card converts a user's logo into a logo-shaped QR code that opens a saveable contact card (vCard 3.0) when scanned.

Phase 1 establishes the core conversion pipeline, scannability verification engine (using both `pyzbar` and OpenCV), auto-tuning system, high-resolution crisp renderer ($\ge 1500 \times 1500$ px), and a minimal FastAPI backend.

---

## Architecture & Modules

The pipeline is implemented as clean, modular, and individually testable components:

```
focused-bell/
├── app/
│   ├── main.py                   # FastAPI server entrypoint
│   ├── api/
│   │   ├── __init__.py
│   │   └── routes.py             # POST /api/generate & GET /api/health
│   └── engine/
│       ├── __init__.py
│       ├── vcard.py              # vCard 3.0 builder & RFC 2426 escaper
│       ├── mask.py               # Logo loader (raster + SVG), binarization & cleanup
│       ├── qr_matrix.py          # Segno level H generation & reserved pattern extractor
│       ├── compose.py            # Grid fitting, shape masking & high-res crisp rendering
│       ├── verify.py             # pyzbar + OpenCV decoder & robustness suite
│       └── auto_tune.py          # Automatic optimization of shape_strength and QR version
├── samples/
│   ├── generate_assets.py        # Generates test logos (lotus and 'Z')
│   ├── lotus.png                 # Thin-petal lotus logo
│   ├── lotus.svg                 # Vector lotus logo
│   ├── letter_z.png              # Bold letter 'Z' logo
│   ├── output_lotus.png          # Generated lotus QR code
│   ├── output_z.png              # Generated 'Z' QR code
│   └── run_demo.py               # CLI demo script
├── tests/
│   ├── test_vcard.py             # Tests vCard formatting, escaping, and validation
│   ├── test_mask.py              # Tests image loading, alpha detection, and thresholding
│   ├── test_qr_matrix.py         # Tests Segno matrix and reserved pattern masks
│   ├── test_compose.py           # Tests grid fitting, strength blending, and SVG export
│   ├── test_verify.py            # Tests pyzbar and OpenCV decoding & robustness
│   ├── test_auto_tune.py         # Tests iterative parameter optimization
│   └── test_api.py               # Tests FastAPI endpoints
├── requirements.txt
└── README.md
```

---

## Core Pipeline Details

1. **`vcard.py`**:
   - Builds standard vCard 3.0 strings.
   - Requires name (`first_name` or `last_name`) and at least one contact method (`phone` or `email`).
   - All other fields (`company`, `job_title`, `website`, `address`) are optional.
   - Escapes RFC 2426 special characters (`,`, `;`, `\`, newlines) with `\`.

2. **`mask.py`**:
   - Supports PNG, JPG, WEBP, and vector SVG (via CairoSVG).
   - If an image has an alpha channel with transparency, the silhouette is extracted from alpha.
   - If opaque, transparency is flattened onto white, converted to grayscale, and binarized using Otsu thresholding (or user-supplied threshold 0–255).
   - Includes morphological speck removal (`min_speck_size`) and closing (`close_kernel_size`).

3. **`qr_matrix.py`**:
   - Uses `segno` with Error Correction Level **H** (~30% error capacity).
   - Automatically selects the smallest QR version that fits the payload, or forces a specific version.
   - Identifies all ISO/IEC 18004 reserved functional regions: the 3 finder patterns + 1-module separators, timing patterns, alignment patterns, format information, and version information.

4. **`compose.py`**:
   - Fits the logo mask to the QR grid preserving aspect ratio.
   - **Critical Rule**: All reserved functional patterns and the 4-module quiet zone are **always** drawn strictly according to QR specifications.
   - Inside the logo mask: data modules are drawn normally.
   - Outside the logo mask: governed by `shape_strength` (0.0 to 1.0). At 1.0, outside modules are omitted; at 0.0, a standard square QR is rendered. Intermediate values retain a distributed density $(1.0 - \text{shape\_strength})$ of background modules.
   - Crisp rendering: expands each module into an exact $M \times M$ pixel block ensuring razor-sharp edges and resolution $\ge 1500 \times 1500$ px.

5. **`verify.py`**:
   - Decodes images using both **pyzbar** and **OpenCV `QRCodeDetector`**.
   - Validates that decoded payload matches the exact expected vCard text.
   - Tests scanning robustness across:
     - Downscaling to 300px
     - Slight Gaussian blur
     - Slight rotation (3.5°)

6. **`auto_tune.py`**:
   - If an initial configuration does not scan, iteratively relaxes `shape_strength` and tests higher QR versions until decoding succeeds.
   - Returns the final image and parameters used.

---

## Installation & Setup

### Prerequisites
- Python 3.11 or higher
- PowerShell (Windows) or Bash (macOS/Linux)

### 1. Create and Activate Virtual Environment
```powershell
python -m venv .venv
# On Windows:
.venv\Scripts\Activate.ps1
# On Linux/macOS:
source .venv/bin/activate
```

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

---

## Running the Demo Script

To run the pipeline and generate high-resolution QR codes for both test logos (thin-petal lotus and bold letter 'Z'):

```bash
python samples/run_demo.py
```

This will:
- Process `samples/lotus.png` and write `samples/output_lotus.png`
- Process `samples/letter_z.png` and write `samples/output_z.png`
- Copy `output_lotus.png` to `output.png`
- Print verification and robustness reports for both

### Custom Logo CLI Usage
```bash
python samples/run_demo.py path/to/my_logo.png -o my_qr.png --first-name "Alice" --last-name "Smith" --phone "+1-555-0100" --company "Acme Corp"
```

---

## Running the API

Start the FastAPI development server:
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### API Endpoints

#### 1. Health Check
- `GET /api/health`
- Response: `{"status": "ok", "service": "logo-qr-card", "version": "1.0.0"}`

#### 2. Generate Logo QR Card
- `POST /api/generate` (Multipart Form)
  - `logo`: File (PNG, JPG, WEBP, or SVG)
  - `first_name`: string
  - `last_name`: string
  - `phone`: string
  - `email`: string (optional)
  - `company`: string (optional)
  - `job_title`: string (optional)
  - `website`: string (optional)
  - `address`: string (optional)
  - `threshold`: int (optional, 0–255)
  - `invert`: bool (optional, default false)
  - `shape_strength`: float (optional, 0.0 to 1.0, default 1.0)
  - `module_color`: string (optional, default `#000000`)
  - `background_color`: string (optional, default `#FFFFFF`)
  - `auto_tune`: bool (optional, default true)
  - `min_resolution`: int (optional, default 1500)

**Response**:
- Default: Returns the PNG image directly, with JSON metadata in the `X-QR-Metadata` response header:
  ```json
  {
    "scannable": true,
    "decoded_text": "BEGIN:VCARD...",
    "params_used": {
      "version": 18,
      "shape_strength": 0.1,
      "error_level": "H",
      "resolution": [1552, 1552]
    },
    "robustness": {
      "scale_300px": true,
      "slight_blur": true,
      "slight_rotation": true
    }
  }
  ```
- If called with `?format=json`: Returns JSON payload with base64-encoded PNG in `image_png_base64`.

---

## Running the Tests

Execute the full pytest suite:
```bash
pytest -v
```
All 29 tests verify vCard escaping, logo masking, QR matrix generation, compose logic, pyzbar/OpenCV verification, auto-tuning, and FastAPI endpoints.
