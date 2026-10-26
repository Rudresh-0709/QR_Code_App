import React, { useState, useRef } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Wand2,
  Upload,
  X,
  Grid,
  Sliders,
  Shapes,
  Palette,
  Maximize2,
  CircleDot,
  Tag,
  Target,
  Sparkles,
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
} from '../types/qrLogo';
import { QRCodeTileSizeControl } from './QRCodeTileSizeControl';
import { BodyShapeGallery } from './BodyShapeGallery';
import { EyeFrameGallery } from './EyeFrameGallery';
import { EyeBallGallery } from './EyeBallGallery';
import { ColorModeSelector } from './ColorModeSelector';
import { QRPresetSelector } from './QRPresetSelector';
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
    colorMode: false,
    shapes: false,
    centerFraming: false,
    ctaFrame: false,
    genMode: false,
    size: false,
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

  const isShapeMode = config.studioMode === 'shape_silhouette';

  // Extract preview colors for the "Colors & style" accordion badge
  const previewColor1 = config.colorMode === 'custom' ? config.solidColor || '#18181b' : '#1b3a28';
  const previewColor2 = config.eyeFrameColor || '#4d7c58';
  const previewColor3 = '#deb026';

  return (
    <div className="flex flex-col gap-5">
      {/* 1. TOP-LEVEL PRIMARY CONTROLS (Directly visible matching Reference 1 UI Concept) */}
      <div className="flex flex-col gap-4">
        {/* Content Type Selector (4x2 grid of pills) */}
        <ContentTypeSelector
          currentType={config.contentType || 'url'}
          onTypeChange={(type) => onChange({ contentType: type })}
          disabled={disabled}
        />

        {/* Active Content Payload Input (Website URL, Wi-Fi, vCard, etc.) */}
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

        {/* Your Logo Upload Section (Matching Reference 1 exactly) */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-extrabold text-[#18181b] flex items-center gap-1.5">
              <span>Your logo</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#deb026]" />
            </label>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-slate-300 text-slate-600 bg-white shadow-2xs">
              Optional
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0] || null;
              onLogoFileSelect(file);
            }}
          />

          {logoPreviewUrl ? (
            <div className="flex items-center justify-between p-3.5 bg-white rounded-2xl border-2 border-slate-200 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 p-1 flex items-center justify-center overflow-hidden">
                  <img
                    src={logoPreviewUrl}
                    alt="Logo preview"
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 truncate max-w-[200px]">
                    {logoFile?.name || 'Selected Logo'}
                  </p>
                  <p className="text-[11px] text-emerald-700 font-medium">Ready for QR composition</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg transition-colors border border-slate-200 cursor-pointer"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={() => onLogoFileSelect(null)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                  title="Remove logo"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleFileDrop}
                className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-1.5 ${
                  isDragOver ? 'border-[#18181b] bg-[#faf8f2]' : 'border-[#deb026] bg-[#fffdf5]/80 hover:bg-[#fffdf5] hover:border-[#18181b]'
                }`}
              >
                <div className="w-11 h-11 rounded-full bg-white border-2 border-[#18181b] shadow-[2px_2px_0px_#18181b] flex items-center justify-center text-[#18181b] mb-1">
                  <Upload size={18} />
                </div>
                <p className="text-xs sm:text-sm font-semibold text-slate-900">
                  Drop your logo here, or <span className="underline font-bold text-slate-900">browse files</span>.
                </p>
                <p className="text-[11px] text-slate-500">
                  Use a clear image for the best result.
                </p>
              </div>

              <div className="mt-2.5">
                <button
                  type="button"
                  onClick={onLoadSampleLogo}
                  disabled={disabled}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border-2 border-slate-200 hover:border-[#18181b] bg-white text-xs font-bold text-slate-800 transition-all shadow-[2px_2px_0px_#18181b] hover:translate-x-[1px] hover:translate-y-[1px] cursor-pointer"
                >
                  <span className="w-5 h-5 rounded-lg bg-emerald-50 border border-emerald-300 flex items-center justify-center text-xs">
                    🍃
                  </span>
                  <span>Try a sample</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. COLLAPSIBLE ACCORDIONS (Styled with clean ink borders, right chevrons, and color badges) */}
      <div className="flex flex-col gap-2.5 pt-1">
        {/* Silhouette 1-Click Artistic Presets */}
        {isShapeMode && (
          <div className="settings-card">
            <button
              type="button"
              id="accordion-header-presets"
              aria-expanded={openSections.presets}
              aria-controls="accordion-panel-presets"
              className="settings-card-header"
              onClick={() => toggleSection('presets')}
            >
              <div className="card-header-left">
                <Wand2 size={16} aria-hidden="true" className="text-amber-500" />
                <span className="font-bold text-xs sm:text-sm text-slate-900">1-Click Artistic Presets</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="badge-pill">Styles</span>
                {openSections.presets ? <ChevronUp size={16} aria-hidden="true" className="text-slate-500" /> : <ChevronDown size={16} aria-hidden="true" className="text-slate-500" />}
              </div>
            </button>

            {openSections.presets && (
              <div
                id="accordion-panel-presets"
                role="region"
                aria-labelledby="accordion-header-presets"
                className="settings-card-body"
              >
                <QRPresetSelector
                  currentConfig={config}
                  onApplyPreset={onApplyPreset}
                  disabled={disabled}
                />
              </div>
            )}
          </div>
        )}

        {/* ACCORDION 1: Colors & Style (Signature with color dots preview) */}
        <div className="settings-card">
          <button
            type="button"
            id="accordion-header-colorMode"
            aria-expanded={openSections.colorMode}
            aria-controls="accordion-panel-colorMode"
            className="settings-card-header"
            onClick={() => toggleSection('colorMode')}
          >
            <div className="card-header-left">
              <Palette size={16} aria-hidden="true" className="text-slate-700" />
              <span className="font-bold text-xs sm:text-sm text-slate-900">Colors & style</span>
            </div>
            <div className="flex items-center gap-2.5">
              {/* 3 Color Dots Preview */}
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="w-3.5 h-3.5 rounded-full border border-black/10 inline-block shadow-2xs" style={{ backgroundColor: previewColor1 }} />
                <span className="w-3.5 h-3.5 rounded-full border border-black/10 inline-block shadow-2xs" style={{ backgroundColor: previewColor2 }} />
                <span className="w-3.5 h-3.5 rounded-full border border-black/10 inline-block shadow-2xs" style={{ backgroundColor: previewColor3 }} />
              </div>
              {openSections.colorMode ? <ChevronUp size={16} aria-hidden="true" className="text-slate-500" /> : <ChevronDown size={16} aria-hidden="true" className="text-slate-500" />}
            </div>
          </button>

          {openSections.colorMode && (
            <div
              id="accordion-panel-colorMode"
              role="region"
              aria-labelledby="accordion-header-colorMode"
              className="settings-card-body"
            >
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

        {/* ACCORDION 2: Shapes & Eyes */}
        <div className="settings-card">
          <button
            type="button"
            id="accordion-header-shapes"
            aria-expanded={openSections.shapes}
            aria-controls="accordion-panel-shapes"
            className="settings-card-header"
            onClick={() => toggleSection('shapes')}
          >
            <div className="card-header-left">
              <Shapes size={16} aria-hidden="true" className="text-slate-700" />
              <span className="font-bold text-xs sm:text-sm text-slate-900">Shapes & markers</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="badge-pill-subtle capitalize">{config.bodyStyle.replace('_', ' ')}</span>
              {openSections.shapes ? <ChevronUp size={16} aria-hidden="true" className="text-slate-500" /> : <ChevronDown size={16} aria-hidden="true" className="text-slate-500" />}
            </div>
          </button>

          {openSections.shapes && (
            <div
              id="accordion-panel-shapes"
              role="region"
              aria-labelledby="accordion-header-shapes"
              className="settings-card-body space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-slate-900 mb-2">QR Body Shape</label>
                <BodyShapeGallery
                  selectedStyle={config.bodyStyle}
                  rounding={config.bodyRounding}
                  smoothing={config.smoothing}
                  onStyleSelect={(bodyStyle: BodyShapeStyle) => onChange({ bodyStyle })}
                  onRoundingChange={(bodyRounding) => onChange({ bodyRounding, qrRounding: bodyRounding })}
                  onSmoothingChange={(smoothing) => onChange({ smoothing })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                    <Maximize2 size={13} aria-hidden="true" className="text-slate-600" />
                    Eye Frame Shape
                  </label>
                  <EyeFrameGallery
                    selectedStyle={config.eyeFrameStyle}
                    onSelect={(eyeFrameStyle: EyeFrameStyle) => onChange({ eyeFrameStyle })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                    <CircleDot size={13} aria-hidden="true" className="text-slate-600" />
                    Eye Ball Shape
                  </label>
                  <EyeBallGallery
                    selectedStyle={config.eyeBallStyle}
                    onSelect={(eyeBallStyle: EyeBallStyle) => onChange({ eyeBallStyle })}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ACCORDION 3: CTA Frame Banner (In center and classic modes) */}
        {!isShapeMode && (
          <div className="settings-card">
            <button
              type="button"
              id="accordion-header-ctaFrame"
              aria-expanded={openSections.ctaFrame}
              aria-controls="accordion-panel-ctaFrame"
              className="settings-card-header"
              onClick={() => toggleSection('ctaFrame')}
            >
              <div className="card-header-left">
                <Tag size={16} aria-hidden="true" className="text-slate-700" />
                <span className="font-bold text-xs sm:text-sm text-slate-900">CTA Frame Banner</span>
              </div>
              <div className="flex items-center gap-2">
                {config.ctaFrameConfig?.frameStyle && config.ctaFrameConfig.frameStyle !== 'none' && (
                  <span className="badge-pill uppercase text-[10px]">
                    {config.ctaFrameConfig.frameStyle.replace('_', ' ')}
                  </span>
                )}
                {openSections.ctaFrame ? <ChevronUp size={16} aria-hidden="true" className="text-slate-500" /> : <ChevronDown size={16} aria-hidden="true" className="text-slate-500" />}
              </div>
            </button>

            {openSections.ctaFrame && (
              <div
                id="accordion-panel-ctaFrame"
                role="region"
                aria-labelledby="accordion-header-ctaFrame"
                className="settings-card-body"
              >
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
        )}

        {/* ACCORDION 4: Center Logo Framing (In center_logo mode) */}
        {config.studioMode === 'center_logo' && (
          <div className="settings-card">
            <button
              type="button"
              id="accordion-header-centerFraming"
              aria-expanded={openSections.centerFraming}
              aria-controls="accordion-panel-centerFraming"
              className="settings-card-header"
              onClick={() => toggleSection('centerFraming')}
            >
              <div className="card-header-left">
                <Target size={16} aria-hidden="true" className="text-slate-700" />
                <span className="font-bold text-xs sm:text-sm text-slate-900">Center Logo Sizing & Framing</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="badge-pill-subtle text-[10px] capitalize">
                  {config.centerLogoConfig?.centerStyle === 'watermark_dots' ? 'Micro-Dots' : 'Badge'}
                </span>
                {openSections.centerFraming ? <ChevronUp size={16} aria-hidden="true" className="text-slate-500" /> : <ChevronDown size={16} aria-hidden="true" className="text-slate-500" />}
              </div>
            </button>

            {openSections.centerFraming && (
              <div
                id="accordion-panel-centerFraming"
                role="region"
                aria-labelledby="accordion-header-centerFraming"
                className="settings-card-body"
              >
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
                  onLoadSampleLogo={onLoadSampleLogo}
                  disabled={disabled}
                />
              </div>
            )}
          </div>
        )}

        {/* Silhouette Specific: Generation Mode & Tiling */}
        {isShapeMode && (
          <>
            <div className="settings-card">
              <button
                type="button"
                id="accordion-header-genMode"
                aria-expanded={openSections.genMode}
                aria-controls="accordion-panel-genMode"
                className="settings-card-header"
                onClick={() => toggleSection('genMode')}
              >
                <div className="card-header-left">
                  <Sparkles size={16} aria-hidden="true" className="text-amber-600" />
                  <span className="font-bold text-xs sm:text-sm text-slate-900">Generation Mode & Scan Safety</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="badge-pill capitalize text-[10px]">
                    {config.generationMode.replace('_', ' ')}
                  </span>
                  {openSections.genMode ? <ChevronUp size={16} aria-hidden="true" className="text-slate-500" /> : <ChevronDown size={16} aria-hidden="true" className="text-slate-500" />}
                </div>
              </button>

              {openSections.genMode && (
                <div
                  id="accordion-panel-genMode"
                  role="region"
                  aria-labelledby="accordion-header-genMode"
                  className="settings-card-body space-y-3"
                >
                  <div className="grid grid-cols-1 gap-2.5">
                    {/* Balanced Mode */}
                    <button
                      type="button"
                      onClick={() => onChange({ generationMode: 'balanced' })}
                      disabled={disabled}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                        config.generationMode === 'balanced'
                          ? 'border-[#18181b] bg-[#fed766] shadow-[2px_2px_0px_#18181b] text-[#18181b] font-extrabold'
                          : 'border-slate-200 hover:border-[#18181b] bg-white hover:bg-[#faf8f2] text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-extrabold text-xs sm:text-sm text-[#18181b]">Balanced Mode (Recommended)</span>
                        <span className="text-[10px] text-[#18181b] font-extrabold px-2 py-0.5 rounded-full border border-[#18181b] bg-white">Adaptive Scan</span>
                      </div>
                      <p className="text-[11px] text-slate-700 leading-relaxed font-medium">
                        Preserves the repeated decorative mosaic while embedding an isolated scannable functional QR in the largest interior chamber.
                      </p>
                    </button>

                    {/* Scan Priority Mode */}
                    <button
                      type="button"
                      onClick={() => onChange({ generationMode: 'scan_priority' })}
                      disabled={disabled}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                        config.generationMode === 'scan_priority'
                          ? 'border-[#18181b] bg-[#fed766] shadow-[2px_2px_0px_#18181b] text-[#18181b] font-extrabold'
                          : 'border-slate-200 hover:border-[#18181b] bg-white hover:bg-[#faf8f2] text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-extrabold text-xs sm:text-sm text-[#18181b]">Scan Priority Mode</span>
                        <span className="text-[10px] text-[#18181b] font-extrabold px-2 py-0.5 rounded-full border border-[#18181b] bg-white">Fastest Decode</span>
                      </div>
                      <p className="text-[11px] text-slate-700 leading-relaxed font-medium">
                        Guaranteed quiet-zone clearance, high optical contrast, and clean binarizer separation for instant smartphone camera scanning.
                      </p>
                    </button>

                    {/* Pure Artistic Mode */}
                    <button
                      type="button"
                      onClick={() => onChange({ generationMode: 'artistic' })}
                      disabled={disabled}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                        config.generationMode === 'artistic'
                          ? 'border-[#18181b] bg-[#fed766] shadow-[2px_2px_0px_#18181b] text-[#18181b] font-extrabold'
                          : 'border-slate-200 hover:border-[#18181b] bg-white hover:bg-[#faf8f2] text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-extrabold text-xs sm:text-sm text-[#18181b]">Artistic Mode</span>
                        <span className="text-[10px] text-[#18181b] font-extrabold px-2 py-0.5 rounded-full border border-[#18181b] bg-white">Pure Mosaic</span>
                      </div>
                      <p className="text-[11px] text-slate-700 leading-relaxed font-medium">
                        Pure seamless repeating mosaic across the entire logo silhouette without quiet-zone cutouts.
                      </p>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* QR Size & Tiling */}
            <div className="settings-card">
              <button
                type="button"
                id="accordion-header-size"
                aria-expanded={openSections.size}
                aria-controls="accordion-panel-size"
                className="settings-card-header"
                onClick={() => toggleSection('size')}
              >
                <div className="card-header-left">
                  <Grid size={16} aria-hidden="true" className="text-slate-700" />
                  <span className="font-bold text-xs sm:text-sm text-slate-900">QR Size & Tiling</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="badge-pill-subtle">{config.tileSize}px</span>
                  {openSections.size ? <ChevronUp size={16} aria-hidden="true" className="text-slate-500" /> : <ChevronDown size={16} aria-hidden="true" className="text-slate-500" />}
                </div>
              </button>

              {openSections.size && (
                <div
                  id="accordion-panel-size"
                  role="region"
                  aria-labelledby="accordion-header-size"
                  className="settings-card-body"
                >
                  <QRCodeTileSizeControl
                    tileSize={config.tileSize}
                    limits={limits}
                    onChange={(size) => onChange({ tileSize: size })}
                    disabled={disabled}
                  />

                  {/* Pattern Layout */}
                  <div className="form-group mt-3">
                    <label htmlFor="tiling-layout-select" className="text-xs font-bold text-slate-900">
                      Pattern Tiling Layout
                    </label>
                    <select
                      id="tiling-layout-select"
                      value={config.mode}
                      onChange={(e) => onChange({ mode: e.target.value as FillMode })}
                      disabled={disabled}
                      className="select-input mt-1.5"
                    >
                      <option value="seamless_tiled_fill">Seamless Tiled Fill (Edge-to-edge grid)</option>
                      <option value="seamless_staggered_fill">Seamless Staggered Fill (Brick offset)</option>
                      <option value="scaled_density_variants">Scaled Density Fill</option>
                    </select>
                  </div>

                  <div className="switches-grid mt-2">
                    <label className="switch-label">
                      <input
                        type="checkbox"
                        checked={config.staggerRows}
                        onChange={(e) => onChange({ staggerRows: e.target.checked })}
                        disabled={disabled}
                      />
                      <span className="switch-text text-xs font-bold text-slate-800">Stagger Alternating Rows</span>
                    </label>
                  </div>

                  {/* QR Module Spacing */}
                  <div className="form-group mt-3 pt-3 border-t border-slate-200">
                    <div className="label-row flex justify-between items-center mb-1">
                      <label htmlFor="module-spacing-slider" className="font-bold text-xs text-slate-900">
                        QR Square (Module) Spacing: <span className="font-mono text-[#18181b]">{(config.moduleSpacing ?? 0.0).toFixed(1)}px</span>
                      </label>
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
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* ACCORDION: More Settings (Advanced Rendering) */}
        <div className="settings-card">
          <button
            type="button"
            id="accordion-header-advanced"
            aria-expanded={openSections.advanced}
            aria-controls="accordion-panel-advanced"
            className="settings-card-header"
            onClick={() => toggleSection('advanced')}
          >
            <div className="card-header-left">
              <Sliders size={16} aria-hidden="true" className="text-slate-700" />
              <span className="font-bold text-xs sm:text-sm text-slate-900">More settings</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="badge-pill-subtle">{config.outputResolution}px</span>
              {openSections.advanced ? <ChevronUp size={16} aria-hidden="true" className="text-slate-500" /> : <ChevronDown size={16} aria-hidden="true" className="text-slate-500" />}
            </div>
          </button>

          {openSections.advanced && (
            <div
              id="accordion-panel-advanced"
              role="region"
              aria-labelledby="accordion-header-advanced"
              className="settings-card-body"
            >
              <div className="form-group">
                <div className="label-row flex justify-between items-center mb-1">
                  <label htmlFor="adv-res-slider" className="text-xs font-bold text-slate-900">
                    Output Canvas Width: <span className="font-mono text-[#18181b]">{config.outputResolution}px</span>
                  </label>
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
              </div>

              <div className="form-group mt-3">
                <div className="label-row flex justify-between items-center mb-1">
                  <label htmlFor="adv-supersample-slider" className="text-xs font-bold text-slate-900">
                    Mask Supersampling Factor: <span className="font-mono text-[#18181b]">{config.maskSmoothingStrength}x</span>
                  </label>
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

              <div className="switches-grid mt-3 pt-3 border-t border-slate-200">
                <label className="switch-label">
                  <input
                    type="checkbox"
                    checked={Boolean(config.skipScanValidation)}
                    onChange={(e) => onChange({ skipScanValidation: e.target.checked })}
                    disabled={disabled}
                  />
                  <span className="switch-text text-xs font-bold text-slate-800">Fast Generation Mode (Bypass In-Depth Optical Simulation)</span>
                </label>

                <label className="switch-label mt-2">
                  <input
                    type="checkbox"
                    checked={config.transparentBackground}
                    onChange={(e) => onChange({ transparentBackground: e.target.checked })}
                    disabled={disabled}
                  />
                  <span className="switch-text text-xs font-bold text-slate-800">Transparent Background Canvas</span>
                </label>

                <label className="switch-label mt-2">
                  <input
                    type="checkbox"
                    checked={config.edgeSmoothing}
                    onChange={(e) => onChange({ edgeSmoothing: e.target.checked })}
                    disabled={disabled}
                  />
                  <span className="switch-text text-xs font-bold text-slate-800">Logo Mask Edge Smoothing</span>
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
