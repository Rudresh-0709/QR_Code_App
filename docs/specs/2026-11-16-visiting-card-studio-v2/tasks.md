# Phased Implementation Tasks: Visiting Card Studio v2

**Spec:** [spec.md](./spec.md)  
**Plan:** [plan.md](./plan.md)  
**Recommended Delegation Strategy:** `$delegate-auto` (or sequential `$continue-phase` execution)

---

## Phase 1: Foundations — Fonts, Schema v2, Migration & Undo/Redo
**Scope:** Fix missing web fonts, define `VisitingCardDocumentV2`, implement `v1 -> v2` migration, and add 30-step undo/redo in `VisitingCardStudio`.
**Dependencies:** None.
**Recommended Delegation:** `Direct` or `$delegate-fast`.

- [x] **1.1** Update `frontend/index.html` to load `Plus Jakarta Sans`, `Inter`, `Playfair Display`, `Montserrat`, `Roboto`, and `Space Grotesk` alongside `Geist`, `Outfit`, and `JetBrains Mono`. (`REQ-07`, `AC-02`)
- [x] **1.2** Extend `frontend/src/types/visitingCard.ts` with `CardElementId`, `ElementStyleOverride`, `VisitingCardDocumentV2`, and `PreflightIssue`. (`REQ-01`, `REQ-05`)
- [x] **1.3** Create `frontend/src/utils/cardMigration.ts` to migrate `qrstudio_visiting_card_v1` -> `qrstudio_visiting_card_v2` non-destructively. (`REQ-01`, `AC-05`)
- [x] **1.4** Update `VisitingCardStudio.tsx` with `v2` persistence, 30-step undo/redo (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Y`), and inline reset confirmation (removing `window.confirm`). (`REQ-06`, `AC-03`)

**Phase 1 Exit Verification:**
- `cd frontend && npm run build`
- `cd frontend && npm run test:cards`
- Unit tests in `visiting-card.test.ts` pass for `v1 -> v2` migration and undo/redo state transitions.

---

## Phase 2: Templates, Logo/Fields Completeness & Live Gallery
**Scope:** Implement `qr-hero` front layout and `editorial-split`, wire `logoUrl` / `linkedin` / `twitter` / `orientation` / back-side styles, and upgrade `TemplateSelector` to live thumbnails.
**Dependencies:** Phase 1.
**Recommended Delegation:** `$delegate-auto`.

- [x] **2.1** Update `cardPresets.ts` with `editorial-split` and complete back/orientation defaults; fix `handleSelectTemplate` in `VisitingCardStudio.tsx` to apply all template defaults cleanly. (`REQ-03`, `AC-01`)
- [x] **2.2** Update `VisitingCardRenderer.tsx` to render `qr-hero` and `editorial-split`, display uploaded `logoUrl`, render `linkedin`/`twitter`/`department` consistently, and support `portrait` orientation cleanly across all 7 templates. (`REQ-03`, `REQ-04`, `AC-01`)
- [x] **2.3** Add Logo upload (client-side resize/validation ≤ 2 MB), Orientation toggle, and Back-side color/pattern controls to `CardFormEditor.tsx`. (`REQ-04`, `REQ-03`)
- [x] **2.4** Upgrade `TemplateSelector.tsx` to render live scaled Front/Back mini-previews with category filters and "Preview with my details" toggle. (`REQ-02`, `AC-01`)

**Phase 2 Exit Verification:**
- `cd frontend && npm run build`
- `cd frontend && npm run test:cards`
- All 7 templates render distinct Front & Back markup in both `landscape` and `portrait`.

---

## Phase 3: Element Selection, Inspector & Keyboard/Touch Controls
**Scope:** Add click-to-select elements on the preview canvas, `ElementInspector.tsx`, constrained X/Y nudging, lock/visibility toggles, and mobile-friendly inspector layout.
**Dependencies:** Phase 2.
**Recommended Delegation:** `$delegate-auto` (apply `$ui-ux-plan` & accessibility checks).

- [x] **3.1** Create `frontend/src/components/visiting-cards/ElementInspector.tsx` with controls for visibility, font size (clamped ≥ 7 pt), color, alignment, constrained X/Y nudge (±12 mm), lock, and per-element reset. (`REQ-05`, `REQ-11`, `AC-03`)
- [x] **3.2** Update `VisitingCardRenderer.tsx` and `CardCanvasPreview.tsx` to support `interactive` element selection rings, keyboard focus/arrow-key nudging (0.5 mm step), and `Escape` to deselect. (`REQ-05`, `REQ-11`, `AC-03`)
- [x] **3.3** Wire `selectedElementId` between `VisitingCardStudio.tsx`, `CardCanvasPreview.tsx`, and `ElementInspector.tsx`, ensuring responsive ≥ 44×44 px touch targets on mobile. (`REQ-05`, `REQ-11`)

**Phase 3 Exit Verification:**
- `cd frontend && npm run build`
- `cd frontend && npm run test:cards`
- Keyboard-only navigation can select, nudge, hide, and reset an element without mouse input.

---

## Phase 4: Text Fitting, Expanded Preflight, True Bleed & Adaptive Export
**Scope:** Replace silent `truncate` with wrapping/auto-fit, upgrade `cardPreflight.ts`, implement native `bleedMm` rendering, adaptive imposition sheets, and inline ExportModal errors.
**Dependencies:** Phase 3.
**Recommended Delegation:** `$delegate-quality` (print/PDF/preflight accuracy is critical).

- [x] **4.1** Replace `truncate` with `break-words` + controlled auto-fit (floor 7.0 pt) in `VisitingCardRenderer.tsx`. (`REQ-08`, `AC-04`)
- [x] **4.2** Upgrade `cardPreflight.ts` with `runCardPreflight` (safe zone per standard, clipping, overlap, < 7 pt / < 8 pt font checks, front/back WCAG contrast, QR size & quiet zone). (`REQ-09`, `AC-04`)
- [x] **4.3** Implement native `bleedMm` rendering in `VisitingCardRenderer.tsx` (and Proof Mode Bleed/Trim/Safe Zone guides); update `cardPdfGenerator.ts` to capture bleed natively without 1px smearing and support adaptive sheet imposition (6-up/8-up/10-up). (`REQ-10`, `AC-06`)
- [x] **4.4** Bump `qrCardSync.ts` QR output to 600px (or SVG) and update `ExportModal.tsx` to show structured preflight blockers/warnings inline instead of `window.alert`. (`REQ-09`, `REQ-10`, `AC-06`)
- [x] **4.5** Expand `frontend/tests/visiting-card.test.ts` and `frontend/tests/card-export.browser.ts` to cover all 7 templates, portrait, bleed PDF dimensions, long-text wrapping/blocking, and element overrides. (`AC-01`–`AC-06`)

**Phase 4 Exit Verification:**
- `cd frontend && npm run build`
- `cd frontend && npm run test:cards`
- `cd frontend && node tests/run-card-export-browser.mjs` (or full browser verification suite) passes with 0 failures.
- Manual physical 1:1 print & smartphone QR scan proof checklist executed.

---

## Status & Deviations
- **Current Status:** All 4 Phases Verified Complete (2026-11-16). Physical 1:1 print & smartphone QR scan proofs remain manual verification items.
