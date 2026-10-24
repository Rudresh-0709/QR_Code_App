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
      <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-600">Card Format:</span>
          <button
            type="button"
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all ${
              cardFormat === 'vcard'
                ? 'bg-indigo-600 text-white shadow-2xs font-bold'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
            onClick={() => handleFormatChange('vcard')}
            disabled={disabled}
          >
            vCard 3.0 (Full)
          </button>
          <button
            type="button"
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all flex items-center gap-1 ${
              cardFormat === 'mecard'
                ? 'bg-indigo-600 text-white shadow-2xs font-bold'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
            onClick={() => handleFormatChange('mecard')}
            disabled={disabled}
          >
            <Zap size={11} className={cardFormat === 'mecard' ? 'text-amber-300' : 'text-amber-500'} />
            <span>MECARD (Fast Scan)</span>
          </button>
        </div>
        <span className="text-[10px] text-slate-500 hidden sm:inline">
          {cardFormat === 'mecard' ? '35% fewer modules' : 'Standard RFC 2426'}
        </span>
      </div>

      {/* Action Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-1 border-b border-slate-100">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
          <Contact size={14} className="text-indigo-600" />
          <span>Electronic Business Card (vCard 3.0)</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="text-xs px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1 transition-colors shadow-2xs"
            onClick={handleLoadSample}
            disabled={disabled}
            title="Load sample contact information"
          >
            <Sparkles size={12} className="text-amber-500" />
            <span>Sample Contact</span>
          </button>

          <button
            type="button"
            className="text-xs px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1 transition-colors shadow-2xs"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            title="Import existing .vcf / .vcard file"
          >
            <Upload size={12} className="text-indigo-600" />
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
              className="text-xs px-2 py-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
              onClick={handleClear}
              disabled={disabled}
              title="Clear all fields"
            >
              <Trash2 size={13} />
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
      <div className="space-y-1.5 pt-1">
        {hasData && (
          <div className="p-2 rounded-lg bg-indigo-50/70 border border-indigo-100 flex items-center justify-between text-xs text-indigo-900">
            <div className="flex items-center gap-1.5 truncate">
              <CheckCircle2 size={14} className="text-indigo-600 shrink-0" />
              <span className="font-medium truncate">
                {fullName || vcardData.company || 'Contact Card'}
                {vcardData.jobTitle ? ` (${vcardData.jobTitle})` : ''}
              </span>
            </div>
            <span className="text-[10px] uppercase font-bold text-indigo-600 bg-white px-1.5 py-0.5 rounded border border-indigo-200 shrink-0">
              {cardFormat === 'mecard' ? 'MECARD' : 'vCard 3.0'}
            </span>
          </div>
        )}

        <div className="p-2.5 rounded-lg bg-amber-50/80 border border-amber-200/90 flex items-start gap-2 text-[11px] text-amber-900 leading-snug">
          <Zap size={14} className="text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>Camera Scan Tip:</strong> For instant mobile scanning across all iPhones and Android devices, keep only essential fields (Name, Phone, Email, Company) and use <strong>Balanced Mode</strong> so phone cameras lock on in under 1 second.
          </div>
        </div>
      </div>
    </div>
  );
};
