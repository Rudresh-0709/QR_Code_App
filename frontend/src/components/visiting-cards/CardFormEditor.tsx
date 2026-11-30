import React, { useState } from 'react';
import {
  VisitingCardData,
  CardDimensionStandard,
  QRPlacement,
  PatternOverlayType,
} from '../../types/visitingCard';
import {
  CARD_DIMENSIONS,
  FONT_PAIRINGS,
  COLOR_PALETTES,
  getContrastRatio,
  getContrastRating,
} from '../../utils/cardPresets';
import {
  User,
  Building,
  Phone,
  QrCode,
  Palette,
  Type,
  Sliders,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';

interface CardFormEditorProps {
  card: VisitingCardData;
  onChange: (updated: Partial<VisitingCardData>) => void;
  onGenerateDynamicBridge?: () => Promise<void>;
  isGeneratingBridge?: boolean;
}

export const CardFormEditor: React.FC<CardFormEditorProps> = ({
  card,
  onChange,
  onGenerateDynamicBridge,
  isGeneratingBridge = false,
}) => {
  const [activeTab, setActiveTab] = useState<'info' | 'qr' | 'style' | 'size'>('info');
  const [logoError, setLogoError] = useState<string | null>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLogoError(null);

    // Validate size: <= 2 MB
    if (file.size > 2 * 1024 * 1024) {
      setLogoError('Logo file size must be 2 MB or less.');
      e.target.value = '';
      return;
    }

    // Validate type
    const validTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
    if (!validTypes.includes(file.type)) {
      setLogoError('Supported formats: PNG, JPEG, WebP, or SVG.');
      e.target.value = '';
      return;
    }

    // Read SVG directly
    if (file.type === 'image/svg+xml') {
      const reader = new FileReader();
      reader.onload = (loadEvent) => {
        const result = loadEvent.target?.result as string;
        onChange({ logoUrl: result });
      };
      reader.onerror = () => {
        setLogoError('Failed to read SVG file.');
      };
      reader.readAsDataURL(file);
      e.target.value = '';
      return;
    }

    // Raster image: resize to max 512x512 via canvas
    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const dataUrl = loadEvent.target?.result as string;
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 512;
          let width = img.width;
          let height = img.height;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            onChange({ logoUrl: dataUrl });
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const resizedDataUrl = canvas.toDataURL('image/png');
          onChange({ logoUrl: resizedDataUrl });
        } catch {
          onChange({ logoUrl: dataUrl });
        }
      };
      img.onerror = () => {
        setLogoError('Failed to process image.');
      };
      img.src = dataUrl;
    };
    reader.onerror = () => {
      setLogoError('Failed to read image file.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveLogo = () => {
    setLogoError(null);
    onChange({ logoUrl: '' });
  };

  // Contrast calculation
  const contrastRatio = getContrastRatio(card.textColorPrimary, card.backgroundColor);
  const contrastRating = getContrastRating(contrastRatio);

  return (
    <div className="flex flex-col gap-4 w-full text-stone-800">
      {/* Tab Navigation */}
      <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-2xl border border-stone-200">
        <button
          type="button"
          onClick={() => setActiveTab('info')}
          className={`flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'info'
              ? 'bg-white text-stone-900 shadow-sm'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <User className="w-3.5 h-3.5" />
          <span>Details</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('qr')}
          className={`flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'qr'
              ? 'bg-white text-stone-900 shadow-sm'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <QrCode className="w-3.5 h-3.5 text-emerald-600" />
          <span>QR Code</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('style')}
          className={`flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'style'
              ? 'bg-white text-stone-900 shadow-sm'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>Style</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('size')}
          className={`flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'size'
              ? 'bg-white text-stone-900 shadow-sm'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Format</span>
        </button>
      </div>

      {/* TAB 1: DETAILS & CONTACT */}
      {activeTab === 'info' && (
        <div className="flex flex-col gap-5">
          {/* Section: Identity */}
          <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-3 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#1F4D3A]" />
              Personal Identity
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={card.fullName}
                  onChange={(e) => onChange({ fullName: e.target.value })}
                  placeholder="e.g. Alex Vance"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Job Title / Designation *
                </label>
                <input
                  type="text"
                  value={card.jobTitle}
                  onChange={(e) => onChange({ jobTitle: e.target.value })}
                  placeholder="e.g. Chief Executive Officer"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Department / Sub-role
                </label>
                <input
                  type="text"
                  value={card.department || ''}
                  onChange={(e) => onChange({ department: e.target.value })}
                  placeholder="e.g. AI & Engineering"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] outline-none transition-all"
                />
              </div>
            </div>
          </div>

          {/* Section: Company & Brand */}
          <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-3 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-[#1F4D3A]" />
              Company & Organization
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Company Name *
                </label>
                <input
                  type="text"
                  value={card.companyName}
                  onChange={(e) => onChange({ companyName: e.target.value })}
                  placeholder="e.g. Apex Innovations"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Tagline / Slogan
                </label>
                <input
                  type="text"
                  value={card.tagline || ''}
                  onChange={(e) => onChange({ tagline: e.target.value })}
                  placeholder="e.g. Building Intelligent Software"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] outline-none transition-all"
                />
              </div>
            </div>

            {/* Company Logo Upload */}
            <div className="mt-3 pt-3 border-t border-stone-100">
              <label className="block text-[11px] font-medium text-stone-600 mb-1.5">
                Company Logo
              </label>

              {card.logoUrl ? (
                <div className="flex items-center gap-3 p-2.5 bg-stone-50/70 rounded-xl border border-stone-200">
                  <div className="w-12 h-12 rounded-lg bg-white border border-stone-200 flex items-center justify-center p-1 overflow-hidden shrink-0">
                    <img
                      src={card.logoUrl}
                      alt="Company Logo Preview"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-stone-800 truncate">Logo attached</p>
                    <p className="text-[10px] text-stone-500">Max 512×512 PNG / SVG</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    className="px-2.5 py-1 text-xs font-medium text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 rounded-lg border border-red-200 transition-colors"
                  >
                    Remove Logo
                  </button>
                </div>
              ) : (
                <div>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleLogoUpload}
                    className="block w-full text-xs text-stone-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#1F4D3A] file:text-white hover:file:bg-[#1F4D3A]/90 file:cursor-pointer cursor-pointer border border-stone-200 rounded-xl p-1 bg-stone-50/50"
                  />
                  <p className="text-[10px] text-stone-400 mt-1">
                    PNG, JPEG, WebP, or SVG (max 2 MB). Client-side resized to 512×512.
                  </p>
                </div>
              )}

              {logoError && (
                <p className="text-[11px] text-red-600 font-medium mt-1.5">
                  {logoError}
                </p>
              )}
            </div>
          </div>

          {/* Section: Contact & Social */}
          <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-3 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#1F4D3A]" />
              Contact Information
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={card.phone}
                  onChange={(e) => onChange({ phone: e.target.value })}
                  placeholder="+1 (555) 000-0000"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1" htmlFor="card-photo-url">Profile photo URL (HTTPS)</label>
                <input id="card-photo-url" type="url" value={card.photoUrl || ''} onChange={(e) => onChange({ photoUrl: e.target.value })} placeholder="https://example.com/photo.jpg" className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] outline-none transition-all" />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={card.email}
                  onChange={(e) => onChange({ email: e.target.value })}
                  placeholder="alex@company.com"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Website URL
                </label>
                <input
                  type="text"
                  value={card.website}
                  onChange={(e) => onChange({ website: e.target.value })}
                  placeholder="https://company.com"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Office Location / Address
                </label>
                <input
                  type="text"
                  value={card.address || ''}
                  onChange={(e) => onChange({ address: e.target.value })}
                  placeholder="San Francisco, CA"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  LinkedIn Handle / URL
                </label>
                <input
                  type="text"
                  value={card.linkedin || ''}
                  onChange={(e) => onChange({ linkedin: e.target.value })}
                  placeholder="linkedin.com/in/username"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  GitHub Profile
                </label>
                <input
                  type="text"
                  value={card.github || ''}
                  onChange={(e) => onChange({ github: e.target.value })}
                  placeholder="github.com/username"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Twitter / X Profile
                </label>
                <input
                  type="text"
                  value={card.twitter || ''}
                  onChange={(e) => onChange({ twitter: e.target.value })}
                  placeholder="twitter.com/username or @handle"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A] outline-none transition-all"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: QR CODE INTEGRATION */}
      {activeTab === 'qr' && (
        <div className="flex flex-col gap-4">
          {/* Mode Selector */}
          <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-3 flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5 text-emerald-600" />
              QR Code Destination & Type
            </h4>

            <div className="space-y-2.5">
              {/* Option 1: Dynamic Contact Page */}
              <label
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                  card.qrMode === 'dynamic_vcard'
                    ? 'border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600/30'
                    : 'border-stone-200 hover:border-stone-300'
                }`}
              >
                <input
                  type="radio"
                  name="qrMode"
                  checked={card.qrMode === 'dynamic_vcard'}
                  onChange={() => onChange({ qrMode: 'dynamic_vcard' })}
                  className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                />
                <div className="text-left flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-stone-900">
                      Dynamic Trackable vCard (Recommended)
                    </span>
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 uppercase tracking-wider">
                      Live Bridge
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                    Generates a trackable short URL (`/c/:id`) with real-time scan analytics, mobile landing page, and 1-tap &quot;Add to Contacts&quot;. You can update phone/email anytime without re-printing!
                  </p>
                </div>
              </label>

              {/* Option 2: Offline MECARD / vCard */}
              <label
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                  card.qrMode === 'offline_mecard'
                    ? 'border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600/30'
                    : 'border-stone-200 hover:border-stone-300'
                }`}
              >
                <input
                  type="radio"
                  name="qrMode"
                  checked={card.qrMode === 'offline_mecard'}
                  onChange={() => onChange({ qrMode: 'offline_mecard' })}
                  className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                />
                <div className="text-left flex-1">
                  <span className="text-xs font-semibold text-stone-900">
                    Offline MECARD / Static vCard
                  </span>
                  <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                    Encodes contact details directly into the QR code matrix. Works 100% offline with zero internet required.
                  </p>
                </div>
              </label>

              {/* Option 3: Website URL */}
              <label
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                  card.qrMode === 'website_url'
                    ? 'border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600/30'
                    : 'border-stone-200 hover:border-stone-300'
                }`}
              >
                <input
                  type="radio"
                  name="qrMode"
                  checked={card.qrMode === 'website_url'}
                  onChange={() => onChange({ qrMode: 'website_url' })}
                  className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                />
                <div className="text-left flex-1">
                  <span className="text-xs font-semibold text-stone-900">
                    Direct Website / Portfolio URL
                  </span>
                  <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                    Scans directly to your company website or custom landing URL.
                  </p>
                </div>
              </label>
            </div>

            {/* Dynamic Bridge Action Button */}
            {card.qrMode === 'dynamic_vcard' && onGenerateDynamicBridge && (
              <div className="mt-4 pt-3 border-t border-stone-200/80 flex items-center justify-between">
                <div className="text-[11px] text-stone-600">
                  {card.dynamicBridgeId ? (
                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5" />
                      Connected to bridge: /c/{card.dynamicBridgeId}
                    </span>
                  ) : (
                    <span>Ready to create trackable contact link</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onGenerateDynamicBridge}
                  disabled={isGeneratingBridge}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50 transition-all flex items-center gap-1.5"
                >
                  {isGeneratingBridge ? 'Syncing...' : card.dynamicBridgeId ? 'Sync Updates' : 'Activate Live Bridge'}
                </button>
              </div>
            )}
          </div>

          {/* Placement & Size Settings */}
          <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-3 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-[#1F4D3A]" />
              Placement & Size
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Card Placement
                </label>
                <select
                  value={card.qrPlacement}
                  onChange={(e) => onChange({ qrPlacement: e.target.value as QRPlacement })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 outline-none"
                >
                  <option value="back_hero">Back Side: Hero Centered (Best)</option>
                  <option value="back_split">Back Side: Split with Details</option>
                  <option value="front_corner">Front Side: Top-Right Corner</option>
                  <option value="none">Hide QR Code</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Call-to-Action Text
                </label>
                <input
                  type="text"
                  value={card.qrCtaText}
                  onChange={(e) => onChange({ qrCtaText: e.target.value })}
                  placeholder="e.g. Scan to save contact"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:ring-2 focus:ring-[#1F4D3A]/20 outline-none"
                />
              </div>
            </div>

            {/* QR Physical Size Slider */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-[11px] font-medium text-stone-600">
                  QR Print Size
                </label>
                <span className="text-[11px] font-mono text-stone-500">
                  {card.qrSizeMm || 24} mm ({((card.qrSizeMm || 24) / 25.4).toFixed(2)} in)
                </span>
              </div>
              <input
                type="range"
                min="20"
                max="34"
                step="1"
                value={card.qrSizeMm || 24}
                onChange={(e) => onChange({ qrSizeMm: parseInt(e.target.value, 10) })}
                className="w-full accent-emerald-600 cursor-pointer"
              />
              <span className="text-[10px] text-stone-400 mt-1 block">
                Recommended: 22–26 mm ensures 100% scan reliability on all smartphone lenses.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STYLING & COLORS */}
      {activeTab === 'style' && (
        <div className="flex flex-col gap-4">
          {/* Typography Pairings */}
          <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-3 flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5 text-[#1F4D3A]" />
              Typography & Font Family
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
              {FONT_PAIRINGS.map((fp) => {
                const isSelected = card.fontFamilyHeading === fp.headingFont;
                return (
                  <button
                    key={fp.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        fontFamilyHeading: fp.headingFont,
                        fontFamilyBody: fp.bodyFont,
                      })
                    }
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'border-[#1F4D3A] bg-emerald-50/50 ring-1 ring-[#1F4D3A]/30'
                        : 'border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <div className="text-xs font-semibold text-stone-900 truncate">
                      {fp.name}
                    </div>
                    <span className="text-[10px] text-stone-500">{fp.category} pairing</span>
                  </button>
                );
              })}
            </div>

            {/* Font Scale Slider */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-[11px] font-medium text-stone-600">
                  Font Scale
                </label>
                <span className="text-[11px] font-mono text-stone-500">
                  {Math.round(card.fontScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.85"
                max="1.15"
                step="0.05"
                value={card.fontScale}
                onChange={(e) => onChange({ fontScale: parseFloat(e.target.value) })}
                className="w-full accent-[#1F4D3A] cursor-pointer"
              />
            </div>

            {/* Letter Spacing Segmented Control */}
            <div className="mt-3 pt-3 border-t border-stone-100">
              <label className="block text-[11px] font-medium text-stone-600 mb-1.5">
                Letter Spacing
              </label>
              <div className="flex items-center gap-1.5 p-1 bg-stone-100 rounded-xl">
                {(['normal', 'wide', 'expanded'] as const).map((spacing) => {
                  const isSelected = (card.letterSpacing || 'normal') === spacing;
                  return (
                    <button
                      key={spacing}
                      type="button"
                      onClick={() => onChange({ letterSpacing: spacing })}
                      className={`flex-1 py-1.5 px-2 text-xs capitalize rounded-lg transition-all ${
                        isSelected
                          ? 'bg-white text-stone-900 shadow-xs font-semibold'
                          : 'text-stone-600 hover:text-stone-900 font-medium'
                      }`}
                    >
                      {spacing}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Text Transform Segmented Control */}
            <div className="mt-3">
              <label className="block text-[11px] font-medium text-stone-600 mb-1.5">
                Text Transform
              </label>
              <div className="flex items-center gap-1.5 p-1 bg-stone-100 rounded-xl">
                {(['none', 'uppercase', 'capitalize'] as const).map((transform) => {
                  const isSelected = (card.textTransform || 'none') === transform;
                  return (
                    <button
                      key={transform}
                      type="button"
                      onClick={() => onChange({ textTransform: transform })}
                      className={`flex-1 py-1.5 px-2 text-xs capitalize rounded-lg transition-all ${
                        isSelected
                          ? 'bg-white text-stone-900 shadow-xs font-semibold'
                          : 'text-stone-600 hover:text-stone-900 font-medium'
                      }`}
                    >
                      {transform}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Color Palettes & Background */}
          <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-3 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-[#1F4D3A]" />
              Color Schemes & Contrast Guard
            </h4>

            {/* Live Contrast Safety Pill */}
            <div
              className="flex items-center justify-between p-2.5 rounded-xl mb-3 text-xs"
              style={{
                backgroundColor: `${contrastRating.color}15`,
                color: contrastRating.color,
                border: `1px solid ${contrastRating.color}35`,
              }}
            >
              <div className="flex items-center gap-2">
                {contrastRating.score === 'FAIL' ? (
                  <ShieldAlert className="w-4 h-4 flex-shrink-0" />
                ) : (
                  <ShieldCheck className="w-4 h-4 flex-shrink-0" />
                )}
                <span className="font-semibold">{contrastRating.text}</span>
              </div>
              <span className="font-mono text-[11px]">
                {contrastRatio.toFixed(1)}:1 Ratio
              </span>
            </div>

            {/* Curated Preset Swatches */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
              {COLOR_PALETTES.map((pal) => (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      backgroundColor: pal.bg,
                      isGradient: !!pal.isGradient,
                      gradientAngle: pal.gradientAngle || 135,
                      gradientEndColor: pal.gradientEnd || '#1E293B',
                      accentColor: pal.accent,
                      textColorPrimary: pal.textPrimary,
                      textColorSecondary: pal.textSecondary,
                    })
                  }
                  className="flex items-center gap-2 p-1.5 rounded-xl border border-stone-200 hover:border-stone-400 transition-all text-left"
                >
                  <span
                    className="w-5 h-5 rounded-full border border-black/10 shadow-xs flex-shrink-0"
                    style={{ backgroundColor: pal.bg }}
                  />
                  <span className="text-[10px] font-medium text-stone-700 truncate">
                    {pal.name}
                  </span>
                </button>
              ))}
            </div>

            {/* Custom Color Pickers */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Background
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={card.backgroundColor}
                    onChange={(e) => onChange({ backgroundColor: e.target.value })}
                    className="w-8 h-8 rounded-lg cursor-pointer border border-stone-200 p-0.5"
                  />
                  <input
                    type="text"
                    value={card.backgroundColor}
                    onChange={(e) => onChange({ backgroundColor: e.target.value })}
                    className="w-20 px-2 py-1 text-xs font-mono rounded-lg border border-stone-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Accent Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={card.accentColor}
                    onChange={(e) => onChange({ accentColor: e.target.value })}
                    className="w-8 h-8 rounded-lg cursor-pointer border border-stone-200 p-0.5"
                  />
                  <input
                    type="text"
                    value={card.accentColor}
                    onChange={(e) => onChange({ accentColor: e.target.value })}
                    className="w-20 px-2 py-1 text-xs font-mono rounded-lg border border-stone-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Text Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={card.textColorPrimary}
                    onChange={(e) => onChange({ textColorPrimary: e.target.value })}
                    className="w-8 h-8 rounded-lg cursor-pointer border border-stone-200 p-0.5"
                  />
                  <input
                    type="text"
                    value={card.textColorPrimary}
                    onChange={(e) => onChange({ textColorPrimary: e.target.value })}
                    className="w-20 px-2 py-1 text-xs font-mono rounded-lg border border-stone-200"
                  />
                </div>
              </div>
            </div>

            {/* Pattern Overlay Selector */}
            <div className="mt-4 pt-3 border-t border-stone-200/80">
              <label className="block text-[11px] font-medium text-stone-600 mb-1.5">
                Subtle Background Pattern
              </label>
              <div className="flex items-center gap-2">
                {(['none', 'dots', 'grid', 'stripes'] as PatternOverlayType[]).map((pat) => (
                  <button
                    key={pat}
                    type="button"
                    onClick={() => onChange({ patternOverlay: pat })}
                    className={`px-3 py-1.5 rounded-xl text-xs capitalize transition-all border ${
                      card.patternOverlay === pat
                        ? 'border-[#1F4D3A] bg-[#EAF2ED] text-[#1F4D3A] font-semibold'
                        : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    {pat}
                  </button>
                ))}
              </div>
            </div>

            {/* Card Border Toggle & Color */}
            <div className="mt-4 pt-3 border-t border-stone-200/80">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="cardBorderEnabled"
                    checked={!!card.cardBorderEnabled}
                    onChange={(e) => onChange({ cardBorderEnabled: e.target.checked })}
                    className="w-4 h-4 rounded text-[#1F4D3A] focus:ring-[#1F4D3A] cursor-pointer"
                  />
                  <label htmlFor="cardBorderEnabled" className="text-xs font-semibold text-stone-800 cursor-pointer">
                    Card Border
                  </label>
                </div>
                {card.cardBorderEnabled && (
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={card.cardBorderColor || '#E2E8F0'}
                      onChange={(e) => onChange({ cardBorderColor: e.target.value })}
                      className="w-8 h-8 rounded-lg cursor-pointer border border-stone-200 p-0.5"
                    />
                    <input
                      type="text"
                      value={card.cardBorderColor || '#E2E8F0'}
                      onChange={(e) => onChange({ cardBorderColor: e.target.value })}
                      className="w-20 px-2 py-1 text-xs font-mono rounded-lg border border-stone-200"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Back Side Styling */}
          <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-3 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-[#1F4D3A]" />
              Back Side Styling
            </h4>

            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Back Background
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={card.backBackgroundColor || card.backgroundColor || '#111827'}
                    onChange={(e) => onChange({ backBackgroundColor: e.target.value })}
                    className="w-8 h-8 rounded-lg cursor-pointer border border-stone-200 p-0.5"
                  />
                  <input
                    type="text"
                    value={card.backBackgroundColor || card.backgroundColor || '#111827'}
                    onChange={(e) => onChange({ backBackgroundColor: e.target.value })}
                    className="w-20 px-2 py-1 text-xs font-mono rounded-lg border border-stone-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Back Accent Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={card.backAccentColor || card.accentColor || '#10B981'}
                    onChange={(e) => onChange({ backAccentColor: e.target.value })}
                    className="w-8 h-8 rounded-lg cursor-pointer border border-stone-200 p-0.5"
                  />
                  <input
                    type="text"
                    value={card.backAccentColor || card.accentColor || '#10B981'}
                    onChange={(e) => onChange({ backAccentColor: e.target.value })}
                    className="w-20 px-2 py-1 text-xs font-mono rounded-lg border border-stone-200"
                  />
                </div>
              </div>
            </div>

            {/* Back Pattern Overlay Selector */}
            <div className="pt-3 border-t border-stone-200/80">
              <label className="block text-[11px] font-medium text-stone-600 mb-1.5">
                Back Pattern Overlay
              </label>
              <div className="flex items-center gap-2">
                {(['none', 'dots', 'grid', 'stripes'] as PatternOverlayType[]).map((pat) => (
                  <button
                    key={pat}
                    type="button"
                    onClick={() => onChange({ backPatternOverlay: pat })}
                    className={`px-3 py-1.5 rounded-xl text-xs capitalize transition-all border ${
                      (card.backPatternOverlay || 'none') === pat
                        ? 'border-[#1F4D3A] bg-[#EAF2ED] text-[#1F4D3A] font-semibold'
                        : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    {pat}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: FORMAT & CARD DIMENSION */}
      {activeTab === 'size' && (
        <div className="flex flex-col gap-4">
          {/* Card Orientation */}
          <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-3 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-[#1F4D3A]" />
              Card Orientation
            </h4>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChange({ orientation: 'landscape' })}
                className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-semibold transition-all ${
                  card.orientation === 'landscape'
                    ? 'border-[#1F4D3A] bg-[#F4F9F6] text-[#1F4D3A] ring-1 ring-[#1F4D3A]/20'
                    : 'border-stone-200 text-stone-600 hover:border-stone-300'
                }`}
              >
                <div className="w-5 h-3.5 border-2 border-current rounded-xs" />
                <span>Landscape</span>
              </button>

              <button
                type="button"
                onClick={() => onChange({ orientation: 'portrait' })}
                className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-semibold transition-all ${
                  card.orientation === 'portrait'
                    ? 'border-[#1F4D3A] bg-[#F4F9F6] text-[#1F4D3A] ring-1 ring-[#1F4D3A]/20'
                    : 'border-stone-200 text-stone-600 hover:border-stone-300'
                }`}
              >
                <div className="w-3.5 h-5 border-2 border-current rounded-xs" />
                <span>Portrait</span>
              </button>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-3 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-[#1F4D3A]" />
              Physical Print Dimensions
            </h4>

            <div className="space-y-2">
              {(Object.keys(CARD_DIMENSIONS) as CardDimensionStandard[]).map((dimKey) => {
                const config = CARD_DIMENSIONS[dimKey];
                const isSelected = card.dimensionStandard === dimKey;

                return (
                  <label
                    key={dimKey}
                    className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'border-[#1F4D3A] bg-[#F4F9F6] ring-1 ring-[#1F4D3A]/20'
                        : 'border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="dimensionStandard"
                        checked={isSelected}
                        onChange={() => onChange({ dimensionStandard: dimKey })}
                        className="text-[#1F4D3A] focus:ring-[#1F4D3A]"
                      />
                      <div>
                        <span className="text-xs font-semibold text-stone-900 block">
                          {config.name}
                        </span>
                        <span className="text-[10px] text-stone-500">
                          {config.widthMm} × {config.heightMm} mm (Bleed +{config.bleedMm} mm)
                        </span>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
