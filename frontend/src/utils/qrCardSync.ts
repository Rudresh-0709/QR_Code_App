import QRCode from 'qrcode';
import { VisitingCardData } from '../types/visitingCard';
import { buildMECARDString } from './vcard';
import { qrLogoApi } from '../services/qrLogoApi';
import { API_BASE } from '../config';

/**
 * Compute the target QR payload for a visiting card based on its configuration.
 */
export function computeCardQRPayload(card: VisitingCardData): string {
  if (card.qrMode === 'dynamic_vcard') {
    if (card.dynamicBridgeId) {
      // Direct link to the short URL bridge
      const origin = API_BASE || (typeof window !== 'undefined' ? window.location.origin : 'https://qrstudio.io');
      return `${origin}/c/${card.dynamicBridgeId}`;
    }
    // Fallback to website or portfolio if bridge is not yet minted
    return '';
  }

  if (card.qrMode === 'offline_mecard') {
    const names = (card.fullName || 'Contact').trim().split(/\s+/);
    const firstName = names[0] || '';
    const lastName = names.slice(1).join(' ') || '';

    return buildMECARDString({
      firstName,
      lastName,
      phone: card.phone || '',
      email: card.email || '',
      company: card.companyName || '',
      jobTitle: card.jobTitle || '',
      website: card.website || '',
      address: card.address || '',
    });
  }

  if (card.qrMode === 'website_url') {
    if (card.website && card.website.trim()) {
      return card.website.startsWith('http') ? card.website.trim() : `https://${card.website.trim()}`;
    }
    return typeof window !== 'undefined' ? window.location.origin : 'https://qrstudio.io';
  }

  return card.website || 'https://qrstudio.io';
}

/**
 * Generate a high-resolution, high-contrast QR code Data URL (PNG).
 */
export async function generateCardQRDataUrl(card: VisitingCardData): Promise<string> {
  // If user imported a custom styled QR from Studio, return it
  if (card.qrMode === 'custom_studio' && card.qrCustomDataUrl) {
    return card.qrCustomDataUrl;
  }

  const payload = computeCardQRPayload(card);
  if (!payload) return '';

  try {
    return await QRCode.toDataURL(payload, {
      errorCorrectionLevel: 'M',
      margin: 4,
      width: 600,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    });
  } catch (err) {
    console.error('Failed to generate card QR code', err);
    return '';
  }
}

/**
 * Register or update the card contact information in the backend vCard bridge (/c/:id).
 */
export async function syncCardWithDynamicBridge(
  card: VisitingCardData
): Promise<{ id: string; shortUrl: string }> {
  const names = (card.fullName || 'Contact').trim().split(/\s+/);
  const firstName = names[0] || '';
  const lastName = names.slice(1).join(' ') || '';

  const res = await qrLogoApi.createOrUpdateVCardBridge({
    first_name: firstName,
    last_name: lastName,
    phone: card.phone || '',
    email: card.email || '',
    company: card.companyName || '',
    job_title: card.jobTitle || '',
    website: card.website || '',
    address: card.address || '',
    photo_url: card.photoUrl || '',
    bridge_id: card.dynamicBridgeId || undefined,
  });

  return {
    id: res.id,
    shortUrl: res.short_url,
  };
}
