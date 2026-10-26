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
    <div className="vcard-form-container space-y-3 pt-1">
      {/* Format Selection & Fast Scan Tip */}
      <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#fcfbf7] border-2 border-[#18181b]">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-bold text-[#18181b]">Card Format:</span>
          <button
            type="button"
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
              cardFormat === 'vcard'
                ? 'bg-[#deb026] text-[#18181b] border-2 border-[#18181b] shadow-2xs'
                : 'bg-white text-slate-700 hover:text-[#18181b] hover:bg-[#faf8f2] border-2 border-slate-200'
            }`}
            onClick={() => handleFormatChange('vcard')}
            disabled={disabled}
          >
            vCard 3.0 (Full)
          </button>
          <button
            type="button"
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
              cardFormat === 'mecard'
                ? 'bg-[#deb026] text-[#18181b] border-2 border-[#18181b] shadow-2xs'
                : 'bg-white text-slate-700 hover:text-[#18181b] hover:bg-[#faf8f2] border-2 border-slate-200'
            }`}
            onClick={() => handleFormatChange('mecard')}
            disabled={disabled}
          >
            <Zap size={11} aria-hidden="true" className="text-[#18181b]" />
            <span>MECARD (Fast Scan)</span>
          </button>
        </div>
        <span className="text-[10px] text-slate-600 font-bold hidden sm:inline">
          {cardFormat === 'mecard' ? '35% fewer modules' : 'Standard RFC 2426'}
        </span>
      </div>

      {/* Action Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-1 border-b border-slate-200">
        <div className="flex items-center gap-1.5 text-xs text-slate-700 font-bold">
          <Contact size={14} aria-hidden="true" className="text-[#18181b]" />
          <span>Electronic Business Card (vCard 3.0)</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="text-xs px-2.5 py-1 rounded-xl border-2 border-slate-200 hover:border-[#18181b] bg-white hover:bg-[#faf8f2] text-slate-800 font-bold flex items-center gap-1 transition-all shadow-2xs"
            onClick={handleLoadSample}
            disabled={disabled}
            title="Load sample contact information"
          >
            <Sparkles size={12} aria-hidden="true" className="text-amber-500" />
            <span>Sample Contact</span>
          </button>

          <button
            type="button"
            className="text-xs px-2.5 py-1 rounded-xl border-2 border-slate-200 hover:border-[#18181b] bg-white hover:bg-[#faf8f2] text-slate-800 font-bold flex items-center gap-1 transition-all shadow-2xs"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            title="Import existing .vcf / .vcard file"
          >
            <Upload size={12} aria-hidden="true" className="text-slate-800" />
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
              className="text-xs px-2 py-1 rounded-xl border-2 border-slate-200 hover:border-rose-500 text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
              onClick={handleClear}
              disabled={disabled}
              title="Clear all fields"
            >
              <Trash2 size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Name Fields (2 columns) */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
            First Name
          </label>
          <div className="relative flex items-center">
            <User size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              className="text-input-styled pl-8! text-xs! py-2!"
              placeholder="e.g. Lotus"
              value={vcardData.firstName}
              onChange={(e) => handleFieldChange('firstName', e.target.value)}
              disabled={disabled}
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
            Last Name
          </label>
          <div className="relative flex items-center">
            <User size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              className="text-input-styled pl-8! text-xs! py-2!"
              placeholder="e.g. Studio"
              value={vcardData.lastName}
              onChange={(e) => handleFieldChange('lastName', e.target.value)}
              disabled={disabled}
            />
          </div>
        </div>
      </div>

      {/* Contact Fields (Phone & Email) */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
            Phone / Mobile
          </label>
          <div className="relative flex items-center">
            <Phone size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
            <input
              type="tel"
              className="text-input-styled pl-8! text-xs! py-2!"
              placeholder="+1 555-019-2834"
              value={vcardData.phone}
              onChange={(e) => handleFieldChange('phone', e.target.value)}
              disabled={disabled}
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
            Email Address
          </label>
          <div className="relative flex items-center">
            <Mail size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
            <input
              type="email"
              className="text-input-styled pl-8! text-xs! py-2!"
              placeholder="contact@studio.design"
              value={vcardData.email}
              onChange={(e) => handleFieldChange('email', e.target.value)}
              disabled={disabled}
            />
          </div>
        </div>
      </div>

      {/* Organization Fields (Company & Job Title) */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
            Company / Org
          </label>
          <div className="relative flex items-center">
            <Building2 size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              className="text-input-styled pl-8! text-xs! py-2!"
              placeholder="Lotus Creative Studio"
              value={vcardData.company}
              onChange={(e) => handleFieldChange('company', e.target.value)}
              disabled={disabled}
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
            Job Title
          </label>
          <div className="relative flex items-center">
            <Briefcase size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              className="text-input-styled pl-8! text-xs! py-2!"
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
        <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
          Website URL
        </label>
        <div className="relative flex items-center">
          <Globe size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
          <input
            type="url"
            className="text-input-styled pl-8! text-xs! py-2!"
            placeholder="https://lotusstudio.design"
            value={vcardData.website}
            onChange={(e) => handleFieldChange('website', e.target.value)}
            disabled={disabled}
          />
        </div>
      </div>

      {/* Street Address */}
      <div>
        <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
          Office / Street Address
        </label>
        <div className="relative flex items-center">
          <MapPin size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
          <input
            type="text"
            className="text-input-styled pl-8! text-xs! py-2!"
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
          <div className="p-3 rounded-xl bg-white border-2 border-[#18181b] shadow-2xs flex items-center justify-between text-xs text-[#18181b]">
            <div className="flex items-center gap-1.5 truncate">
              <CheckCircle2 size={15} aria-hidden="true" className="text-emerald-700 shrink-0" />
              <span className="font-bold truncate">
                {fullName || vcardData.company || 'Contact Card'}
                {vcardData.jobTitle ? ` (${vcardData.jobTitle})` : ''}
              </span>
            </div>
            <span className="text-[10px] uppercase font-extrabold text-[#18181b] bg-[#fed766] px-2 py-0.5 rounded-full border border-[#18181b] shrink-0">
              {cardFormat === 'mecard' ? 'MECARD' : 'vCard 3.0'}
            </span>
          </div>
        )}

        <div className="p-3 rounded-xl bg-[#fffdf5] border-2 border-[#18181b] flex items-start gap-2 text-xs text-slate-800 leading-snug">
          <Zap size={15} aria-hidden="true" className="text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong className="text-[#18181b]">Camera Scan Tip:</strong> For instant mobile scanning across all iPhones and Android devices, keep only essential fields (Name, Phone, Email, Company) and use <strong>Balanced Mode</strong> so phone cameras lock on in under 1 second.
          </div>
        </div>
      </div>
    </div>
  );
};
