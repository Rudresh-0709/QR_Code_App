import React, { useRef, useState } from 'react';
import {
  User,
  Phone,
  Mail,
  Building2,
  Briefcase,
  Globe,
  MapPin,
  Sparkles,
  Upload,
  Trash2,
  Contact,
  CheckCircle2,
  Zap,
  Link2,
  Copy,
  Check,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { VCardContactData } from '../types/qrLogo';
import { SAMPLE_VCARD, parseVCardString } from '../utils/vcard';

interface VCardFormProps {
  vcardData: VCardContactData;
  cardFormat?: 'vcard' | 'mecard';
  useShortUrlBridge?: boolean;
  bridgeShortUrl?: string;
  bridgeLoading?: boolean;
  bridgeError?: string | null;
  onToggleShortUrlBridge?: (enabled: boolean) => void;
  onChange: (updated: VCardContactData, format?: 'vcard' | 'mecard') => void;
  disabled?: boolean;
}

export const VCardForm: React.FC<VCardFormProps> = ({
  vcardData,
  cardFormat = 'vcard',
  useShortUrlBridge = false,
  bridgeShortUrl,
  bridgeLoading = false,
  bridgeError = null,
  onToggleShortUrlBridge,
  onChange,
  disabled = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);

  const handleCopyShortUrl = () => {
    if (bridgeShortUrl) {
      navigator.clipboard.writeText(bridgeShortUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleFieldChange = (field: keyof VCardContactData, value: string) => {
    onChange({
      ...vcardData,
      [field]: value,
    }, cardFormat);
  };

  const handleFormatChange = (fmt: 'vcard' | 'mecard') => {
    onChange(vcardData, fmt);
  };

  const handleLoadSample = () => {
    onChange({ ...SAMPLE_VCARD }, cardFormat);
  };

  const handleClear = () => {
    onChange({
      firstName: '',
      lastName: '',
      phone: '',
      email: '',
      company: '',
      jobTitle: '',
      website: '',
      address: '',
    }, cardFormat);
  };

  const handleVcfFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text === 'string') {
        const parsed = parseVCardString(text);
        onChange({
          firstName: parsed.firstName ?? vcardData.firstName ?? '',
          lastName: parsed.lastName ?? vcardData.lastName ?? '',
          phone: parsed.phone ?? vcardData.phone ?? '',
          email: parsed.email ?? vcardData.email ?? '',
          company: parsed.company ?? vcardData.company ?? '',
          jobTitle: parsed.jobTitle ?? vcardData.jobTitle ?? '',
          website: parsed.website ?? vcardData.website ?? '',
          address: parsed.address ?? vcardData.address ?? '',
        }, cardFormat);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const fullName = `${vcardData.firstName || ''} ${vcardData.lastName || ''}`.trim();
  const hasData = Boolean(
    fullName ||
    vcardData.phone ||
    vcardData.email ||
    vcardData.company ||
    vcardData.jobTitle ||
    vcardData.website ||
    vcardData.address
  );

  return (
    <div className="vcard-form-container space-y-3.5 pt-1">
      {/* Short URL Bridge Toggle Card */}
      <div className="p-3.5 rounded-2xl bg-[#FAFAF8] border border-[#E4E2D9] shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
              useShortUrlBridge ? 'bg-[#1F4D3A] text-white' : 'bg-white border border-[#E4E2D9] text-[#6B7468]'
            }`}>
              <Link2 size={15} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <label htmlFor="short-url-bridge-toggle" className="text-xs font-bold text-[#16211B] cursor-pointer">
                  Use Short URL Bridge
                </label>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#E6EFE8] text-[#1F4D3A] border border-[#1F4D3A]/20">
                  Simpler QR
                </span>
              </div>
              <p className="text-[11px] text-[#6B7468] leading-tight mt-0.5">
                Generate a simpler QR code using a short link instead of embedding all contact details.
              </p>
            </div>
          </div>

          {/* Toggle Switch */}
          <button
            id="short-url-bridge-toggle"
            type="button"
            role="switch"
            aria-checked={Boolean(useShortUrlBridge)}
            disabled={disabled}
            onClick={() => onToggleShortUrlBridge?.(!useShortUrlBridge)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/30 ${
              useShortUrlBridge ? 'bg-[#1F4D3A]' : 'bg-[#D1D5DB]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                useShortUrlBridge ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Active Bridge Information & Short URL Display */}
        {useShortUrlBridge && (
          <div className="pt-2 border-t border-[#E4E2D9]/70 space-y-2">
            <div className="text-[11px] text-[#6B7468] flex items-center gap-1.5">
              <Sparkles size={13} className="text-[#1F4D3A] shrink-0" />
              <span>Your QR will contain a short link. Internet access is required to open the contact.</span>
            </div>

            {bridgeLoading && (
              <div className="text-xs text-[#1F4D3A] flex items-center gap-2 py-1">
                <div className="w-3.5 h-3.5 border-2 border-[#1F4D3A] border-t-transparent rounded-full animate-spin" />
                <span>Generating compact short link...</span>
              </div>
            )}

            {bridgeError && (
              <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                <span>{bridgeError}</span>
              </div>
            )}

            {bridgeShortUrl && !bridgeLoading && (
              <div className="p-2.5 rounded-xl bg-white border border-[#E4E2D9] flex items-center justify-between gap-2 shadow-2xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Globe size={14} className="text-[#1F4D3A] shrink-0" />
                  <span className="font-mono text-xs text-[#16211B] truncate select-all">
                    {bridgeShortUrl}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyShortUrl}
                    className="text-xs px-2.5 py-1 rounded-lg border border-[#E4E2D9] hover:border-[#1F4D3A]/40 bg-[#FAFAF8] hover:bg-white text-[#16211B] font-semibold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                    title="Copy short link to clipboard"
                  >
                    {copied ? (
                      <>
                        <Check size={12} className="text-[#1F4D3A]" />
                        <span className="text-[#1F4D3A]">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={12} className="text-[#6B7468]" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                  <a
                    href={bridgeShortUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1 text-[#6B7468] hover:text-[#1F4D3A] transition-colors"
                    title="Test contact download in new tab"
                  >
                    <ExternalLink size={13} />
                  </a>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {/* Format Selection & Fast Scan Tip */}
      <div className="flex items-center justify-between gap-2 p-1.5 rounded-xl bg-[#FAFAF8] border border-[#E4E2D9]">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold text-[#16211B] pl-1.5">Format:</span>
          <button
            type="button"
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              cardFormat === 'vcard'
                ? 'bg-[#1F4D3A] text-white shadow-2xs'
                : 'text-[#6B7468] hover:text-[#16211B] hover:bg-white'
            }`}
            onClick={() => handleFormatChange('vcard')}
            disabled={disabled}
          >
            vCard 3.0 (Full)
          </button>
          <button
            type="button"
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              cardFormat === 'mecard'
                ? 'bg-[#1F4D3A] text-white shadow-2xs'
                : 'text-[#6B7468] hover:text-[#16211B] hover:bg-white'
            }`}
            onClick={() => handleFormatChange('mecard')}
            disabled={disabled}
          >
            <Zap size={12} aria-hidden="true" className={cardFormat === 'mecard' ? 'text-white' : 'text-[#1F4D3A]'} />
            <span>MECARD (Fast Scan)</span>
          </button>
        </div>
        <span className="text-[11px] text-[#6B7468] font-medium hidden sm:inline pr-2">
          {cardFormat === 'mecard' ? '35% fewer modules' : 'Standard RFC 2426'}
        </span>
      </div>

      {/* Action Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-[#F0EFEA]">
        <div className="flex items-center gap-1.5 text-xs text-[#16211B] font-semibold">
          <Contact size={15} aria-hidden="true" className="text-[#1F4D3A]" />
          <span>Electronic Business Card ({cardFormat === 'mecard' ? 'MECARD' : 'vCard 3.0'})</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="text-xs px-3 py-1.5 rounded-xl border border-[#E4E2D9] hover:border-[#1F4D3A]/40 bg-white hover:bg-[#FAFAF8] text-[#16211B] font-semibold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
            onClick={handleLoadSample}
            disabled={disabled}
            title="Load sample contact information"
          >
            <Sparkles size={13} aria-hidden="true" className="text-[#1F4D3A]" />
            <span>Sample Contact</span>
          </button>

          <button
            type="button"
            className="text-xs px-3 py-1.5 rounded-xl border border-[#E4E2D9] hover:border-[#1F4D3A]/40 bg-white hover:bg-[#FAFAF8] text-[#16211B] font-semibold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            title="Import existing .vcf / .vcard file"
          >
            <Upload size={13} aria-hidden="true" className="text-[#6B7468]" />
            <span>Load .vcf File</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".vcf,.vcard,text/vcard,text/x-vcard"
            className="hidden"
            onChange={handleVcfFileUpload}
          />

          {hasData && (
            <button
              type="button"
              className="text-xs p-1.5 rounded-xl border border-[#E4E2D9] hover:border-rose-400 text-[#6B7468] hover:text-rose-600 hover:bg-rose-50/50 transition-colors cursor-pointer"
              onClick={handleClear}
              disabled={disabled}
              title="Clear all fields"
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Name Fields (2 columns) */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[11px] font-semibold text-[#6B7468] mb-1 block">
            First Name
          </label>
          <div className="relative flex items-center">
            <User size={14} className="absolute left-2.5 text-[#9CA3AF] pointer-events-none" />
            <input
              type="text"
              className="w-full pl-8 pr-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs text-[#16211B] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] transition-all shadow-2xs"
              placeholder="e.g. Lotus"
              value={vcardData.firstName}
              onChange={(e) => handleFieldChange('firstName', e.target.value)}
              disabled={disabled}
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[#6B7468] mb-1 block">
            Last Name
          </label>
          <div className="relative flex items-center">
            <User size={14} className="absolute left-2.5 text-[#9CA3AF] pointer-events-none" />
            <input
              type="text"
              className="w-full pl-8 pr-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs text-[#16211B] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] transition-all shadow-2xs"
              placeholder="e.g. Studio"
              value={vcardData.lastName}
              onChange={(e) => handleFieldChange('lastName', e.target.value)}
              disabled={disabled}
            />
          </div>
        </div>
      </div>

      {/* Contact Fields (Phone & Email) */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[11px] font-semibold text-[#6B7468] mb-1 block">
            Phone / Mobile
          </label>
          <div className="relative flex items-center">
            <Phone size={14} className="absolute left-2.5 text-[#9CA3AF] pointer-events-none" />
            <input
              type="tel"
              className="w-full pl-8 pr-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs text-[#16211B] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] transition-all shadow-2xs"
              placeholder="+1 555-019-2834"
              value={vcardData.phone}
              onChange={(e) => handleFieldChange('phone', e.target.value)}
              disabled={disabled}
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[#6B7468] mb-1 block">
            Email Address
          </label>
          <div className="relative flex items-center">
            <Mail size={14} className="absolute left-2.5 text-[#9CA3AF] pointer-events-none" />
            <input
              type="email"
              className="w-full pl-8 pr-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs text-[#16211B] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] transition-all shadow-2xs"
              placeholder="contact@studio.design"
              value={vcardData.email}
              onChange={(e) => handleFieldChange('email', e.target.value)}
              disabled={disabled}
            />
          </div>
        </div>
      </div>

      {/* Organization Fields (Company & Job Title) */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[11px] font-semibold text-[#6B7468] mb-1 block">
            Company / Org
          </label>
          <div className="relative flex items-center">
            <Building2 size={14} className="absolute left-2.5 text-[#9CA3AF] pointer-events-none" />
            <input
              type="text"
              className="w-full pl-8 pr-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs text-[#16211B] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] transition-all shadow-2xs"
              placeholder="Lotus Creative Studio"
              value={vcardData.company}
              onChange={(e) => handleFieldChange('company', e.target.value)}
              disabled={disabled}
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[#6B7468] mb-1 block">
            Job Title
          </label>
          <div className="relative flex items-center">
            <Briefcase size={14} className="absolute left-2.5 text-[#9CA3AF] pointer-events-none" />
            <input
              type="text"
              className="w-full pl-8 pr-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs text-[#16211B] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] transition-all shadow-2xs"
              placeholder="Creative Director"
              value={vcardData.jobTitle}
              onChange={(e) => handleFieldChange('jobTitle', e.target.value)}
              disabled={disabled}
            />
          </div>
        </div>
      </div>

      {/* Website URL */}
      <div>
        <label className="text-[11px] font-semibold text-[#6B7468] mb-1 block">
          Website URL
        </label>
        <div className="relative flex items-center">
          <Globe size={14} className="absolute left-2.5 text-[#9CA3AF] pointer-events-none" />
          <input
            type="url"
            className="w-full pl-8 pr-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs text-[#16211B] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] transition-all shadow-2xs"
            placeholder="https://lotusstudio.design"
            value={vcardData.website}
            onChange={(e) => handleFieldChange('website', e.target.value)}
            disabled={disabled}
          />
        </div>
      </div>

      {/* Street Address */}
      <div>
        <label className="text-[11px] font-semibold text-[#6B7468] mb-1 block">
          Office / Street Address
        </label>
        <div className="relative flex items-center">
          <MapPin size={14} className="absolute left-2.5 text-[#9CA3AF] pointer-events-none" />
          <input
            type="text"
            className="w-full pl-8 pr-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs text-[#16211B] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] transition-all shadow-2xs"
            placeholder="742 Evergreen Terrace, Springfield, OR"
            value={vcardData.address}
            onChange={(e) => handleFieldChange('address', e.target.value)}
            disabled={disabled}
          />
        </div>
      </div>

      {/* Quick Summary Pill & Fast Scan Tip */}
      <div className="space-y-2 pt-1">
        {hasData && (
          <div className="p-3 rounded-xl bg-[#FAFAF8] border border-[#E4E2D9] shadow-2xs flex items-center justify-between text-xs text-[#16211B]">
            <div className="flex items-center gap-2 truncate">
              <CheckCircle2 size={16} aria-hidden="true" className="text-[#1F4D3A] shrink-0" />
              <span className="font-semibold truncate">
                {fullName || vcardData.company || 'Contact Card'}
                {vcardData.jobTitle ? ` (${vcardData.jobTitle})` : ''}
              </span>
            </div>
            <span className="text-[10px] uppercase font-bold text-[#1F4D3A] bg-[#E6EFE8] px-2.5 py-0.5 rounded-full border border-[#1F4D3A]/20 shrink-0">
              {cardFormat === 'mecard' ? 'MECARD' : 'vCard 3.0'}
            </span>
          </div>
        )}

        <div className="p-3 rounded-xl bg-[#FAFAF8] border border-[#E4E2D9] flex items-start gap-2.5 text-xs text-[#6B7468] leading-relaxed">
          <Zap size={15} aria-hidden="true" className="text-[#1F4D3A] shrink-0 mt-0.5" />
          <div>
            <strong className="text-[#16211B] font-semibold">Camera Scan Tip:</strong> Keep essential fields (Name, Phone, Email, Company) to reduce QR density and maximize scan speed on all phones.
          </div>
        </div>
      </div>
    </div>
  );
};
