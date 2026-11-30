import { test, describe } from 'node:test';
import assert from 'node:assert';
import {
  CARD_DIMENSIONS,
  CARD_TEMPLATES,
  FONT_PAIRINGS,
  COLOR_PALETTES,
  getContrastRatio,
  getContrastRating,
} from '../src/utils/cardPresets';
import { computeCardQRPayload } from '../src/utils/qrCardSync';
import { computeImpositionGrid } from '../src/services/cardPdfGenerator';
import { runCardPreflight } from '../src/utils/cardPreflight';
import {
  STORAGE_KEY_V1,
  STORAGE_KEY_V2,
  createCardHistory,
  loadVisitingCardFromStorage,
  migrateCardV1ToV2,
  pushCardHistory,
  redoCardHistory,
  undoCardHistory,
} from '../src/utils/cardMigration';
import { VisitingCardData, VisitingCardDocumentV2 } from '../src/types/visitingCard';
import {
  HTML_STARTER_PRESETS,
  buildCardCssVariables,
  deleteCustomHtmlTemplate,
  exportCardAsStandaloneHtml,
  renderHtmlCardSide,
  sanitizeCardCss,
  sanitizeCardHtml,
  upsertCustomHtmlTemplate,
} from '../src/utils/htmlCardTemplate';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { VisitingCardRenderer } from '../src/components/visiting-cards/VisitingCardRenderer';
import { DEFAULT_CARD_DATA } from '../src/utils/cardPresets';

describe('Visiting Card Presets & Standards', () => {
  test('QR hero template respects the selected QR placement', () => {
    const card = { ...DEFAULT_CARD_DATA, templateId: 'qr-hero', qrPlacement: 'none' as const };
    const withoutQr = renderToStaticMarkup(React.createElement(VisitingCardRenderer, { card, side: 'back', qrDataUrl: 'data:image/png;base64,abc' }));
    assert.ok(!withoutQr.includes('alt="QR Code"'));
    const withQr = renderToStaticMarkup(React.createElement(VisitingCardRenderer, { card: { ...card, qrPlacement: 'back_hero' }, side: 'back', qrDataUrl: 'data:image/png;base64,abc' }));
    assert.ok(withQr.includes('alt="QR Code"'));
    assert.ok(withQr.includes(`width:${Math.round(card.qrSizeMm * 3.7795)}px`));
    for (const template of CARD_TEMPLATES) {
      const front = renderToStaticMarkup(React.createElement(VisitingCardRenderer, { card: { ...card, templateId: template.id, qrPlacement: 'front_corner' }, side: 'front', qrDataUrl: 'data:image/png;base64,abc' }));
      assert.ok(front.includes('alt="QR Code"'), `${template.id} should render the front QR`);
    }
  });
  test('all standard card dimensions are defined with valid print bleed and margins', () => {
    assert.ok(CARD_DIMENSIONS.us_standard, 'US standard must exist');
    assert.strictEqual(CARD_DIMENSIONS.us_standard.widthMm, 88.9);
    assert.strictEqual(CARD_DIMENSIONS.us_standard.heightMm, 50.8);
    assert.strictEqual(CARD_DIMENSIONS.us_standard.bleedMm, 3.175);

    assert.ok(CARD_DIMENSIONS.eu_standard, 'EU standard must exist');
    assert.strictEqual(CARD_DIMENSIONS.eu_standard.widthMm, 85.0);
    assert.strictEqual(CARD_DIMENSIONS.eu_standard.heightMm, 55.0);

    assert.ok(CARD_DIMENSIONS.square, 'Square standard must exist');
    assert.strictEqual(CARD_DIMENSIONS.square.widthMm, 63.5);
  });

  test('all 8 launch templates have unique IDs, categories, and typography defaults', () => {
    assert.strictEqual(CARD_TEMPLATES.length, 8);
    const ids = new Set(CARD_TEMPLATES.map((t) => t.id));
    assert.strictEqual(ids.size, 8, 'All template IDs must be unique');

    for (const tpl of CARD_TEMPLATES) {
      assert.ok(tpl.id, 'Template must have an id');
      assert.ok(tpl.name, 'Template must have a name');
      assert.ok(tpl.defaultFontHeading, 'Template must have default heading font');
      assert.ok(tpl.defaultFontBody, 'Template must have default body font');
      assert.ok(tpl.defaultBgColor.startsWith('#'), 'Default background must be a hex color');
      assert.ok(tpl.defaultAccent.startsWith('#'), 'Default accent must be a hex color');
    }
  });

  test('all 7 templates render distinct Front & Back markup in landscape and portrait with logoUrl', () => {
    const frontMarkups = new Set<string>();
    for (const template of CARD_TEMPLATES) {
      for (const orientation of ['landscape', 'portrait'] as const) {
        const cardWithLogo: VisitingCardData = {
          ...DEFAULT_CARD_DATA,
          templateId: template.id,
          orientation,
          logoUrl: 'data:image/png;base64,logo123',
        };
        const frontHtml = renderToStaticMarkup(
          React.createElement(VisitingCardRenderer, { card: cardWithLogo, side: 'front', qrDataUrl: 'data:image/png;base64,abc' })
        );
        const backHtml = renderToStaticMarkup(
          React.createElement(VisitingCardRenderer, { card: cardWithLogo, side: 'back', qrDataUrl: 'data:image/png;base64,abc' })
        );
        assert.ok(frontHtml.includes(cardWithLogo.fullName), `${template.id} (${orientation}) front should render fullName`);
        assert.ok(frontHtml.includes('data:image/png;base64,logo123'), `${template.id} (${orientation}) front should render logoUrl`);
        assert.ok(backHtml.length > 0, `${template.id} (${orientation}) back should render`);
        if (orientation === 'landscape') {
          frontMarkups.add(frontHtml);
        }
      }
    }
    assert.strictEqual(frontMarkups.size, 8, 'All 8 templates must produce distinct front layouts');
  });

  test('curated font pairings and color palettes are valid', () => {
    assert.ok(FONT_PAIRINGS.length >= 5);
    for (const fp of FONT_PAIRINGS) {
      assert.ok(fp.headingFont);
      assert.ok(fp.bodyFont);
    }

    assert.ok(COLOR_PALETTES.length >= 6);
    for (const pal of COLOR_PALETTES) {
      assert.ok(pal.bg.startsWith('#'));
      assert.ok(pal.accent.startsWith('#'));
    }
  });

  test('WCAG contrast ratio computation calculates accurate scores', () => {
    // Pure Black on Pure White -> 21:1 (AAA)
    const ratioHigh = getContrastRatio('#FFFFFF', '#000000');
    assert.ok(ratioHigh > 20);
    const ratingHigh = getContrastRating(ratioHigh);
    assert.strictEqual(ratingHigh.score, 'AAA');

    // Navy Executive (#FFFFFF on #0F1E36) -> High contrast AAA
    const ratioNavy = getContrastRatio('#FFFFFF', '#0F1E36');
    assert.ok(ratioNavy > 12);
    assert.strictEqual(getContrastRating(ratioNavy).score, 'AAA');

    // Low contrast grey on white -> FAIL
    const ratioLow = getContrastRatio('#BBBBBB', '#FFFFFF');
    assert.ok(ratioLow < 3.0);
    assert.strictEqual(getContrastRating(ratioLow).score, 'FAIL');
  });

  test('QR payload computation produces correct payloads for all modes', () => {
    const mockCard: VisitingCardData = {
      title: 'Test Card',
      templateId: 'minimalist',
      dimensionStandard: 'us_standard',
      orientation: 'landscape',
      fullName: 'Jane Doe',
      jobTitle: 'Founder',
      companyName: 'Acme Labs',
      phone: '+15551234567',
      email: 'jane@acme.com',
      website: 'https://acme.com',
      qrMode: 'offline_mecard',
      qrPlacement: 'back_hero',
      qrSizeMm: 24,
      qrCtaText: 'Scan to connect',
      fontFamilyHeading: 'sans-serif',
      fontFamilyBody: 'sans-serif',
      fontScale: 1,
      letterSpacing: 'normal',
      textTransform: 'none',
      backgroundColor: '#FFFFFF',
      isGradient: false,
      gradientAngle: 135,
      gradientEndColor: '#FFFFFF',
      patternOverlay: 'none',
      patternOpacity: 0.1,
      textColorPrimary: '#000000',
      textColorSecondary: '#666666',
      accentColor: '#1F4D3A',
      cardBorderEnabled: false,
      cardBorderColor: '#000000',
    };

    // 1. MECARD mode
    const mecardPayload = computeCardQRPayload(mockCard);
    // console.log('DEBUG MECARD:', mecardPayload);
    assert.ok(mecardPayload.startsWith('MECARD:'));
    assert.ok(mecardPayload.includes('Jane') && mecardPayload.includes('Doe'));
    assert.ok(mecardPayload.includes('Acme Labs'));

    // 2. Dynamic vCard mode with bridge ID
    mockCard.qrMode = 'dynamic_vcard';
    assert.strictEqual(computeCardQRPayload(mockCard), '');
    mockCard.dynamicBridgeId = 'bridge_xyz890';
    const dynamicPayload = computeCardQRPayload(mockCard);
    assert.ok(dynamicPayload.includes('/c/bridge_xyz890'));

    // 3. Website mode
    mockCard.qrMode = 'website_url';
    const webPayload = computeCardQRPayload(mockCard);
    assert.strictEqual(webPayload, 'https://acme.com');
  });

  test('migrates v1 card storage to v2 non-destructively while preserving user fields', () => {
    const v1Payload: Partial<VisitingCardData> = {
      fullName: 'Priya Nair',
      companyName: 'Solstice AI',
      email: 'priya@solstice.ai',
      dynamicBridgeId: 'bridge_999',
      templateId: 'tech-slate',
    };

    const migrated = migrateCardV1ToV2(v1Payload, DEFAULT_CARD_DATA);
    assert.strictEqual(migrated.schemaVersion, 2);
    assert.strictEqual(migrated.fullName, 'Priya Nair');
    assert.strictEqual(migrated.dynamicBridgeId, 'bridge_999');
    assert.strictEqual(migrated.templateId, 'tech-slate');
    assert.deepStrictEqual(migrated.elements, {});
    assert.ok(migrated.visibleContactFields?.includes('email'));

    const store = new Map<string, string>([
      [STORAGE_KEY_V1, JSON.stringify(v1Payload)],
    ]);
    const loaded = loadVisitingCardFromStorage(
      { getItem: (k) => store.get(k) ?? null },
      DEFAULT_CARD_DATA
    );
    assert.strictEqual(loaded.schemaVersion, 2);
    assert.strictEqual(loaded.fullName, 'Priya Nair');
    assert.strictEqual(store.has(STORAGE_KEY_V1), true);
    assert.strictEqual(store.has(STORAGE_KEY_V2), false);
  });

  test('history stack supports 30-step undo and redo transitions', () => {
    let history = createCardHistory(migrateCardV1ToV2(DEFAULT_CARD_DATA, DEFAULT_CARD_DATA));
    for (let i = 1; i <= 35; i++) {
      history = pushCardHistory(history, { ...history.present, fullName: `User ${i}` });
    }
    assert.strictEqual(history.present.fullName, 'User 35');
    assert.strictEqual(history.past.length, 30);

    history = undoCardHistory(history);
    assert.strictEqual(history.present.fullName, 'User 34');
    assert.strictEqual(history.future.length, 1);

    history = redoCardHistory(history);
    assert.strictEqual(history.present.fullName, 'User 35');
    assert.strictEqual(history.future.length, 0);

    // New edit clears future stack
    history = undoCardHistory(history);
    history = pushCardHistory(history, { ...history.present, fullName: 'Branch Edit' });
    assert.strictEqual(history.future.length, 0);
    assert.strictEqual(history.present.fullName, 'Branch Edit');
  });

  test('renderer applies element overrides and isolates interactive attributes from export markup', () => {
    const doc: VisitingCardDocumentV2 = {
      ...migrateCardV1ToV2(DEFAULT_CARD_DATA, DEFAULT_CARD_DATA),
      elements: {
        tagline: { visible: false },
        fullName: { fontSizePt: 18, color: '#FF00AA', offsetXMm: 2, offsetYMm: -1 },
      },
    };

    const exportHtml = renderToStaticMarkup(
      React.createElement(VisitingCardRenderer, { card: doc, side: 'front', interactive: false })
    );
    assert.ok(!exportHtml.includes(doc.tagline!), 'hidden element should not render');
    assert.ok(!exportHtml.includes('role="button"'), 'non-interactive export should not render interactive roles');
    assert.ok(!exportHtml.includes('translate('), 'elements must not be movable via offset translate');

    const interactiveHtml = renderToStaticMarkup(
      React.createElement(VisitingCardRenderer, {
        card: doc,
        side: 'front',
        interactive: true,
        selectedElementId: 'fullName',
      })
    );
    assert.ok(interactiveHtml.includes('data-element-id="fullName"'), 'interactive mode should expose element id');
    assert.ok(interactiveHtml.includes('aria-pressed="true"'), 'selected element should expose aria-pressed');
  });

  test('computeImpositionGrid adapts cleanly for landscape, portrait, and square cards', () => {
    // US landscape on Letter (215.9 x 279.4 mm) -> 10-up
    const usLandscape = computeImpositionGrid(215.9, 279.4, 88.9, 50.8);
    assert.deepStrictEqual(usLandscape, { cols: 2, rows: 5, cardsPerPage: 10 });

    // Square (63.5 x 63.5 mm) on Letter -> 8-up
    const squareLetter = computeImpositionGrid(215.9, 279.4, 63.5, 63.5);
    assert.deepStrictEqual(squareLetter, { cols: 2, rows: 4, cardsPerPage: 8 });

    // US portrait (50.8 x 88.9 mm) on A4 (210 x 297 mm) -> 6-up
    const usPortrait = computeImpositionGrid(210, 297, 50.8, 88.9);
    assert.deepStrictEqual(usPortrait, { cols: 2, rows: 3, cardsPerPage: 6 });
  });

  test('runCardPreflight flags low contrast, small QR, and missing dynamic bridge', () => {
    const issueCard: VisitingCardData = {
      ...DEFAULT_CARD_DATA,
      backgroundColor: '#FFFFFF',
      textColorPrimary: '#CCCCCC', // low contrast
      qrMode: 'dynamic_vcard',
      dynamicBridgeId: undefined,
      qrPlacement: 'back_hero',
      qrSizeMm: 16,
    };
    const issues = runCardPreflight(null, null, issueCard);
    assert.ok(issues.some((i) => i.code === 'LOW_CONTRAST' && i.severity === 'warning'));
    assert.ok(issues.some((i) => i.code === 'QR_TOO_SMALL' && i.severity === 'warning'));
    assert.ok(issues.some((i) => i.code === 'MISSING_BRIDGE' && i.severity === 'error'));
  });

  test('renderer expands outer dimensions when bleedMm > 0', () => {
    const bleedHtml = renderToStaticMarkup(
      React.createElement(VisitingCardRenderer, { card: DEFAULT_CARD_DATA, side: 'front', bleedMm: 3.175 })
    );
    const expectedWidth = (88.9 + 6.35) * 3.7795;
    assert.ok(bleedHtml.includes(`width:${expectedWidth}`), 'outer container should include 2x bleed width');
  });

  test('htmlCardTemplate sanitizes dangerous markup, binds CSS variables, and renders custom HTML templates', () => {
    const dirtyHtml = '<div onclick="alert(1)"><script>evil()</script><a href="javascript:bad()">Link</a><span>{{fullName}}</span></div>';
    const cleanHtml = sanitizeCardHtml(dirtyHtml);
    assert.ok(!cleanHtml.includes('<script'));
    assert.ok(!cleanHtml.includes('onclick'));
    assert.ok(!cleanHtml.includes('javascript:'));
    assert.ok(cleanHtml.includes('{{fullName}}'));

    const dirtyCss = '@import url(x); .a { width: expression(1); color: red; } </style>';
    const cleanCss = sanitizeCardCss(dirtyCss);
    assert.ok(!cleanCss.includes('@import'));
    assert.ok(!cleanCss.includes('expression('));
    assert.ok(!cleanCss.includes('</style>'));

    const preset = HTML_STARTER_PRESETS[0];
    const vars = buildCardCssVariables(DEFAULT_CARD_DATA, 1);
    assert.strictEqual(vars['--vc-font-heading'], DEFAULT_CARD_DATA.fontFamilyHeading);
    assert.strictEqual(vars['--vc-accent'], DEFAULT_CARD_DATA.accentColor);

    const renderedFront = renderHtmlCardSide(preset, DEFAULT_CARD_DATA, 'front', 'data:image/png;base64,abc', 1);
    assert.ok(renderedFront.includes(DEFAULT_CARD_DATA.fullName));
    assert.ok(!renderedFront.includes('{{fullName}}'));

    const customHtml = renderToStaticMarkup(
      React.createElement(VisitingCardRenderer, {
        card: { ...DEFAULT_CARD_DATA, templateId: preset.id },
        side: 'front',
        qrDataUrl: 'data:image/png;base64,abc',
        customTemplate: preset,
      })
    );
    assert.ok(customHtml.includes(DEFAULT_CARD_DATA.fullName));
    assert.ok(customHtml.includes('--vc-font-heading'));

    const standalone = exportCardAsStandaloneHtml(null, null, DEFAULT_CARD_DATA);
    assert.ok(standalone.startsWith('<!DOCTYPE html>'));
    assert.ok(standalone.includes('@media print'));

    const saved = upsertCustomHtmlTemplate([], preset);
    assert.strictEqual(saved.length, 1);
    const removed = deleteCustomHtmlTemplate(saved, preset.id);
    assert.strictEqual(removed.length, 0);
  });
});
