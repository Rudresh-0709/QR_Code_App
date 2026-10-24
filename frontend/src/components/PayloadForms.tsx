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
import { Link, Wifi, MessageSquare, Mail, Phone, MessageCircle, ChevronDown, ChevronUp } from 'lucide-react';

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
    let clean = base.split('?')[0];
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
      <div className="bg-slate-900/40 p-3 rounded-xl border border-slate-800">
        <VCardForm
          vcardData={vcardData || emptyVCard}
          onChange={(updated) => onVCardChange(updated)}
          disabled={disabled}
        />
      </div>
    );
  }

  if (contentType === 'wifi') {
    return (
      <div className="space-y-3 bg-slate-900/40 p-3.5 rounded-xl border border-slate-800">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            Network Name (SSID) *
          </label>
          <div className="relative">
            <Wifi size={16} className="absolute left-3 top-2.5 text-slate-500" />
            <input
              type="text"
              placeholder="e.g. MyHomeWiFi or Office_Guest"
              value={currentWifi.ssid}
              disabled={disabled}
              onChange={(e) => onWiFiChange({ ...currentWifi, ssid: e.target.value })}
              className="w-full pl-9 pr-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Security / Encryption
            </label>
            <select
              value={currentWifi.encryption}
              disabled={disabled}
              onChange={(e) => onWiFiChange({ ...currentWifi, encryption: e.target.value as any })}
              className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="WPA">WPA / WPA2 / WPA3</option>
              <option value="WEP">WEP</option>
              <option value="nopass">None (Open Network)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Wi-Fi Password
            </label>
            <input
              type="password"
              placeholder="Password"
              disabled={disabled || currentWifi.encryption === 'nopass'}
              value={currentWifi.password || ''}
              onChange={(e) => onWiFiChange({ ...currentWifi, password: e.target.value })}
              className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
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
            className="rounded border-slate-700 text-emerald-500 focus:ring-emerald-500"
          />
          <label htmlFor="wifi-hidden" className="text-xs text-slate-400">
            Hidden Network (SSID is not broadcasted)
          </label>
        </div>
      </div>
    );
  }

  if (contentType === 'whatsapp') {
    return (
      <div className="space-y-3 bg-slate-900/40 p-3.5 rounded-xl border border-slate-800">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            Phone Number (with Country Code) *
          </label>
          <div className="relative">
            <MessageSquare size={16} className="absolute left-3 top-2.5 text-slate-500" />
            <input
              type="tel"
              placeholder="e.g. 15550192834 or 919876543210"
              value={currentWhatsapp.phone}
              disabled={disabled}
              onChange={(e) => onWhatsAppChange({ ...currentWhatsapp, phone: e.target.value })}
              className="w-full pl-9 pr-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Include country code without + or spaces (e.g. 1 for US, 44 for UK, 91 for India).</p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            Pre-filled Message (Optional)
          </label>
          <textarea
            rows={2}
            placeholder="e.g. Hi, I am interested in your products!"
            value={currentWhatsapp.message || ''}
            disabled={disabled}
            onChange={(e) => onWhatsAppChange({ ...currentWhatsapp, message: e.target.value })}
            className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>
    );
  }

  if (contentType === 'email') {
    return (
      <div className="space-y-3 bg-slate-900/40 p-3.5 rounded-xl border border-slate-800">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            Recipient Email Address *
          </label>
          <div className="relative">
            <Mail size={16} className="absolute left-3 top-2.5 text-slate-500" />
            <input
              type="email"
              placeholder="e.g. contact@business.com"
              value={currentEmail.email}
              disabled={disabled}
              onChange={(e) => onEmailChange({ ...currentEmail, email: e.target.value })}
              className="w-full pl-9 pr-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            Email Subject
          </label>
          <input
            type="text"
            placeholder="e.g. Inquiry regarding services"
            value={currentEmail.subject || ''}
            disabled={disabled}
            onChange={(e) => onEmailChange({ ...currentEmail, subject: e.target.value })}
            className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            Pre-filled Body
          </label>
          <textarea
            rows={2}
            placeholder="e.g. Hello, please send me your product catalog."
            value={currentEmail.body || ''}
            disabled={disabled}
            onChange={(e) => onEmailChange({ ...currentEmail, body: e.target.value })}
            className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>
    );
  }

  if (contentType === 'phone') {
    return (
      <div className="bg-slate-900/40 p-3.5 rounded-xl border border-slate-800">
        <label className="block text-xs font-medium text-slate-300 mb-1">
          Phone Number to Dial *
        </label>
        <div className="relative">
          <Phone size={16} className="absolute left-3 top-2.5 text-slate-500" />
          <input
            type="tel"
            placeholder="e.g. +1 555-019-2834"
            value={url.startsWith('tel:') ? url.slice(4) : url}
            disabled={disabled}
            onChange={(e) => onUrlChange(`tel:${e.target.value}`)}
            className="w-full pl-9 pr-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>
    );
  }

  if (contentType === 'sms') {
    return (
      <div className="space-y-3 bg-slate-900/40 p-3.5 rounded-xl border border-slate-800">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            Recipient Mobile Number *
          </label>
          <div className="relative">
            <MessageCircle size={16} className="absolute left-3 top-2.5 text-slate-500" />
            <input
              type="tel"
              placeholder="e.g. +1 555-019-2834"
              value={currentSms.phone}
              disabled={disabled}
              onChange={(e) => onSMSChange({ ...currentSms, phone: e.target.value })}
              className="w-full pl-9 pr-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            SMS Message
          </label>
          <textarea
            rows={2}
            placeholder="e.g. Send details to this number"
            value={currentSms.message || ''}
            disabled={disabled}
            onChange={(e) => onSMSChange({ ...currentSms, message: e.target.value })}
            className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>
    );
  }

  if (contentType === 'text') {
    return (
      <div className="bg-slate-900/40 p-3.5 rounded-xl border border-slate-800">
        <label className="block text-xs font-medium text-slate-300 mb-1">
          Plain Text Content *
        </label>
        <div className="relative">
          <textarea
            rows={4}
            placeholder="Type or paste any text, notes, or instructions..."
            value={plainText || ''}
            disabled={disabled}
            onChange={(e) => onPlainTextChange(e.target.value)}
            className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono text-xs"
          />
        </div>
      </div>
    );
  }

  // Default: Website / URL
  return (
    <div className="space-y-2 bg-slate-900/40 p-3.5 rounded-xl border border-slate-800">
      <div>
        <label className="block text-xs font-medium text-slate-300 mb-1">
          Destination URL *
        </label>
        <div className="relative">
          <Link size={16} className="absolute left-3 top-2.5 text-slate-500" />
          <input
            type="url"
            placeholder="https://example.com/promo"
            value={url}
            disabled={disabled}
            onChange={(e) => onUrlChange(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      <div>
        <button
          type="button"
          onClick={() => setShowUtm(!showUtm)}
          className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-emerald-400 transition-colors pt-1"
        >
          {showUtm ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          <span>{showUtm ? 'Hide UTM Tracking Parameters' : 'Add Campaign UTM Tracking Parameters'}</span>
        </button>

        {showUtm && (
          <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-slate-800/80">
            <div>
              <label className="block text-[10px] text-slate-400 mb-0.5">utm_source</label>
              <input
                type="text"
                placeholder="qr_flyer"
                value={utmSource}
                onChange={(e) => {
                  setUtmSource(e.target.value);
                  handleUtmApply(url, e.target.value, utmMedium, utmCampaign);
                }}
                className="w-full px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-0.5">utm_medium</label>
              <input
                type="text"
                placeholder="print"
                value={utmMedium}
                onChange={(e) => {
                  setUtmMedium(e.target.value);
                  handleUtmApply(url, utmSource, e.target.value, utmCampaign);
                }}
                className="w-full px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-0.5">utm_campaign</label>
              <input
                type="text"
                placeholder="summer2026"
                value={utmCampaign}
                onChange={(e) => {
                  setUtmCampaign(e.target.value);
                  handleUtmApply(url, utmSource, utmMedium, e.target.value);
                }}
                className="w-full px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-white"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
