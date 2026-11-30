import { QRLogoConfig } from '../types/qrLogo';
import { buildVCardString } from './vcard';

export function getRawContentPayload(config: QRLogoConfig): string {
  const type = config.contentType || (config.payloadMode === 'vcard' ? 'vcard' : 'url');

  if (type === 'vcard' && config.vcardData) {
    const vcardStr = buildVCardString(config.vcardData);
    if (vcardStr) return vcardStr;
  } else if (type === 'wifi' && config.wifiData) {
    const enc = config.wifiData.encryption || 'WPA';
    const pwd = enc !== 'nopass' ? (config.wifiData.password || '') : '';
    const h = config.wifiData.hidden ? 'true' : 'false';
    const escape = (value: string) => value.replace(/[\\;,:"]/g, '\\$&');
    const ssid = config.wifiData.ssid || '';
    if (ssid) {
      return `WIFI:T:${enc};S:${escape(ssid)};P:${escape(pwd)};H:${h};;`;
    }
    return '';
  } else if (type === 'whatsapp' && config.whatsappData) {
    const phone = (config.whatsappData.phone || '').replace(/\D/g, '');
    if (phone) {
      const msg = config.whatsappData.message ? encodeURIComponent(config.whatsappData.message) : '';
      return msg ? `https://wa.me/${phone}?text=${msg}` : `https://wa.me/${phone}`;
    }
    return '';
  } else if (type === 'email' && config.emailData) {
    const email = config.emailData.email?.trim() || '';
    if (email) {
      const params = new URLSearchParams();
      if (config.emailData.subject) params.set('subject', config.emailData.subject);
      if (config.emailData.body) params.set('body', config.emailData.body);
      const q = params.toString();
      return q ? `mailto:${email}?${q}` : `mailto:${email}`;
    }
    return '';
  } else if (type === 'phone') {
    const val = config.payload?.trim() || '';
    if (val) {
      return val.startsWith('tel:') ? val : `tel:${val}`;
    }
    return '';
  } else if (type === 'sms' && config.smsData) {
    const phone = (config.smsData.phone || '').replace(/[^\d+]/g, '');
    if (phone) {
      return config.smsData.message ? `smsto:${phone}:${config.smsData.message}` : `smsto:${phone}`;
    }
    return '';
  } else if (type === 'text') {
    return config.plainText?.trim() || '';
  }

  return config.payload?.trim() || '';
}

export function getContentDataForSync(config: QRLogoConfig): import("../types/content").ContentData {
  const type = config.contentType || (config.payloadMode === 'vcard' ? 'vcard' : 'url');
  if (config.contentData) return config.contentData;
  if (type === 'vcard' || type === 'mecard') {
    const c = config.vcardData;
    return c ? { first_name: c.firstName, last_name: c.lastName, phone: c.phone, email: c.email, company: c.company, job_title: c.jobTitle, website: c.website, address: c.address } : {};
  }
  if (type === 'wifi') return { ...config.wifiData };
  if (type === 'whatsapp') return { ...config.whatsappData };
  if (type === 'email') return { ...config.emailData };
  if (type === 'sms') return { ...config.smsData };
  if (type === 'text') return { text: config.plainText || '' };
  if (type === 'phone') return { phone: (config.payload || '').replace(/^tel:/, '') };
  return { url: config.payload || '' };
}

export function getEffectivePayload(config: QRLogoConfig): string {
  if (config.useShortUrlBridge) {
    return config.bridgeShortUrl || '';
  }
  if (config.isDynamic && config.dynamicShortUrl) {
    return config.dynamicShortUrl;
  }
  return getRawContentPayload(config);
}

export function isConfigContentValid(config: QRLogoConfig): boolean {
  const payload = getRawContentPayload(config);
  return Boolean(payload && payload.length > 0);
}
