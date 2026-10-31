import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Download,
  Loader2,
  XCircle,
  ChevronUp,
  ChevronDown,
  Sparkles,
  Smartphone,
  LayoutGrid,
} from 'lucide-react';
import { CardSpotlight } from '../common/CardSpotlight';
import { DeviceMockup } from '../common/DeviceMockup';
import { BorderBeam } from '../common/BorderBeam';
import type {
  QRLogoConfig,
  QRLogoGenerationResult,
  DownloadFormat,
} from '../../types/qrLogo';
import type { ScanValidation, AsyncState } from '../../types/content';
import { isConfigContentValid } from '../../utils/payload';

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

interface PersistentPreviewProps {
  result: QRLogoGenerationResult | null;
  validation: ScanValidation | null;
  isGenerating: boolean;
  isStale: boolean;
  error: string | null;
  config: QRLogoConfig;
  exportState: AsyncState;
  onUpdateConfig: (partial: Partial<QRLogoConfig>) => void;
  onDownload: (format: DownloadFormat) => void;
  onGenerate?: () => void;
  disabled?: boolean;
}

const FORMATS: Array<{ id: DownloadFormat; label: string; desc: string }> = [
  { id: 'png', label: 'PNG', desc: 'Lossless raster graphic' },
  { id: 'svg', label: 'SVG', desc: 'Scalable vector geometry' },
  { id: 'pdf', label: 'PDF', desc: 'Print-ready vector document' },
  { id: 'webp', label: 'WEBP', desc: 'Modern compressed web image' },
  { id: 'jpeg', label: 'JPG', desc: 'Standard opaque raster' },
];

export const PersistentPreview: React.FC<PersistentPreviewProps> = ({
  result,
  validation,
  isGenerating,
  isStale,
  error,
  config,
  exportState,
  onUpdateConfig,
  onDownload,
  onGenerate,
  disabled,
}) => {
  const [isMobileExpanded, setIsMobileExpanded] = useState(false);
  const [isFormatDropdownOpen, setIsFormatDropdownOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<'canvas' | 'device'>('canvas');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentFormat = config.downloadFormat || 'png';
  const isExporting = exportState === 'updating';
  const hasResult = Boolean(result && !isStale);
  const canDownload = Boolean(hasResult && !isGenerating && !isExporting && !disabled);
  const hasContent = isConfigContentValid(config);

  // Close format dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsFormatDropdownOpen(false);
      }
    };
    if (isFormatDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isFormatDropdownOpen]);

  // Live evaluation of Scannability: Excellent / Good / Risky
  // Updates live on color, logo size, error-correction and validation changes
  const fgColor = config.foregroundColor || config.solidColor || '#1F3D25';
  const bgColor = config.backgroundColor || '#FFFFFF';
  const contrast = getContrastRatio(fgColor, bgColor);
  const logoRatio = config.centerLogoConfig?.logoSizeRatio ?? 0.22;
  const ecLevel = config.errorCorrection || 'H';
  const scanStatus = validation?.status || result?.report?.scan_status;

  const scannabilityStatus = useMemo((): 'Excellent' | 'Good' | 'Risky' => {
    if (contrast < 3.0) return 'Risky';
    if (logoRatio > 0.32) return 'Risky';
    if ((ecLevel === 'L' || ecLevel === 'M') && logoRatio > 0.24) return 'Risky';
    if (scanStatus === 'scan_checks_failed') return 'Risky';
    if (contrast < 4.5 || logoRatio > 0.26 || ecLevel !== 'H' || scanStatus === 'limited_scan_reliability') {
      return 'Good';
    }
    return 'Excellent';
  }, [contrast, logoRatio, ecLevel, scanStatus]);

  const scannabilityColorClass =
    scannabilityStatus === 'Excellent'
      ? 'text-[#1F4D3A]'
      : scannabilityStatus === 'Good'
      ? 'text-[#065F46]'
      : 'text-amber-700 font-semibold';

  const isQrRendered = Boolean(result?.image_base64 && hasContent);

  return (
    <>
      {/* =========================================================================
          DESKTOP PREVIEW CARD CONTENT (lg:flex)
         ========================================================================= */}
      <div className="hidden lg:flex flex-col h-full justify-between space-y-5">
        {/* Card Header: "QR preview", View Switcher Pill, & "● Live" */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h3 className="text-xl font-bold tracking-tight text-[#16211B]">
              QR preview
            </h3>

            {/* View Switcher: Canvas 3D Spotlight vs Mobile Phone Frame */}
            <div className="flex items-center bg-[#EAE8DE]/70 p-0.5 rounded-xl border border-[#E4E2D9]">
              <button
                type="button"
                onClick={() => setPreviewMode('canvas')}
                className={`px-2 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                  previewMode === 'canvas'
                    ? 'bg-white text-[#16211B] shadow-2xs'
                    : 'text-[#6B7468] hover:text-[#16211B]'
                }`}
                title="Canvas 3D Spotlight View"
              >
                <LayoutGrid size={13} />
                <span className="hidden xl:inline text-[11px]">Canvas</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('device')}
                className={`px-2 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                  previewMode === 'device'
                    ? 'bg-white text-[#16211B] shadow-2xs'
                    : 'text-[#6B7468] hover:text-[#16211B]'
                }`}
                title="Mobile Phone Frame View"
              >
                <Smartphone size={13} />
                <span className="hidden xl:inline text-[11px]">Phone</span>
              </button>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F4EA] text-[#065F46] text-xs font-semibold shrink-0">
            <span
              className={`w-2 h-2 rounded-full ${
                isGenerating ? 'bg-amber-500 animate-ping' : 'bg-[#10B981]'
              }`}
            />
            <span>{isGenerating ? 'Rendering' : 'Live'}</span>
          </div>
        </div>

        {previewMode === 'device' ? (
          <DeviceMockup badgeTitle={config.ctaFrameConfig?.ctaText || "Scan with Camera"} className="w-full">
            {isQrRendered ? (
              <img
                src={result!.image_base64}
                alt="Generated QR Logo Code Preview"
                className={`max-w-[210px] max-h-[210px] object-contain transition-opacity duration-200 select-none ${
                  isGenerating ? 'opacity-40 filter blur-xs' : 'opacity-100'
                }`}
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-4 space-y-2">
                <Sparkles size={24} className="text-[#6B7468]" />
                <p className="text-xs text-[#6B7468]">Configure to view on device</p>
              </div>
            )}
          </DeviceMockup>
        ) : (
          /* Artwork Canvas Container with CardSpotlight 3D perspective */
          <CardSpotlight
            spotlightColor="rgba(31, 77, 58, 0.12)"
            enableTilt={true}
            className="relative aspect-square w-full rounded-2xl border border-[#EFEFEA] bg-[#FAFAF8] shadow-2xs flex items-center justify-center overflow-hidden p-6"
          >
            {isGenerating && (
              <BorderBeam size={220} duration={6} colorFrom="#1F4D3A" colorTo="#10B981" />
            )}

            {/* Subtle checkerboard pattern for transparent art - only when transparent background is on */}
            {Boolean(config.transparentBackground) && (
              <div
                className="absolute inset-0 opacity-[0.03] pointer-events-none"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, #000 25%, transparent 25%), linear-gradient(-45deg, #000 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #000 75%), linear-gradient(-45deg, transparent 75%, #000 75%)',
                  backgroundSize: '16px 16px',
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                }}
              />
            )}

            {isQrRendered ? (
              <div className="relative w-full h-full flex items-center justify-center">
                <img
                  src={result!.image_base64}
                  alt="Generated QR Logo Code Preview"
                  className={`max-w-full max-h-full object-contain transition-opacity duration-200 select-none ${
                    isGenerating ? 'opacity-40 filter blur-xs' : 'opacity-100'
                  }`}
                />

                {/* Real-time updating overlay: subtle spinner */}
                {isGenerating && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/40 backdrop-blur-2xs rounded-xl">
                    <Loader2 size={28} className="animate-spin text-[#1F4D3A] mb-1.5" />
                    <span className="text-xs font-bold text-[#16211B] bg-white/90 px-2.5 py-1 rounded-md shadow-xs">
                      Rendering...
                    </span>
                  </div>
                )}
              </div>
            ) : hasContent || isGenerating ? (
              <div className="flex flex-col items-center justify-center text-center p-6 space-y-2">
                <Loader2 size={32} className="animate-spin text-[#1F4D3A]" />
                <p className="text-xs font-semibold text-[#16211B]">
                  Generating high-precision QR code...
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-6 space-y-2">
                <Sparkles size={28} className="text-[#6B7468]" />
                <p className="text-xs font-semibold text-[#16211B]">
                  Configure settings to view preview
                </p>
              </div>
            )}
          </CardSpotlight>
        )}

        {/* Scannability Indicator - Shown ONLY when QR is rendered */}
        {isQrRendered && (
          <div className="text-center pt-1">
            <span className={`text-xs sm:text-sm font-medium ${scannabilityColorClass}`}>
              Scannability: {scannabilityStatus}
            </span>
          </div>
        )}

        {/* Error Callout if any */}
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-start gap-2">
            <XCircle size={15} className="shrink-0 mt-0.5" />
            <p className="leading-tight">{error}</p>
          </div>
        )}

        {/* Preview Footer Controls Row: [PNG ˅] [1000 px] [⬇ Download] */}
        <div className="pt-2 flex items-center justify-between gap-2.5">
          {/* Format Selector Dropdown Button */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsFormatDropdownOpen(!isFormatDropdownOpen)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-[#16211B] bg-white border border-[#E4E2D9] hover:bg-[#F5F4EF] hover:border-[#1F4D3A] transition-all cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A]"
              aria-label="Select download format"
              aria-expanded={isFormatDropdownOpen}
            >
              <span>{currentFormat.toUpperCase()}</span>
              <span className="text-[10px] text-[#6B7468] ml-0.5">˅</span>
            </button>

            {/* Dropdown Menu */}
            {isFormatDropdownOpen && (
              <div className="absolute left-0 bottom-full mb-2 w-48 bg-white border border-[#E4E2D9] rounded-2xl p-1.5 shadow-elevated z-50">
                <div className="text-[10px] font-bold text-[#6B7468] px-2.5 py-1 uppercase tracking-wider">
                  Select Format
                </div>
                {FORMATS.map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => {
                      onUpdateConfig({ downloadFormat: fmt.id });
                      setIsFormatDropdownOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex items-center justify-between transition-colors ${
                      currentFormat === fmt.id
                        ? 'bg-[#E6EFE8] text-[#1F4D3A] font-bold'
                        : 'text-[#16211B] hover:bg-[#F5F4EF]'
                    }`}
                  >
                    <span>{fmt.label}</span>
                    <span className="text-[10px] text-[#6B7468] font-normal">{fmt.desc.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Size Chip */}
          <div className="inline-flex items-center px-3 py-2 rounded-xl text-xs font-semibold text-[#16211B] bg-white border border-[#E4E2D9] shadow-xs">
            <span>{config.outputResolution || 1000} px</span>
          </div>

          {/* Primary Action Button (Download if generated, Generate if not) */}
          {!hasResult && onGenerate ? (
            <button
              type="button"
              disabled={isGenerating}
              onClick={onGenerate}
              className="flex-1 py-2 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs bg-[#1F4D3A] text-white hover:bg-[#16382B] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A]"
            >
              {isGenerating ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Rendering...</span>
                </>
              ) : (
                <>
                  <Sparkles size={14} />
                  <span>{result && isStale ? 'Update preview' : 'Generate QR code'}</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              disabled={!canDownload}
              onClick={() => onDownload(currentFormat)}
              className={`flex-1 py-2 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] ${
                !canDownload
                  ? 'bg-[#E4E2D9] text-[#6B7468] cursor-not-allowed shadow-none'
                  : 'bg-[#1F4D3A] text-white hover:bg-[#16382B] cursor-pointer'
              }`}
            >
              {isExporting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Exporting...</span>
                </>
              ) : isGenerating ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Rendering...</span>
                </>
              ) : (
                <>
                  <Download size={14} />
                  <span>Download</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* =========================================================================
          MOBILE COLLAPSIBLE PREVIEW BAR (lg:hidden)
         ========================================================================= */}
      <div className="lg:hidden border-t border-[#E4E2D9] bg-white rounded-b-2xl">
        {/* Collapsed Bar */}
        <div className="px-4 py-2.5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setIsMobileExpanded(!isMobileExpanded)}
            className="flex items-center gap-2.5 flex-1 text-left"
          >
            <div className="w-8 h-8 rounded-lg bg-[#F5F4EF] border border-[#E4E2D9] p-0.5 shrink-0 flex items-center justify-center overflow-hidden">
              {isQrRendered ? (
                <img src={result!.image_base64} alt="Thumb" className="w-full h-full object-contain" />
              ) : (
                <Sparkles size={14} className="text-[#1F4D3A]" />
              )}
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-[#16211B] block">QR preview</span>
              {isQrRendered && (
                <span className={`text-[10px] block truncate ${scannabilityColorClass}`}>
                  Scannability: {scannabilityStatus}
                </span>
              )}
            </div>
            {isMobileExpanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>

          {!hasResult && onGenerate ? (
            <button
              type="button"
              disabled={isGenerating}
              onClick={onGenerate}
              className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs bg-[#1F4D3A] text-white hover:bg-[#16382B]"
            >
              <Sparkles size={13} />
              <span>Generate</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!canDownload}
              onClick={() => onDownload(currentFormat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs ${
                !canDownload
                  ? 'bg-[#E4E2D9] text-[#6B7468] cursor-not-allowed'
                  : 'bg-[#1F4D3A] text-white hover:bg-[#16382B]'
              }`}
            >
              <Download size={13} />
              <span>.{currentFormat.toUpperCase()}</span>
            </button>
          )}
        </div>

        {/* Expanded Drawer on Mobile */}
        {isMobileExpanded && (
          <div className="p-4 border-t border-[#E4E2D9] bg-[#FAFAF8] space-y-3">
            <div className="relative aspect-square max-w-[280px] mx-auto bg-white border border-[#E4E2D9] rounded-2xl p-4 flex items-center justify-center overflow-hidden">
              {Boolean(config.transparentBackground) && (
                <div
                  className="absolute inset-0 opacity-[0.03] pointer-events-none"
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, #000 25%, transparent 25%), linear-gradient(-45deg, #000 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #000 75%), linear-gradient(-45deg, transparent 75%, #000 75%)',
                    backgroundSize: '16px 16px',
                    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  }}
                />
              )}
              {isQrRendered ? (
                <img src={result!.image_base64} alt="Preview" className="max-w-full max-h-full object-contain" />
              ) : hasContent || isGenerating ? (
                <span className="text-xs text-[#6B7468]">Generating...</span>
              ) : (
                <span className="text-xs text-[#6B7468]">Configure settings to view preview</span>
              )}
            </div>
            {isQrRendered && (
              <div className={`text-center text-xs font-medium ${scannabilityColorClass}`}>
                Scannability: {scannabilityStatus}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};
