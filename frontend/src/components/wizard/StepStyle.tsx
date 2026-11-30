import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  QRLogoConfig,
  CTAFrameConfig,
  CenterLogoConfig,
  TileSizeLimits,
  BodyShapeStyle,
  EyeFrameStyle,
  EyeBallStyle,
  ColorMode,
  CustomColorType,
  GradientType,
  GradientStop,
} from '../../types/qrLogo';
import { DEFAULT_CONFIG } from '../../hooks/useGenerateQRCodeLogo';
import { BodyShapeGallery } from '../BodyShapeGallery';
import { EyeFrameGallery } from '../EyeFrameGallery';
import { EyeBallGallery } from '../EyeBallGallery';
import { ColorModeSelector } from '../ColorModeSelector';
import { CTAFrameSettings } from '../CTAFrameSettings';
import { CenterLogoSettings } from '../CenterLogoSettings';
import { HexColorInput } from '../HexColorInput';
import { QRCodeTileSizeControl } from '../QRCodeTileSizeControl';

export type StyleTabId = 'colors' | 'shapes' | 'cta' | 'center' | 'more';

interface StepStyleProps {
  config: QRLogoConfig;
  limits: TileSizeLimits;
  logoFile: File | null;
  logoPreviewUrl: string | null;
  onUpdateConfig: (partial: Partial<QRLogoConfig>) => void;
  onResetStyle: () => void;
  onLogoFileSelect?: (file: File | null) => void;
  disabled?: boolean;
  onOpenTemplates?: () => void;
}

// 6 Quick designer palettes matching reference screenshot
const QUICK_PALETTES = [
  { name: 'Forest Ink', fg: '#1F3D25', bg: '#FFFFFF', accent: '#2FBF5B', split: ['#1F3D25', '#1F3D25'] },
  { name: 'Mint & Emerald', fg: '#1F3D25', bg: '#FFFFFF', accent: '#2FBF5B', split: ['#2FBF5B', '#1F3D25'] },
  { name: 'Navy & Sky', fg: '#0F172A', bg: '#FFFFFF', accent: '#38BDF8', split: ['#0F172A', '#38BDF8'] },
  { name: 'Terracotta & Amber', fg: '#7C2D12', bg: '#FFF7ED', accent: '#EA580C', split: ['#7C2D12', '#EA580C'] },
  { name: 'Emerald & Gold', fg: '#064E3B', bg: '#FFFFFF', accent: '#D97706', split: ['#064E3B', '#D97706'] },
  { name: 'Midnight & Plum', fg: '#1E1B4B', bg: '#FAF5FF', accent: '#C084FC', split: ['#1E1B4B', '#C084FC'] },
];

// Contrast ratio calculator
function getContrastRatio(hex1: string, hex2: string): number {
  const getLum = (hex: string) => {
    const clean = hex.replace('#', '');
    const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
    const r = ((num >> 16) & 255) / 255;
    const g = ((num >> 8) & 255) / 255;
    const b = (num & 255) / 255;
    const sRGB = [r, g, b].map((val) => (val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4)));
    return 0.2126 * sRGB[0] + 0.7152 * sRGB[1] + 0.0722 * sRGB[2];
  };
  try {
    const l1 = getLum(hex1);
    const l2 = getLum(hex2);
    const brightest = Math.max(l1, l2);
    const darkest = Math.min(l1, l2);
    return (brightest + 0.05) / (darkest + 0.05);
  } catch {
    return 8.0;
  }
}

export const StepStyle: React.FC<StepStyleProps> = ({
  config,
  limits,
  logoFile,
  logoPreviewUrl,
  onUpdateConfig,
  onLogoFileSelect,
  disabled,
  onOpenTemplates,
}) => {
  const isLogoBased = config.studioMode === 'center_logo' || Boolean(logoFile || logoPreviewUrl);
  const [activeTab, setActiveTab] = useState<StyleTabId>(() => (isLogoBased ? 'center' : 'colors'));
  const [hasUserSwitchedTab, setHasUserSwitchedTab] = useState(false);
  const [showBadgeLogic, setShowBadgeLogic] = useState(false);
  const [showAdvancedPalette, setShowAdvancedPalette] = useState(false);

  // If logo-based status changes and user hasn't explicitly clicked a tab yet, follow the mode
  React.useEffect(() => {
    if (!hasUserSwitchedTab) {
      setActiveTab(isLogoBased ? 'center' : 'colors');
    }
  }, [isLogoBased, hasUserSwitchedTab]);

  const isSilhouette = config.studioMode === 'shape_silhouette';
  const isCenter = config.studioMode === 'center_logo';

  const ctaConfig: CTAFrameConfig = config.ctaFrameConfig || DEFAULT_CONFIG.ctaFrameConfig!;
  const centerConfig: CenterLogoConfig = config.centerLogoConfig || DEFAULT_CONFIG.centerLogoConfig!;

  const fgColor = config.foregroundColor || config.solidColor || '#1F3D25';
  const bgColor = config.backgroundColor || '#FFFFFF';
  const accentColor = config.eyeFrameColor || '#2FBF5B';

  // Contrast estimation
  const contrastRatio = useMemo(() => getContrastRatio(fgColor, bgColor), [fgColor, bgColor]);
  const isContrastExcellent = contrastRatio >= 4.5;

  // Tab current-value chips (shortened so no badge is clipped)
  const shapeChip = config.bodyStyle
    ? config.bodyStyle.charAt(0).toUpperCase() + config.bodyStyle.slice(1).replace('_', ' ')
    : 'Dots';

  const ctaChip = isSilhouette
    ? 'None'
    : ctaConfig.frameStyle === 'none'
    ? 'None'
    : 'Banner';

  const centerChip = !isCenter && !isLogoBased
    ? 'None'
    : 'Badge';

  // Dynamic tab ordering: if logo-based, Logo framing comes first before Colors
  const tabs: Array<{
    id: StyleTabId;
    label: string;
    chip?: string;
  }> = isLogoBased
    ? [
        { id: 'center', label: 'Logo framing', chip: centerChip },
        { id: 'colors', label: 'Colors' },
        { id: 'shapes', label: 'Shapes', chip: shapeChip },
        { id: 'cta', label: 'Frame banner', chip: ctaChip },
        { id: 'more', label: 'Advanced' },
      ]
    : [
        { id: 'colors', label: 'Colors' },
        { id: 'shapes', label: 'Shapes', chip: shapeChip },
        { id: 'cta', label: 'Frame banner', chip: ctaChip },
        { id: 'center', label: 'Logo framing', chip: centerChip },
        { id: 'more', label: 'Advanced' },
      ];

  return (
    <div className="space-y-4">
      {/* Title */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold tracking-tight text-[#16211B]">
          Style your code
        </h2>
        {onOpenTemplates && (
          <button
            type="button"
            onClick={onOpenTemplates}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#E6EFE8] text-[#1F4D3A] hover:bg-[#D9E8DC] transition-all cursor-pointer shadow-2xs"
          >
            <Sparkles size={13} className="text-[#1F4D3A]" />
            <span>Curated Templates</span>
          </button>
        )}
      </div>

      {/* 5-Tab Bar in ONE Row (all badges inline to the right on same baseline, no clipping) */}
      <div className="border-b border-[#E4E2D9] pt-1 overflow-x-auto no-scrollbar">
        <div className="flex items-center justify-between min-w-full gap-1 sm:gap-2">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setHasUserSwitchedTab(true);
                  setActiveTab(tab.id);
                }}
                className={`relative pb-2.5 px-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap inline-flex items-center gap-1.5 focus-visible:outline-none cursor-pointer shrink-0 ${
                  isActive
                    ? 'text-[#16211B]'
                    : 'text-[#6B7468] hover:text-[#16211B]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.chip && (
                  <span className="text-[10px] bg-[#EAE8E0] text-[#4B5563] px-1.5 py-0.5 rounded-full font-medium leading-none">
                    {tab.chip}
                  </span>
                )}

                {/* Active Underline Bar */}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#1F4D3A] rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Panels */}
      <div className="pt-2">
        {/* =========================================================================
            TAB 1: COLORS (Simplified: Color Palette & Gradients + 3 Fields + Quick Palettes)
           ========================================================================= */}
        {activeTab === 'colors' && (
          <div className="space-y-4">
            {/* Color Palette & Gradients Header & Quiet Mode Switches */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[#F0EFEA]">
              <span className="text-[11px] font-bold text-[#6B7468] uppercase tracking-wider">
                Color Palette & Gradients
              </span>

              {/* Quiet Mode Switches */}
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center p-0.5 bg-[#F5F4EF] border border-[#E4E2D9] rounded-xl text-xs">
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ colorMode: 'custom' })}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      config.colorMode !== 'original_image'
                        ? 'bg-white text-[#16211B] shadow-2xs font-bold'
                        : 'text-[#6B7468] hover:text-[#16211B]'
                    }`}
                  >
                    Custom Colors
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ colorMode: 'original_image' })}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      config.colorMode === 'original_image'
                        ? 'bg-white text-[#16211B] shadow-2xs font-bold'
                        : 'text-[#6B7468] hover:text-[#16211B]'
                    }`}
                  >
                    Original Image
                  </button>
                </div>

                {config.colorMode !== 'original_image' && (
                  <div className="inline-flex items-center p-0.5 bg-[#F5F4EF] border border-[#E4E2D9] rounded-xl text-xs">
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ customColorType: 'solid', gradientEnabled: false })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        config.customColorType === 'solid'
                          ? 'bg-white text-[#16211B] shadow-2xs font-bold'
                          : 'text-[#6B7468] hover:text-[#16211B]'
                      }`}
                    >
                      Solid
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ customColorType: 'gradient', gradientEnabled: true })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        config.customColorType === 'gradient'
                          ? 'bg-white text-[#16211B] shadow-2xs font-bold'
                          : 'text-[#6B7468] hover:text-[#16211B]'
                      }`}
                    >
                      Gradient
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* 3 Color Inputs in a Row (Foreground, Background, Logo accent) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Foreground */}
              <div>
                <label className="block text-xs font-semibold text-[#16211B] mb-1.5">
                  Foreground
                </label>
                <div className="flex items-center gap-2 p-1.5 bg-white border border-[#E4E2D9] rounded-xl shadow-xs">
                  <label className="relative w-7 h-7 rounded-lg overflow-hidden shrink-0 cursor-pointer border border-[#E4E2D9] shadow-2xs">
                    <input
                      type="color"
                      value={fgColor}
                      onChange={(e) =>
                        onUpdateConfig({
                          foregroundColor: e.target.value,
                          solidColor: e.target.value,
                          colorMode: 'custom',
                          customColorType: 'solid',
                        })
                      }
                      className="absolute -top-4 -left-4 w-16 h-16 cursor-pointer"
                    />
                    <span
                      className="absolute inset-0 rounded-lg pointer-events-none"
                      style={{ backgroundColor: fgColor }}
                    />
                  </label>
                  <HexColorInput
                    aria-label="Foreground hex color"
                    value={fgColor}
                    onColorChange={(color) =>
                      onUpdateConfig({
                        foregroundColor: color,
                        solidColor: color,
                      })
                    }
                    className="w-full text-xs font-mono font-medium text-[#16211B] focus:outline-none uppercase"
                  />
                </div>
              </div>

              {/* Background */}
              <div>
                <label className="block text-xs font-semibold text-[#16211B] mb-1.5">
                  Background
                </label>
                <div className="flex items-center gap-2 p-1.5 bg-white border border-[#E4E2D9] rounded-xl shadow-xs">
                  <label className="relative w-7 h-7 rounded-lg overflow-hidden shrink-0 cursor-pointer border border-[#E4E2D9] shadow-2xs">
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) =>
                        onUpdateConfig({
                          backgroundColor: e.target.value,
                          transparentBackground: false,
                        })
                      }
                      className="absolute -top-4 -left-4 w-16 h-16 cursor-pointer"
                    />
                    <span
                      className="absolute inset-0 rounded-lg pointer-events-none"
                      style={{ backgroundColor: bgColor }}
                    />
                  </label>
                  <HexColorInput
                    aria-label="Background hex color"
                    value={bgColor}
                    onColorChange={(color) =>
                      onUpdateConfig({
                        backgroundColor: color,
                        transparentBackground: false,
                      })
                    }
                    className="w-full text-xs font-mono font-medium text-[#16211B] focus:outline-none uppercase"
                  />
                </div>
              </div>

              {/* Logo Accent */}
              <div>
                <label className="block text-xs font-semibold text-[#16211B] mb-1.5">
                  Logo accent
                </label>
                <div className="flex items-center gap-2 p-1.5 bg-white border border-[#E4E2D9] rounded-xl shadow-xs">
                  <label className="relative w-7 h-7 rounded-lg overflow-hidden shrink-0 cursor-pointer border border-[#E4E2D9] shadow-2xs">
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) =>
                        onUpdateConfig({
                          eyeFrameColor: e.target.value,
                          eyeBallColor: e.target.value,
                        })
                      }
                      className="absolute -top-4 -left-4 w-16 h-16 cursor-pointer"
                    />
                    <span
                      className="absolute inset-0 rounded-lg pointer-events-none"
                      style={{ backgroundColor: accentColor }}
                    />
                  </label>
                  <HexColorInput
                    aria-label="Logo accent hex color"
                    value={accentColor}
                    onColorChange={(color) =>
                      onUpdateConfig({
                        eyeFrameColor: color,
                        eyeBallColor: color,
                      })
                    }
                    className="w-full text-xs font-mono font-medium text-[#16211B] focus:outline-none uppercase"
                  />
                </div>
              </div>
            </div>

            {/* Row 1: Quick palettes + 6 swatches, left-aligned */}
            <div className="flex items-center gap-3 pt-1">
              <span className="text-xs font-semibold text-[#16211B] shrink-0">
                Quick palettes
              </span>
              <div className="flex items-center gap-1.5">
                {QUICK_PALETTES.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    title={p.name}
                    onClick={() =>
                      onUpdateConfig({
                        foregroundColor: p.fg,
                        solidColor: p.fg,
                        backgroundColor: p.bg,
                        eyeFrameColor: p.accent,
                        eyeBallColor: p.accent,
                        transparentBackground: false,
                        colorMode: 'custom',
                        customColorType: 'solid',
                      })
                    }
                    className="w-6 h-6 rounded-full overflow-hidden border border-[#D1D5DB] hover:scale-110 transition-transform cursor-pointer shadow-2xs focus-visible:ring-2 focus-visible:ring-[#1F4D3A]"
                  >
                    <div className="w-full h-full flex">
                      <div className="w-1/2 h-full" style={{ backgroundColor: p.split[0] }} />
                      <div className="w-1/2 h-full" style={{ backgroundColor: p.split[1] }} />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Row 2: Transparent background toggle on the left, Contrast chip on the right */}
            <div className="flex items-center justify-between gap-4 pt-2">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(config.transparentBackground)}
                  onClick={() =>
                    onUpdateConfig({
                      transparentBackground: !config.transparentBackground,
                    })
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none ${
                    config.transparentBackground ? 'bg-[#1F4D3A]' : 'bg-[#D1D5DB]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      config.transparentBackground ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
                <span className="text-xs font-semibold text-[#16211B]">
                  Transparent background
                </span>
              </label>

              {/* Contrast: <status> chip */}
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                  isContrastExcellent
                    ? 'bg-[#E6EFE8] text-[#065F46] border-[#1F4D3A]/20'
                    : 'bg-amber-100 text-amber-800 border-amber-200'
                }`}
              >
                <span>
                  {isContrastExcellent ? 'Contrast: Excellent ✓' : 'Contrast: Low ⚠'}
                </span>
              </div>
            </div>

            {/* Row 3: Action Links (Try a sample, Show badge logic) */}
            <div className="flex items-center gap-5 pt-2 text-xs font-medium text-[#4B5563]">
              <button
                type="button"
                onClick={() =>
                  onUpdateConfig({
                    foregroundColor: '#1F3D25',
                    solidColor: '#1F3D25',
                    backgroundColor: '#FFFFFF',
                    eyeFrameColor: '#2FBF5B',
                    eyeBallColor: '#1F3D25',
                    bodyStyle: 'dots',
                  })
                }
                className="inline-flex items-center gap-1.5 hover:text-[#16211B] transition-colors cursor-pointer"
              >
                <Sparkles size={13} className="text-[#1F4D3A]" />
                <span>Try a sample</span>
              </button>

              <button
                type="button"
                onClick={() => setShowBadgeLogic(!showBadgeLogic)}
                className="inline-flex items-center gap-1.5 hover:text-[#16211B] transition-colors cursor-pointer"
              >
                <ShieldCheck size={13} className="text-[#1F4D3A]" />
                <span>Show badge logic</span>
              </button>
            </div>

            {/* Badge Logic Callout if active */}
            {showBadgeLogic && (
              <div className="p-3.5 bg-[#F5F4EF] border border-[#E4E2D9] rounded-2xl text-xs text-[#16211B] space-y-1.5">
                <div className="font-bold text-[#1F4D3A] flex items-center gap-1.5">
                  <ShieldCheck size={14} />
                  <span>Reed-Solomon Error Correction Budget</span>
                </div>
                <p className="text-[#4B5563] leading-relaxed">
                  In Center Logo mode, up to 30% of data modules in the center are safely reserved for your brand badge. High-level (Level H) error correction ensures complete decodability even when partially obstructed.
                </p>
              </div>
            )}

            {/* Collapsed "Custom" Color Wheel, RGB Inputs & Independent Eye Overrides (Closed by default) */}
            <div className="pt-2 border-t border-[#F0EFEA]">
              <button
                type="button"
                onClick={() => setShowAdvancedPalette(!showAdvancedPalette)}
                className="text-xs font-semibold text-[#1F4D3A] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>{showAdvancedPalette ? 'Hide custom color wheel & RGB tools' : 'Custom color wheel, RGB & eye overrides'}</span>
                {showAdvancedPalette ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>

              {showAdvancedPalette && (
                <div className="mt-3 p-4 bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl space-y-4">
                  <ColorModeSelector
                    colorMode={config.colorMode || 'custom'}
                    customColorType={config.customColorType || 'solid'}
                    solidColor={config.solidColor || '#1F3D25'}
                    gradientType={config.gradientType || 'linear'}
                    gradientAngle={config.gradientAngle || 0}
                    gradientStops={config.gradientStops || []}
                    originalColorSaturation={config.originalColorSaturation || 1}
                    originalColorBrightness={config.originalColorBrightness || 1}
                    originalColorContrast={config.originalColorContrast || 1}
                    originalColorSmoothing={config.originalColorSmoothing || 0}
                    hasLogo={Boolean(logoFile || logoPreviewUrl)}
                    eyeFrameColor={config.eyeFrameColor}
                    eyeBallColor={config.eyeBallColor}
                    onColorModeChange={(mode: ColorMode) => onUpdateConfig({ colorMode: mode })}
                    onCustomColorTypeChange={(type: CustomColorType) => onUpdateConfig({ customColorType: type })}
                    onSolidColorChange={(color: string) => onUpdateConfig({ solidColor: color, foregroundColor: color })}
                    onGradientTypeChange={(type: GradientType) => onUpdateConfig({ gradientType: type })}
                    onGradientAngleChange={(angle: number) => onUpdateConfig({ gradientAngle: angle })}
                    onGradientStopsChange={(stops: GradientStop[]) => onUpdateConfig({ gradientStops: stops })}
                    onEyeFrameColorChange={(c: string) => onUpdateConfig({ eyeFrameColor: c })}
                    onEyeBallColorChange={(c: string) => onUpdateConfig({ eyeBallColor: c })}
                    onOriginalColorParamsChange={(p) =>
                      onUpdateConfig({
                        ...(p.saturation !== undefined && { originalColorSaturation: p.saturation }),
                        ...(p.brightness !== undefined && { originalColorBrightness: p.brightness }),
                        ...(p.contrast !== undefined && { originalColorContrast: p.contrast }),
                        ...(p.smoothing !== undefined && { originalColorSmoothing: p.smoothing }),
                      })
                    }
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* =========================================================================
            SHAPES & MARKERS
           ========================================================================= */}
        {activeTab === 'shapes' && (
          <div className="space-y-4">
            {/* Silhouette Layout & Fill Style Mode for Logo Silhouette */}
            {isSilhouette && (
              <div className="bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#16211B] uppercase tracking-wider">
                    Silhouette Layout & Fill Mode
                  </label>
                  <span className="text-xs font-semibold text-[#1F4D3A] bg-[#E6EFE8] px-2 py-0.5 rounded-full">
                    {config.generationMode === 'artistic' ? 'Tile-Based (No Center Box)' : 'Center Code (Balanced)'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateConfig({
                        generationMode: 'artistic',
                        autoFunctionalRegion: false,
                        scanOptimizationEnabled: false,
                      })
                    }
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      config.generationMode === 'artistic'
                        ? 'bg-[#E6EFE8] border-[#1F4D3A] text-[#1F4D3A] ring-1 ring-[#1F4D3A] shadow-2xs font-semibold'
                        : 'bg-white border-[#E4E2D9] hover:border-[#1F4D3A]/40 text-[#16211B] hover:bg-[#FAFAF8]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold">Artistic (Tile-Based Only)</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold bg-white border border-current">
                        No Center Box
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6B7468] leading-relaxed">
                      Pure repeating tile mosaic across the shape with no huge QR code in the middle.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateConfig({
                        generationMode: 'balanced',
                        autoFunctionalRegion: true,
                        scanOptimizationEnabled: true,
                      })
                    }
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      config.generationMode !== 'artistic'
                        ? 'bg-[#E6EFE8] border-[#1F4D3A] text-[#1F4D3A] ring-1 ring-[#1F4D3A] shadow-2xs font-semibold'
                        : 'bg-white border-[#E4E2D9] hover:border-[#1F4D3A]/40 text-[#16211B] hover:bg-[#FAFAF8]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold">Balanced (Center Code)</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold bg-white border border-current">
                        Standard
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6B7468] leading-relaxed">
                      Embeds an isolated scannable functional QR code in the center of the silhouette.
                    </p>
                  </button>
                </div>
              </div>
            )}

            <div className="bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl p-4">
              <BodyShapeGallery
                selectedStyle={config.bodyStyle || 'dots'}
                rounding={config.bodyRounding || 0.5}
                smoothing={config.smoothing ?? true}
                onStyleSelect={(style: BodyShapeStyle) => onUpdateConfig({ bodyStyle: style })}
                onRoundingChange={(rounding: number) => onUpdateConfig({ bodyRounding: rounding })}
                onSmoothingChange={(smoothing: boolean) => onUpdateConfig({ smoothing })}
              />
            </div>

            <div className="bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl p-4">
              <EyeFrameGallery
                selectedStyle={config.eyeFrameStyle || 'rounded'}
                onSelect={(frame: EyeFrameStyle) => onUpdateConfig({ eyeFrameStyle: frame })}
              />
            </div>

            <div className="bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl p-4">
              <EyeBallGallery
                selectedStyle={config.eyeBallStyle || 'rounded'}
                onSelect={(ball: EyeBallStyle) => onUpdateConfig({ eyeBallStyle: ball })}
              />
            </div>
          </div>
        )}

        {/* =========================================================================
            FRAME BANNER
           ========================================================================= */}
        {activeTab === 'cta' && (
          <div className="space-y-4">
            <div className="bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl p-4">
              <CTAFrameSettings
                config={ctaConfig}
                onChange={(partial) =>
                  onUpdateConfig({
                    ctaFrameConfig: { ...ctaConfig, ...partial },
                  })
                }
                disabled={disabled}
              />
            </div>
          </div>
        )}

        {/* =========================================================================
            LOGO FRAMING
           ========================================================================= */}
        {activeTab === 'center' && (
          <div className="space-y-4">
            <div className="bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl p-4">
              <QRCodeTileSizeControl
                tileSize={config.tileSize || 16}
                limits={limits}
                onChange={(size) => onUpdateConfig({ tileSize: size })}
                disabled={disabled}
              />
            </div>

            <div className="bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl p-4 space-y-3">
              <label htmlFor="logo-tile-spacing" className="flex justify-between text-xs font-bold text-[#16211B]">
                <span>Tile spacing</span>
                <span>{isSilhouette ? `${config.tileSpacing ?? 0} px` : `${Math.round((1 - centerConfig.moduleScale) * 100)}%`}</span>
              </label>
              <input
                id="logo-tile-spacing"
                type="range"
                min={0}
                max={isSilhouette ? 20 : 80}
                step={1}
                value={isSilhouette ? config.tileSpacing ?? 0 : Math.round((1 - centerConfig.moduleScale) * 100)}
                onChange={(e) => onUpdateConfig(isSilhouette
                  ? { tileSpacing: Number(e.target.value) }
                  : { centerLogoConfig: { ...centerConfig, moduleScale: 1 - Number(e.target.value) / 100 } })}
                disabled={disabled}
                className="slider-input w-full"
              />
              <p className="text-[11px] text-[#6B7468]">
                {isSilhouette ? 'Increase the gap between repeating QR tiles.' : 'Increase the gap between QR modules.'}
              </p>

            </div>
            <div className="bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl p-4">
              <CenterLogoSettings
                config={centerConfig}
                onChange={(partial) =>
                  onUpdateConfig({
                    centerLogoConfig: { ...centerConfig, ...partial },
                    ...(config.studioMode === 'classic_styled' ? { studioMode: 'center_logo' } : {}),
                  })
                }
                onPresetChange={(_presetId, updates) =>
                  onUpdateConfig({
                    centerLogoConfig: { ...centerConfig, ...updates.centerLogoConfig },
                    ...(updates.bodyStyle ? { bodyStyle: updates.bodyStyle } : {}),
                    ...(updates.eyeFrameStyle ? { eyeFrameStyle: updates.eyeFrameStyle } : {}),
                    ...(updates.eyeBallStyle ? { eyeBallStyle: updates.eyeBallStyle } : {}),
                    ...(config.studioMode === 'classic_styled' ? { studioMode: 'center_logo' } : {}),
                  })
                }
                logoFile={logoFile}
                logoPreviewUrl={logoPreviewUrl}
                onLogoFileSelect={onLogoFileSelect || (() => {})}
                disabled={disabled}
              />
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 5: ADVANCED SETTINGS
           ========================================================================= */}
        {activeTab === 'more' && (
          <div className="space-y-4">


            <div className="p-4 bg-white border border-[#E4E2D9] rounded-2xl space-y-3">
              <h4 className="text-xs font-bold text-[#16211B] uppercase tracking-wider">
                Error Correction & Module Spacing
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[#6B7468] font-medium mb-1">
                    Error Correction Level
                  </label>
                  <select
                    value={config.errorCorrection || 'H'}
                    onChange={(e) => onUpdateConfig({ errorCorrection: e.target.value as any })}
                    className="w-full p-2 bg-[#F5F4EF] border border-[#E4E2D9] rounded-xl font-bold text-[#16211B]"
                  >
                    <option value="L">L — 7% recovery</option>
                    <option value="M">M — 15% recovery</option>
                    <option value="Q">Q — 25% recovery</option>
                    <option value="H">H — 30% recovery (Recommended)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[#6B7468] font-medium mb-1">
                    Module Spacing
                  </label>
                  <select
                    value={config.moduleSpacing !== undefined ? config.moduleSpacing : 0}
                    onChange={(e) => onUpdateConfig({ moduleSpacing: Number(e.target.value) })}
                    className="w-full p-2 bg-[#F5F4EF] border border-[#E4E2D9] rounded-xl font-bold text-[#16211B]"
                  >
                    <option value={0}>Standard (0px gap)</option>
                    <option value={1}>Compact (1px gap)</option>
                    <option value={2}>Spaced (2px gap)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
