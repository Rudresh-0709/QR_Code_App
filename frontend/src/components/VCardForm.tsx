import React, { useRef } from 'react';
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
} from 'lucide-react';
import { VCardContactData } from '../types/qrLogo';
import { SAMPLE_VCARD, parseVCardString } from '../utils/vcard';

interface VCardFormProps {
  vcardData: VCardContactData;
  cardFormat?: 'vcard' | 'mecard';
  onChange: (updated: VCardContactData, format?: 'vcard' | 'mecard') => void;
  disabled?: boolean;
}

export const VCardForm: React.FC<VCardFormProps> = ({
  vcardData,
  cardFormat = 'vcard',
  onChange,
  disabled = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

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
