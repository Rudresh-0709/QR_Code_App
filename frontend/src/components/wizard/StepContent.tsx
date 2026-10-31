import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Link2,
  User,
  Wifi,
  MessageCircle,
  Mail,
  Phone,
  MessageSquare,
  FileText,
  Search,
  X,
  Plus,
  Save,
  AlertCircle,
} from 'lucide-react';
import type { QRLogoConfig } from '../../types/qrLogo';
import type { ContentDefinition, ContentValidation, ContentData } from '../../types/content';
import { VCardForm } from '../VCardForm';

interface StepContentProps {
  config: QRLogoConfig;
  registry: ContentDefinition[];
  contentValidation: ContentValidation | null;
  needsDynamicSave?: boolean;
  onSelectContentType: (id: string) => void;
  onUpdateContent: (fields: ContentData) => void;
  onUpdateConfig: (partial: Partial<QRLogoConfig>) => void;
  onSaveDynamic?: () => void;
  disabled?: boolean;
}

const PRIMARY_TYPES: Array<{
  id: string;
  label: string;
  icon: React.ComponentType<any>;
}> = [
  { id: 'url', label: 'Website', icon: Link2 },
  { id: 'vcard', label: 'Contact', icon: User },
  { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'phone', label: 'Phone', icon: Phone },
  { id: 'sms', label: 'SMS', icon: MessageSquare },
  { id: 'text', label: 'Plain text', icon: FileText },
];

const CATEGORIES = [
  { id: 'all', label: 'All types' },
  { id: 'links', label: 'Links & Social' },
  { id: 'messaging', label: 'Messaging' },
  { id: 'payment', label: 'Payment' },
  { id: 'content', label: 'Content & Events' },
  { id: 'business', label: 'Business & Tools' },
  { id: 'travel', label: 'Travel & Commerce' },
];

export const StepContent: React.FC<StepContentProps> = ({
  config,
  registry,
  contentValidation,
  needsDynamicSave,
  onSelectContentType,
  onUpdateContent,
  onUpdateConfig,
  onSaveDynamic,
  disabled,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [isUtmPopoverOpen, setIsUtmPopoverOpen] = useState(false);
  const utmPopoverRef = useRef<HTMLDivElement>(null);

  const activeTypeId = config.contentType || 'url';
  const activeDefinition = useMemo(() => {
    return registry.find((t) => t.id === activeTypeId);
  }, [registry, activeTypeId]);

  // Filter registry types for the catalog
  const filteredTypes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return registry.filter((item) => {
      const matchesCategory =
        selectedCategory === 'all'
          ? true
          : selectedCategory === 'links'
          ? item.category === 'links' || item.category === 'social'
          : selectedCategory === 'messaging'
          ? item.category === 'messaging'
          : selectedCategory === 'payment'
          ? item.category === 'payment'
          : selectedCategory === 'content'
          ? item.category === 'content'
          : selectedCategory === 'business'
          ? item.category === 'business' || item.category === 'google'
          : selectedCategory === 'travel'
          ? item.category === 'travel' || item.category === 'commerce' || item.category === 'apps'
          : true;

      const matchesSearch =
        !q ||
        item.label.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.aliases?.some((a) => a.toLowerCase().includes(q));

      return matchesCategory && matchesSearch;
    });
  }, [registry, searchQuery, selectedCategory]);

  // Close UTM popover on outside click or Escape
  useEffect(() => {
    if (!isUtmPopoverOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsUtmPopoverOpen(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (utmPopoverRef.current && !utmPopoverRef.current.contains(e.target as Node)) {
        setIsUtmPopoverOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isUtmPopoverOpen]);

  // Extract UTM from current URL safely
  const currentUrl = config.payload || '';
  const currentUtm = useMemo(() => {
    try {
      if (!currentUrl.trim()) return { source: '', medium: '', campaign: '' };
      const hasProtocol = /^https?:\/\//i.test(currentUrl);
      const parsed = new URL(hasProtocol ? currentUrl : `https://${currentUrl}`);
      return {
        source: parsed.searchParams.get('utm_source') || '',
        medium: parsed.searchParams.get('utm_medium') || '',
        campaign: parsed.searchParams.get('utm_campaign') || '',
      };
    } catch {
      return { source: '', medium: '', campaign: '' };
    }
  }, [currentUrl]);

  const [utmDraft, setUtmDraft] = useState(currentUtm);

  useEffect(() => {
    setUtmDraft(currentUtm);
  }, [currentUtm]);

  const handleApplyUtm = () => {
    if (!currentUrl.trim()) return;
    try {
      const hasProtocol = /^https?:\/\//i.test(currentUrl);
      const parsed = new URL(hasProtocol ? currentUrl : `https://${currentUrl}`);
      if (utmDraft.source.trim()) parsed.searchParams.set('utm_source', utmDraft.source.trim());
      else parsed.searchParams.delete('utm_source');
      if (utmDraft.medium.trim()) parsed.searchParams.set('utm_medium', utmDraft.medium.trim());
      else parsed.searchParams.delete('utm_medium');
      if (utmDraft.campaign.trim()) parsed.searchParams.set('utm_campaign', utmDraft.campaign.trim());
      else parsed.searchParams.delete('utm_campaign');

      const updated = hasProtocol ? parsed.toString() : parsed.toString().replace(/^https?:\/\//i, '');
      onUpdateConfig({ payload: updated });
      onUpdateContent({ url: updated });
      setIsUtmPopoverOpen(false);
    } catch {
      setIsUtmPopoverOpen(false);
    }
  };

  const handleClearUtm = () => {
    if (!currentUrl.trim()) return;
    try {
      const hasProtocol = /^https?:\/\//i.test(currentUrl);
      const parsed = new URL(hasProtocol ? currentUrl : `https://${currentUrl}`);
      parsed.searchParams.delete('utm_source');
      parsed.searchParams.delete('utm_medium');
      parsed.searchParams.delete('utm_campaign');
      const updated = hasProtocol ? parsed.toString() : parsed.toString().replace(/^https?:\/\//i, '');
      onUpdateConfig({ payload: updated });
      onUpdateContent({ url: updated });
      setUtmDraft({ source: '', medium: '', campaign: '' });
      setIsUtmPopoverOpen(false);
    } catch {
      setIsUtmPopoverOpen(false);
    }
  };

  const hasActiveUtm = Boolean(currentUtm.source || currentUtm.medium || currentUtm.campaign);

  return (
    <div className="space-y-6">
      {/* 1. Primary Frequently-Used Content Types */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold text-[#16211B] uppercase tracking-wider">
            Select Content Type
          </label>
          <button
            type="button"
            onClick={() => setIsCatalogOpen(!isCatalogOpen)}
            className="text-xs font-medium text-[#1F4D3A] hover:underline inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1F4D3A] rounded px-1"
          >
            {isCatalogOpen ? 'Hide full catalog' : `Browse all ${registry.length || 57} types`}
          </button>
        </div>

        {/* Primary 8 types grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PRIMARY_TYPES.map((t) => {
            const Icon = t.icon;
            const isActive = activeTypeId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectContentType(t.id)}
                className={`flex items-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all select-none border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] focus-visible:ring-offset-1 ${
                  isActive
                    ? 'bg-[#1F4D3A] text-white border-[#1F4D3A] shadow-sm'
                    : 'bg-white text-[#16211B] hover:bg-[#F5F4EF] border-[#E4E2D9]'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <Icon size={16} className={`shrink-0 ${isActive ? 'text-white' : 'text-[#6B7468]'}`} />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Full Searchable Catalog (Expandable) */}
      {isCatalogOpen && (
        <div className="p-4 bg-white border border-[#E4E2D9] rounded-2xl shadow-card space-y-3">
          <div className="flex items-center gap-2 bg-[#F5F4EF] border border-[#E4E2D9] rounded-xl px-3 py-1.5 focus-within:ring-2 focus-within:ring-[#1F4D3A]">
            <Search size={16} className="text-[#6B7468] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search content types (e.g. UPI, Instagram, Bitcoin, Calendar)..."
              className="bg-transparent text-xs text-[#16211B] placeholder-[#6B7468] w-full focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[#6B7468] hover:text-[#16211B]"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Category Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`py-1 px-2.5 rounded-lg whitespace-nowrap text-[11px] font-medium transition-all ${
                  selectedCategory === cat.id
                    ? 'bg-[#1F4D3A] text-white font-semibold'
                    : 'bg-[#F5F4EF] text-[#6B7468] hover:text-[#16211B]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Filtered Grid */}
          <div className="max-h-48 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1">
            {filteredTypes.map((t) => {
              const isActive = activeTypeId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSelectContentType(t.id);
                    setIsCatalogOpen(false);
                  }}
                  className={`flex flex-col items-start p-2 rounded-xl text-left border transition-all text-xs ${
                    isActive
                      ? 'bg-[#E6EFE8] border-[#1F4D3A] text-[#1F4D3A] font-semibold'
                      : 'bg-white border-[#E4E2D9] text-[#16211B] hover:bg-[#F5F4EF]'
                  }`}
                >
                  <span className="font-semibold truncate w-full">{t.label}</span>
                  <span className="text-[10px] text-[#6B7468] uppercase tracking-wider">{t.category}</span>
                </button>
              );
            })}
            {filteredTypes.length === 0 && (
              <div className="col-span-full py-4 text-center text-xs text-[#6B7468]">
                No matching content types found.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Static / Dynamic Mode Toggle (For supported types) */}
      {activeDefinition?.dynamic && (
        <div className="flex items-center justify-between p-3.5 bg-white border border-[#E4E2D9] rounded-2xl shadow-card">
          <div>
            <span className="text-xs font-bold text-[#16211B] block">QR Code Destination Mode</span>
            <span className="text-[11px] text-[#6B7468] block">
              {config.isDynamic
                ? 'Dynamic link active: Destination can be changed anytime without reprinting'
                : 'Static link: Permanent destination encoded directly into the modules'}
            </span>
          </div>

          <div className="inline-flex p-1 bg-[#F5F4EF] border border-[#E4E2D9] rounded-xl text-xs">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onUpdateConfig({ isDynamic: false })}
              className={`py-1 px-3 rounded-lg font-semibold transition-all ${
                !config.isDynamic ? 'bg-white text-[#1F4D3A] shadow-sm' : 'text-[#6B7468] hover:text-[#16211B]'
              }`}
            >
              Static
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onUpdateConfig({ isDynamic: true })}
              className={`py-1 px-3 rounded-lg font-semibold transition-all ${
                config.isDynamic ? 'bg-[#1F4D3A] text-white shadow-sm' : 'text-[#6B7468] hover:text-[#16211B]'
              }`}
            >
              Dynamic
            </button>
          </div>
        </div>
      )}

      {/* Dynamic Save Action Banner */}
      {config.isDynamic && needsDynamicSave && (
        <div className="p-3.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[#92400E]">
            <AlertCircle size={16} className="shrink-0" />
            <span>Destination modified. Save the dynamic link before exporting.</span>
          </div>
          <button
            type="button"
            onClick={onSaveDynamic}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1F4D3A] text-white font-semibold text-xs hover:bg-[#183F2F] shadow-sm cursor-pointer"
          >
            <Save size={13} />
            <span>Save dynamic link</span>
          </button>
        </div>
      )}

      {/* 4. Form Fields for Active Content Type */}
      <div className="bg-white border border-[#E4E2D9] rounded-2xl p-4 sm:p-5 shadow-card space-y-4">
        {/* URL Form */}
        {activeTypeId === 'url' && (
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="content-url" className="text-xs font-bold text-[#16211B]">
                  Website URL <span className="text-rose-500">*</span>
                </label>

                {/* UTM Link & Popover Anchor */}
                <div className="relative" ref={utmPopoverRef}>
                  <button
                    type="button"
                    onClick={() => setIsUtmPopoverOpen(!isUtmPopoverOpen)}
                    className="text-xs font-semibold text-[#1F4D3A] hover:underline inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1F4D3A] rounded px-1"
                  >
                    <Plus size={13} />
                    <span>{hasActiveUtm ? 'Edit UTM parameters' : 'Add UTM parameters'}</span>
                  </button>

                  {/* UTM Popover */}
                  {isUtmPopoverOpen && (
                    <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-[#E4E2D9] rounded-2xl p-4 shadow-elevated z-50 space-y-3">
                      <div className="flex items-center justify-between border-b border-[#E4E2D9] pb-2">
                        <span className="text-xs font-bold text-[#16211B]">Campaign UTM Parameters</span>
                        <button
                          type="button"
                          onClick={() => setIsUtmPopoverOpen(false)}
                          className="text-[#6B7468] hover:text-[#16211B]"
                        >
                          <X size={14} />
                        </button>
                      </div>

                      <p className="text-[11px] text-[#6B7468]">
                        Appends tracking tags while preserving any existing query parameters and hash fragments.
                      </p>

                      <div className="space-y-2 text-xs">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#16211B] mb-1">
                            Campaign Source (utm_source)
                          </label>
                          <input
                            type="text"
                            value={utmDraft.source}
                            onChange={(e) => setUtmDraft({ ...utmDraft, source: e.target.value })}
                            placeholder="e.g. google, newsletter, flyer"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E2D9] text-xs focus:outline-none focus:ring-1 focus:ring-[#1F4D3A]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#16211B] mb-1">
                            Campaign Medium (utm_medium)
                          </label>
                          <input
                            type="text"
                            value={utmDraft.medium}
                            onChange={(e) => setUtmDraft({ ...utmDraft, medium: e.target.value })}
                            placeholder="e.g. qr, print, email"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E2D9] text-xs focus:outline-none focus:ring-1 focus:ring-[#1F4D3A]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#16211B] mb-1">
                            Campaign Name (utm_campaign)
                          </label>
                          <input
                            type="text"
                            value={utmDraft.campaign}
                            onChange={(e) => setUtmDraft({ ...utmDraft, campaign: e.target.value })}
                            placeholder="e.g. summer_launch_2026"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E2D9] text-xs focus:outline-none focus:ring-1 focus:ring-[#1F4D3A]"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[#E4E2D9]">
                        <button
                          type="button"
                          onClick={handleClearUtm}
                          className="text-[11px] text-[#6B7468] hover:text-rose-600 font-medium"
                        >
                          Clear UTM
                        </button>
                        <button
                          type="button"
                          onClick={handleApplyUtm}
                          className="px-3 py-1 bg-[#1F4D3A] text-white rounded-lg text-xs font-semibold hover:bg-[#183F2F]"
                        >
                          Apply UTM
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="relative flex items-center">
                <Link2 size={16} className="absolute left-3 text-[#6B7468] pointer-events-none" />
                <input
                  id="content-url"
                  type="url"
                  value={config.payload || ''}
                  onChange={(e) => {
                    onUpdateConfig({ payload: e.target.value });
                    onUpdateContent({ url: e.target.value });
                  }}
                  placeholder="https://example.com/dest"
                  className="w-full pl-9 pr-3 py-2.5 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] placeholder-[#6B7468] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A] transition-all"
                />
              </div>
              {contentValidation?.field_errors?.url && (
                <p className="text-xs text-rose-600 mt-1">{contentValidation.field_errors.url}</p>
              )}
            </div>
          </div>
        )}

        {/* vCard / MeCard Form */}
        {(activeTypeId === 'vcard' || activeTypeId === 'mecard') && (
          <VCardForm
            vcardData={
              config.vcardData || {
                firstName: '',
                lastName: '',
                phone: '',
                email: '',
                company: '',
                jobTitle: '',
                website: '',
                address: '',
              }
            }
            cardFormat={activeTypeId === 'mecard' ? 'mecard' : 'vcard'}
            useShortUrlBridge={Boolean(config.useShortUrlBridge)}
            bridgeShortUrl={config.bridgeShortUrl}
            bridgeError={config.bridgeError}
            onToggleShortUrlBridge={(enabled) => onUpdateConfig({ useShortUrlBridge: enabled, bridgeError: null })}
            onChange={(data, format) => {
              onUpdateConfig({ vcardData: data, contentType: format === 'mecard' ? 'mecard' : 'vcard' });
              onUpdateContent({
                first_name: data.firstName,
                last_name: data.lastName,
                phone: data.phone,
                email: data.email,
                company: data.company,
                job_title: data.jobTitle,
                website: data.website,
                address: data.address,
              });
            }}
            disabled={disabled}
          />
        )}

        {/* Wi-Fi Form */}
        {activeTypeId === 'wifi' && (
          <div className="space-y-3">
            <div>
              <label htmlFor="wifi-ssid" className="block text-xs font-bold text-[#16211B] mb-1">
                Network SSID <span className="text-rose-500">*</span>
              </label>
              <input
                id="wifi-ssid"
                type="text"
                value={config.wifiData?.ssid || ''}
                onChange={(e) => {
                  const wifiData = { ...(config.wifiData || { ssid: '', encryption: 'WPA', password: '', hidden: false }), ssid: e.target.value };
                  onUpdateConfig({ wifiData });
                  onUpdateContent(wifiData);
                }}
                placeholder="e.g. Office_Guest_5G"
                className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="wifi-encryption" className="block text-xs font-bold text-[#16211B] mb-1">
                  Security Type
                </label>
                <select
                  id="wifi-encryption"
                  value={config.wifiData?.encryption || 'WPA'}
                  onChange={(e) => {
                    const wifiData = { ...(config.wifiData || { ssid: '', encryption: 'WPA', password: '', hidden: false }), encryption: e.target.value as any };
                    onUpdateConfig({ wifiData });
                    onUpdateContent(wifiData);
                  }}
                  className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
                >
                  <option value="WPA">WPA / WPA2 / WPA3</option>
                  <option value="WEP">WEP</option>
                  <option value="nopass">No Password (Open)</option>
                </select>
              </div>

              {config.wifiData?.encryption !== 'nopass' && (
                <div>
                  <label htmlFor="wifi-password" className="block text-xs font-bold text-[#16211B] mb-1">
                    Password
                  </label>
                  <input
                    id="wifi-password"
                    type="password"
                    value={config.wifiData?.password || ''}
                    onChange={(e) => {
                      const wifiData = { ...(config.wifiData || { ssid: '', encryption: 'WPA', password: '', hidden: false }), password: e.target.value };
                      onUpdateConfig({ wifiData });
                      onUpdateContent(wifiData);
                    }}
                    placeholder="Network password"
                    className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
                  />
                </div>
              )}
            </div>

            <label className="flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={Boolean(config.wifiData?.hidden)}
                onChange={(e) => {
                  const wifiData = { ...(config.wifiData || { ssid: '', encryption: 'WPA', password: '', hidden: false }), hidden: e.target.checked };
                  onUpdateConfig({ wifiData });
                  onUpdateContent(wifiData);
                }}
                className="rounded border-[#E4E2D9] text-[#1F4D3A] focus:ring-[#1F4D3A]"
              />
              <span className="text-xs text-[#16211B] font-medium">Hidden network (SSID not broadcasted)</span>
            </label>
          </div>
        )}

        {/* WhatsApp Form */}
        {activeTypeId === 'whatsapp' && (
          <div className="space-y-3">
            <div>
              <label htmlFor="wa-phone" className="block text-xs font-bold text-[#16211B] mb-1">
                WhatsApp Phone Number <span className="text-rose-500">*</span>
              </label>
              <input
                id="wa-phone"
                type="tel"
                value={config.whatsappData?.phone || ''}
                onChange={(e) => {
                  const whatsappData = { ...(config.whatsappData || { phone: '', message: '' }), phone: e.target.value };
                  onUpdateConfig({ whatsappData });
                  onUpdateContent(whatsappData);
                }}
                placeholder="+1 555 123 4567"
                className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
              />
            </div>
            <div>
              <label htmlFor="wa-msg" className="block text-xs font-bold text-[#16211B] mb-1">
                Pre-filled Message
              </label>
              <textarea
                id="wa-msg"
                rows={3}
                value={config.whatsappData?.message || ''}
                onChange={(e) => {
                  const whatsappData = { ...(config.whatsappData || { phone: '', message: '' }), message: e.target.value };
                  onUpdateConfig({ whatsappData });
                  onUpdateContent(whatsappData);
                }}
                placeholder="Hello! I would like to inquire about..."
                className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
              />
            </div>
          </div>
        )}

        {/* Email Form */}
        {activeTypeId === 'email' && (
          <div className="space-y-3">
            <div>
              <label htmlFor="email-to" className="block text-xs font-bold text-[#16211B] mb-1">
                Recipient Email <span className="text-rose-500">*</span>
              </label>
              <input
                id="email-to"
                type="email"
                value={config.emailData?.email || ''}
                onChange={(e) => {
                  const emailData = { ...(config.emailData || { email: '', subject: '', body: '' }), email: e.target.value };
                  onUpdateConfig({ emailData });
                  onUpdateContent(emailData);
                }}
                placeholder="hello@company.com"
                className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
              />
            </div>
            <div>
              <label htmlFor="email-sub" className="block text-xs font-bold text-[#16211B] mb-1">
                Subject
              </label>
              <input
                id="email-sub"
                type="text"
                value={config.emailData?.subject || ''}
                onChange={(e) => {
                  const emailData = { ...(config.emailData || { email: '', subject: '', body: '' }), subject: e.target.value };
                  onUpdateConfig({ emailData });
                  onUpdateContent(emailData);
                }}
                placeholder="Customer Inquiry"
                className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
              />
            </div>
            <div>
              <label htmlFor="email-body" className="block text-xs font-bold text-[#16211B] mb-1">
                Message Body
              </label>
              <textarea
                id="email-body"
                rows={3}
                value={config.emailData?.body || ''}
                onChange={(e) => {
                  const emailData = { ...(config.emailData || { email: '', subject: '', body: '' }), body: e.target.value };
                  onUpdateConfig({ emailData });
                  onUpdateContent(emailData);
                }}
                placeholder="Enter email body..."
                className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
              />
            </div>
          </div>
        )}

        {/* Phone Form */}
        {activeTypeId === 'phone' && (
          <div>
            <label htmlFor="phone-num" className="block text-xs font-bold text-[#16211B] mb-1">
              Phone Number <span className="text-rose-500">*</span>
            </label>
            <input
              id="phone-num"
              type="tel"
              value={config.payload || ''}
              onChange={(e) => {
                onUpdateConfig({ payload: e.target.value });
                onUpdateContent({ phone: e.target.value });
              }}
              placeholder="+1 555 123 4567"
              className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
            />
          </div>
        )}

        {/* SMS Form */}
        {activeTypeId === 'sms' && (
          <div className="space-y-3">
            <div>
              <label htmlFor="sms-phone" className="block text-xs font-bold text-[#16211B] mb-1">
                Phone Number <span className="text-rose-500">*</span>
              </label>
              <input
                id="sms-phone"
                type="tel"
                value={config.smsData?.phone || ''}
                onChange={(e) => {
                  const smsData = { ...(config.smsData || { phone: '', message: '' }), phone: e.target.value };
                  onUpdateConfig({ smsData });
                  onUpdateContent(smsData);
                }}
                placeholder="+1 555 123 4567"
                className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
              />
            </div>
            <div>
              <label htmlFor="sms-msg" className="block text-xs font-bold text-[#16211B] mb-1">
                SMS Text
              </label>
              <textarea
                id="sms-msg"
                rows={3}
                value={config.smsData?.message || ''}
                onChange={(e) => {
                  const smsData = { ...(config.smsData || { phone: '', message: '' }), message: e.target.value };
                  onUpdateConfig({ smsData });
                  onUpdateContent(smsData);
                }}
                placeholder="Enter SMS message text..."
                className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
              />
            </div>
          </div>
        )}

        {/* Plain Text Form */}
        {activeTypeId === 'text' && (
          <div>
            <label htmlFor="plain-text" className="block text-xs font-bold text-[#16211B] mb-1">
              Plain Text Content <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="plain-text"
              rows={4}
              value={config.plainText || config.payload || ''}
              onChange={(e) => {
                onUpdateConfig({ plainText: e.target.value, payload: e.target.value });
                onUpdateContent({ text: e.target.value });
              }}
              placeholder="Enter plain text, notes, or instructions..."
              className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
            />
          </div>
        )}

        {/* Generic Registry-Driven Dynamic Fields (for the other 49 types) */}
        {activeDefinition &&
          !['url', 'vcard', 'mecard', 'wifi', 'whatsapp', 'email', 'phone', 'sms', 'text'].includes(
            activeTypeId
          ) && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-[#E4E2D9]">
                <span className="text-xs font-bold text-[#1F4D3A]">{activeDefinition.label}</span>
                {activeDefinition.help && (
                  <span className="text-[11px] text-[#6B7468]">({activeDefinition.help})</span>
                )}
              </div>

              {activeDefinition.fields.map((field) => {
                const fieldVal = (config.contentData as any)?.[field.id] ?? field.default ?? '';
                const hasError = contentValidation?.field_errors?.[field.id];

                return (
                  <div key={field.id}>
                    <label
                      htmlFor={`field-${field.id}`}
                      className="block text-xs font-bold text-[#16211B] mb-1"
                    >
                      {field.label} {field.required && <span className="text-rose-500">*</span>}
                    </label>

                    {field.kind === 'textarea' ? (
                      <textarea
                        id={`field-${field.id}`}
                        rows={3}
                        value={String(fieldVal)}
                        onChange={(e) => onUpdateContent({ [field.id]: e.target.value })}
                        placeholder={field.example || field.help}
                        className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
                      />
                    ) : field.kind === 'select' ? (
                      <select
                        id={`field-${field.id}`}
                        value={String(fieldVal)}
                        onChange={(e) => onUpdateContent({ [field.id]: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
                      >
                        {field.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : field.kind === 'boolean' ? (
                      <label className="flex items-center gap-2 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={Boolean(fieldVal)}
                          onChange={(e) => onUpdateContent({ [field.id]: e.target.checked })}
                          className="rounded border-[#E4E2D9] text-[#1F4D3A] focus:ring-[#1F4D3A]"
                        />
                        <span className="text-xs text-[#16211B] font-medium">{field.help || field.label}</span>
                      </label>
                    ) : (
                      <input
                        id={`field-${field.id}`}
                        type={field.kind === 'number' ? 'number' : field.kind === 'email' ? 'email' : 'text'}
                        value={String(fieldVal)}
                        onChange={(e) => onUpdateContent({ [field.id]: e.target.value })}
                        placeholder={field.example || field.help}
                        className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-sm text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]"
                      />
                    )}

                    {hasError && <p className="text-xs text-rose-600 mt-1">{hasError}</p>}
                    {field.help && !hasError && (
                      <p className="text-[11px] text-[#6B7468] mt-0.5">{field.help}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
      </div>
    </div>
  );
};
