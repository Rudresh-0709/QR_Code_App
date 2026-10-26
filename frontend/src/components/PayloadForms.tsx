import React, { useState } from 'react';
import {
  ContentType,
  WiFiData,
  WhatsAppData,
  EmailData,
  SMSData,
  VCardContactData,
} from '../types/qrLogo';
import { VCardForm } from './VCardForm';
import {
  Wifi,
  MessageSquare,
  Mail,
  Phone,
  MessageCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface PayloadFormsProps {
  contentType: ContentType;
  url: string;
  onUrlChange: (url: string) => void;
  vcardData?: VCardContactData;
  onVCardChange: (data: VCardContactData) => void;
  wifiData?: WiFiData;
  onWiFiChange: (data: WiFiData) => void;
  whatsappData?: WhatsAppData;
  onWhatsAppChange: (data: WhatsAppData) => void;
  emailData?: EmailData;
  onEmailChange: (data: EmailData) => void;
  smsData?: SMSData;
  onSMSChange: (data: SMSData) => void;
  plainText?: string;
  onPlainTextChange: (text: string) => void;
  disabled?: boolean;
}

export const PayloadForms: React.FC<PayloadFormsProps> = ({
  contentType,
  url,
  onUrlChange,
  vcardData,
  onVCardChange,
  wifiData,
  onWiFiChange,
  whatsappData,
  onWhatsAppChange,
  emailData,
  onEmailChange,
  smsData,
  onSMSChange,
  plainText,
  onPlainTextChange,
  disabled,
}) => {
  const [showUtm, setShowUtm] = useState(false);
  const [utmSource, setUtmSource] = useState('');
  const [utmMedium, setUtmMedium] = useState('');
  const [utmCampaign, setUtmCampaign] = useState('');

  const currentWifi: WiFiData = wifiData || {
    ssid: '',
    encryption: 'WPA',
    password: '',
    hidden: false,
  };

  const currentWhatsapp: WhatsAppData = whatsappData || {
    phone: '',
    message: '',
  };

  const currentEmail: EmailData = emailData || {
    email: '',
    subject: '',
    body: '',
  };

  const currentSms: SMSData = smsData || {
    phone: '',
    message: '',
  };

  const handleUtmApply = (base: string, s: string, m: string, c: string) => {
    const clean = base.split('?')[0];
    const params = new URLSearchParams();
    if (s.trim()) params.set('utm_source', s.trim());
    if (m.trim()) params.set('utm_medium', m.trim());
    if (c.trim()) params.set('utm_campaign', c.trim());
    const query = params.toString();
    onUrlChange(query ? `${clean}?${query}` : clean);
  };

  if (contentType === 'vcard') {
    const emptyVCard: VCardContactData = {
      firstName: '',
      lastName: '',
      phone: '',
      email: '',
      company: '',
      jobTitle: '',
      website: '',
      address: '',
    };
    return (
      <div className="bg-white rounded-2xl border-2 border-slate-200 p-4 sm:p-5 shadow-2xs">
        <VCardForm
          vcardData={vcardData || emptyVCard}
          onChange={onVCardChange}
          disabled={disabled}
        />
      </div>
    );
  }

  if (contentType === 'wifi') {
    return (
      <div className="space-y-3 bg-white rounded-2xl border-2 border-slate-200 p-4 sm:p-5 shadow-2xs">
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Network Name (SSID) *
          </label>
          <div className="relative">
            <Wifi size={16} aria-hidden="true" className="absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="e.g. Office_Guest_WiFi"
              value={currentWifi.ssid}
              disabled={disabled}
              onChange={(e) => onWiFiChange({ ...currentWifi, ssid: e.target.value })}
              className="w-full pl-10 pr-3 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Security / Encryption
            </label>
            <select
              value={currentWifi.encryption}
              disabled={disabled}
              onChange={(e) => onWiFiChange({ ...currentWifi, encryption: e.target.value as 'WPA' | 'WEP' | 'nopass' })}
              className="w-full px-3 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all cursor-pointer"
            >
              <option value="WPA">WPA / WPA2 / WPA3</option>
              <option value="WEP">WEP</option>
              <option value="nopass">None (Open Network)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Wi-Fi Password
            </label>
            <input
              type="password"
              placeholder="Password"
              disabled={disabled || currentWifi.encryption === 'nopass'}
              value={currentWifi.password || ''}
              onChange={(e) => onWiFiChange({ ...currentWifi, password: e.target.value })}
              className="w-full px-3 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all disabled:opacity-50"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <input
            type="checkbox"
            id="wifi-hidden"
            checked={Boolean(currentWifi.hidden)}
            disabled={disabled}
            onChange={(e) => onWiFiChange({ ...currentWifi, hidden: e.target.checked })}
            className="rounded accent-[#18181b] text-[#18181b] focus:ring-[#fed766]"
          />
          <label htmlFor="wifi-hidden" className="text-xs font-semibold text-slate-700 cursor-pointer">
            Hidden Network (SSID is not broadcasted)
          </label>
        </div>
      </div>
    );
  }

  if (contentType === 'whatsapp') {
    return (
      <div className="space-y-3 bg-white rounded-2xl border-2 border-slate-200 p-4 sm:p-5 shadow-2xs">
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Phone Number (with Country Code) *
          </label>
          <div className="relative">
            <MessageSquare size={16} aria-hidden="true" className="absolute left-3.5 top-3 text-slate-400" />
            <input
              type="tel"
              placeholder="e.g. 15550192834 or 919876543210"
              value={currentWhatsapp.phone}
              disabled={disabled}
              onChange={(e) => onWhatsAppChange({ ...currentWhatsapp, phone: e.target.value })}
              className="w-full pl-10 pr-3 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-xs font-mono font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all"
            />
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Include country code without + or spaces (e.g. 1 for US, 44 for UK)</p>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Pre-filled Message (Optional)
          </label>
          <textarea
            rows={3}
            placeholder="Hi! I scanned your QR code and would like more information..."
            value={currentWhatsapp.message || ''}
            disabled={disabled}
            onChange={(e) => onWhatsAppChange({ ...currentWhatsapp, message: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all"
          />
        </div>
      </div>
    );
  }

  if (contentType === 'email') {
    return (
      <div className="space-y-3 bg-white rounded-2xl border-2 border-slate-200 p-4 sm:p-5 shadow-2xs">
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Recipient Email Address *
          </label>
          <div className="relative">
            <Mail size={16} aria-hidden="true" className="absolute left-3.5 top-3 text-slate-400" />
            <input
              type="email"
              placeholder="support@example.com"
              value={currentEmail.email}
              disabled={disabled}
              onChange={(e) => onEmailChange({ ...currentEmail, email: e.target.value })}
              className="w-full pl-10 pr-3 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Subject Line
          </label>
          <input
            type="text"
            placeholder="Special Inquiry / Promotion"
            value={currentEmail.subject || ''}
            disabled={disabled}
            onChange={(e) => onEmailChange({ ...currentEmail, subject: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Body Message
          </label>
          <textarea
            rows={3}
            placeholder="I would like to inquire about..."
            value={currentEmail.body || ''}
            disabled={disabled}
            onChange={(e) => onEmailChange({ ...currentEmail, body: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all"
          />
        </div>
      </div>
    );
  }

  if (contentType === 'phone') {
    return (
      <div className="space-y-3 bg-white rounded-2xl border-2 border-slate-200 p-4 sm:p-5 shadow-2xs">
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Phone Number *
          </label>
          <div className="relative">
            <Phone size={16} aria-hidden="true" className="absolute left-3.5 top-3 text-slate-400" />
            <input
              type="tel"
              placeholder="+1 (555) 019-2834"
              value={url.replace(/^tel:/i, '')}
              disabled={disabled}
              onChange={(e) => onUrlChange(`tel:${e.target.value}`)}
              className="w-full pl-10 pr-3 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all"
            />
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Scanning will prompt the user to place a call directly</p>
        </div>
      </div>
    );
  }

  if (contentType === 'sms') {
    return (
      <div className="space-y-3 bg-white rounded-2xl border-2 border-slate-200 p-4 sm:p-5 shadow-2xs">
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Phone Number *
          </label>
          <div className="relative">
            <MessageCircle size={16} aria-hidden="true" className="absolute left-3.5 top-3 text-slate-400" />
            <input
              type="tel"
              placeholder="e.g. +15550192834"
              value={currentSms.phone}
              disabled={disabled}
              onChange={(e) => onSMSChange({ ...currentSms, phone: e.target.value })}
              className="w-full pl-10 pr-3 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Pre-filled SMS Message
          </label>
          <textarea
            rows={3}
            placeholder="I saw your promotion..."
            value={currentSms.message || ''}
            disabled={disabled}
            onChange={(e) => onSMSChange({ ...currentSms, message: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all"
          />
        </div>
      </div>
    );
  }

  if (contentType === 'text') {
    return (
      <div className="space-y-3 bg-white rounded-2xl border-2 border-slate-200 p-4 sm:p-5 shadow-2xs">
        <label className="block text-xs font-bold text-slate-800">
          Plain Text Payload *
        </label>
        <div className="relative">
          <textarea
            rows={4}
            placeholder="Type or paste any text, notes, or instructions..."
            value={plainText || ''}
            disabled={disabled}
            onChange={(e) => onPlainTextChange(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-xs font-mono font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all"
          />
        </div>
        <p className="text-[11px] text-slate-500">Plain text will be displayed directly when scanned</p>
      </div>
    );
  }

  // Default: Website / URL (Matching Reference 1 exactly)
  return (
    <div className="space-y-2 bg-white rounded-2xl border-2 border-slate-200 p-4 sm:p-5 shadow-2xs">
      <div>
        <label className="block text-xs font-extrabold text-[#18181b] mb-1.5 flex items-center gap-1.5">
          <span>Website URL</span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#deb026]" />
        </label>
        <div className="relative">
          <input
            type="url"
            placeholder="https://yourbrand.com"
            value={url}
            disabled={disabled}
            onChange={(e) => onUrlChange(e.target.value)}
            className="w-full px-4 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 font-sans transition-all"
          />
        </div>
        <p className="text-xs text-slate-500 mt-1.5 font-medium">People will land here after scanning.</p>
      </div>

      <div className="pt-2">
        <button
          type="button"
          id="payload-utm-toggle"
          aria-expanded={showUtm}
          aria-controls="payload-utm-params"
          onClick={() => setShowUtm(!showUtm)}
          className="flex items-center gap-1.5 text-xs font-bold text-[#18181b] hover:text-[#deb026] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fed766] rounded-md px-1 py-0.5"
        >
          {showUtm ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
          <span>{showUtm ? 'Hide Campaign UTM Parameters' : 'Add Campaign UTM Parameters'}</span>
        </button>

        {showUtm && (
          <div
            id="payload-utm-params"
            role="region"
            aria-labelledby="payload-utm-toggle"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-100"
          >
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">utm_source</label>
              <input
                type="text"
                placeholder="qr_flyer"
                value={utmSource}
                onChange={(e) => {
                  setUtmSource(e.target.value);
                  handleUtmApply(url, e.target.value, utmMedium, utmCampaign);
                }}
                className="w-full px-3 py-2 bg-white border-2 border-slate-200 rounded-xl text-xs font-medium text-[#18181b] focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">utm_medium</label>
              <input
                type="text"
                placeholder="print"
                value={utmMedium}
                onChange={(e) => {
                  setUtmMedium(e.target.value);
                  handleUtmApply(url, utmSource, e.target.value, utmCampaign);
                }}
                className="w-full px-3 py-2 bg-white border-2 border-slate-200 rounded-xl text-xs font-medium text-[#18181b] focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">utm_campaign</label>
              <input
                type="text"
                placeholder="summer2026"
                value={utmCampaign}
                onChange={(e) => {
                  setUtmCampaign(e.target.value);
                  handleUtmApply(url, utmSource, utmMedium, e.target.value);
                }}
                className="w-full px-3 py-2 bg-white border-2 border-slate-200 rounded-xl text-xs font-medium text-[#18181b] focus:outline-none focus:border-[#18181b] focus:ring-2 focus:ring-[#deb026]/30 transition-all"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
