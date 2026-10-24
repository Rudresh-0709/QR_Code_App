import { VCardContactData } from '../types/qrLogo';

/**
 * Escape special characters according to RFC 2426 vCard 3.0 specification.
 */
export function escapeVCardText(text: string): string {
  if (!text) return '';
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n/g, '\\n')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\n');
}

/**
 * Unescape vCard 3.0 text values.
 */
export function unescapeVCardText(text: string): string {
  if (!text) return '';
  return text
    .replace(/\\n/g, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

/**
 * Compile contact details into a valid RFC 2426 vCard 3.0 string.
 */
export function buildVCardString(contact: VCardContactData): string {
  const lines: string[] = ['BEGIN:VCARD', 'VERSION:3.0'];

  const first = (contact.firstName || '').trim();
  const last = (contact.lastName || '').trim();

  // N: Family Name; Given Name; Additional Names; Honorific Prefixes; Honorific Suffixes
  lines.push(`N:${escapeVCardText(last)};${escapeVCardText(first)};;;`);

  // FN: Formatted Name
  const fullName = `${first} ${last}`.trim() || 'Contact';
  lines.push(`FN:${escapeVCardText(fullName)}`);

  if (contact.company && contact.company.trim()) {
    lines.push(`ORG:${escapeVCardText(contact.company.trim())}`);
  }

  if (contact.jobTitle && contact.jobTitle.trim()) {
    lines.push(`TITLE:${escapeVCardText(contact.jobTitle.trim())}`);
  }

  if (contact.phone && contact.phone.trim()) {
    lines.push(`TEL;TYPE=CELL,VOICE:${escapeVCardText(contact.phone.trim())}`);
  }

  if (contact.email && contact.email.trim()) {
    lines.push(`EMAIL;TYPE=INTERNET:${escapeVCardText(contact.email.trim())}`);
  }

  if (contact.website && contact.website.trim()) {
    lines.push(`URL:${contact.website.trim()}`);
  }

  if (contact.address && contact.address.trim()) {
    // ADR: Post Office Address; Extended Address; Street; Locality; Region; Postal Code; Country
    lines.push(`ADR;TYPE=WORK:;;${escapeVCardText(contact.address.trim())};;;;`);
  }

  lines.push('END:VCARD');
  return lines.join('\r\n') + '\r\n';
}

/**
 * Compile contact details into a compact MECARD string.
 * Universally supported by iOS Camera, Android Camera / Google Lens, Samsung Camera, etc.
 * Uses ~35% fewer bytes than vCard, generating smaller QR grids for instant mobile scanning.
 */
export function buildMECARDString(contact: VCardContactData): string {
  const parts: string[] = ['MECARD:'];
  const first = (contact.firstName || '').trim();
  const last = (contact.lastName || '').trim();

  if (last || first) {
    const nameStr = last && first ? `${last},${first}` : last || first;
    parts.push(`N:${escapeVCardText(nameStr)};`);
  }

  if (contact.company && contact.company.trim()) {
    parts.push(`ORG:${escapeVCardText(contact.company.trim())};`);
  }

  if (contact.jobTitle && contact.jobTitle.trim()) {
    parts.push(`TIL:${escapeVCardText(contact.jobTitle.trim())};`);
  }

  if (contact.phone && contact.phone.trim()) {
    const cleanPhone = contact.phone.trim().replace(/[^\d+]/g, '') || contact.phone.trim();
    parts.push(`TEL:${cleanPhone};`);
  }

  if (contact.email && contact.email.trim()) {
    parts.push(`EMAIL:${contact.email.trim()};`);
  }

  if (contact.website && contact.website.trim()) {
    parts.push(`URL:${contact.website.trim()};`);
  }

  if (contact.address && contact.address.trim()) {
    parts.push(`ADR:${escapeVCardText(contact.address.trim())};`);
  }

  parts.push(';');
  return parts.join('');
}

/**
 * Parse an imported vCard / .vcf text file into VCardContactData fields.
 */
export function parseVCardString(vcfText: string): Partial<VCardContactData> {
  const result: Partial<VCardContactData> = {};
  if (!vcfText) return result;

  const lines = vcfText.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('BEGIN:') || line.startsWith('END:') || line.startsWith('VERSION:')) {
      continue;
    }

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const key = line.substring(0, colonIdx).toUpperCase().split(';')[0];
    const val = line.substring(colonIdx + 1).trim();

    if (key === 'N') {
      const parts = val.split(';');
      result.lastName = unescapeVCardText(parts[0] || '');
      result.firstName = unescapeVCardText(parts[1] || '');
    } else if (key === 'FN' && !result.firstName && !result.lastName) {
      const nameParts = unescapeVCardText(val).split(' ');
      result.firstName = nameParts[0] || '';
      result.lastName = nameParts.slice(1).join(' ') || '';
    } else if (key === 'ORG') {
      result.company = unescapeVCardText(val);
    } else if (key === 'TITLE') {
      result.jobTitle = unescapeVCardText(val);
    } else if (key === 'TEL') {
      result.phone = unescapeVCardText(val);
    } else if (key === 'EMAIL') {
      result.email = unescapeVCardText(val);
    } else if (key === 'URL') {
      result.website = val;
    } else if (key === 'ADR') {
      // Extract street/locality from ADR components
      const parts = val.split(';').map(unescapeVCardText).filter(Boolean);
      result.address = parts.join(', ');
    }
  }

  return result;
}

export const SAMPLE_VCARD: VCardContactData = {
  firstName: 'Lotus',
  lastName: 'Studio',
  phone: '+1 555-019-2834',
  email: 'contact@lotusstudio.design',
  company: 'Lotus Creative Studio',
  jobTitle: 'Creative Director',
  website: 'https://lotusstudio.design',
  address: '742 Evergreen Terrace, Springfield, OR 97477',
};
