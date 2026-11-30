# Phase 1 handoff: generation, content, exports and wizard contracts

Implemented for the existing QR Logo Studio. Phase 2 owns the visual redesign and registry-driven field components. No deployment, Agent Bridge changes, database reset, AI dependency or additional agent was used.

## Entry points and ownership

| Area | Files |
| --- | --- |
| Content catalog, metadata, authoritative field validation and encoding | `app/engine/content_registry.py`, `app/engine/payment_payloads.py`, `app/engine/payload_builders.py` |
| Candidate selection, protected regions and shared vector geometry | `app/engine/center_logo.py`, `app/engine/vector_canvas.py` |
| Decoder evidence and robustness checks | `app/engine/verify.py`, `app/multi_qr_shape/validation.py` |
| Silhouette reliability and hybrid exports | `app/multi_qr_shape/{analysis,generator,models,optimizer,qr,api}.py` |
| Immutable temporary generated artifacts and export encoders | `app/engine/artifacts.py` |
| HTTP contracts | `app/api/studio_routes.py`, `app/api/center_logo_routes.py`, `app/api/routes.py`, `app/api/dynamic_routes.py`, `app/main.py` |
| Frontend wire types and adapter | `frontend/src/types/{content,qrLogo}.ts`, `frontend/src/services/qrLogoApi.ts` |
| Wizard lifecycle and pure helpers | `frontend/src/hooks/useGenerateQRCodeLogo.ts`, `frontend/src/utils/{contentRegistry,payload,requestGate}.ts` |
| Regression tests | `tests/test_phase1_contracts.py`, `tests/test_phase1_http_contracts.py`, `tests/test_center_logo_regression.py`, `frontend/tests/` |
| Database isolation for tests | `tests/conftest.py` |

Visual layout, styles and the existing forms remain in place. Small component compatibility changes correct unsupported scan guarantees and expose an explicit **Save dynamic link** action before generation. Business rules remain in the hook and backend.

## Content registry

`GET /api/studio/content-types` returns `{ schema_version: 1, types: ContentDefinition[] }`.

The backend is the single catalog and encoder authority. Each definition includes stable `id`, `category`, `label`, `aliases`, `fields`, `builder`, `static`, `dynamic`, `infrastructure`, `dynamic_infrastructure` and `help`. Each field has `id`, `label`, `kind`, `required`, `default`, `example`, `help`, `pattern` and `options`. The frontend fetches these definitions rather than maintaining a second platform catalog.

There are 57 definitions:

- Existing: website (`url`), vCard, Wi-Fi, WhatsApp, email, phone, SMS and text.
- Structured: MeCard, calendar/event (`event`) and geographic coordinates (`geo`).
- All requested social, messaging, streaming, Google, productivity, commerce, travel, app-store and external-content link forms.
- Useful additions from the reference catalog: WeChat share URL, VK, Google Sheets, external video and external landing-page links.
- Payment requests: UPI, Bitcoin, Ethereum and Pix, within the explicit subsets below.

All link forms reuse the URL builder. Existing HTTP(S) share URLs retain paths, query strings and fragments. Only Instagram, X, Telegram and GitHub support optional handle construction; other forms require a share URL. These forms do not claim to launch an installed app. App Store / Play Store is one external share URL, without device-based routing. Files/pages must already be hosted elsewhere. WeChat accepts a public share URL, not arbitrary user IDs.

`POST /api/studio/validate-content`:

```json
{
  "content_type": "upi",
  "data": { "pa": "merchant@upi", "pn": "Studio", "amount": "10.50" },
  "dynamic": false
}
```

Success: `{ valid: true, field_errors: {}, payload, utf8_bytes }`.
Field/spec/capacity failure: `{ valid: false, field_errors: { fieldId: message }, payload: null }`.

The endpoint probes maximum QR capacity, without truncation. Generation then enforces the actual error level/version and returns a clear capacity error if that combination cannot fit. Contact camelCase keys are adapted for the existing UI; snake_case is canonical. Text, network credentials and message content preserve Unicode and intentional spaces. vCard/MeCard/Wi-Fi delimiters are escaped. Long calendar/vCard lines fold at UTF-8 octet boundaries without losing content. Timed events require ISO date-times with an explicit UTC offset and whole seconds; they are converted to UTC. All-day events use ISO dates and an exclusive end date. Floating local times and recurring events are unsupported.

### Payment subsets

These generate requests only, without processing, confirming or monitoring a payment. Addresses/keys are format-checked locally; ownership and existence are not verified.

| Type | Supported | Explicitly unsupported |
| --- | --- | --- |
| UPI | `upi://pay` with VPA, payee name, optional positive INR amount (two decimal places) and note | PSP integration, signed merchant QR, transaction-status verification, processing |
| Bitcoin | Mainnet P2PKH/P2SH addresses with Base58Check verification; optional BTC amount (up to eight decimals), label and message | SegWit/Bech32, Lightning, testnets, proof-of-payment and other BIP 321 extensions |
| Ethereum | Native ETH request, lowercase or uppercase hex address, explicit chain ID, exact decimal-to-wei conversion (up to 18 decimals) | ENS, mixed-case EIP-55 checksums, tokens and contract calls |
| Pix | Static BR Code, email/E.164 phone/UUID key, merchant name/city, optional BRL amount, transaction ID, byte-length TLV and CRC-16/CCITT | CPF/CNPJ keys, dynamic Pix, provider API and payment confirmation |

No payment type supports a Studio dynamic redirect. The existing dynamic landing/redirect implementations for older types are preserved. New external-link types can use the existing explicit dynamic API.

## Generation and validation

Center/classic/micro-dot route: `POST /api/center-logo/generate?format=json` (multipart).
Silhouette route: `POST /api/shape-qr/generate?format=json` (multipart).

Both accept an already validated raw `payload`, or `content_type` plus `payload_json`. Classic uses the center renderer without a logo; micro-dot uses `center_style=watermark_dots`. Existing shape and legacy routes remain available.

Each JSON result includes the existing images/report plus:

```ts
interface ArtifactIdentity {
  artifact_id: string;
  artifact_fingerprint: string;
}
// Also: artifact_expires_in (seconds)
```

Artifact IDs select immutable PNG/SVG/payload combinations. The fingerprint covers those outputs and the actual encoded payload. Storage is in-process, bounded to 24 entries / 64 MiB, with a 30-minute lifetime. Eviction, process restart or routing to a different server worker returns HTTP 410; regenerate. A fingerprint mismatch returns 409. This is a single-process/local contract, not durable project persistence or a distributed cache.

`report.requested_settings`, `report.applied_settings` and `report.reported_adjustments` report actual clamping, QR version/module quantization, optical tuning and style aliases. A requested QR version that cannot hold the payload is rejected instead of silently replaced. Final SVG geometry and validation are captured with the selected candidate, not the last attempted candidate.

Non-finder functional cells, including their light modules, are restored after badge/logo composition. Four-module external quiet zones are protected. Explicit finder styling remains supported. Occluded image/data-module area is diagnostic only and is not treated as a Reed-Solomon codeword recovery allowance. Fully opaque, edge-to-edge silhouette masks now have finite shape analysis rather than crashing on an infinite distance transform.

Center aliases are reported: rounded octagon/decorative geometric to octagon; dotted square to dot frame; smooth organic to rounded; thick circular to concentric; soft-circle/organic/rounded-diamond balls to their supported geometries. Original-image sampling uses the source image across the symbol, with saturation, brightness, contrast and smoothing controls. Center/classic PNG uses native pixel shapes; its general smoothing switch is reported as inactive (it remains active for silhouettes). SVG retains scalable geometry. Phase 2 should hide or explain controls inactive for a mode.

Center `validation_level` is `none`, `quick` or `full`. `verify_scannability=false` always skips verification. Quick checks only the base composition, without candidate sweeps or robustness variants. Silhouette preview uses `skip_scan_validation=true`, with no fabricated successes, scores or attempted checks.

Canonical `report.validation.status` values (also reflected in generation JSON `scan_status`):

| Status | Meaning |
| --- | --- |
| `software_checks_passed` | Intended payload decoded; the deeper software checks met their threshold |
| `limited_scan_reliability` | Base decode without deeper testing, partial robustness evidence, or crop-only silhouette evidence |
| `scan_checks_failed` | Available software checks did not decode the intended payload |
| `not_checked` | Intentionally skipped; no fabricated evidence |
| `validation_unavailable` | No usable decoder is installed |
| `validation_error` | Decoder/check execution could not produce a measurement |

The silhouette engine retains its legacy scan status for compatibility; JSON exposes it as `legacy_scan_status`. The canonical nested validation uses the shared vocabulary. Decoder results distinguish passes, payload mismatches, failures, unavailable decoders and exceptions. Exact payload comparison does not strip whitespace. Robustness transformations preserve aspect ratio for framed/non-square exports. Simulation noise is deterministic. No software status guarantees physical-phone scanning.

`POST /api/studio/validate-artifact` accepts `ArtifactIdentity` and returns that identity plus `validation`. It checks the immutable final PNG, including CTA framing, without regenerating or creating records.

## Exports

`POST /api/studio/export`:

```json
{
  "artifact_id": "returned-by-generation",
  "artifact_fingerprint": "returned-by-generation",
  "format": "pdf",
  "width_mm": 100,
  "allow_unverified": false
}
```

Returns actual download bytes with the correct MIME type/extension, `Content-Disposition`, and `X-QR-Export` JSON metadata. Export metadata includes identity, format, validation raster dimensions, PDF width, vector/raster information and final check results. It omits decoded contact/payload text from headers.

| Format | Behavior |
| --- | --- |
| PNG | Exact generated PNG and alpha/framing |
| JPEG | White matte for transparency; quality 95, no chroma subsampling |
| WebP | Lossless encoding with alpha |
| SVG | Center/classic QR uses the same recorded vector primitives as raster drawing; embedded logo and CTA artwork remain raster |
| PDF | SVG composition converted to PDF at the requested physical width, preserving vector QR geometry; raster artwork remains embedded |

Silhouette SVG/PDF is hybrid: the decorative/color-sampled silhouette and edge alpha are embedded raster, while a dedicated functional QR uses genuine geometry from the shared renderer. Without a functional QR it is explicitly raster-only, and `vector_qr` is false. Do not describe decorative artwork as fully vector or resolution-independent.

Final checks decode the actual raster export bytes, rasterized SVG, or an independently rasterized copy of the actual PDF. PDF requires CairoSVG/native Cairo and Poppler `pdftoppm` on PATH; missing support returns an error. PDF export was tested with the installed Poppler, including physical page size. Increasing PDF physical size cannot add detail to embedded raster artwork. This is a sized print PDF, without CMYK/proofing/bleed automation.

A failed final decode blocks export with HTTP 422 by default. API clients may explicitly set `allow_unverified=true`; the returned validation remains failed/limited/unavailable as measured. The current UI does not enable that override. Unknown formats are rejected. EPS is unsupported. There is no browser-side fallback or silent substitution.

## Phase 2 frontend integration

```ts
const studio = useGenerateQRCodeLogo({
  livePreview: true,
  previewDelayMs: 350,
  validationDelayMs: 1200,
});
```

- `registry` and `searchContentTypes(query, category?)`: list/filter definitions.
- `selectContentType(id)`: set the type and its field defaults.
- `updateContent(partialFields)`: update canonical content data.
- `updateConfig(partial)` and `setLogoFile(file)`: update rendering inputs.
- `validateContentFields(definition, data, dynamic?)`: immediate schema feedback.
- `validateStep('content' | 'design' | 'export')`: server content validation or shared design/export prerequisites, returning `ContentValidation`.
- `preview()` / `generate()`: side-effect-free rendering. Neither saves a project/dynamic record nor writes analytics.
- `saveDynamic()`: explicit existing dynamic create/update operation. `needsDynamicSave` detects unsaved destination changes. The existing form labels this action separately; a subsequent Generate renders the saved redirect URL.
- `downloadResult(format)`: export the current artifact after final checks. `qrLogoApi.exportArtifact` returns `{ blob, metadata }` for custom wizard download UX and supports explicit print width/unverified options.
- Separate `renderState`, `validationState`, `exportState`, `previewState`, `contentValidation`, `validation`, `exportMetadata`, `requestedSettings`, `appliedSettings` and `adjustmentMessages`.
- Existing `result`, `isGenerating`, `isStale`, reset methods and other compatibility fields remain available.

`previewState` is idle/current/stale/updating/error. The old image may remain visible while stale, but its scan evidence is cleared and export is blocked. A full configuration snapshot covers every setting affecting the renderer and the actual File object's identity. Changing only the download format preserves the artifact. Separate cancellation/sequence gates protect render, deeper validation and export, including late errors. New requests cannot replace newer results; resets and unmount invalidate pending work. Object URLs are revoked.

Automatic live preview is opt-in so the current visual workflow is preserved. Rendering is debounced (350 ms default, minimum 150 ms); deeper checks run only after a stable artifact (1200 ms default, minimum 500 ms). Slider movement never launches a full robustness sweep. Pending timers/requests are cancelled on newer input. Final export always performs its own checks.

## Verification and reproducibility

- Backend feature/regression command: `.venv/Scripts/python.exe -X utf8 -m pytest tests/test_phase1_contracts.py tests/test_phase1_http_contracts.py tests/test_center_logo.py tests/test_center_logo_regression.py tests/test_verify.py tests/test_payload_builders.py tests/test_qr_matrix.py tests/test_vcard.py tests/test_universal_scan_safe.py tests/test_multi_qr_shape.py tests/test_compose.py tests/test_auto_tune.py tests/test_art.py -q -k "not existing_files_match_the_baseline_or_recorded_concurrent_snapshot"`.
- Frontend contracts: `npm --prefix frontend test`.
- Mounted React hook browser regressions: `npm --prefix frontend run test:browser`. Uses an existing Playwright installation; optionally set `PLAYWRIGHT_MODULE_PATH` to its `index.mjs` and `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to an installed Chromium executable. No browser dependency is added to the production app.
- Production build: `npm --prefix frontend run build -- --outDir C:/Users/chauh/AppData/Local/Temp/qrstudio-phase1-build` (build artifacts are kept outside the existing served dist).

Final validation on 2026-10-26:

| Check | Result |
| --- | --- |
| Broad backend feature/regression suite above, including ASGI HTTP contracts | 197 passed, one historical hash guard deselected |
| Post-normalization silhouette/content/route recheck | 119 passed, same historical guard deselected |
| Frontend contract tests | 6 passed |
| Mounted React hook browser scenarios (Chromium, 1280x800) | 3 passed; no console/runtime errors |
| Continuation content/export and HTTP contract subset | 97 passed |
| TypeScript and Vite production build | Passed |
| `git diff --check` | Passed |

The historical `test_existing_files_match_the_baseline_or_recorded_concurrent_snapshot` is a task-scoped source-hash guard. Its requirements hash already differs from the clean committed HEAD, and this phase intentionally changes route sources. It was deselected; historical fixtures and requirements were not rewritten to conceal that mismatch.

Python/AnyIO TestClient cannot start here because the OS socket pair needed by its event loop is restricted. Six additional tests now drive the real ASGI application with serialized HTTP requests, including form/multipart parsing, image uploads, Unicode, CORS headers and error responses; no socket or event-loop shim is used. Sync studio/dynamic endpoints also have direct-route coverage with temporary SQL sessions. A listening server and full product UI connected to that server remain unverified here.

The mounted production React hook was exercised in an installed headless Chromium at 1280x800 using a local HTML fixture and deterministic service responses. Three browser scenarios verified format-only changes, late render responses/stale scan evidence, and sample-file races/manual selection/reset. Page identity, nonblank content, rendered state transitions and browser console health passed; a screenshot was captured in temporary test output. The Browser plugin was absent, so the frontend testing skill's Playwright fallback was used with the cached Chromium executable (the package's default browser version was not installed). This is hook lifecycle verification, not a visual redesign audit.

The continuation fixed two demonstrated hook gaps: a format-only configuration change previously retriggered the live render effect through callback identity, and an in-flight sample logo could replace a manual file or reset. Live rendering is now scheduled only by the rendering snapshot/options; manual file changes and reset invalidate sample requests. Empty artifact fingerprints are also rejected instead of bypassing fingerprint comparison.

All tests are directed to a disposable SQLite database. Existing dynamic test cleanup cannot delete user records. The production database and Agent Bridge files are untouched. No new runtime Python/npm dependency was introduced.

## Reference specifications inspected

- Content catalog: https://qrcode-ai.com/en-US/qr-code-generator
- UPI parameter contract and NPCI reference: https://developers.google.com/pay/india/api/android/in-app-payments (the linked NPCI PDF currently serves a JavaScript shell through web retrieval).
- Bitcoin URI specification: https://github.com/bitcoin/bips/blob/master/bip-0321.mediawiki (the implementation is the legacy address/basic-parameter subset).
- Ethereum: https://eips.ethereum.org/EIPS/eip-681
- Pix: https://www.bcb.gov.br/content/estabilidadefinanceira/pix/Regulamento_Pix/II_ManualdePadroesparaIniciacaodoPix.pdf
- BR Code: https://www.bcb.gov.br/content/estabilidadefinanceira/spb_docs/ManualBRCode.pdf
- iCalendar: https://www.rfc-editor.org/rfc/rfc5545.html
