import React, { useState, useRef } from 'react';
import {
  Sparkles,
  ChevronDown,
  ChevronUp,
  Wand2,
  Upload,
  Link,
  FileImage,
  X,
  Grid,
  Sliders,
  Shapes,
  Palette,
  Maximize2,
  CircleDot,
  Contact,
  Globe,
  Zap,
} from 'lucide-react';
import {
  QRLogoConfig,
  CenterLogoConfig,
  TileSizeLimits,
  ArtisticPreset,
  BodyShapeStyle,
  EyeFrameStyle,
  EyeBallStyle,
  ColorMode,
  CustomColorType,
  GradientType,
  GradientStop,
  FillMode,
  VCardContactData,
} from '../types/qrLogo';
import { buildVCardString, buildMECARDString } from '../utils/vcard';
import { VCardForm } from './VCardForm';
import { QRCodeTileSizeControl } from './QRCodeTileSizeControl';
import { BodyShapeGallery } from './BodyShapeGallery';
import { EyeFrameGallery } from './EyeFrameGallery';
import { EyeBallGallery } from './EyeBallGallery';
import { ColorModeSelector } from './ColorModeSelector';
import { QRPresetSelector } from './QRPresetSelector';
import { ModeSelector } from './ModeSelector';
import { ContentTypeSelector } from './ContentTypeSelector';
import { PayloadForms } from './PayloadForms';
import { CenterLogoSettings } from './CenterLogoSettings';
import { CTAFrameSettings } from './CTAFrameSettings';

interface QRCodeLogoSettingsProps {
  config: QRLogoConfig;
  limits: TileSizeLimits;
  onChange: (partial: Partial<QRLogoConfig>) => void;
  onApplyPreset: (preset: ArtisticPreset) => void;
  logoFile: File | null;
  logoPreviewUrl: string | null;
  onLogoFileSelect: (file: File | null) => void;
  onLoadSampleLogo: () => void;
  disabled?: boolean;
}

export const QRCodeLogoSettings: React.FC<QRCodeLogoSettingsProps> = ({
  config,
  limits,
  onChange,
  onApplyPreset,
  logoFile,
  logoPreviewUrl,
  onLogoFileSelect,
  onLoadSampleLogo,
  disabled,
}) => {
  const [openSections, setOpenSections] = useState<{ [key: string]: boolean }>({
    presets: false,
    content: true,
    centerLogo: true,
    ctaFrame: false,
    genMode: true,
    size: true,
    body: true,
    eyeFrame: false,
    eyeBall: false,
    colorMode: true,
    advanced: false,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const toggleSection = (section: string) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('image/')) {
        onLogoFileSelect(file);
      }
    }
  };

  const currentVCard: VCardContactData = config.vcardData || {
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    company: '',
    jobTitle: '',
    website: '',
    address: '',
  };

  const isVCardMode = config.payloadMode === 'vcard';

  const handleModeSwitch = (mode: 'url' | 'vcard') => {
    if (mode === 'vcard') {
      const vcardStr = buildVCardString(currentVCard);
      onChange({
        payloadMode: 'vcard',
        payload: vcardStr,
        vcardData: currentVCard,
        ...(config.generationMode === 'artistic' ? { generationMode: 'balanced' } : {}),
        tileSize: Math.max(config.tileSize, 130),
      });
    } else {
      let nextPayload = config.payload;
      if (nextPayload.startsWith('BEGIN:VCARD') || nextPayload.startsWith('MECARD:')) {
        nextPayload = currentVCard.website || 'https://lotus.example';
      }
      onChange({
        payloadMode: 'url',
        payload: nextPayload,
      });
    }
  };

  const [cardFormat, setCardFormat] = useState<'vcard' | 'mecard'>('vcard');

  const handleVCardUpdate = (updated: VCardContactData, format: 'vcard' | 'mecard' = cardFormat) => {
    setCardFormat(format);
    const payloadStr = format === 'mecard' ? buildMECARDString(updated) : buildVCardString(updated);
    onChange({
      vcardData: updated,
      payload: payloadStr,
    });
  };

  return (
    <div className="settings-container">
      {/* SaaS Studio Mode Switcher */}
      <ModeSelector
        currentMode={config.studioMode || 'center_logo'}
        onModeChange={(mode) => onChange({ studioMode: mode })}
        disabled={disabled}
      />

      {config.studioMode !== 'shape_silhouette' ? (
        <>
          {/* SECTION 1: Content Selection */}
          <div className="settings-card">
            <button
              type="button"
              className="settings-card-header"
              onClick={() => toggleSection('content')}
            >
              <div className="card-header-left">
                <div className="step-badge">1</div>
                <span className="font-semibold text-slate-800">QR Content</span>
                <span className="badge-pill ml-2 uppercase text-[10px]">
                  {config.contentType || 'Website'}
                </span>
              </div>
              {openSections.content ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>

            {openSections.content && (
              <div className="settings-card-body">
                <ContentTypeSelector
                  currentType={config.contentType || 'url'}
                  onTypeChange={(type) => onChange({ contentType: type })}
                  disabled={disabled}
                />
                <PayloadForms
                  contentType={config.contentType || 'url'}
                  url={config.payload}
                  onUrlChange={(url) => onChange({ payload: url })}
                  vcardData={config.vcardData}
                  onVCardChange={(vcardData) => onChange({ vcardData })}
                  wifiData={config.wifiData}
                  onWiFiChange={(wifiData) => onChange({ wifiData })}
                  whatsappData={config.whatsappData}
                  onWhatsAppChange={(whatsappData) => onChange({ whatsappData })}
                  emailData={config.emailData}
                  onEmailChange={(emailData) => onChange({ emailData })}
                  smsData={config.smsData}
                  onSMSChange={(smsData) => onChange({ smsData })}
                  plainText={config.plainText}
                  onPlainTextChange={(plainText) => onChange({ plainText })}
                  disabled={disabled}
                />
              </div>
            )}
          </div>

          {/* SECTION 2: Center Brand Logo (Only in center_logo mode) */}
          {config.studioMode === 'center_logo' && (
            <div className="settings-card">
              <button
                type="button"
                className="settings-card-header"
                onClick={() => toggleSection('centerLogo')}
              >
                <div className="card-header-left">
                  <div className="step-badge">2</div>
                  <span className="font-semibold text-slate-800">Center Brand Logo</span>
                  {logoFile && <span className="badge-pill ml-2">Logo Loaded</span>}
                </div>
                {openSections.centerLogo ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>

              {openSections.centerLogo && (
                <div className="settings-card-body">
                  <CenterLogoSettings
                    config={config.centerLogoConfig || {
                      centerStyle: 'badge',
                      logoShape: 'circle',
                      logoSizeRatio: 0.22,
                      logoPaddingModules: 1.5,
                      moduleScale: 1.0,
                    }}
                    onChange={(partial) => {
                      const updated = {
                        ...(config.centerLogoConfig || {
                          centerStyle: 'badge',
                          logoShape: 'circle',
                          logoSizeRatio: 0.22,
                          logoPaddingModules: 1.5,
                          moduleScale: 1.0,
                        }),
                        ...partial,
                      };
                      onChange({ centerLogoConfig: updated });
                    }}
                    onPresetChange={(_presetId, updates) => {
                      const currentCenter: CenterLogoConfig = config.centerLogoConfig || {
                        centerStyle: 'badge',
                        logoShape: 'circle',
                        logoSizeRatio: 0.22,
                        logoPaddingModules: 1.5,
                        moduleScale: 1.0,
                      };
                      const updatedCenter: CenterLogoConfig = {
                        ...currentCenter,
                        ...updates.centerLogoConfig,
                      };
                      onChange({
                        centerLogoConfig: updatedCenter,
                        ...(updates.bodyStyle ? { bodyStyle: updates.bodyStyle } : {}),
                        ...(updates.eyeFrameStyle ? { eyeFrameStyle: updates.eyeFrameStyle } : {}),
                        ...(updates.eyeBallStyle ? { eyeBallStyle: updates.eyeBallStyle } : {}),
                      });
                    }}
                    logoFile={logoFile}
                    logoPreviewUrl={logoPreviewUrl}
                    onLogoFileSelect={onLogoFileSelect}
                    disabled={disabled}
                  />
                </div>
              )}
            </div>
          )}

          {/* SECTION 3: CTA Frame Banner */}
          <div className="settings-card">
            <button
              type="button"
              className="settings-card-header"
              onClick={() => toggleSection('ctaFrame')}
            >
              <div className="card-header-left">
                <div className="step-badge">{config.studioMode === 'center_logo' ? '3' : '2'}</div>
                <span className="font-semibold text-slate-800">CTA Frame Banner</span>
                {config.ctaFrameConfig?.frameStyle && config.ctaFrameConfig.frameStyle !== 'none' && (
                  <span className="badge-pill ml-2 uppercase text-[10px]">
                    {config.ctaFrameConfig.frameStyle.replace('_', ' ')}
                  </span>
                )}
              </div>
              {openSections.ctaFrame ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>

            {openSections.ctaFrame && (
              <div className="settings-card-body">
                <CTAFrameSettings
                  config={config.ctaFrameConfig || {
                    frameStyle: 'none',
                    ctaText: 'SCAN ME',
                    ctaTextColor: '#FFFFFF',
                    ctaFrameBgColor: '#000000',
                  }}
                  onChange={(partial) => {
                    const updated = {
                      ...(config.ctaFrameConfig || {
                        frameStyle: 'none',
                        ctaText: 'SCAN ME',
                        ctaTextColor: '#FFFFFF',
                        ctaFrameBgColor: '#000000',
                      }),
                      ...partial,
                    };
                    onChange({ ctaFrameConfig: updated });
                  }}
                  disabled={disabled}
                />
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          {/* Quick 1-Click Presets */}
          <div className="settings-card highlight-card">
        <button
          type="button"
          className="settings-card-header"
          onClick={() => toggleSection('presets')}
        >
          <div className="card-header-left">
            <Wand2 className="section-icon text-amber-500" size={18} />
            <span className="font-semibold text-slate-800">1-Click Artistic Presets</span>
            <span className="badge-pill ml-2">Quick Styles</span>
          </div>
          {openSections.presets ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {openSections.presets && (
          <div className="settings-card-body">
            <QRPresetSelector
              currentConfig={config}
              onApplyPreset={onApplyPreset}
              disabled={disabled}
            />
          </div>
        )}
      </div>

      {/* SECTION 1: Content & Logo */}
      <div className="settings-card">
        <button
          type="button"
          className="settings-card-header"
          onClick={() => toggleSection('content')}
        >
          <div className="card-header-left">
            <div className="step-badge">1</div>
            <span className="font-semibold text-slate-800">Content & Logo</span>
            {logoFile && <span className="badge-pill ml-2">Logo Loaded</span>}
          </div>
          {openSections.content ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {openSections.content && (
          <div className="settings-card-body">
            {/* Logo Upload Dropzone / Preview */}
            <div className="form-group">
              <div className="label-row">
                <label>Upload Logo Silhouette Mask</label>
                <span className="badge-pill">PNG Preferred</span>
              </div>

              {!logoFile ? (
                <div
                  className={`dropzone ${isDragOver ? 'dragover' : ''}`}
                  onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={handleFileDrop}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden-file-input"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        onLogoFileSelect(e.target.files[0]);
                      }
                    }}
                  />
                  <div className="dropzone-content">
                    <div className="dropzone-icon-circle">
                      <Upload size={22} className="text-indigo-600" />
                    </div>
                    <p className="dropzone-prompt">
                      <strong>Click to upload</strong> or drag and drop logo PNG
                    </p>
                    <p className="dropzone-sub">
                      Transparent PNG, SVG, or high-contrast silhouette
                    </p>
                  </div>

                  <div className="sample-btn-container" onClick={(e) => e.stopPropagation()}>
                    <span className="or-divider">or</span>
                    <button
                      type="button"
                      className="btn-sample"
                      onClick={onLoadSampleLogo}
                      disabled={disabled}
                    >
                      <Sparkles size={14} className="text-amber-500 mr-1.5" />
                      Load Sample Lotus Logo
                    </button>
                  </div>
                </div>
              ) : (
                <div className="file-preview-card">
                  <div className="preview-thumb-box">
                    {logoPreviewUrl ? (
                      <img src={logoPreviewUrl} alt="Logo preview" className="preview-thumb-img" />
                    ) : (
                      <FileImage size={24} className="text-indigo-600" />
                    )}
                  </div>
                  <div className="file-info-col">
                    <div className="file-name-row">
                      <FileImage size={15} className="text-indigo-600 mr-1" />
                      <span className="file-name" title={logoFile.name}>
                        {logoFile.name}
                      </span>
                    </div>
                    <span className="file-size">
                      {(logoFile.size / 1024).toFixed(1)} KB • Mask Loaded
                    </span>
                  </div>

                  <button
                    type="button"
                    className="btn-remove-file"
                    onClick={() => onLogoFileSelect(null)}
                    title="Remove file"
                  >
                    <X size={16} />
                  </button>
                </div>
              )}
            </div>

            {/* Payload Mode Switcher: Website URL vs vCard */}
            <div className="form-group mb-3">
              <div className="label-row mb-1.5">
                <label>Content Type</label>
                <span className="tip-badge">{isVCardMode ? 'vCard Contact Card' : 'Web URL'}</span>
              </div>
              <div className="color-mode-tabs">
                <button
                  type="button"
                  className={`btn-mode-tab ${!isVCardMode ? 'active' : ''}`}
                  onClick={() => handleModeSwitch('url')}
                  disabled={disabled}
                >
                  <Globe size={14} />
                  <span>Website / URL</span>
                </button>
                <button
                  type="button"
                  className={`btn-mode-tab ${isVCardMode ? 'active' : ''}`}
                  onClick={() => handleModeSwitch('vcard')}
                  disabled={disabled}
                >
                  <Contact size={14} />
                  <span>vCard Contact Card</span>
                </button>
              </div>
            </div>

            {/* URL Payload Input or vCard Contact Form */}
            {!isVCardMode ? (
              <div className="form-group">
                <div className="label-row">
                  <label htmlFor="dest-payload-input">Destination URL or Text</label>
                  <span className="tip-badge">Payload</span>
                </div>
                <div className="input-with-icon">
                  <Link size={16} className="input-icon" />
                  <input
                    id="dest-payload-input"
                    type="text"
                    value={config.payload}
                    placeholder="https://example.com/dest"
                    onChange={(e) => onChange({ payload: e.target.value })}
                    disabled={disabled}
                    className="text-input-styled"
                  />
                </div>
              </div>
            ) : (
              <div className="form-group">
                <VCardForm
                  vcardData={currentVCard}
                  cardFormat={cardFormat}
                  onChange={handleVCardUpdate}
                  disabled={disabled}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* SECTION 2: Generation Mode & Scan Safety */}
      <div className="settings-card">
        <button
          type="button"
          className="settings-card-header"
          onClick={() => toggleSection('genMode')}
        >
          <div className="card-header-left">
            <div className="step-badge">2</div>
            <span className="font-semibold text-slate-800">Generation Mode</span>
            <span className={`badge-pill ml-2 ${
              config.generationMode === 'scan_priority' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' :
              config.generationMode === 'balanced' ? 'bg-indigo-100 text-indigo-800 border-indigo-300' :
              'bg-purple-100 text-purple-800 border-purple-300'
            }`}>
              {config.generationMode === 'scan_priority' ? 'Scan Priority' :
               config.generationMode === 'balanced' ? 'Balanced' : 'Pure Artistic'}
            </span>
          </div>
          {openSections.genMode ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {openSections.genMode && (
          <div className="settings-card-body space-y-3">
            <div className="grid grid-cols-1 gap-2.5">
              {/* Balanced Mode */}
              <button
                type="button"
                onClick={() => onChange({ generationMode: 'balanced' })}
                disabled={disabled}
                className={`p-3 rounded-xl border text-left transition-all ${
                  config.generationMode === 'balanced'
                    ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                    Balanced Mode
                    <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded-sm bg-indigo-600 text-white">Recommended</span>
                  </span>
                  <span className="text-xs text-indigo-700 font-semibold">Adaptive Scan</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Preserves the repeated decorative mosaic while embedding an isolated scannable functional QR in the largest interior chamber.
                </p>
              </button>

              {/* Scan Priority Mode */}
              <button
                type="button"
                onClick={() => onChange({ generationMode: 'scan_priority' })}
                disabled={disabled}
                className={`p-3 rounded-xl border text-left transition-all ${
                  config.generationMode === 'scan_priority'
                    ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                    Scan Priority Mode
                    <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded-sm bg-emerald-600 text-white">Fastest Decode</span>
                  </span>
                  <span className="text-xs text-emerald-700 font-semibold">100% Camera Safe</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Guaranteed quiet-zone clearance, high optical contrast, and clean binarizer separation for instant smartphone camera scanning.
                </p>
              </button>

              {/* Pure Artistic Mode */}
              <button
                type="button"
                onClick={() => onChange({ generationMode: 'artistic' })}
                disabled={disabled}
                className={`p-3 rounded-xl border text-left transition-all ${
                  config.generationMode === 'artistic'
                    ? 'border-purple-600 bg-purple-50/70 ring-2 ring-purple-500/20'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                    Artistic Mode
                    <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded-sm bg-purple-600 text-white">Pure Mosaic</span>
                  </span>
                  <span className="text-xs text-purple-700 font-semibold">Visual First</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Pure seamless repeating mosaic across the entire logo silhouette without quiet-zone cutouts. Maximum decorative freedom.
                </p>
                {isVCardMode && (
                  <div className="mt-2 p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-snug">
                    ⚠️ <strong>Notice:</strong> High-density contact data without quiet zones can cause mobile cameras to hunt for focus. <strong>Balanced Mode</strong> is strongly recommended for vCards.
                  </div>
                )}
              </button>
            </div>

            {/* Fast Generation Mode Banner */}
            <div className="p-3 rounded-xl border border-amber-200/80 bg-amber-50/50 flex items-center justify-between gap-3 mt-3">
              <div className="flex items-start gap-2.5">
                <Zap size={18} className="text-amber-500 mt-0.5 shrink-0" />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-xs text-slate-800">Fast Generation Mode</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                      ⚡ Instant ~150ms
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                    Bypasses multi-condition camera optical simulation (blur & multiscale) for near-instant rendering.
                  </p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={Boolean(config.skipScanValidation)}
                  onChange={(e) => onChange({ skipScanValidation: e.target.checked })}
                  disabled={disabled}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500"></div>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* SECTION 3: QR Size & Tiling */}
      <div className="settings-card">
        <button
          type="button"
          className="settings-card-header"
          onClick={() => toggleSection('size')}
        >
          <div className="card-header-left">
            <div className="step-badge">3</div>
            <Sliders className="section-icon text-indigo-500" size={16} />
            <span className="font-semibold text-slate-800">QR Size & Tiling</span>
            <span className="badge-pill-subtle ml-2">{config.tileSize}px</span>
          </div>
          {openSections.size ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {openSections.size && (
          <div className="settings-card-body">
            <QRCodeTileSizeControl
              tileSize={config.tileSize}
              limits={limits}
              onChange={(size) => onChange({ tileSize: size })}
              disabled={disabled}
            />

            {/* Pattern Layout & Stagger */}
            <div className="form-group mt-2">
              <label htmlFor="tiling-layout-select">
                <Grid size={14} className="inline mr-1 text-slate-600" />
                Pattern Tiling Layout
              </label>
              <select
                id="tiling-layout-select"
                value={config.mode}
                onChange={(e) => onChange({ mode: e.target.value as FillMode })}
                disabled={disabled}
                className="select-input"
              >
                <option value="seamless_tiled_fill">Seamless Tiled Fill (Edge-to-edge grid)</option>
                <option value="seamless_staggered_fill">Seamless Staggered Fill (Brick offset)</option>
                <option value="scaled_density_variants">Scaled Density Fill</option>
              </select>
            </div>

            <div className="switches-grid">
              <label className="switch-label">
                <input
                  type="checkbox"
                  checked={config.staggerRows}
                  onChange={(e) => onChange({ staggerRows: e.target.checked })}
                  disabled={disabled}
                />
                <span className="switch-text">Stagger Alternating Rows</span>
              </label>
            </div>

            {config.staggerRows && (
              <div className="form-group">
                <div className="label-row">
                  <label htmlFor="row-offset-slider">
                    Row Shift Offset: <span className="highlight-val">{config.rowOffset}px</span>
                  </label>
                </div>
                <input
                  id="row-offset-slider"
                  type="range"
                  min={0}
                  max={60}
                  step={2}
                  value={config.rowOffset}
                  onChange={(e) => onChange({ rowOffset: parseInt(e.target.value) || 0 })}
                  className="slider-input"
                />
              </div>
            )}

            {/* QR Square Spacing (Module Gap: 0.1px to 5.0px) */}
            <div className="form-group mt-3 pt-3 border-t border-slate-100">
              <div className="label-row flex justify-between items-center mb-1">
                <label htmlFor="module-spacing-slider" className="font-semibold text-xs text-slate-800 flex items-center gap-1.5">
                  <Grid size={13} className="text-indigo-600" />
                  QR Square (Module) Spacing
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0.0}
                    max={5.0}
                    step={0.1}
                    value={config.moduleSpacing ?? 0.0}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      onChange({ moduleSpacing: isNaN(val) ? 0.0 : Math.max(0.0, Math.min(5.0, Math.round(val * 10) / 10)) });
                    }}
                    disabled={disabled}
                    className="w-16 px-1.5 py-0.5 text-xs text-right font-mono font-semibold border rounded border-slate-300 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 bg-white"
                  />
                  <span className="text-xs text-slate-500 font-medium">px</span>
                </div>
              </div>
              <input
                id="module-spacing-slider"
                type="range"
                min={0.0}
                max={5.0}
                step={0.1}
                value={config.moduleSpacing ?? 0.0}
                onChange={(e) => onChange({ moduleSpacing: parseFloat(e.target.value) || 0.0 })}
                disabled={disabled}
                className="slider-input w-full"
              />
              <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                <span>0.0px (Solid)</span>
                <span>2.5px</span>
                <span>5.0px (Spaced)</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                Adjusts the micro-spacing gap between individual QR code module squares (0.1px to 5.0px) for a crisp, airy aesthetic.
              </p>
            </div>

            {/* Tile-to-Tile Spacing */}
            <div className="form-group mt-2">
              <div className="label-row flex justify-between items-center mb-1">
                <label htmlFor="tile-spacing-slider" className="font-semibold text-xs text-slate-800">
                  Tile-to-Tile Spacing
                </label>
                <span className="text-xs font-mono font-semibold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200">
                  {config.tileSpacing ?? 0}px
                </span>
              </div>
              <input
                id="tile-spacing-slider"
                type="range"
                min={0}
                max={20}
                step={1}
                value={config.tileSpacing ?? 0}
                onChange={(e) => onChange({ tileSpacing: parseInt(e.target.value) || 0 })}
                disabled={disabled}
                className="slider-input w-full"
              />
              <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                <span>0px (Seamless Grid)</span>
                <span>10px</span>
                <span>20px (Spaced Tiles)</span>
              </div>
            </div>
          </div>
        )}
      </div>
        </>
      )}

      {/* SECTION 4: Body Shape */}
      <div className="settings-card">
        <button
          type="button"
          className="settings-card-header"
          onClick={() => toggleSection('body')}
        >
          <div className="card-header-left">
            <div className="step-badge">4</div>
            <Shapes className="section-icon text-purple-500" size={16} />
            <span className="font-semibold text-slate-800">Body Shape</span>
            <span className="badge-pill-subtle ml-2 capitalize">{config.bodyStyle.replace('_', ' ')}</span>
          </div>
          {openSections.body ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {openSections.body && (
          <div className="settings-card-body">
            <BodyShapeGallery
              selectedStyle={config.bodyStyle}
              rounding={config.bodyRounding}
              smoothing={config.smoothing}
              onStyleSelect={(bodyStyle: BodyShapeStyle) => onChange({ bodyStyle })}
              onRoundingChange={(bodyRounding) => onChange({ bodyRounding, qrRounding: bodyRounding })}
              onSmoothingChange={(smoothing) => onChange({ smoothing })}
            />
          </div>
        )}
      </div>

      {/* SECTION 5: Eye Frame Shape */}
      <div className="settings-card">
        <button
          type="button"
          className="settings-card-header"
          onClick={() => toggleSection('eyeFrame')}
        >
          <div className="card-header-left">
            <div className="step-badge">5</div>
            <Maximize2 className="section-icon text-emerald-500" size={16} />
            <span className="font-semibold text-slate-800">Eye Frame Shape</span>
            <span className="badge-pill-subtle ml-2 capitalize">{config.eyeFrameStyle.replace('_', ' ')}</span>
          </div>
          {openSections.eyeFrame ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {openSections.eyeFrame && (
          <div className="settings-card-body">
            <EyeFrameGallery
              selectedStyle={config.eyeFrameStyle}
              onSelect={(eyeFrameStyle: EyeFrameStyle) => onChange({ eyeFrameStyle })}
            />
          </div>
        )}
      </div>

      {/* SECTION 6: Eye Ball Shape */}
      <div className="settings-card">
        <button
          type="button"
          className="settings-card-header"
          onClick={() => toggleSection('eyeBall')}
        >
          <div className="card-header-left">
            <div className="step-badge">6</div>
            <CircleDot className="section-icon text-blue-500" size={16} />
            <span className="font-semibold text-slate-800">Eye Ball Shape</span>
            <span className="badge-pill-subtle ml-2 capitalize">{config.eyeBallStyle.replace('_', ' ')}</span>
          </div>
          {openSections.eyeBall ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {openSections.eyeBall && (
          <div className="settings-card-body">
            <EyeBallGallery
              selectedStyle={config.eyeBallStyle}
              onSelect={(eyeBallStyle: EyeBallStyle) => onChange({ eyeBallStyle })}
            />
          </div>
        )}
      </div>

      {/* SECTION 7: Color Mode */}
      <div className="settings-card">
        <button
          type="button"
          className="settings-card-header"
          onClick={() => toggleSection('colorMode')}
        >
          <div className="card-header-left">
            <div className="step-badge">7</div>
            <Palette className="section-icon text-pink-500" size={16} />
            <span className="font-semibold text-slate-800">Color Mode</span>
            <span className="badge-pill-subtle ml-2">
              {config.colorMode === 'original_image' ? 'Image Colors' : 'Custom'}
            </span>
          </div>
          {openSections.colorMode ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {openSections.colorMode && (
          <div className="settings-card-body">
            <ColorModeSelector
              colorMode={config.colorMode}
              customColorType={config.customColorType}
              solidColor={config.solidColor}
              gradientType={config.gradientType}
              gradientAngle={config.gradientAngle}
              gradientStops={config.gradientStops}
              originalColorSaturation={config.originalColorSaturation}
              originalColorBrightness={config.originalColorBrightness}
              originalColorContrast={config.originalColorContrast}
              originalColorSmoothing={config.originalColorSmoothing}
              hasLogo={Boolean(logoFile)}
              eyeFrameColor={config.eyeFrameColor}
              eyeBallColor={config.eyeBallColor}
              onEyeFrameColorChange={(c) => onChange({ eyeFrameColor: c })}
              onEyeBallColorChange={(c) => onChange({ eyeBallColor: c })}
              onColorModeChange={(colorMode: ColorMode) => onChange({ colorMode })}
              onCustomColorTypeChange={(customColorType: CustomColorType) => onChange({ customColorType })}
              onSolidColorChange={(solidColor) => onChange({ solidColor })}
              onGradientTypeChange={(gradientType: GradientType) => onChange({ gradientType })}
              onGradientAngleChange={(gradientAngle) => onChange({ gradientAngle })}
              onGradientStopsChange={(gradientStops: GradientStop[]) => onChange({ gradientStops })}
              onOriginalColorParamsChange={(params) => {
                const patch: Partial<QRLogoConfig> = {};
                if (params.saturation !== undefined) patch.originalColorSaturation = params.saturation;
                if (params.brightness !== undefined) patch.originalColorBrightness = params.brightness;
                if (params.contrast !== undefined) patch.originalColorContrast = params.contrast;
                if (params.smoothing !== undefined) patch.originalColorSmoothing = params.smoothing;
                onChange(patch);
              }}
            />
          </div>
        )}
      </div>

      {/* SECTION 8: Advanced Rendering */}
      <div className="settings-card">
        <button
          type="button"
          className="settings-card-header"
          onClick={() => toggleSection('advanced')}
        >
          <div className="card-header-left">
            <div className="step-badge">8</div>
            <Sliders className="section-icon text-cyan-600" size={16} />
            <span className="font-semibold text-slate-800">Advanced Rendering</span>
            <span className="badge-pill-subtle ml-2">{config.outputResolution}px</span>
          </div>
          {openSections.advanced ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {openSections.advanced && (
          <div className="settings-card-body">
            <div className="form-group">
              <div className="label-row">
                <label htmlFor="adv-res-slider">
                  Output Canvas Width: <span className="highlight-val">{config.outputResolution}px</span>
                </label>
                <span className="tip-badge">Scale</span>
              </div>
              <input
                id="adv-res-slider"
                type="range"
                min={600}
                max={1600}
                step={100}
                value={config.outputResolution}
                onChange={(e) => onChange({ outputResolution: parseInt(e.target.value) || 1000 })}
                disabled={disabled}
                className="slider-input"
              />
              <div className="slider-hints">
                <span>600px (Fast)</span>
                <span>1000px (Balanced)</span>
                <span>1600px (Ultra-HD)</span>
              </div>
            </div>

            <div className="form-group mt-2">
              <div className="label-row">
                <label htmlFor="adv-supersample-slider">
                  Mask Supersampling Factor: <span className="highlight-val">{config.maskSmoothingStrength}x</span>
                </label>
                <span className="tip-badge">Quality</span>
              </div>
              <input
                id="adv-supersample-slider"
                type="range"
                min={1}
                max={8}
                step={1}
                value={config.maskSmoothingStrength}
                onChange={(e) => onChange({ maskSmoothingStrength: parseInt(e.target.value) || 4 })}
                disabled={disabled}
                className="slider-input"
              />
            </div>

            <div className="form-group mt-2">
              <div className="label-row">
                <label htmlFor="adv-alpha-thresh">
                  Alpha Threshold Cutoff: <span className="highlight-val">{config.alphaThreshold}</span>
                </label>
                <span className="tip-badge">Cutoff 0-254</span>
              </div>
              <input
                id="adv-alpha-thresh"
                type="range"
                min={1}
                max={128}
                step={1}
                value={config.alphaThreshold}
                onChange={(e) => onChange({ alphaThreshold: parseInt(e.target.value) || 8 })}
                disabled={disabled}
                className="slider-input"
              />
            </div>

            <div className="switches-grid mt-2">
              <label className="switch-label">
                <input
                  type="checkbox"
                  checked={Boolean(config.skipScanValidation)}
                  onChange={(e) => onChange({ skipScanValidation: e.target.checked })}
                  disabled={disabled}
                />
                <span className="switch-text">Fast Generation (Bypass In-Depth Optical Camera Simulation)</span>
              </label>

              <label className="switch-label">
                <input
                  type="checkbox"
                  checked={config.transparentBackground}
                  onChange={(e) => onChange({ transparentBackground: e.target.checked })}
                  disabled={disabled}
                />
                <span className="switch-text">Transparent Background Canvas</span>
              </label>

              <label className="switch-label">
                <input
                  type="checkbox"
                  checked={config.edgeSmoothing}
                  onChange={(e) => onChange({ edgeSmoothing: e.target.checked })}
                  disabled={disabled}
                />
                <span className="switch-text">Logo Mask Edge Smoothing</span>
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
