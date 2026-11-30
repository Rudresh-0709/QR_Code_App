// Mount the production hook with deterministic service responses, without a backend.
import React, { useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useGenerateQRCodeLogo } from '../src/hooks/useGenerateQRCodeLogo';
import { qrLogoApi } from '../src/services/qrLogoApi';
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
const bytes = Uint8Array.from(atob(png), char => char.charCodeAt(0));
const test: any = { requests: [], hold: false, validations: 0, sampleResolve: null, ready: false };
const file = (name: string) => new File([bytes], name, { type: 'image/png' });
qrLogoApi.checkHealth = async () => true;
qrLogoApi.listContentTypes = async () => [];
qrLogoApi.fetchTileLimits = async () => null;
qrLogoApi.validateContent = async (_type, data) => ({ valid: true, field_errors: {}, payload: String(data.url || data.text || '') });
qrLogoApi.validateArtifact = async () => {
  test.validations++;
  return { status: 'software_checks_passed', scannable: true, matches_expected: true, robustness_score: 1,
    robustness_performed: true, physical_phone_guarantee: false, decoder_states: {}, decoders_tested: [], decoders_passed: [] };
};
qrLogoApi.fetchSampleLogo = () => new Promise(resolve => { test.sampleResolve = (name: string) => {
  const sample = file(name); resolve({ file: sample, previewUrl: URL.createObjectURL(sample) });
}; });
qrLogoApi.generateCenterLogoQR = (payload, _file, _config, signal) => {
  const id = `artifact-${test.requests.length + 1}`;
  const data = { success: true, artifact_id: id, artifact_fingerprint: id, artifact_expires_in: 1800,
    image_base64: `data:image/png;base64,${png}`, debug_image_base64: '', generation_time_ms: 1,
    report: { payload, scan_status: 'limited_scan_reliability', requested_settings: {}, applied_settings: {} } } as any;
  return new Promise(resolve => {
    test.requests.push({ payload, signal, resolve: () => resolve(data) });
    if (!test.hold) resolve(data);
  });
};
function Fixture() {
  const [live, setLive] = useState(false);
  const studio = useGenerateQRCodeLogo({ livePreview: live, previewDelayMs: 150, validationDelayMs: 500 });
  useLayoutEffect(() => { Object.assign(test, { studio, setLive, selectFile: (name: string) => studio.setLogoFile(file(name)), ready: true }); });
  return <main><h1>QR Studio hook regression checks</h1><p>Mode: {live ? 'live' : 'manual'}</p>
    <output id="preview-state">{studio.previewState}</output><p id="selected-file">{studio.logoFile?.name || 'No file'}</p>
    <p id="artifact">{studio.result?.artifact_id || 'No artifact'}</p><p id="validation-state">{studio.validationState}</p>
    <p id="error">{studio.error || 'No error'}</p></main>;
}
(window as any).__hookTest = test;
createRoot(document.getElementById('root')!).render(<Fixture />);
