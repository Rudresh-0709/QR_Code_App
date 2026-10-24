import { QRLogoConfig } from '../types/qrLogo';
import { buildVCardString } from './vcard';

export function getEffectivePayload(config: QRLogoConfig): string {
  const type = config.contentType || (config.payloadMode === 'vcard' ? 'vcard' : 'url');

  if (type === 'vcard' && config.vcardData) {
    const vcardStr = buildVCardString(config.vcardData);
    if (vcardStr) return vcardStr;
  } else if (type === 'wifi' && config.wifiData) {
    const enc = config.wifiData.encryption || 'WPA';
    const pwd = enc !== 'nopass' ? (config.wifiData.password || '') : '';
    const h = config.wifiData.hidden ? 'true' : 'false';
    const ssid = config.wifiData.ssid?.trim() || '';
    if (ssid) {
      return `WIFI:T:${enc};S:${ssid};P:${pwd};H:${h};;`;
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

export function isConfigContentValid(config: QRLogoConfig): boolean {
  const payload = getEffectivePayload(config);
  return Boolean(payload && payload.length > 0);
}
