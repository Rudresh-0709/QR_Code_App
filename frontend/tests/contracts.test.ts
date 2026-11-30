import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RequestGate } from '../src/utils/requestGate';
import { qrLogoApi } from '../src/services/qrLogoApi';
import { getContentDataForSync, getRawContentPayload } from '../src/utils/payload';
import { DEFAULT_CONFIG, computeConfigSnapshot } from '../src/hooks/useGenerateQRCodeLogo';
import { contentDefaults, searchContentTypes, validateContentFields } from '../src/utils/contentRegistry';

test('older requests cannot overwrite a newer result, even without transport cancellation', async () => {
  const gate = new RequestGate(); let latest = '';
  let resolveOld!: (value: string) => void;
  const oldRequest = gate.begin();
  const old = new Promise<string>(resolve => { resolveOld = resolve; }).then(value => { if (oldRequest.isCurrent()) latest = value; });
  const nextRequest = gate.begin();
  await Promise.resolve('new').then(value => { if (nextRequest.isCurrent()) latest = value; });
  resolveOld('old'); await old;
  assert.equal(latest, 'new'); assert.equal(oldRequest.signal.aborted, true);
  gate.invalidate(); assert.equal(nextRequest.isCurrent(), false);
});

test('all rendering controls and actual file identity invalidate configuration snapshots', () => {
  const original = computeConfigSnapshot(DEFAULT_CONFIG, null);
  for (const change of [{ tileSize: 110 }, { moduleSpacing: 1 }, { backgroundColor: '#cccccc' }, { density: 0.5 },
    { errorCorrection: 'L' as const }, { skipScanValidation: true }, { plainText: 'new' }]) {
    assert.notEqual(computeConfigSnapshot({ ...DEFAULT_CONFIG, ...change }, null), original);
  }
  assert.equal(computeConfigSnapshot({ ...DEFAULT_CONFIG, downloadFormat: 'pdf' }, null), original);
  const a = new File(['a'], 'logo.png', { lastModified: 1 });
  const b = new File(['b'], 'logo.png', { lastModified: 1 });
  assert.notEqual(computeConfigSnapshot(DEFAULT_CONFIG, a), computeConfigSnapshot(DEFAULT_CONFIG, b));
});

test('legacy forms adapt to canonical fields without dropping contact or phone data', () => {
  assert.deepEqual(getContentDataForSync({ ...DEFAULT_CONFIG, contentType: 'phone', payload: '+919876543210' }), { phone: '+919876543210' });
  const data = getContentDataForSync({ ...DEFAULT_CONFIG, contentType: 'vcard', vcardData: { ...DEFAULT_CONFIG.vcardData!, firstName: 'Jane', jobTitle: 'Engineer' } });
  assert.equal(data.first_name, 'Jane'); assert.equal(data.job_title, 'Engineer');
  const payload = getRawContentPayload({ ...DEFAULT_CONFIG, contentType: 'wifi', wifiData: { ssid: 'A;B', password: 'p:a', encryption: 'WPA' } });
  assert.ok(payload.includes('S:A\\;B;P:p\\:a;'));
});

test('schema helpers render defaults, search aliases and report required errors', () => {
  const schema: any = { id: 'upi', category: 'payment', label: 'UPI', aliases: ['bhim'], dynamic: false,
    fields: [{ id: 'pa', default: '', required: true, kind: 'text', pattern: null, options: [] }] };
  assert.deepEqual(contentDefaults(schema), { pa: '' });
  assert.equal(searchContentTypes([schema], 'bhim')[0].id, 'upi');
  assert.equal(validateContentFields(schema, {}, true).valid, false);
});

test('preview adapter cancels, passes preview level and creates no dynamic record', async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    calls.push({ url: String(input), init });
    return new Response(JSON.stringify({ artifact_id: 'id' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  try {
    const controller = new AbortController();
    await qrLogoApi.generateCenterLogoQR('https://example.com', null, { ...DEFAULT_CONFIG, isDynamic: true, skipScanValidation: true }, controller.signal, 'quick');
    assert.equal(calls.length, 1); assert.ok(calls[0].url.includes('/center-logo/generate'));
    assert.equal(calls[0].init?.signal, controller.signal);
    const form = calls[0].init?.body as FormData;
    assert.equal(form.get('validation_level'), 'quick');
    assert.equal(form.get('verify_scannability'), 'false');
  } finally { globalThis.fetch = oldFetch; }
});

test('artifact export sends only identity and rejects wrong format or identity', async () => {
  const oldFetch = globalThis.fetch; let body: any;
  globalThis.fetch = async (_input, init) => {
    body = JSON.parse(String(init?.body));
    return new Response('png', { status: 200, headers: { 'X-QR-Export': JSON.stringify({ artifact_id: 'id', format: 'jpeg' }) } });
  };
  try {
    await assert.rejects(qrLogoApi.exportArtifact({ artifact_id: 'id', artifact_fingerprint: 'fp', image_base64: 'huge' } as any, 'png'), /mismatch/);
    assert.equal(body.image_base64, undefined);
    assert.equal(body.artifact_fingerprint, 'fp');
  } finally { globalThis.fetch = oldFetch; }
});
