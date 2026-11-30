# Technical Plan: Visiting Card Studio v2

**Feature Slug:** `visiting-card-studio-v2`  
**Spec Reference:** [spec.md](./spec.md)

---

## 1. Architecture Overview

### 1.1 Data Model (`frontend/src/types/visitingCard.ts`)
Introduce `VisitingCardDocumentV2` (`schemaVersion: 2`) while keeping `VisitingCardData` as a backwards-compatible alias/adapter input:

```ts
export type CardElementId =
  | 'logo'
  | 'company'
  | 'tagline'
  | 'fullName'
  | 'jobTitle'
  | 'department'
  | 'contacts'
  | 'qr'
  | 'backBrand'
  | 'backTagline'
  | 'backContact';

export interface ElementStyleOverride {
  visible?: boolean;
  locked?: boolean;
  offsetXMm?: number;   // clamped [-12, +12] mm
  offsetYMm?: number;   // clamped [-12, +12] mm
  fontSizePt?: number;  // clamped [7, 28] pt depending on role
  color?: string;
  align?: 'left' | 'center' | 'right';
  letterSpacing?: 'normal' | 'wide' | 'expanded';
  textTransform?: 'none' | 'uppercase' | 'capitalize';
}

export interface VisitingCardDocumentV2 extends VisitingCardData {
  schemaVersion: 2;
  elements: Partial<Record<CardElementId, ElementStyleOverride>>;
  logoSizeMm?: number; // clamped [6, 28] mm
  visibleContactFields?: ('phone' | 'email' | 'website' | 'address' | 'linkedin' | 'github' | 'twitter')[];
}
```

### 1.2 Migration Strategy (`frontend/src/utils/cardMigration.ts`)
- On load in `VisitingCardStudio.tsx`:
  1. Check `localStorage.getItem('qrstudio_visiting_card_v2')`.
  2. If absent, check `localStorage.getItem('qrstudio_visiting_card_v1')`.
  3. Normalize into `VisitingCardDocumentV2` (`schemaVersion: 2`, `elements: {}`, `visibleContactFields` populated from non-empty fields), preserving `dynamicBridgeId`, `qrCustomDataUrl`, and all user strings.
  4. Never delete `v1` until `v2` is successfully written.

### 1.3 Unified Preview & Bleed-Aware Export Renderer (`VisitingCardRenderer.tsx` & `cardPdfGenerator.ts`)
- **True Bleed Rendering:** Add `bleedMm?: number` prop to `VisitingCardRenderer`.
  - When `bleedMm > 0` (used by `cardPdfGenerator.ts` for Single Print PDF and Proof Mode), the outer container expands to `(widthMm + 2 * bleedMm) × (heightMm + 2 * bleedMm)`.
  - Background color, gradient, pattern overlay, and full-bleed accent bars (e.g., `executive` left stripe, `duotone` left panel) extend to the outer bleed edge.
  - The inner **trim box** (`widthMm × heightMm`) is positioned at `(bleedMm, bleedMm)`, keeping all text, logos, and QR codes strictly inside the safe zone.
  - This eliminates `addBleed()`'s 1px edge-smearing hack in `cardPdfGenerator.ts`.
- **Interactive Selection Layer:** Add optional `interactive?: boolean`, `selectedElementId?: CardElementId | null`, and `onSelectElement?: (id: CardElementId) => void` props to `VisitingCardRenderer`.
  - Hidden capture refs (`frontRef`, `backRef`) pass `interactive={false}` so selection outlines never leak into exports.
- **High-Res QR:** Increase `qrCardSync.ts` `QRCode.toDataURL` `width` from `400` to `600` (or SVG data URL) so a 34 mm QR at 300 DPI (`402 px`) is crisp and oversampled, with explicit `margin: 4` (4-module quiet zone).

### 1.4 Text Fitting & Preflight (`cardPreflight.ts` & `VisitingCardRenderer.tsx`)
- Replace `truncate` on contact rows with `break-words` (`overflow-wrap: anywhere; line-height: 1.35`).
- Add a pure helper `computeFittedFontSizePt(text, basePt, minPt, maxWidthPx)` or CSS/DOM measurement pass so long names/titles step down smoothly from their template default down to `minPt = 7.0 pt`.
- Expand `findCardTextIssues` into `runCardPreflight(frontRoot, backRoot, card)` returning structured `PreflightIssue[]` with `severity: 'error' | 'warning'`, `side`, `elementId`, `code` (`OUTSIDE_SAFE_ZONE` | `CLIPPED` | `OVERLAP` | `MIN_FONT_SIZE` | `LOW_CONTRAST` | `QR_TOO_SMALL` | `MISSING_BRIDGE`), and actionable message.

### 1.5 Template Architecture (`cardPresets.ts` & `TemplateSelector.tsx`)
- 7 distinct templates:
  1. `executive` — Left brand accent bar, structured 2-col contact grid, dark navy/gold default.
  2. `minimalist` — Asymmetric Swiss whitespace, hairline divider, top-right corner QR option.
  3. `tech-slate` — Monospace header badge, terminal-prefixed contact rows, subtle grid pattern.
  4. `duotone` — 35%/65% split color block with bold company/tagline sidebar.
  5. `luxury-serif` — Centered editorial serif typography with double inset hairline frame.
  6. `qr-hero` — Dedicated ultra-clean Front (name/title/logo) + High-contrast White Back with hero QR & scan CTA.
  7. `editorial-split` (new) — Top-heavy typographic name lockup + bottom 3-column metadata strip, ideal for both Landscape and Portrait.
- `TemplateSelector.tsx` renders live scaled `VisitingCardRenderer` thumbnails (Front + Back hover/toggle) using the user's current text or sample data.

---

## 2. Affected Files & Modules
- **Modify:**
  - `frontend/index.html` — Load all Google Fonts in `FONT_PAIRINGS` (`Plus Jakarta Sans`, `Inter`, `Playfair Display`, `Montserrat`, `Roboto`, `Space Grotesk`).
  - `frontend/src/types/visitingCard.ts` — Add `CardElementId`, `ElementStyleOverride`, `VisitingCardDocumentV2`, `PreflightIssue`.
  - `frontend/src/utils/cardPresets.ts` — Add `editorial-split`, per-template slot defaults, portrait-friendly spacing tokens.
  - `frontend/src/utils/cardPreflight.ts` — Upgrade to `runCardPreflight` with font-size, contrast, and QR checks while keeping `findCardTextIssues` backwards-compatible.
  - `frontend/src/utils/qrCardSync.ts` — Bump QR raster width to `600px` (or SVG) and validate quiet zone.
  - `frontend/src/components/visiting-cards/VisitingCardRenderer.tsx` — Implement `qr-hero` + `editorial-split`, logo/photo/LinkedIn/Twitter rendering, `bleedMm` support, Proof Mode bleed+trim+safe guides, and interactive element wrappers.
  - `frontend/src/components/visiting-cards/CardCanvasPreview.tsx` — Pass selection props, add keyboard nudge/escape handlers, update Proof Mode legend.
  - `frontend/src/components/visiting-cards/TemplateSelector.tsx` — Live Front/Back thumbnail previews + orientation filter + "Preview with my details" toggle.
  - `frontend/src/components/visiting-cards/CardFormEditor.tsx` — Add Logo upload, Orientation toggle, Back-side styling controls, Contact field visibility toggles, and Contextual Element Inspector.
  - `frontend/src/components/visiting-cards/VisitingCardStudio.tsx` — Integrate `v2` migration, 30-step Undo/Redo, selected element state, inline reset popover, and preflight summary.
  - `frontend/src/components/visiting-cards/ExportModal.tsx` — Replace `window.alert` with inline preflight banner, support adaptive sheet imposition (6-up/8-up/10-up), and pass bleed-rendered DOM to `cardPdfGenerator.ts`.
  - `frontend/src/services/cardPdfGenerator.ts` — Use native `bleedMm` capture instead of `addBleed` pixel smearing; add adaptive grid calculation for portrait/square sheets.
  - `frontend/tests/visiting-card.test.ts` & `frontend/tests/card-export.browser.ts` — Expand coverage for all 7 templates, portrait, bleed, migration, and undo/element overrides.
- **Create:**
  - `frontend/src/utils/cardMigration.ts` — Pure `v1 -> v2` migration and validation helpers.
  - `frontend/src/components/visiting-cards/ElementInspector.tsx` — Contextual inspector for the selected `CardElementId`.

---

## 3. Risks & Mitigations
- **Font CORS / `html2canvas` tainting:** Google Fonts CSS must be loaded with `crossorigin="anonymous"` (already on `gstatic.com` preconnect) and awaited via `document.fonts.ready`. Test in `card-export.browser.ts`.
- **Undo stack memory with uploaded logos:** Store `logoUrl` as a compressed/resized data URL (max 512×512 px) and deduplicate unchanged `logoUrl` strings in history snapshots.
- **Breaking existing tests:** Keep `findCardTextIssues` exported alongside `runCardPreflight` so existing unit/browser tests continue passing during phased rollout.
