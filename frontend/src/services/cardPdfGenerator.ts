/**
 * Visiting Card PDF & Print Engine
 * Handles 300+ DPI print-ready single card PDFs, bleed calculations,
 * vector crop marks, and 10-up imposition printable sheets (Avery 5371 / 8371 compatible).
 */

import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import {
  VisitingCardData,
  ExportPdfOptions,
} from '../types/visitingCard';
import { CARD_DIMENSIONS } from '../utils/cardPresets';
import { API_BASE } from '../config';

/**
 * Capture an HTML DOM element to a high-resolution canvas at 300+ DPI.
 */
export async function renderNodeToHiResDataUrl(
  element: HTMLElement,
  pixelRatio: number = 3.125 // 300 DPI / 96 CSS DPI = ~3.125
): Promise<string> {
  await document.fonts.ready;
  const canvas = await html2canvas(element, {
    scale: pixelRatio,
    backgroundColor: null,
    useCORS: true,
    onclone: (_document, clonedElement) => {
      const container = clonedElement.parentElement;
      if (container) {
        container.style.position = 'fixed';
        container.style.left = '0';
        container.style.top = '0';
      }
    },
  });
  return canvas.toDataURL('image/png', 1.0);
}

/** Extend the outermost artwork pixels into the bleed without resizing the trim artwork. */
async function addBleed(image: string, bleedX: number, bleedY: number): Promise<string> {
  if (!bleedX && !bleedY) return image;
  const img = new Image();
  await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error('Unable to prepare bleed')); img.src = image; });
  const x = Math.ceil(img.width * bleedX);
  const y = Math.ceil(img.height * bleedY);
  const canvas = document.createElement('canvas');
  canvas.width = img.width + 2 * x;
  canvas.height = img.height + 2 * y;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to prepare bleed');
  ctx.drawImage(img, x, y);
  ctx.drawImage(img, 0, 0, 1, img.height, 0, y, x, img.height);
  ctx.drawImage(img, img.width - 1, 0, 1, img.height, x + img.width, y, x, img.height);
  ctx.drawImage(canvas, 0, y, canvas.width, 1, 0, 0, canvas.width, y);
  ctx.drawImage(canvas, 0, y + img.height - 1, canvas.width, 1, 0, y + img.height, canvas.width, y);
  return canvas.toDataURL('image/png');
}

async function convertToCmyk(image: string): Promise<Uint8Array> {
  const imageBlob = await (await fetch(image)).blob();
  const form = new FormData();
  form.append('file', imageBlob, 'card.png');
  const response = await fetch(`${API_BASE}/api/card-print/cmyk`, { method: 'POST', body: form });
  if (!response.ok) throw new Error('CMYK conversion failed. Please try again.');
  return new Uint8Array(await response.arrayBuffer());
}

/**
 * Draw industrial vector crop/cutting marks around a business card.
 */
function drawCropMarks(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  height: number,
  markLength: number = 3.5,
  gap: number = 1.5
) {
  doc.setLineWidth(0.1); // fine 0.1 mm hairline
  doc.setDrawColor(80, 80, 80);

  // Top-left
  doc.line(x - gap - markLength, y, x - gap, y);
  doc.line(x, y - gap - markLength, x, y - gap);

  // Top-right
  doc.line(x + width + gap, y, x + width + gap + markLength, y);
  doc.line(x + width, y - gap - markLength, x + width, y - gap);

  // Bottom-left
  doc.line(x - gap - markLength, y + height, x - gap, y + height);
  doc.line(x, y + height + gap, x, y + height + gap + markLength);

  // Bottom-right
  doc.line(x + width + gap, y + height, x + width + gap + markLength, y + height);
  doc.line(x + width, y + height + gap, x + width, y + height + gap + markLength);
}

/**
 * Generate Single Card Print-Ready PDF (Page 1 = Front, Page 2 = Back).
 */
export async function generateSingleCardPdf(
  cardData: VisitingCardData,
  frontElement: HTMLElement,
  backElement: HTMLElement,
  options: { includeBleed: boolean; includeCropMarks: boolean }
): Promise<Blob> {
  const dim = CARD_DIMENSIONS[cardData.dimensionStandard];
  const bleed = options.includeBleed ? dim.bleedMm : 0;
  const marginOffset = options.includeCropMarks ? 8 : 0; // Padding around page for crop marks

  const trimWidth = cardData.orientation === 'portrait' ? dim.heightMm : dim.widthMm;
  const trimHeight = cardData.orientation === 'portrait' ? dim.widthMm : dim.heightMm;
  const pageWidth = trimWidth + (bleed * 2) + (marginOffset * 2);
  const pageHeight = trimHeight + (bleed * 2) + (marginOffset * 2);

  const doc = new jsPDF({
    orientation: cardData.orientation === 'portrait' ? 'portrait' : 'landscape',
    unit: 'mm',
    format: [pageWidth, pageHeight],
  });

  const frontImg = await convertToCmyk(await addBleed(await renderNodeToHiResDataUrl(frontElement), bleed / trimWidth, bleed / trimHeight));
  const backImg = await convertToCmyk(await addBleed(await renderNodeToHiResDataUrl(backElement), bleed / trimWidth, bleed / trimHeight));

  const cardX = marginOffset;
  const cardY = marginOffset;
  const cardW = trimWidth + (bleed * 2);
  const cardH = trimHeight + (bleed * 2);

  // --- PAGE 1: FRONT ---
  doc.addImage(frontImg, 'JPEG', cardX, cardY, cardW, cardH, undefined, 'FAST');
  if (options.includeCropMarks) {
    drawCropMarks(doc, marginOffset + bleed, marginOffset + bleed, trimWidth, trimHeight);
  }

  // --- PAGE 2: BACK ---
  doc.addPage([pageWidth, pageHeight], cardData.orientation === 'portrait' ? 'portrait' : 'landscape');
  doc.addImage(backImg, 'JPEG', cardX, cardY, cardW, cardH, undefined, 'FAST');
  if (options.includeCropMarks) {
    drawCropMarks(doc, marginOffset + bleed, marginOffset + bleed, trimWidth, trimHeight);
  }

  return doc.output('blob');
}

/**
 * Compute the printable imposition grid layout for a given sheet and card dimension.
 */
export function computeImpositionGrid(
  sheetWidthMm: number,
  sheetHeightMm: number,
  cardWMm: number,
  cardHMm: number
): { cols: number; rows: number; cardsPerPage: number } {
  const cols = Math.max(1, Math.min(2, Math.floor((sheetWidthMm - 10) / cardWMm)));
  const rows = Math.max(1, Math.min(5, Math.floor(sheetHeightMm / cardHMm)));
  const cardsPerPage = cols * rows;
  return { cols, rows, cardsPerPage };
}

/**
 * Generate Printable Imposition Sheet (A4 or US Letter, multi-up Avery compatible).
 */
export async function generateImpositionSheetPdf(
  cardData: VisitingCardData,
  frontElement: HTMLElement,
  backElement: HTMLElement,
  options: ExportPdfOptions
): Promise<Blob> {
  const isLetter = options.paperSize === 'letter';
  const sheetWidth = isLetter ? 215.9 : 210.0; // mm
  const sheetHeight = isLetter ? 279.4 : 297.0; // mm

  const dim = CARD_DIMENSIONS[cardData.dimensionStandard];
  const cardW = cardData.orientation === 'portrait' ? dim.heightMm : dim.widthMm;
  const cardH = cardData.orientation === 'portrait' ? dim.widthMm : dim.heightMm;

  if (cardW > sheetWidth || cardH > sheetHeight) {
    throw new Error('This card size and orientation do not fit on the selected sheet. Choose single-card PDF or another size.');
  }

  const { cols, rows } = computeImpositionGrid(sheetWidth, sheetHeight, cardW, cardH);

  // Calculate margins to center the grid on the sheet
  const totalGridW = cols * cardW;
  const totalGridH = rows * cardH;
  const marginLeft = Math.max(0, (sheetWidth - totalGridW) / 2);
  const marginTop = Math.max(0, (sheetHeight - totalGridH) / 2);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: isLetter ? 'letter' : 'a4',
  });

  const frontImg = await renderNodeToHiResDataUrl(frontElement);
  const backImg = await renderNodeToHiResDataUrl(backElement);

  // --- PAGE 1: FRONTS ---
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = marginLeft + c * cardW;
      const y = marginTop + r * cardH;
      doc.addImage(frontImg, 'PNG', x, y, cardW, cardH, undefined, 'FAST');

      if (options.includeCropMarks) {
        drawCropMarks(doc, x, y, cardW, cardH, 2.5, 0.8);
      }
    }
  }

  // Draw light hairline cutting grid between cards
  doc.setLineWidth(0.08);
  doc.setDrawColor(180, 180, 180);
  // Vertical cut guides
  for (let c = 0; c <= cols; c++) {
    const x = marginLeft + c * cardW;
    doc.line(x, marginTop - 4, x, marginTop + totalGridH + 4);
  }
  // Horizontal cut guides
  for (let r = 0; r <= rows; r++) {
    const y = marginTop + r * cardH;
    doc.line(marginLeft - 4, y, marginLeft + totalGridW + 4, y);
  }

  // Optional: Add duplex Back side sheet if requested
  if (options.duplexMode) {
    doc.addPage(isLetter ? 'letter' : 'a4', 'portrait');

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // NOTE: For double-sided sheet alignment, column 0 aligns with column 1 on the flip side!
        const backCol = cols - 1 - c;
        const x = marginLeft + backCol * cardW;
        const y = marginTop + r * cardH;
        doc.addImage(backImg, 'PNG', x, y, cardW, cardH, undefined, 'FAST');

        if (options.includeCropMarks) {
          drawCropMarks(doc, x, y, cardW, cardH, 2.5, 0.8);
        }
      }
    }

    // Guides for Page 2
    doc.setLineWidth(0.08);
    doc.setDrawColor(180, 180, 180);
    for (let c = 0; c <= cols; c++) {
      const x = marginLeft + c * cardW;
      doc.line(x, marginTop - 4, x, marginTop + totalGridH + 4);
    }
    for (let r = 0; r <= rows; r++) {
      const y = marginTop + r * cardH;
      doc.line(marginLeft - 4, y, marginLeft + totalGridW + 4, y);
    }
  }

  return doc.output('blob');
}

/**
 * Trigger browser file download from Blob.
 */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
