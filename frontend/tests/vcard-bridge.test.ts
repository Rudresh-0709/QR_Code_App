import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG } from '../src/hooks/useGenerateQRCodeLogo';
import { getEffectivePayload, getRawContentPayload } from '../src/utils/payload';
import { wizardToProjectDocument, projectToWizardPatch } from '../src/utils/projectDocuments';
import { qrLogoApi } from '../src/services/qrLogoApi';

test('Toggle OFF: original vCard payload remains unchanged and embeds all contact details', () => {
  const config = {
    ...DEFAULT_CONFIG,
    contentType: 'vcard',
    useShortUrlBridge: false,
    vcardData: {
      firstName: 'Sherlock',
      lastName: 'Holmes',
      phone: '+44 20 7224 3688',
      email: 'sherlock@bakerstreet.co.uk',
      company: 'Consulting Detective Ltd',
      jobTitle: 'Consulting Detective',
      website: 'https://bakerstreet.co.uk',
      address: '221B Baker St, London NW1 6XE, UK',
    },
  };

  const payload = getEffectivePayload(config);
  assert.ok(payload.startsWith('BEGIN:VCARD'));
  assert.ok(payload.includes('FN:Sherlock Holmes'));
  assert.ok(payload.includes('+44 20 7224 3688'));
  assert.ok(payload.includes('sherlock@bakerstreet.co.uk'));
  assert.ok(payload.includes('221B Baker St'));
  assert.ok(payload.includes('END:VCARD'));
  assert.equal(payload, getRawContentPayload(config));
});

test('Toggle ON: effective QR payload contains the configured short URL, not embedded contact details', () => {
  const shortUrl = 'https://qr.example.com/c/H9x2K4L';
  const config = {
    ...DEFAULT_CONFIG,
    contentType: 'vcard',
    useShortUrlBridge: true,
    bridgeId: 'H9x2K4L',
    bridgeShortUrl: shortUrl,
    vcardData: {
      firstName: 'Sherlock',
      lastName: 'Holmes',
      phone: '+44 20 7224 3688',
      email: 'sherlock@bakerstreet.co.uk',
    },
  };

  const payload = getEffectivePayload(config);
  assert.equal(payload, shortUrl);
  assert.ok(!payload.includes('BEGIN:VCARD'));
  assert.ok(!payload.includes('Sherlock'));
});

test('Toggle ON with failed/pending generation does NOT silently fall back to embedded vCard QR', () => {
  const config = {
    ...DEFAULT_CONFIG,
    contentType: 'vcard',
    useShortUrlBridge: true,
    bridgeShortUrl: undefined,
    bridgeError: 'Network failure: could not reach bridge service',
    vcardData: {
      firstName: 'Sherlock',
      lastName: 'Holmes',
      phone: '+44 20 7224 3688',
      email: 'sherlock@bakerstreet.co.uk',
    },
  };

  const payload = getEffectivePayload(config);
  // Must return empty string so preview/generation halts with an error instead of silently generating direct vCard
  assert.equal(payload, '');
  assert.notEqual(payload, getRawContentPayload(config));
});

test('Changing toggle state does not erase entered contact information', () => {
  const contactData = {
    firstName: 'Ada',
    lastName: 'Lovelace',
    phone: '+44 1234 567890',
    email: 'ada@computing.org',
    company: 'Analytical Engines',
    jobTitle: 'First Programmer',
    website: 'https://analytical.org',
    address: 'London, UK',
  };

  // Start with toggle OFF
  let config = {
    ...DEFAULT_CONFIG,
    contentType: 'vcard',
    useShortUrlBridge: false,
    vcardData: { ...contactData },
  };
  assert.equal(config.vcardData.firstName, 'Ada');
  assert.ok(getEffectivePayload(config).includes('Ada Lovelace'));

  // Switch toggle ON
  config = {
    ...config,
    useShortUrlBridge: true,
    bridgeId: 'Ada1843',
    bridgeShortUrl: 'https://qr.example.com/c/Ada1843',
  };
  assert.deepEqual(config.vcardData, contactData);
  assert.equal(getEffectivePayload(config), 'https://qr.example.com/c/Ada1843');

  // Switch toggle back to OFF
  config = {
    ...config,
    useShortUrlBridge: false,
  };
  assert.deepEqual(config.vcardData, contactData);
  assert.ok(getEffectivePayload(config).includes('Ada Lovelace'));
});

test('Project document persistence: preserves bridge mode and restores short URL and ID on reopen', () => {
  const config = {
    ...DEFAULT_CONFIG,
    contentType: 'vcard',
    useShortUrlBridge: true,
    bridgeId: 'BridgeSlug123',
    bridgeShortUrl: 'https://qr.example.com/c/BridgeSlug123',
    vcardData: {
      firstName: 'Grace',
      lastName: 'Hopper',
      phone: '+1 703 555 0100',
      email: 'hopper@navy.mil',
      company: 'US Navy',
      jobTitle: 'Rear Admiral',
      website: 'https://navy.mil',
      address: 'Arlington, VA',
    },
  };

  const document = wizardToProjectDocument(config, {});
  assert.equal(document.delivery.mode, 'dynamic');
  assert.equal(document.delivery.dynamic_slug, 'BridgeSlug123');
  assert.equal(document.content.type, 'vcard');
  assert.equal(document.content.data.first_name, 'Grace');

  // Restore via projectToWizardPatch
  const restored = projectToWizardPatch(document, 'https://qr.example.com');
  assert.equal(restored.useShortUrlBridge, true);
  assert.equal(restored.bridgeId, 'BridgeSlug123');
  assert.equal(restored.bridgeShortUrl, 'https://qr.example.com/c/BridgeSlug123');
  assert.equal(restored.vcardData?.firstName, 'Grace');
  assert.equal(restored.vcardData?.lastName, 'Hopper');
  assert.equal(restored.vcardData?.phone, '+1 703 555 0100');
});

test('Static vCard projects remain static when saved and reopened', () => {
  const config = {
    ...DEFAULT_CONFIG,
    contentType: 'vcard',
    useShortUrlBridge: false,
    vcardData: {
      firstName: 'Nikola',
      lastName: 'Tesla',
      phone: '+1 212 555 0199',
      email: 'tesla@wardenclyffe.org',
    },
  };

  const document = wizardToProjectDocument(config, {});
  assert.equal(document.delivery.mode, 'static');
  assert.equal(document.delivery.dynamic_slug, undefined);

  const restored = projectToWizardPatch(document, 'https://qr.example.com');
  assert.equal(restored.useShortUrlBridge, false);
  assert.equal(restored.bridgeId, undefined);
  assert.equal(restored.vcardData?.firstName, 'Nikola');
});

test('API client createOrUpdateVCardBridge sends correct request payload', async () => {
  const previousFetch = globalThis.fetch;
  let capturedUrl = '';
  let capturedBody: any = null;

  globalThis.fetch = async (input, init) => {
    capturedUrl = String(input);
    capturedBody = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({
      id: 'abc789',
      short_url: 'https://qr.example.com/c/abc789',
      vcard: 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Alan Turing\r\nEND:VCARD\r\n',
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  try {
    const res = await qrLogoApi.createOrUpdateVCardBridge({
      first_name: 'Alan',
      last_name: 'Turing',
      phone: '+44 1625 555000',
      email: 'alan@bletchley.uk',
      bridge_id: 'existing_id_123',
    });

    assert.ok(capturedUrl.includes('/api/vcard-bridge'));
    assert.equal(capturedBody.first_name, 'Alan');
    assert.equal(capturedBody.bridge_id, 'existing_id_123');
    assert.equal(res.id, 'abc789');
    assert.equal(res.short_url, 'https://qr.example.com/c/abc789');
  } finally {
    globalThis.fetch = previousFetch;
  }
});
