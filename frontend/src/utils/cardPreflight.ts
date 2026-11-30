import {
  VisitingCardData,
  VisitingCardDocumentV2,
  PreflightIssue,
  CardSide,
  CardElementId,
} from '../types/visitingCard';
import { CARD_DIMENSIONS, getContrastRatio } from './cardPresets';

export interface CardTextIssue { side: 'front' | 'back'; field: string; }

/** Check the same flat, unscaled card used by the export renderer. */
export function findCardTextIssues(container: HTMLElement, card: VisitingCardData, side: 'front' | 'back'): CardTextIssue[] {
  const root = container.firstElementChild as HTMLElement | null;
  if (!root) return [];
  const fields: [string, string | undefined][] = [
    ['Name', card.fullName], ['Job title', card.jobTitle], ['Department', card.department],
    ['Company', card.companyName], ['Tagline', card.tagline], ['Phone', card.phone],
    ['Email', card.email], ['Website', card.website], ['Website', card.website?.replace(/^https?:\/\//, '')],
    ['Address', card.address], ['GitHub', card.github?.replace('github.com/', '')],
    ['QR caption', card.qrCtaText],
  ];
  const issues = new Set<string>();
  const safeMargin = CARD_DIMENSIONS[card.dimensionStandard].safeMarginMm * 3.7795;
  const cardBounds = root.getBoundingClientRect();
  const found: { field: string; rect: DOMRect }[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = node.textContent?.trim();
    const match = fields.find(([, value]) => value?.trim() && value.trim() === text);
    if (!match || !node.parentElement) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = Array.from(range.getClientRects()).filter(rect => rect.width && rect.height);
    for (const rect of rects) {
      found.push({ field: match[0], rect });
      if (rect.left < cardBounds.left + safeMargin - 1 || rect.right > cardBounds.right - safeMargin + 1 ||
          rect.top < cardBounds.top + safeMargin - 1 || rect.bottom > cardBounds.bottom - safeMargin + 1) issues.add(match[0]);
      for (let parent: HTMLElement | null = node.parentElement; parent && root.contains(parent); parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        const bounds = parent.getBoundingClientRect();
        const clipX = parent === root || ['hidden', 'clip', 'scroll', 'auto'].includes(style.overflowX);
        const clipY = parent === root || ['hidden', 'clip', 'scroll', 'auto'].includes(style.overflowY);
        if ((clipX && (rect.left < bounds.left - 1 || rect.right > bounds.right + 1)) ||
            (clipY && (rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1))) issues.add(match[0]);
        if (parent === root) break;
      }
    }
  }
  // Catch overlapping text fields and text covered by the front QR.
  const qr = root.querySelector<HTMLElement>('[data-card-qr]')?.getBoundingClientRect();
  const overlaps = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  found.forEach((item, index) => {
    if (qr && item.field !== 'QR caption' && overlaps(item.rect, qr)) issues.add(item.field);
    for (const other of found.slice(index + 1)) {
      if (item.field !== other.field && overlaps(item.rect, other.rect)) { issues.add(item.field); issues.add(other.field); }
    }
  });
  return [...issues].map(field => ({ side, field }));
}

const FIELD_TO_ELEMENT_ID: Record<string, CardElementId> = {
  'Name': 'fullName',
  'Job title': 'jobTitle',
  'Department': 'department',
  'Company': 'company',
  'Tagline': 'tagline',
  'Phone': 'contacts',
  'Email': 'contacts',
  'Website': 'contacts',
  'Address': 'contacts',
  'GitHub': 'contacts',
  'LinkedIn': 'contacts',
  'Twitter': 'contacts',
  'QR caption': 'qr',
};

function getCardTextFields(card: VisitingCardData | VisitingCardDocumentV2): [string, string | undefined][] {
  return [
    ['Name', card.fullName],
    ['Job title', card.jobTitle],
    ['Department', card.department],
    ['Company', card.companyName],
    ['Tagline', card.tagline],
    ['Phone', card.phone],
    ['Email', card.email],
    ['Website', card.website],
    ['Website', card.website?.replace(/^https?:\/\//, '')],
    ['Address', card.address],
    ['GitHub', card.github?.replace('github.com/', '')],
    ['LinkedIn', card.linkedin?.replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//, '').replace('linkedin.com/in/', '')],
    ['Twitter', card.twitter?.replace(/^https?:\/\/(www\.)?(twitter|x)\.com\//, '')],
    ['QR caption', card.qrCtaText],
  ];
}

/**
 * Execute full print-readiness preflight validation across front and back card renders.
 * Checks for clipped/overlapping text, safe zone violations, minimum font sizes (7pt / 8pt),
 * WCAG contrast compliance, QR code print dimensions, and dynamic vCard bridge readiness.
 */
export function runCardPreflight(
  frontContainer: HTMLElement | null,
  backContainer: HTMLElement | null,
  card: VisitingCardData | VisitingCardDocumentV2
): PreflightIssue[] {
  const issues: PreflightIssue[] = [];

  // 1. Convert findCardTextIssues results into PreflightIssue with severity: 'error', code: 'CLIPPED'
  if (frontContainer) {
    const frontIssues = findCardTextIssues(frontContainer, card, 'front');
    for (const issue of frontIssues) {
      issues.push({
        severity: 'error',
        side: 'front',
        elementId: FIELD_TO_ELEMENT_ID[issue.field],
        field: issue.field,
        code: 'CLIPPED',
        message: `${issue.field} on front is clipped, overlapping or outside the safe area.`,
      });
    }
  }

  if (backContainer) {
    const backIssues = findCardTextIssues(backContainer, card, 'back');
    for (const issue of backIssues) {
      issues.push({
        severity: 'error',
        side: 'back',
        elementId: FIELD_TO_ELEMENT_ID[issue.field] || 'backContact',
        field: issue.field,
        code: 'CLIPPED',
        message: `${issue.field} on back is clipped, overlapping or outside the safe area.`,
      });
    }
  }

  // 2. Check computed font sizes inside frontContainer and backContainer
  const cardFields = getCardTextFields(card);

  const checkFontSizes = (container: HTMLElement | null, side: CardSide) => {
    if (!container || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
      return;
    }
    const root = (container.firstElementChild as HTMLElement | null) || container;
    if (!root) return;

    // 7.0 pt in px: 7.0 * (96 / 72) = 9.333333333333334 px
    // 8.0 pt in px: 8.0 * (96 / 72) = 10.666666666666666 px
    const min7ptPx = 7.0 * (96 / 72);
    const min8ptPx = 8.0 * (96 / 72);

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seenElements = new Set<HTMLElement>();
    const seenFields = new Set<string>();
    let node: Node | null;

    while ((node = walker.nextNode())) {
      const text = node.textContent?.trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || seenElements.has(el)) continue;
      seenElements.add(el);

      const style = window.getComputedStyle(el);
      const fontSizePx = parseFloat(style.fontSize);
      if (!fontSizePx || isNaN(fontSizePx)) continue;

      const match = cardFields.find(([, value]) => value?.trim() && value.trim() === text);
      const elementId = (el.closest('[data-element-id]')?.getAttribute('data-element-id') || undefined) as CardElementId | undefined;
      const fieldName = match ? match[0] : (elementId || text.slice(0, 30));

      if (seenFields.has(fieldName)) continue;

      if (fontSizePx < min7ptPx - 0.01) {
        seenFields.add(fieldName);
        issues.push({
          severity: 'error',
          side,
          elementId: elementId || FIELD_TO_ELEMENT_ID[fieldName],
          field: fieldName,
          code: 'MIN_FONT_SIZE',
          message: `Font size for "${fieldName}" (${(fontSizePx * (72 / 96)).toFixed(1)} pt) is smaller than the minimum 7.0 pt required for print.`,
        });
      } else if (fontSizePx < min8ptPx - 0.01) {
        seenFields.add(fieldName);
        issues.push({
          severity: 'warning',
          side,
          elementId: elementId || FIELD_TO_ELEMENT_ID[fieldName],
          field: fieldName,
          code: 'MIN_FONT_SIZE',
          message: `Font size for "${fieldName}" (${(fontSizePx * (72 / 96)).toFixed(1)} pt) is below the recommended 8.0 pt guideline.`,
        });
      }
    }
  };

  checkFontSizes(frontContainer, 'front');
  checkFontSizes(backContainer, 'back');

  // 3. Check WCAG contrast (getContrastRatio(card.textColorPrimary, card.backgroundColor) < 4.5 -> severity: 'warning', code: 'LOW_CONTRAST', side: 'front')
  if (card.textColorPrimary && card.backgroundColor) {
    const contrastRatio = getContrastRatio(card.textColorPrimary, card.backgroundColor);
    if (contrastRatio < 4.5) {
      issues.push({
        severity: 'warning',
        side: 'front',
        field: 'textColorPrimary',
        code: 'LOW_CONTRAST',
        message: `Front text contrast ratio (${contrastRatio.toFixed(1)}:1) is below the recommended 4.5:1 ratio (WCAG AA).`,
      });
    }
  }

  // 4. Check QR size: if card.qrPlacement !== 'none' && (card.qrSizeMm || 24) < 18 -> severity: 'warning', code: 'QR_TOO_SMALL'
  const qrSizeMm = card.qrSizeMm || 24;
  if (card.qrPlacement !== 'none' && qrSizeMm < 18) {
    const qrSide: CardSide = card.qrPlacement?.startsWith('front') ? 'front' : 'back';
    issues.push({
      severity: 'warning',
      side: qrSide,
      elementId: 'qr',
      field: 'qrSizeMm',
      code: 'QR_TOO_SMALL',
      message: `QR code size (${qrSizeMm} mm) is smaller than the recommended 18 mm minimum for reliable scanning.`,
    });
  }

  // 5. Check dynamic bridge: if card.qrMode === 'dynamic_vcard' && !card.dynamicBridgeId && card.qrPlacement !== 'none' -> severity: 'error', code: 'MISSING_BRIDGE'
  if (card.qrMode === 'dynamic_vcard' && !card.dynamicBridgeId && card.qrPlacement !== 'none') {
    const qrSide: CardSide = card.qrPlacement?.startsWith('front') ? 'front' : 'back';
    issues.push({
      severity: 'error',
      side: qrSide,
      elementId: 'qr',
      field: 'dynamicBridgeId',
      code: 'MISSING_BRIDGE',
      message: 'Dynamic vCard QR code requires an active link before printing. Activate your link or switch to Offline MECARD.',
    });
  }

  return issues;
}

