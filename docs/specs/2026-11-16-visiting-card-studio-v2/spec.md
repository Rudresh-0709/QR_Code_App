# Specification: Visiting Card Studio v2

**Feature Slug:** `visiting-card-studio-v2`  
**Status:** Proposed (Awaiting Approval)  
**Target Module:** Visiting Card Maker (`#/cards` — `VisitingCardPage` / `VisitingCardStudio`)  
**Approach:** Constrained Slot + Element Inspector Editor (evolving the existing guided 4-step workflow without turning into a freeform Canva clone)

---

## 1. Current-State Assessment (Verified Codebase Audit)

All claims below are `[Observed]` from direct inspection of the repository unless marked `[Inferred]`.

### 1.1 What Currently Works
- **Guided 4-tab studio workflow** (`frontend/src/components/visiting-cards/VisitingCardStudio.tsx`, `CardFormEditor.tsx`): Template gallery -> Details -> QR Code -> Style -> Format -> Export Modal.
- **Physical standards & dimensions** (`frontend/src/utils/cardPresets.ts`): `CARD_DIMENSIONS` defines `us_standard` (88.9 × 50.8 mm, 3.175 mm bleed/safe), `eu_standard` (85 × 55 mm, 3.0 mm bleed/safe), and `square` (63.5 × 63.5 mm, 3.175 mm bleed/safe).
- **3D Flip & Split Preview** (`CardCanvasPreview.tsx`): Supports Front, Back, Both (side-by-side), Proof Mode toggle, and 75%–140% zoom.
- **QR Engine Integration** (`qrCardSync.ts`, `app/api/vcard_bridge_routes.py`): Supports `dynamic_vcard` (`/c/{id}`), `offline_mecard`, `website_url`, and `custom_studio` (`qrCustomDataUrl`).
- **Print & PDF Pipeline** (`cardPdfGenerator.ts`, `app/api/card_print_routes.py`, `ExportModal.tsx`):
  - Single-card 2-page PDF at 300 DPI (`html2canvas` scale `3.125`), pixel-edge bleed extension, vector crop marks, and server-side PNG -> CMYK JPEG conversion (`/api/card-print/cmyk`).
  - 10-up imposition sheet PDF (US Letter & ISO A4) with duplex column mirroring (`cols - 1 - c`).
  - HD PNG export (front & back).
- **Preflight Overflow Check** (`cardPreflight.ts`): `findCardTextIssues` detects text nodes clipped by containers, overlapping text/QR, or outside the safe margin, and blocks export in `ExportModal.tsx`.
- **Automated Tests** (`frontend/tests/visiting-card.test.ts`, `frontend/tests/card-export.browser.ts`): Unit tests for presets/contrast/QR payloads and browser tests for 300 DPI raster capture, CMYK PDF output, and overflow blocking.

### 1.2 Incomplete, Broken, or Fragile Areas
| Area | Evidence (`file:symbol`) | Impact |
|---|---|---|
| **Missing `qr-hero` template layout** | `VisitingCardRenderer.tsx:renderFrontSide` (L136–474) only handles `minimalist`, `tech-slate`, `duotone`, `luxury-serif`, `executive`/default. | `qr-hero` silently falls back to `executive` on the front side. |
| **Unloaded Google Fonts** | `frontend/index.html:10` only loads `Geist`, `Outfit`, `JetBrains Mono`. `cardPresets.ts:FONT_PAIRINGS` (L52–95) uses `Plus Jakarta Sans`, `Inter`, `Playfair Display`, `Montserrat`, `Roboto`, `Space Grotesk`. | 5 of 6 font pairings silently fall back to OS system fonts in preview and `html2canvas` PDF export. |
| **Template selection drops back/dimension defaults** | `VisitingCardStudio.tsx:handleSelectTemplate` (L121–139) omits `defaultBackAccent`, `defaultBackIsGradient`, `defaultBackGradientAngle`, `defaultBackGradientEnd`, `defaultDimension`, `defaultOrientation`. | Switching templates leaves stale back-side gradients/accents from the previous template. |
| **Unused data model fields** | `visitingCard.ts:VisitingCardData` defines `logoUrl`, `photoUrl` (unused on card), `linkedin`, `twitter`, `backIsGradient`, `backGradientAngle`, `backGradientEndColor`, `backAccentColor`, `qrPlacement: 'front_inline'`. None are rendered in `VisitingCardRenderer.tsx`. | Users can type a LinkedIn handle in `CardFormEditor.tsx:254-264` and never see it on the card. No logo upload or rendering exists. |
| **No element-level control** | `VisitingCardRenderer.tsx` hardcodes positions, sizes, visibility, and colors per template. | Users cannot select, hide/show, resize, align, or nudge individual elements (name, title, contact items, logo, QR), nor customize back-side text/details. |
| **Template gallery lacks visual differentiation** | `TemplateSelector.tsx:58-112` renders 3 tiny color dots + text description. | Users cannot see the actual front/back layout structure or preview their own name/company before clicking. |
| **Silent truncation vs. overflow** | `VisitingCardRenderer.tsx` uses Tailwind `truncate` (`text-overflow: ellipsis`) on contact rows (`phone`, `email`, `website`, `address`, `github`). | Long emails/URLs clip to `...` on screen; `findCardTextIssues` blocks export via `window.alert()`, with no auto-fit or wrapping guidance. |
| **Fragile bleed & Proof Mode** | `cardPdfGenerator.ts:addBleed` (L41–58) smears the outermost 1px edge into the bleed zone; `VisitingCardRenderer.tsx:596` hardcodes `inset-[11px]` for Safe Zone. | Patterns/gradients/borders smear unnaturally at the trim edge; Proof Mode does not show the bleed zone or exact per-standard safe margin. |
| **No undo/redo or schema versioning** | `VisitingCardStudio.tsx:32-49` uses raw `localStorage` key `qrstudio_visiting_card_v1` with no `schemaVersion` and `window.confirm` reset. | Accidental edits cannot be undone; future schema changes risk breaking saved cards. |
| **Missing UI controls for existing fields** | `CardFormEditor.tsx` exposes no controls for `orientation` (`landscape`/`portrait`), `cardBorderEnabled`, `letterSpacing`, `textTransform`, `backBackgroundColor`, or `backPatternOverlay`. | Portrait mode and back-side styling are unreachable in the UI despite existing in types/renderer. |
| **10-up sheet fails on Square cards** | `cardPdfGenerator.ts:173-175` throws when `2 * 63.5` or `5 * 63.5 = 317.5mm > 297mm` (A4) / `279.4mm` (Letter). | Square cards cannot export a printable imposition sheet (should adapt to 6-up or 8-up). |

---

## 2. Research Synthesis (External Benchmarks & Print Standards)

### 2.1 Competitive & Print-Provider Findings (`[Observed]` with Citations)
- **Canva** ([Help Center: Margins & Bleed](https://www.canva.com/help/margins-bleed-crop-marks/), [Help Center: Align & Position](https://www.canva.com/help/align-elements/), [Help Center: Lock Elements](https://www.canva.com/help/lock-unlock-elements/), [Help Center: Undo/Redo](https://www.canva.com/help/undo-redo/), [Business Card Design Guide](https://www.canva.com/learn/business-card-design/)):
  - Visualizes **margins (safe zone)** and **print bleed (3.175 mm / 0.125 in)** directly in the canvas.
  - Treats **Front and Back** as a coordinated 2-page unit (Front = brand hook/identity; Back = utility/contact/QR) with side-by-side preview.
  - Provides **click-to-select** elements with floating/contextual toolbar: font, size, color, alignment, position/layers, lock, and `Ctrl/Cmd+Z` undo/redo.
  - Enforces a **3-level typographic hierarchy** (Primary Name/Brand -> Secondary Title -> Tertiary Contact) and max 2 font families.
- **Adobe Express** ([Business Card Maker](https://www.adobe.com/express/create/business-card)):
  - Combines curated two-sided templates (horizontal & vertical) with **Brand Kit** sync (colors, logo, fonts), stock icons, headshot/logo upload, and built-in QR generation.
- **MOO** ([Print Guidelines](https://www.moo.com/us/help/faq/artwork-guidelines.html), [Font Size Guide](https://www.moo.com/us/help/faq/minimum-font-size.html)):
  - US Standard: Trim `3.50" × 2.00"`, Bleed `3.66" × 2.16"` (0.08" per side on MOO; 0.125" / 3.175 mm industry standard), Safe Area `3.34" × 1.84"`.
  - **Minimum font size:** **8 pt** for regular body/contact text (7 pt absolute floor), **10 pt** for foil/spot gloss.
  - **300 DPI** minimum for raster; vector preferred for text/logos; **do not** bake crop marks into commercial uploads when printer adds them (keep crop marks optional).
- **VistaPrint** ([Design Guidelines](https://www.vistaprint.com/hub/business-card-dimensions)):
  - Recommends **≥ 8 pt** body text, **10–12 pt+** for name/company.
  - **QR Code rules:** Minimum **20 × 20 mm (0.8" × 0.8")** on business cards, placed strictly inside the **safe zone**, high contrast (dark on light), and unobstructed **quiet zone**.
- **QR Print Standards** ([QR Code Generator](https://www.qr-code-generator.com/guides/qr-code-minimum-size/), [Pageloot](https://pageloot.com/blog/qr-code-minimum-size/)):
  - Absolute minimum 15 mm for short URLs; **20–25 mm recommended** for business cards.
  - **Quiet zone:** Minimum **4 modules** wide on all 4 sides.
  - Vector (SVG) or ≥ 300 DPI raster at final print size.

### 2.2 Architecture Recommendation: Constrained Slot + Element Inspector
| Option | Pros | Cons | Verdict |
|---|---|---|---|
| **A. Richer Fixed-Slot Editor (Form-only)** | Zero overlap risk, fast. | Still feels rigid; users cannot select an element on the card to tweak size, alignment, or visibility. | **Reject** — too limited. |
| **B. Constrained Slot + Element Inspector (Recommended)** | Preserves guided workflow & print-safe layout structure; adds click-to-select on preview, per-element typography/color/alignment/visibility/nudge/lock, logo upload, and bounded slot resizing. | Requires slot schema & migration from v1. | **Adopt** — high polish without Canva-clone complexity. |
| **C. Full Freeform Canvas Editor** | Unlimited freedom. | Breaks guided workflow, makes responsive/orientation switching & overflow preflight brittle, huge engineering scope. | **Reject** — explicitly out of scope. |

---

## 3. Product Specification

### 3.1 Goals & Non-Goals
- **Goals:**
  1. Elevate visual quality with 6–8 genuinely distinct, print-tested front/back templates (plus Portrait support).
  2. Give users direct control over individual elements (Name, Title/Department, Company/Tagline, Logo, Contact Group/Items, QR Code, Back Brand Block) via click-to-select + contextual inspector.
  3. Support real company logo upload (PNG/SVG/WebP/JPEG) and optional profile photo.
  4. Prevent silent text clipping and unreadable micro-type via smart wrapping, auto-fit bounds, and clear preflight diagnostics.
  5. Guarantee preview-to-PDF parity (loaded fonts, true bleed rendering, accurate safe margins, high-res QR, adaptive imposition sheets).
- **Non-Goals:**
  - Full freeform vector/shape drawing, multi-user real-time collaboration, stock photo marketplace, generative AI artwork, or direct physical print fulfillment checkout.

### 3.2 User Journeys
1. **Template Discovery:** User browses visual front/back thumbnails rendered live with *their own entered details* (or realistic sample data), filtered by category (`All`, `Popular`, `Corporate`, `Minimal`, `Tech`, `Creative`, `Luxury`) and orientation (`Landscape`, `Portrait`).
2. **Content & Brand Entry:** User fills Identity, Company (+ Logo upload), and Contact/Social fields in the `Details` tab, or double-clicks/clicks an element on the preview to jump to its controls.
3. **Element Customization:** User clicks any element on the card preview (or selects from an Element Strip) to adjust its font size, weight, color, alignment, visibility, letter-spacing, or constrained X/Y nudge/offset, with `Ctrl/Cmd+Z` Undo/Redo.
4. **QR & Bridge Sync:** User chooses `Dynamic vCard`, `Offline MECARD`, `Website URL`, or `Custom Studio QR`, sets placement (`back_hero`, `back_split`, `front_corner`, `none`) and physical size (`18–34 mm` with quiet-zone indicator).
5. **Preflight & Export:** Proof Mode overlays exact Bleed, Trim, and Safe Zone guides. Export modal surfaces structured preflight warnings/blockers (no `window.alert`) and exports Single Print PDF (with true bleed + optional crop marks), Adaptive Imposition Sheet PDF, or 300 DPI PNGs.

### 3.3 Functional Requirements (`REQ-*`)
- **`REQ-01` (Schema & Migration):** Versioned `VisitingCardDocumentV2` (`schemaVersion: 2`) persisted in `localStorage` (`qrstudio_visiting_card_v2` with automatic non-destructive migration from `qrstudio_visiting_card_v1`).
- **`REQ-02` (Visual Template Gallery):** Live mini-card thumbnails showing both Front and Back layouts using the user's current card data (with toggle for "Sample Data" vs "My Details") and distinct structural layouts.
- **`REQ-03` (Distinct Templates + Portrait):** Fix `qr-hero` and ship 7 distinct templates (`executive`, `minimalist`, `tech-slate`, `duotone`, `luxury-serif`, `qr-hero`, `editorial-split`) supporting both `landscape` and `portrait` orientations.
- **`REQ-04` (Logo & Photo Support):** Upload logo (PNG/JPG/WebP/SVG, validated ≤ 2 MB, rendered cleanly with `contain` and optional monochrome/plate treatment) and render it in designated logo slots on Front and/or Back.
- **`REQ-05` (Element Selection & Inspector):** Clickable/keyboard-focusable element slots on `CardCanvasPreview` with selection outline, contextual Inspector panel (visibility toggle, font size override within min/max bounds, color override, text align, constrained X/Y nudge ±12 mm within safe zone, lock toggle, reset element).
- **`REQ-06` (Undo / Redo & Safe Reset):** Bounded 30-step undo/redo history (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Y` / `Cmd+Shift+Z`) plus inline confirmation popover for Reset (no `window.confirm`).
- **`REQ-07` (Font Loading Parity):** Bundle or load all template/pairing Google Fonts (`Plus Jakarta Sans`, `Inter`, `Playfair Display`, `Montserrat`, `Roboto`, `Space Grotesk`, `Outfit`, `JetBrains Mono`) and await `document.fonts.ready` before preflight and export.
- **`REQ-08` (Text Fitting, Wrapping & Min Size):** Replace silent `truncate` on contact fields with controlled multi-line wrapping (`overflow-wrap: anywhere`) + optional auto-fit step-down to a hard floor of **7.0 pt** (warning below **8.0 pt**).
- **`REQ-09` (Expanded Preflight):** `cardPreflight.ts` checks: (a) safe-zone violation per `dimensionStandard`, (b) container overflow/clipping, (c) element-to-element & element-to-QR overlap, (d) minimum readable font size (< 7 pt blocker, < 8 pt warning), (e) WCAG contrast ratio on both front and back, (f) QR size (< 18 mm warning) and quiet zone.
- **`REQ-10` (True Bleed & Adaptive Export):** Render bleed canvas natively (`trim + 2*bleed`) so backgrounds/patterns/stripes extend cleanly without 1px smearing; adapt imposition sheet grid (`10-up` 2×5 for US/EU landscape, `8-up` or `6-up` for portrait/square) instead of throwing.
- **`REQ-11` (Accessibility & Mobile):** Full keyboard navigation (`Tab`, arrow keys to nudge selected element by 0.5 mm, `Escape` to deselect), 44×44 px touch targets on mobile, and responsive single-column + bottom-sheet/tabbed inspector on `< 1024px`.

### 3.4 Measurable Acceptance Criteria (`AC-*`)
- **`AC-01`:** All 7 templates render distinct Front and Back layouts in both `landscape` and `portrait` across `us_standard`, `eu_standard`, and `square` with 0 preflight errors on default sample data.
- **`AC-02`:** All 6+ font families in `FONT_PAIRINGS` resolve to loaded web fonts (`document.fonts.check(...) === true`) in preview and exported 300 DPI PNG/PDF.
- **`AC-03`:** Selecting any element on the card opens its inspector; toggling visibility, changing size/color/alignment, or nudging updates both preview and exported PDF identically; Undo/Redo restores exact prior state.
- **`AC-04`:** Long inputs (e.g., 45-char name, 60-char email, 90-char address) wrap cleanly within slot bounds or trigger a clear inline preflight blocker when they cannot fit at ≥ 7 pt, with zero silent `...` clipping.
- **`AC-05`:** Migrating a saved `qrstudio_visiting_card_v1` payload preserves all user contact data, bridge ID, colors, and template choice without data loss.
- **`AC-06`:** Exported Single PDF includes exact `trim + 2*bleed` dimensions when bleed is enabled, accurate crop marks, and scannable QR code ≥ 20 mm (default 24 mm) with ≥ 4-module quiet zone.
