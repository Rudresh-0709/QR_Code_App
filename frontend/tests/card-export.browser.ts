import { renderNodeToHiResDataUrl, generateSingleCardPdf } from '../src/services/cardPdfGenerator';
import { CARD_TEMPLATES, DEFAULT_CARD_DATA } from '../src/utils/cardPresets';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import QRCode from 'qrcode';
import { VisitingCardRenderer } from '../src/components/visiting-cards/VisitingCardRenderer';
import { findCardTextIssues } from '../src/utils/cardPreflight';
import { VisitingCardStudio } from '../src/components/visiting-cards/VisitingCardStudio';

declare global { interface Window { testCapturedBack: string; testPdf: number[]; testConvert: (data: number[]) => Promise<number[]> } }

async function run() {
  const result = document.getElementById('result')!;
  try {
    const front = document.getElementById('front')!;
    const back = document.getElementById('back')!;
    const card = { ...DEFAULT_CARD_DATA, templateId: 'qr-hero', backgroundColor: '#e62828', isGradient: false, backBackgroundColor: '#ffffff', backIsGradient: false, qrPlacement: 'back_hero' as const };
    const qr = await QRCode.toDataURL('https://example.com/contact', { width: 400, margin: 4 });
    const frontRoot = createRoot(front);
    const backRoot = createRoot(back);
    flushSync(() => {
      frontRoot.render(React.createElement(VisitingCardRenderer, { card, side: 'front', qrDataUrl: qr }));
      backRoot.render(React.createElement(VisitingCardRenderer, { card, side: 'back', qrDataUrl: qr }));
    });
    await Promise.all(Array.from(document.querySelectorAll('img')).map(image => image.decode()));
    const captured = await renderNodeToHiResDataUrl(front);
    const img = new Image();
    img.src = captured;
    await img.decode();
    if (img.width < 1000 || img.height < 590) throw new Error(`Unexpected raster size ${img.width}x${img.height}`);
    const canvas = document.createElement('canvas');
    canvas.width = img.width; canvas.height = img.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const center = ctx.getImageData(Math.floor(img.width * .06), Math.floor(img.height * .2), 1, 1).data;
    if (center[0] < 180 || center[1] > 100) throw new Error(`Card capture was blank or clipped: ${center}`);
    const backData = await renderNodeToHiResDataUrl(back);
    window.testCapturedBack = backData;
    const backImage = new Image(); backImage.src = backData; await backImage.decode();
    ctx.drawImage(backImage, 0, 0);
    const pixels = ctx.getImageData(Math.floor(img.width * .35), Math.floor(img.height * .2), Math.floor(img.width * .3), Math.floor(img.height * .6)).data;
    let darkPixels = 0;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i] < 50 && pixels[i + 1] < 50 && pixels[i + 2] < 50) darkPixels++;
    if (darkPixels < 100) throw new Error('Rendered back does not contain the QR artwork');
    const realFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      if (!String(input).includes('/api/card-print/cmyk')) return realFetch(input, init);
      const blob = (init!.body as FormData).get('file') as Blob;
      const bytes = await window.testConvert(Array.from(new Uint8Array(await blob.arrayBuffer())));
      return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'image/jpeg' } });
    };
    const pdf = await generateSingleCardPdf(DEFAULT_CARD_DATA, front, back, { includeBleed: true, includeCropMarks: true });
    const pdfBytes = new Uint8Array(await pdf.arrayBuffer());
    window.testPdf = Array.from(pdfBytes);
    const pdfText = new TextDecoder('latin1').decode(pdfBytes);
    if (!pdfText.includes('/DeviceCMYK') || !pdfText.includes('/Count 2')) throw new Error('PDF does not contain two CMYK pages');
    const baseline = findCardTextIssues(front, card, 'front');
    if (baseline.length) throw new Error(`Normal contact incorrectly flagged: ${JSON.stringify(baseline)}`);
    const longCard = { ...card, dimensionStandard: 'us_standard' as const, orientation: 'portrait' as const,
      fullName: 'Alexandriatheextraordinarilylongunbreakablename '.repeat(6),
      email: `${'long-address'.repeat(20)}@example.com` };
    flushSync(() => frontRoot.render(React.createElement(VisitingCardRenderer, { card: longCard, side: 'front', qrDataUrl: qr })));
    const issues = findCardTextIssues(front, longCard, 'front');
    if (!issues.some(issue => issue.field === 'Name') || !issues.some(issue => issue.field === 'Email')) {
      throw new Error(`Long contact overflow not detected: ${JSON.stringify(issues)}`);
    }
    for (const template of CARD_TEMPLATES) {
      const normalCard = { ...card, templateId: template.id };
      flushSync(() => frontRoot.render(React.createElement(VisitingCardRenderer, { card: normalCard, side: 'front', qrDataUrl: qr })));
      const normalIssues = findCardTextIssues(front, normalCard, 'front');
      if (normalIssues.length) {
        const target = Array.from(front.querySelectorAll('*')).find(el => el.textContent?.trim() === normalCard.address);
        const bounds = target?.getBoundingClientRect();
        throw new Error(`${template.id} flags normal content: ${JSON.stringify(normalIssues)}; target=${JSON.stringify(bounds?.toJSON())}; card=${JSON.stringify(front.firstElementChild?.getBoundingClientRect().toJSON())}`);
      }
      flushSync(() => backRoot.render(React.createElement(VisitingCardRenderer, { card: normalCard, side: 'back', qrDataUrl: qr })));
      const normalBackIssues = findCardTextIssues(back, normalCard, 'back');
      if (normalBackIssues.length) throw new Error(`${template.id} flags normal back content: ${JSON.stringify(normalBackIssues)}`);
      for (const dimensionStandard of ['us_standard', 'square'] as const) {
        const stressCard = { ...longCard, templateId: template.id, dimensionStandard };
        flushSync(() => frontRoot.render(React.createElement(VisitingCardRenderer, { card: stressCard, side: 'front', qrDataUrl: qr })));
        const stressIssues = findCardTextIssues(front, stressCard, 'front');
        if (!stressIssues.length) throw new Error(`${template.id} (${dimensionStandard}) did not flag overflowing content`);
      }
    }
    const studio = document.createElement('div');
    document.body.appendChild(studio);
    const stressCard = { ...longCard, qrMode: 'offline_mecard' as const };
    localStorage.removeItem('qrstudio_visiting_card_v1');
    flushSync(() => createRoot(studio).render(React.createElement(VisitingCardStudio, { initialCardData: stressCard })));
    await new Promise(resolve => setTimeout(resolve, 300));
    if (!studio.textContent?.includes('Text is clipped, overlapping or outside the safe area')) throw new Error('Editor did not show the overflow warning');
    const exportButton = Array.from(studio.querySelectorAll('button')).find(button => button.textContent?.includes('Export PDF & Print'));
    if (!exportButton) throw new Error('Export action not found');
    flushSync(() => exportButton.click());
    let warning = '';
    window.alert = message => { warning = String(message); };
    const download = Array.from(studio.querySelectorAll('button')).find(button => button.textContent?.includes('Download PDF'));
    if (!download) throw new Error('PDF download action not found');
    download.click();
    await new Promise(resolve => setTimeout(resolve, 100));
    if (!warning.includes('Text is clipped, overlapping or outside the safe area')) throw new Error('Export did not block overflowing content');
    result.textContent = 'PASS';
  } catch (error) {
    result.textContent = `FAIL: ${error instanceof Error ? error.message : error}`;
  }
}
void run();
