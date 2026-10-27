# Phase 3 contracts: Image QR, projects/templates and bulk

Phase 3 extends the working engines and registry. The Content / Logo / Style / Export wizard, visual system, existing mode IDs, existing generation hook and existing dynamic/public scan routes are preserved. Phase 4 owns presentation and connecting these headless features to the wizard and separate bulk workspace. No deployment, AI dependency, Agent Bridge change, database reset or additional agent was used.

## Implementation map

| Area | Files |
| --- | --- |
| Image validation and deterministic composition | `app/engine/image_qr.py`, `app/api/image_qr_routes.py` |
| Versioned appearance/project schema and render adapter | `app/services/project_contracts.py`, `app/services/render_design.py` |
| Private project/template/artwork persistence | `app/services/project_store.py`, `app/api/project_routes.py`, `app/api/management_access.py` |
| Additive database tables/migrations | `app/db/phase3_models.py`, `app/db/bulk_models.py`, `app/db/phase3_migrations.py` |
| CSV mapping, validation and durable worker | `app/services/bulk_contracts.py`, `app/services/bulk_jobs.py`, `app/api/bulk_routes.py` |
| Frontend contracts/adapters | `frontend/src/types/phase3.ts`, `frontend/src/services/phase3Api.ts` |
| Headless lifecycle | `frontend/src/hooks/useImageQRCode.ts`, `useProjectLibrary.ts`, `useBulkGeneration.ts` |
| Wizard document/template conversion | `frontend/src/utils/projectDocuments.ts` |
| Startup/analytics integration | `app/main.py`, `app/services/analytics_collector.py` |
| Verification | `tests/test_phase3_*.py`, `frontend/tests/phase3.test.ts`, `phase3.browser.tsx` and their runners |

`frontend/src/types/qrLogo.ts` only adds `star` and `fluid_organic` to the body-shape union because the already completed Phase 2 gallery uses those IDs. This fixes the existing production TypeScript mismatch; it does not add renderer implementations for those shapes. `frontend/package.json` adds Phase 3 test commands. No visual components were edited.

## Common contracts

Use `RenderingTreatment = 'classic_styled' | 'center_logo' | 'shape_silhouette' | 'image_qr'` in new feature documents. `image_qr` is a new rendering treatment, not an alias for a center logo or silhouette. The existing `StudioMode` union is unchanged. Micro-dots remain `center_logo` with `settings.center_style = 'watermark_dots'`.

`DesignSpec` contains `{ treatment, settings, artwork }`. Artwork roles are separate nullable IDs: `background`, `center_logo`, `silhouette_mask`. A design cannot combine these roles. Classic uses no artwork, center-logo optionally uses `center_logo`, silhouette requires `silhouette_mask`, and Image QR requires `background`.

Settings use the existing renderer's snake_case argument names. The backend validates them, materializes defaults and rejects unknown fields. Center/classic settings derive from the existing renderer signature; silhouette settings derive from `ShapeQRConfig`. Content, payload and scan-validation switches cannot be hidden inside a saved appearance. Use `wizardToProjectDocument` to translate the current wizard's camelCase controls; do not invent a second encoder or copy private form fields into a template.

Content remains `{ type: registryStableId, data: canonicalFields }`. Reuse the Phase 1 registry, validation helpers and endpoints described in `docs/PHASE1_CONTRACT.md`. Preview operations do not create projects, dynamic records or scan events. Static payloads remain untrackable. A software pass or limited result is not a physical-phone guarantee. Consumers must display the actual validation status, decoder states and limitations.

## A. Non-AI Image QR

### HTTP

| Method/path | Input/result |
| --- | --- |
| `POST /api/image-qr/prepare` | Multipart `background`; returns canonical PNG base64, width/height, byte count and media type |
| `POST /api/image-qr/generate` | Multipart `background`, `content_type`, `content_json`, `settings_json`, `validation_level` (`none`, `quick`, `full`; default `quick`) |
| `POST /api/studio/validate-artifact` | Existing artifact identity/fingerprint; deeper checks for exactly that generated artifact |
| `POST /api/studio/export` | Existing artifact identity/fingerprint, exact format and `width_mm`; checks the final exported composition |

Generation returns image data, real SVG, immutable temporary `artifact_id` / `artifact_fingerprint`, expiration, and a report. A rendered image can have failed software checks: `success` means rendering succeeded, not that scanning was confirmed. Upload/settings/capacity errors are actionable HTTP errors. Do not ignore `report.validation`.

Image inputs: actual decoded single-frame PNG/JPEG/WebP only, at most 8 MiB and 16 million pixels. Animated files and SVG uploads are rejected. Decode verification and EXIF orientation happen before use. Canonical PNG removes metadata/profiles and is bounded at 32 MiB. The hook retains the validated original upload so a compressed JPEG expanded to PNG does not exceed the subsequent 8 MiB upload limit. Stored assets are canonical PNG.

`ImageQRSettings` defaults/bounds:

| Fields | Default / accepted range |
| --- | --- |
| `width`, `height` | 900 each; 300-2048 px |
| `fit` | `cover`; or `contain` |
| `image_x`, `image_y` | .5; 0-1 crop anchor for cover / placement anchor for contain |
| `brightness`, `contrast` | 1; 0-2 |
| `canvas_color` | `#FFFFFF`; opaque `#RRGGBB` |
| `qr_size` | 500; 300-2000 px, quantized to complete modules |
| `qr_x`, `qr_y` | .5; 0-1 within the padded available canvas |
| `plate_color`, `plate_opacity`, `plate_padding` | `#FFFFFF`, 1, 12; opacity 0-1, padding 0-64 px |
| `foreground_color`, `error_correction` | `#000000`, `H`; opaque RGB and L/M/Q/H |

Requested QR size plus padding must fit the canvas. Actual dimensions/coordinates are reported in `applied_settings`: `qr_box` and `image_box` use `[x,y,width,height]`; `source_crop_box` uses the same convention in source-image coordinates. Reports include requested/applied settings, module quantization messages, four-module external quiet zone and functional-region protection.

Composition preserves every encoded dark module and opaque functional light cells, with an opaque white external quiet zone. The background can show through unprotected light data cells under the adjustable contrast plate. No generated artwork, arbitrary dark-module erasure, image-area recovery claim or promise of readable arbitrary image art is made.

PNG, JPEG, lossless WebP, SVG and PDF use the existing checked export pipeline. SVG and PDF contain real vector QR geometry with embedded raster background artwork. Image QR's canvas is opaque; source alpha is composited against `canvas_color`. JPEG uses its actual matte/compression. Existing center/silhouette exports retain their existing transparency behavior. PDF final-byte verification requires the existing CairoSVG/Cairo and Poppler tools; missing support is an explicit error, with no substitute format. EPS is unsupported.

### Wizard hook

```tsx
const image = useImageQRCode({ livePreview: true, delayMs: 400 });
// Content: use the shared registry/form helpers.
image.setContent({ type: 'url', data: { url: 'https://example.com/menu' } });
// Logo step: invoked from the upload handler.
await image.prepareBackground(file);
// Style step: invoked from control handlers.
image.updateSettings({ fit: 'cover', qr_x: .8, plate_opacity: .95 });
// Export step: returns { blob, filename, metadata }, or null for a superseded export.
const download = await image.exportResult('pdf', 100);
```

Call setters in event handlers/effects, not on every render. `livePreview` is opt-in; `preview()` works explicitly. Rendering is debounced (minimum 200 ms), deeper checks run after 1200 ms of stability, and export always checks the actual final format. Render, validation and export have separate states; `stale` invalidates prior validation. Cancellation plus sequence checks prevent older work from replacing newer work, even if transport cancellation arrives too late. Observe `error` and the requested/applied report.

This direct image hook encodes static content. For an explicitly saved dynamic binding, use the private saved-project preview below; it validates that binding without creating one. Do not mark a direct image preview trackable.

## B. Saved projects and templates

### Access and migrations

The baseline application has no user login/tenant ownership model. New management endpoints use one private operator owner (`local-operator`). Without configuration, they require an actual loopback peer, a loopback host/origin and no forwarding headers. Remote/proxied management requires `QRSTUDIO_MANAGEMENT_TOKEN` and `Authorization: Bearer <token>`. When configured, the token is required locally too. New private responses use `Cache-Control: private, no-store`. This is single-operator access, not a new multi-tenant account system. Existing dynamic/public routes and their access behavior are unchanged.

For remote frontend integration, keep the token in caller session memory:

```ts
const management = createManagementApi(() => sessionToken);
const bulkClient = createBulkApi(management);
// Pass stable client instances into useProjectLibrary/useBulkGeneration.
```

Normal application startup runs the additive, idempotent migration and marks interrupted bulk jobs for explicit retry. `upgrade(engine)` also accepts a temporary engine. New tables are `studio_schema_migrations`, `studio_artwork`, `studio_projects`, `studio_project_revisions`, `studio_templates`, `studio_bulk_jobs`, `studio_bulk_rows`. Migration versions 1 and 2 add these tables only. Legacy dynamic records and scan tables are neither reset nor rewritten. The existing database was not used by verification; tests use disposable databases.

### Versioned document

```json
{
  "schema_version": 1,
  "content": { "type": "url", "data": { "url": "https://example.com/menu" } },
  "delivery": { "mode": "static", "tier": "free", "dynamic_slug": null },
  "render": {
    "treatment": "image_qr",
    "settings": { "width": 900, "height": 900, "qr_size": 500 },
    "artwork": { "background": "immutable-artwork-id" }
  },
  "export_settings": { "format": "pdf", "width_mm": 100 }
}
```

Create/update normalizes rendering defaults. `ProjectDocument` holds content, delivery, appearance, artwork IDs and export preferences. Document version is separate from optimistic `revision`. A future unsupported schema version is rejected. A saved/reopened project always returns `requires_regeneration: true` and `validation: null`; saved configurations never restore scan evidence as current.

All following paths have `/api/manage` prefix:

| Paths | Operations |
| --- | --- |
| `/artwork`, `/artwork/{id}` | Upload (`file`, `role` multipart), list metadata, retrieve canonical PNG, delete unused artwork |
| `/projects`, `/projects/{id}` | Save, list summaries, reopen full document, update, delete |
| `/projects/{id}/duplicate`, `/projects/{id}/revisions` | Duplicate and inspect complete revision documents |
| `/projects/{id}/preview` | POST `{expected_revision, validation_level}`; rebuild with stored artwork and return a checked artifact |
| `/templates`, `/templates/{id}` | Save/list/reopen/update/delete appearance-only templates |
| `/templates/{id}/duplicate` | Duplicate appearance and immutable artwork references |
| `/projects/{id}/apply-template` | POST `{template_id, expected_revision}`; save a new project revision changing only appearance |

Project writes are `{title, document}`; updates also require `expected_revision`. Template writes are `{title, appearance}` and updates require `expected_revision`. Revision mismatches return 409 without overwriting edits. Titles are 1-120 characters. Limits per operator: 100 projects, 50 templates, 32 artwork assets / 128 MiB; configurations at most 64 KiB, appearance at most 48 KiB. Artwork deduplication is scoped to owner and role.

Saved/bulk output is bounded at 300-2048 px before existing framing. Center-logo ratios, padding, module scale, image adjustments and gradients are validated; gradient stops are limited to 2-16. Silhouette tiles must be 60-512 px after scaling, with at least 20 px stride, at most 1600 estimated tiles, at most 8x antialiasing and 4x mask processing. Extreme center-logo crop aspect ratios above 16:1 require preparing the crop first or choosing contain. Existing unsupported renderer choices fail explicitly; in particular `star` and `fluid_organic` are gallery IDs without center-renderer geometry in the completed baseline.

Templates carry only `DesignSpec`. Both backend `apply_template` and frontend `applyTemplateAppearance` replace only `render`; destinations, contacts, passwords, payment data, dynamic bindings and export preferences remain intact. Artwork is immutable and role checked.

Deletion rules:

- Deleting a project permanently removes its document and revision history. Artwork and existing dynamic records remain.
- Duplicating a project copies its full configuration/artwork references but clears `dynamic_slug`, avoiding a silently shared editable destination. Dynamic delivery still requires an explicit binding.
- Deleting a template leaves artwork and all already applied project designs intact.
- Artwork cannot be deleted while referenced by a project, its revision history, a template or a retained bulk workspace. Remove those references/records explicitly first. There is no cascading deletion of shared artwork.

A dynamic project preview requires an active existing binding whose canonical destination/type still match the project. Otherwise it returns 409 requesting explicit dynamic creation/update through the existing workflow. Preview does not create or change a binding and does not record a scan.

### Frontend save/reopen

```tsx
const library = useProjectLibrary();
const role = studio.config.studioMode === 'shape_silhouette' ? 'silhouette_mask' : 'center_logo';
const asset = studio.logoFile ? await managementApi.uploadArtwork(studio.logoFile, role) : null;
const document = wizardToProjectDocument(studio.config, asset ? { [role]: asset.id } : {});
const saved = await library.save('My project', document); // optional third argument: existing SavedProject

const restored = await library.reopen(saved.id); // newest request wins; includes real Files
if (restored) {
  studio.resetResult();
  studio.setLogoFile(restored.artwork.center_logo ?? restored.artwork.silhouette_mask ?? null);
  studio.updateConfig(projectToWizardPatch(restored.project.document, publicBaseUrl));
  // Regenerate using the existing preview lifecycle before displaying current scan evidence.
}
```

For Image QR, restore `document.content`, `document.render.settings` and `restored.artwork.background` through the image hook setters. Use `imageProjectDocument(content, settings, backgroundAssetId)` when saving. `projectToWizardPatch` deliberately rejects Image QR instead of coercing it into an existing mode. To reproduce every backend-only advanced setting or render a bound dynamic project, use `managementApi.previewProject(id, revision)`, then the existing artifact validation/export adapters. Regenerate after server restarts/artifact expiration (temporary artifacts expire after 30 minutes or cache eviction).

`useProjectLibrary` exposes refresh, reopen, save, duplicate, remove, saveTemplate, applyTemplate and template CRUD through `api`. The adapter also exposes artwork CRUD and project revisions. Applying an unsaved template uses the pure `applyTemplateAppearance(document, template)` helper and leaves persistence explicit.

## C. Separate bounded bulk workspace

All paths have `/api/manage/bulk` prefix and the same private access dependency:

| Method/path | Behavior |
| --- | --- |
| `GET /sample.csv?content_type=url` | Registry-derived UTF-8 example, including a filename column |
| `POST /parse` | Multipart `file`; parsed table and explicit limits, no execution |
| `POST /preview` | Validate mapping/design/content per row; no persistence, dynamic creation or scans |
| `POST /jobs` | Persist an immutable planned workspace using `idempotency_key`; no execution |
| `GET /jobs`, `GET /jobs/{id}` | Durable progress, row outcomes and verification evidence |
| `POST /jobs/{id}/start` | Explicitly submit a planned workspace |
| `POST /jobs/{id}/retry` | Retry eligible unfinished/failed rows; preserve successes and prior dynamic bindings |
| `POST /jobs/{id}/cancel` | Cooperative cancellation; poll until terminal |
| `GET /jobs/{id}/download` | Terminal ZIP: successful files plus complete `manifest.json` |
| `DELETE /jobs/{id}` | Delete planned/terminal workspace and output; retain dynamic records |

`BulkInput` contains `table: {headers, rows}`, default `content_type`, `mapping`, one `design` OR `template_id`, `delivery`, `format`, optional `width_mm`. `POST /jobs` additionally requires `idempotency_key`. The template is resolved and copied into the immutable workspace; later template edits cannot change that job. The server derives redirect base URLs from `QRSTUDIO_PUBLIC_BASE_URL` or the request base. Use the configured public URL behind a proxy. Existing dynamic slugs cannot be shared across rows.

Mapping is **registry field ID -> CSV header**. Reserved mappings `__content_type` and `__filename` select a per-row content type and filename label. For mixed rows, each content type uses its applicable mapped fields. Defaults/examples come from the existing registry; booleans accept true/false or 1/0. Empty optional cells stay optional; payloads and intentional spaces are not truncated.

UTF-8 with optional BOM, standard comma delimiter and quoted multiline values are supported. Limits: 256 KiB upload, 50 data records, 32 columns, 8192 UTF-8 bytes/cell, 128 bytes/header, unique case-insensitive headers; JSON tables at most 512 KiB. Blank/short/long/invalid records are represented as failed rows, never skipped. Oversized/malformed/invalid-encoding input is rejected explicitly. Preview includes source record number, canonical data, payload or field errors, filename, `tracking_requested` and `trackable: false` (no record exists yet).

Filenames use a collision-proof row prefix, sanitized label and exact extension, e.g. `0001-menu.png`, `0002-menu.png`. ZIP entries cannot traverse directories. The manifest includes every row's outcome, attempts, errors, byte count, dynamic slug if bound, and real final-export validation. It omits content data and decoded payloads. Invalid/failed rows have no successful file. A ZIP may contain just the manifest if every row fails. Preserve and display partial failures.

### Hook example

```tsx
const bulk = useBulkGeneration(); // independent of main wizard state
const parsed = await bulk.parse(csvFile);
bulk.configure({
  table: parsed.table, content_type: 'url', mapping: { url: 'Destination', __filename: 'Name' },
  design: sharedProjectDocument.render, delivery: { mode: 'static', tier: 'free' }, format: 'png'
});
// In the next event handler/render, after configure has committed:
const rows = await bulk.validate();
// Explicit Run button:
await bulk.execute(); // create with stable key, then start; progress polling is bounded
// Render bulk.job.rows, including failures and measured validation.
const download = await bulk.download(); // {blob, filename} or null if superseded
```

`configure` starts a new workspace/key and clears previous results. Repeating `execute` with the same input/key reuses the same persisted job. `openJob(id)` clears local draft input and loads existing progress; `start()` starts an opened planned job. `retry()`, `cancel()`, `download()`, `list()` and `remove()` operate on selected jobs. Changed configuration, unmount and new selections invalidate older responses/downloads. Polls run only for queued/running/cancel-requested jobs, normally every 1.5 seconds, backing off on errors.

One in-process worker handles rows sequentially; two execution slots allow one running and one queued workspace. A full queue returns 429, leaving the planned job retryable. Limits: 10 retained workspaces/operator, 3 attempts/row, 5 MiB/file, 32 MiB/workspace, 180-second execution budget checked between rows. Cancellation is checked between rows and before committing a rendered file; a running renderer is not forcibly killed. Upload/resolution/tile/output bounds apply regardless of the time budget.

Job states: `planned`, `queued`, `running`, `cancel_requested`, `cancelled`, `completed`, `partial_failed`, `failed`, `interrupted`. Row states: `pending`, `processing`, `completed`, `failed_validation`, `failed_render`, `failed_export`, `failed_limit`, `cancelled`, `interrupted`. Completed means the actual exported composition decoded the intended payload; retain its detailed pass/limited evidence rather than claiming every robustness scenario passed.

Retry keeps successful files, skips invalid source rows, respects the attempt limit and reuses the row's previously committed dynamic record. A changed/deleted/disabled dynamic record is an explicit row failure, never silently replaced or overwritten. Correcting CSV/content/design requires a new workspace/key. Cancellation or deleting workspaces does not delete already created dynamic records. On restart, queued/running work becomes interrupted and needs explicit retry. This is a single-process worker contract; distributed/multi-process workers and automatic background resumption are outside this phase.

## D. Analytics

`parse_geolocation` now defaults to `{country: 'Unknown', city: 'Unknown'}`. Geolocation headers are accepted only when the actual peer matches the explicit comma-separated IP/CIDR allowlist `QRSTUDIO_TRUSTED_PROXY_IPS`. Configure only a proxy that strips/replaces inbound location headers. Invalid/missing country data stays Unknown; missing/invalid city data stays Unknown. No fake fallback geography or external lookup is used. Historical events are untouched. Direct static generation remains untrackable; existing explicit dynamic redirect scans retain the existing collector behavior.

## Verification and remaining limits

- Each workstream was verified before proceeding to the next: image generation/exports, project/template persistence, bulk execution, analytics.
- Phase 3 backend suite: 32 passed, including all five real image exports, module/functional/quiet-zone protection at zero plate opacity, actionable failures, save/reopen/artwork round trips, revisions/conflicts/deletion, temporary legacy migration preservation, template privacy, all 57 registry sample CSVs, mixed content/validity, filename collisions, ZIP manifests, retries without duplicate dynamic rows, external destination edits, queue/output/attempt bounds, cancellation/restart and connected management handlers.
- Broad backend regression run: 235 passed, one historical source-hash guard deselected. Two final targeted Phase 3 checks were subsequently added and passed in the 32-check run.
- Frontend contracts: 6 existing + 4 new passed. Mounted Chromium hook scenarios: 3 existing + 3 new passed, no console/runtime errors. Production TypeScript/Vite build passed using a temporary output directory, preserving the user's existing `frontend/dist` work.
- Four legacy `TestClient` modules (`test_api.py`, `test_center_logo_api.py`, `test_dynamic_qr.py`, `test_shape_qr_api.py`) cannot execute here because this sandbox blocks the OS socketpair used by AnyIO. Real ASGI multipart routes and direct synchronous management handlers were exercised instead. The historical hash guard predates the already changed Phase 1/2 sources; its fixtures were left unchanged. A live listening-server end-to-end test remains for an unrestricted environment.
- Physical-phone and print testing remain necessary for actual usage. Arbitrary backgrounds, low contrast, undersized dense payloads and clipped decorative silhouette combinations can fail software checks; failures remain explicit and bulk does not package a successful file for them.
- No hosted uploads/pages, AI generation, distributed workers, multi-tenant authentication, automatic dynamic creation during preview, arbitrary combined background+center-logo+silhouette treatment or new body-shape geometry is introduced.

Reproduce relevant checks:

```powershell
.venv\Scripts\python.exe -m pytest -q tests/test_phase3_image.py tests/test_phase3_projects.py tests/test_phase3_bulk.py tests/test_phase3_analytics.py tests/test_phase3_routes.py
npm --prefix frontend test
npm --prefix frontend run test:phase3
npm --prefix frontend run test:browser
npm --prefix frontend run test:phase3:browser
npm --prefix frontend run build -- --outDir C:/Users/chauh/AppData/Local/Temp/qrstudio-phase3-build
```

Browser runners accept `PLAYWRIGHT_MODULE_PATH` and `PLAYWRIGHT_CHROMIUM_EXECUTABLE` for an existing installation. No runtime or AI packages were added.
