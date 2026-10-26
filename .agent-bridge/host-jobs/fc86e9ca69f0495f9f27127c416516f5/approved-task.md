# TASK-0001: Polish QR Studio navbar and hero copy

# Polish QR Studio navbar and hero copy

## Objective
Polish the navbar, hero and expanded form controls in the current working UI. Match the existing bold typography, cream surfaces, mustard accents and ink outlines, and clarify the product purpose.

## Inspected baseline
- Live UI at http://127.0.0.1:8000/: QR Logo Studio brand, How it works, Dynamic QRs, status and API Docs; hero says "Small code. Big personality." and "Create a QR code that looks like you." Visual inspection shows the detailed mustard doodles competing with hero readability and navbar controls with a lighter visual style than the form.
- frontend/src/pages/QRCodeLogoPage.tsx contains header, hero and existing modal wiring. On phones How it works is hidden, Dynamic QRs loses its text, and connection status becomes a colored dot.
- DoodleBackground.tsx uses /doodle_wallpaper_tile.png. Keep its existing appearance exactly.
- Git status and diffs show 20 changed tracked files plus untracked backend, database, dynamic QR UI, assets, tests, scripts and bridge files. The page, CSS and Tailwind config already contain substantial user work. Use the current working tree as baseline, never HEAD.
- frontend/package.json has dev, build (tsc && vite build), preview; no test/lint script. No AGENTS.md was found in the project scan.

## In scope
1. Make surgical edits to the header/hero blocks and the form styling identified below, using existing Tailwind utilities and palette.
2. Retain brand "QR Logo Studio" and exact h1 "Small code. Big personality." Improve hierarchy, spacing, line wrapping and contrast while keeping mustard emphasis on the second phrase. Decorative icons must be aria-hidden.
3. Replace the subtitle with exactly: "Create custom QR codes with your logo, colors, and style." A restrained cream backing behind hero text is acceptable for readability; do not add a large card or change the doodle background.
4. Give navbar controls a coherent outlined style. Preserve How it works, Dynamic QRs, status and API Docs, their handlers and destinations. Keep API Docs' existing responsive visibility. Add no new destinations or redundant hero CTA.
5. Keep How it works and Dynamic QRs reachable on phones through a compact arrangement. Provide accessible names for icon-only controls, visible keyboard focus, and touch targets at least 44px. Make status text available to assistive technology even when visually compact.

6. Fix the visual mismatch when every form dropdown/accordion is expanded. Inventory and open every section in Center logo, Logo silhouette and Classic styled: Colors & style, Shapes & markers, CTA Frame Banner, Center Logo Sizing & Framing, More settings, silhouette presets, generation/layout/size sections and conditional/nested options. Cover campaign UTM expansion and other expandable payload controls where present. Do not limit the fix to the first accordion.
7. Give expanded section bodies and their nested inputs, selects, dropdown options, sliders, checkboxes, toggles, color wheels, gradient controls, galleries, labels and helper text the same cream/white, ink outline and mustard-selected styling as the existing form. Align spacing, padding, radii and type hierarchy; remove inherited mismatched styling locally. Preserve clear default, hover, selected, disabled and focus states. Avoid clipped dropdowns/popovers, overflow, label collisions or hidden controls. Keep native select behavior where used; native popup appearance is OS-dependent and must not be replaced with a custom widget merely for styling.
8. Preserve all option values, conditional visibility, validation, min/max limits, event handlers, selected state and persistence across collapse/reopen. Add aria-expanded/aria-controls and stable associated panel IDs where missing. Do not rebuild the form or change QR behavior.

## Relevant files
Allowed: frontend/src/pages/QRCodeLogoPage.tsx for header/hero; frontend/src/components/QRCodeLogoSettings.tsx and the form-control components it renders (including CenterLogoSettings, CTAFrameSettings, ColorModeSelector, ColorWheelPicker, GradientEditor, BodyShapeGallery, EyeFrameGallery, EyeBallGallery, QRPresetSelector, QRCodeTileSizeControl, PayloadForms and VCardForm) only where needed for expanded-control presentation/accessibility. QRCodeLogoForm.tsx may receive a local styling scope class if needed. frontend/src/index.css may receive narrowly scoped form-control styles; do not change shared/global tokens or resets. Inspect the actual render tree and edit only components that need a fix, not the whole list.
Read-only references: frontend/tailwind.config.js, frontend/src/components/DoodleBackground.tsx, frontend/src/components/NotchedPanel.tsx, frontend/package.json and frontend/vite.config.ts. Other source changes require reporting the reason rather than expanding scope.

## Constraints / out of scope
- Preserve all current staged, unstaged and untracked work. Inspect Git status and current diff immediately before editing; patch narrowly. No reset, clean, stash, discard, commits or broad formatting.
- Keep background component and every asset, pattern, scale, positioning, color, opacity and blur unchanged.
- Preserve form behavior and overall layout, NotchedPanel, mode selector, preview, footer and modal contents. Only the explicitly requested expanded form-control styling/accessibility may change. Keep long-page scrolling, existing state and sticky behavior. Header height must remain compatible with the existing sticky preview offset.
- No backend, database, QR generation, payload, hooks, API, downloads or dynamic link/analytics logic changes. No new dependencies, assets, sections, timelines, examples or global CSS/config refactors; narrowly scoped form-control CSS is permitted as described above.
- frontend/dist already has user changes. Never rebuild into it or replace/delete its artifacts. Build into a new temporary directory outside the repository.

## Acceptance criteria
- Navbar and hero match the existing bold outlined visual language; headline and exact revised subtitle remain legible over unchanged doodles.
- One semantic h1; logical focus/reading order; keyboard-operable actions and visible focus. Status is understandable without color alone.
- At 320, 375, 768 and 1440px widths: no horizontal overflow, clipped text, overlapping controls or unreachable core actions. At 200% zoom text reflows without losing controls.
- Existing help and Dynamic QR manager open/close correctly, and API Docs still opens its existing destination in a new tab. Preserve form values and existing dynamic QR selection behavior. Test without creating/editing/deleting live records.
- Mode selection, form, preview and generation wiring remain unchanged; no new console errors attributable to this task.
- Inventory every expanded section and conditional option in all three QR modes. Verify nested control styling, enabled/disabled/selected/focus states, collapse/reopen retaining values, and no overflow at mobile widths. Include a checklist of sections and variants actually inspected, plus any limitations.
- Incremental changes are confined to header/hero and expanded form-control presentation/accessibility plus required report/evidence. Existing work and dist artifacts remain intact.

## Verification commands and checks
Record git status --short and the current QRCodeLogoPage.tsx diff before editing. Read applicable project instructions present at execution time.
From frontend run:
```powershell
npx tsc --noEmit
$qrNavbarBuildDir = Join-Path ([System.IO.Path]::GetTempPath()) ('qr-navbar-hero-' + [guid]::NewGuid().ToString('N'))
npm run build -- --outDir "$qrNavbarBuildDir"
```
Do not run plain npm run build, which overwrites the existing dist work. Do not delete existing build directories.
Use the existing Vite dev server or start npm run dev -- --host 127.0.0.1 to inspect current source. Port 8000 may serve stale dist assets and must not be mistaken for validation of new source changes.
Capture before/after desktop/mobile screenshots; verify specified widths and zoom, keyboard access, modal behavior and preservation of form state. Also capture expanded form sections on desktop/mobile and inspect all available options and conditional states across the three QR modes. Use an in-memory/sample logo if needed to reveal conditional controls; do not modify live records. Do not add a test framework for this small task. Finish by comparing incremental changes against the starting working tree and distinguish pre-existing changes/failures from task changes.

## Expected handoff report fields
Summary; changed files and specific header/hero and expanded form-control changes; final copy; before/after screenshot locations and viewport sizes; executed commands with exit codes and relevant results; responsive/zoom, keyboard, modal and per-section/per-option expanded-control checks; preservation of background, existing work and dist; pre-existing failures, unexecuted checks and limitations. Do not claim generation reliability or phone scan reliability from this cosmetic task.

## Execution authorization and protocol
The human explicitly requested this updated TASK-0001 handoff, including expanded form-control styling. Approval is recorded by the bridge. Execute only the exact approved snapshot supplied by the CLI worker. Do not self-approve, change bridge state/configuration, invoke /run-handoff or bridge begin/submit, dispatch another session, or spawn sub-agents. The CLI worker owns reporting and state; return its requested structured result with honest completed/report/blockers fields.
