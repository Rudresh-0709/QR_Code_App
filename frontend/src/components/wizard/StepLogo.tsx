import React, { useRef, useState } from 'react';
import {
  Upload,
  Image as ImageIcon,
  Trash2,
  RefreshCw,
  Sparkles,
  Info,
  CheckCircle2,
  AlertCircle,
  Scissors,
  Crop,
} from 'lucide-react';
import type { QRLogoConfig } from '../../types/qrLogo';
import { DEFAULT_CONFIG } from '../../hooks/useGenerateQRCodeLogo';

interface StepLogoProps {
  config: QRLogoConfig;
  logoFile: File | null;
  logoPreviewUrl: string | null;
  logoDimensions: { width: number; height: number } | null;
  onLogoFileSelect: (file: File | null) => void;
  onLoadSampleLogo: () => void;
  onUpdateConfig: (partial: Partial<QRLogoConfig>) => void;
  disabled?: boolean;
}

export const StepLogo: React.FC<StepLogoProps> = ({
  config,
  logoFile,
  logoPreviewUrl,
  logoDimensions,
  onLogoFileSelect,
  onLoadSampleLogo,
  onUpdateConfig,
  disabled,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const isSilhouette = config.studioMode === 'shape_silhouette';
  const isClassic = config.studioMode === 'classic_styled';
  const isCenter = config.studioMode === 'center_logo';

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('image/')) {
        onLogoFileSelect(file);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onLogoFileSelect(e.target.files[0]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Context Notice */}
      {isSilhouette && (
        <div
          className={`p-4 rounded-2xl border flex items-start gap-3 transition-colors ${
            !logoFile
              ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
              : 'bg-[#E6EFE8] border-[#1F4D3A]/20 text-[#1F4D3A]'
          }`}
        >
          {!logoFile ? (
            <AlertCircle size={18} className="shrink-0 mt-0.5 text-amber-600" />
          ) : (
            <CheckCircle2 size={18} className="shrink-0 mt-0.5 text-[#1F4D3A]" />
          )}
          <div className="text-xs space-y-1">
            <span className="font-bold block">
              {!logoFile ? 'Silhouette Image Required' : 'Silhouette Mask Ready'}
            </span>
            <p className="leading-relaxed">
              {!logoFile
                ? 'Logo Silhouette mode tiles QR modules into an artistic shape. Upload a high-contrast icon, symbol, or silhouette below to proceed.'
                : 'Your silhouette artwork is loaded. QR code modules will be arranged to reveal this shape.'}
            </p>
          </div>
        </div>
      )}

      {isClassic && (
        <div className="p-4 rounded-2xl border border-[#E4E2D9] bg-white shadow-card flex items-start gap-3">
          <Info size={18} className="shrink-0 mt-0.5 text-[#1F4D3A]" />
          <div className="text-xs space-y-1 text-[#16211B]">
            <span className="font-bold block">No Logo Required in Classic Styled Mode</span>
            <p className="text-[#6B7468] leading-relaxed">
              Classic Styled mode renders clean, high-precision QR modules with custom shapes and palettes without an embedded logo. You can click <strong>Next</strong> to proceed directly to Style settings, or switch to <strong>Center logo</strong> or <strong>Logo silhouette</strong> above if you wish to use artwork.
            </p>
          </div>
        </div>
      )}

      {isCenter && (
        <div className="p-4 rounded-2xl border border-[#E4E2D9] bg-white shadow-card flex items-start gap-3">
          <Info size={18} className="shrink-0 mt-0.5 text-[#1F4D3A]" />
          <div className="text-xs space-y-1 text-[#16211B]">
            <span className="font-bold block">Center Brand Logo (Optional)</span>
            <p className="text-[#6B7468] leading-relaxed">
              Upload your brand mark to display it in the center. Reed-Solomon error correction will automatically protect the code. If omitted, a clean center QR code will be generated.
            </p>
          </div>
        </div>
      )}

      {/* Artwork Upload & Dropzone Area */}
      {(!isClassic || logoFile) && (
        <div className="bg-white border border-[#E4E2D9] rounded-2xl p-4 sm:p-5 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-[#16211B] uppercase tracking-wider">
              {isSilhouette ? 'Silhouette Mask Image' : 'Brand Logo Artwork'}
            </label>
            <button
              type="button"
              disabled={disabled}
              onClick={onLoadSampleLogo}
              className="text-xs font-semibold text-[#1F4D3A] hover:underline inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1F4D3A] rounded px-1"
            >
              <Sparkles size={13} />
              <span>Try a sample logo</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleFileChange}
            className="hidden"
          />

          {!logoFile ? (
            /* Empty Dropzone */
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              tabIndex={0}
              role="button"
              aria-label="Upload logo artwork. Click or drop file here."
              className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] ${
                isDragOver
                  ? 'border-[#1F4D3A] bg-[#E6EFE8]'
                  : 'border-[#E4E2D9] bg-[#F5F4EF]/50 hover:bg-[#F5F4EF] hover:border-[#1F4D3A]'
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-white border border-[#E4E2D9] flex items-center justify-center mx-auto mb-3 text-[#1F4D3A] shadow-sm">
                <Upload size={20} />
              </div>
              <p className="text-sm font-semibold text-[#16211B]">
                Drag and drop your image here, or <span className="text-[#1F4D3A] underline">browse</span>
              </p>
              <p className="text-xs text-[#6B7468] mt-1">
                Supports PNG, JPEG, SVG, and WEBP formats
              </p>
            </div>
          ) : (
            /* Uploaded Preview State */
            <div className="p-4 bg-[#F5F4EF] border border-[#E4E2D9] rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <div className="w-16 h-16 rounded-xl bg-white border border-[#E4E2D9] p-1.5 flex items-center justify-center shrink-0 shadow-sm overflow-hidden">
                  {logoPreviewUrl ? (
                    <img
                      src={logoPreviewUrl}
                      alt="Logo preview"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <ImageIcon size={24} className="text-[#6B7468]" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#16211B] truncate">{logoFile.name}</p>
                  <p className="text-[11px] text-[#6B7468] mt-0.5">
                    {(logoFile.size / 1024).toFixed(1)} KB
                    {logoDimensions && ` · ${logoDimensions.width} × ${logoDimensions.height} px`}
                  </p>
                  <span className="inline-block mt-1 text-[10px] font-semibold text-[#1F4D3A] bg-[#E6EFE8] px-2 py-0.5 rounded-full">
                    Artwork loaded
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl border border-[#E4E2D9] bg-white text-xs font-semibold text-[#16211B] hover:bg-[#F5F4EF] inline-flex items-center gap-1.5 shadow-sm"
                >
                  <RefreshCw size={13} />
                  <span>Replace</span>
                </button>
                <button
                  type="button"
                  onClick={() => onLogoFileSelect(null)}
                  className="px-3 py-1.5 rounded-xl border border-rose-200 bg-white text-xs font-semibold text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1.5 shadow-sm"
                >
                  <Trash2 size={13} />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          )}

          {/* Preparation Controls (When artwork is present) */}
          {logoFile && (
            <div className="pt-3 border-t border-[#E4E2D9] space-y-3">
              <span className="text-xs font-bold text-[#16211B] block">Artwork Preparation Controls</span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Trim Padding Toggle */}
                <div className="flex items-center justify-between p-3 rounded-xl border border-[#E4E2D9] bg-white">
                  <div className="flex items-center gap-2">
                    <Scissors size={15} className="text-[#1F4D3A]" />
                    <div>
                      <span className="text-xs font-semibold text-[#16211B] block">Trim Transparent Padding</span>
                      <span className="text-[10px] text-[#6B7468]">Crop extra transparent borders</span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.edgeSmoothing ?? true}
                    onChange={(e) => onUpdateConfig({ edgeSmoothing: e.target.checked })}
                    className="rounded border-[#E4E2D9] text-[#1F4D3A] focus:ring-[#1F4D3A]"
                  />
                </div>

                {/* Aspect Ratio / Fit Mode */}
                <div className="flex items-center justify-between p-3 rounded-xl border border-[#E4E2D9] bg-white">
                  <div className="flex items-center gap-2">
                    <Crop size={15} className="text-[#1F4D3A]" />
                    <div>
                      <span className="text-xs font-semibold text-[#16211B] block">Aspect Fit Mode</span>
                      <span className="text-[10px] text-[#6B7468]">Contain within bounds</span>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#1F4D3A] bg-[#E6EFE8] px-2 py-0.5 rounded-md">
                    Contain
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Silhouette Fill / QR Layout Mode Selector (Artistic vs Balanced) */}
          {isSilhouette && (
            <div className="pt-3 border-t border-[#E4E2D9] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#16211B] block">
                  Silhouette Fill Style
                </span>
                <span className="text-[11px] font-semibold text-[#1F4D3A] bg-[#E6EFE8] px-2 py-0.5 rounded-full">
                  {config.generationMode === 'artistic' ? 'Tile-Based Only' : 'Center Functional QR'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Pure Tile-Based Artistic Mode */}
                <button
                  type="button"
                  disabled={disabled}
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
                    Pure seamless repeating micro-QR tiles across the silhouette. No huge QR code in the middle.
                  </p>
                </button>

                {/* Balanced Mode with Center QR */}
                <button
                  type="button"
                  disabled={disabled}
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
                      Adaptive Scan
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B7468] leading-relaxed">
                    Embeds an isolated functional QR code inside the central chamber for maximum camera decodability.
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* Center Logo Visual Style (Brand Center Badge vs Artistic Micro-Dots) */}
          {isCenter && (
            <div className="pt-3 border-t border-[#E4E2D9] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#16211B] block">
                  Center Logo Treatment
                </span>
                <span className="text-[11px] font-semibold text-[#1F4D3A] bg-[#E6EFE8] px-2 py-0.5 rounded-full">
                  {config.centerLogoConfig?.centerStyle === 'watermark_dots' ? 'Artistic Micro-Dots' : 'Brand Center Badge'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Brand Center Badge */}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    const baseCenter = config.centerLogoConfig || DEFAULT_CONFIG.centerLogoConfig!;
                    onUpdateConfig({
                      centerLogoConfig: {
                        ...baseCenter,
                        centerStyle: 'badge',
                        logoShape: baseCenter.logoShape || 'circle',
                        logoSizeRatio: baseCenter.logoSizeRatio || 0.22,
                        logoPaddingModules: baseCenter.logoPaddingModules ?? 1.2,
                        clipArtwork: true,
                      },
                    });
                  }}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    config.centerLogoConfig?.centerStyle !== 'watermark_dots'
                      ? 'bg-[#E6EFE8] border-[#1F4D3A] text-[#1F4D3A] ring-1 ring-[#1F4D3A] shadow-2xs font-semibold'
                      : 'bg-white border-[#E4E2D9] hover:border-[#1F4D3A]/40 text-[#16211B] hover:bg-[#FAFAF8]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold">Brand Center Badge</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold bg-white border border-current">
                      Halo Badge
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B7468] leading-relaxed">
                    Centered brand logo enclosed with a clean protective halo and coordinated finder eyes.
                  </p>
                </button>

                {/* Artistic Micro-Dots */}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    const baseCenter = config.centerLogoConfig || DEFAULT_CONFIG.centerLogoConfig!;
                    onUpdateConfig({
                      centerLogoConfig: {
                        ...baseCenter,
                        centerStyle: 'watermark_dots',
                        logoShape: 'raw',
                        moduleScale: 0.88,
                        logoSizeRatio: 0.50,
                        logoPaddingModules: baseCenter.logoPaddingModules ?? 0.5,
                        clipArtwork: false,
                      },
                      bodyStyle: 'dots',
                      eyeFrameStyle: 'circle',
                      eyeBallStyle: 'circle',
                    });
                  }}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    config.centerLogoConfig?.centerStyle === 'watermark_dots'
                      ? 'bg-[#E6EFE8] border-[#1F4D3A] text-[#1F4D3A] ring-1 ring-[#1F4D3A] shadow-2xs font-semibold'
                      : 'bg-white border-[#E4E2D9] hover:border-[#1F4D3A]/40 text-[#16211B] hover:bg-[#FAFAF8]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold">Artistic Micro-Dots</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold bg-white border border-current">
                      Integrated
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B7468] leading-relaxed">
                    High-density dot matrix mesh where modules integrate across logo negative space.
                  </p>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quick Mode Switcher Links */}
      <div className="flex items-center justify-between px-1 text-xs text-[#6B7468]">
        {isSilhouette ? (
          <p>
            Want a single center logo with a halo badge instead?{' '}
            <button
              type="button"
              onClick={() => onUpdateConfig({ studioMode: 'center_logo' })}
              className="font-bold text-[#1F4D3A] hover:underline cursor-pointer"
            >
              Switch to Center Logo mode →
            </button>
          </p>
        ) : isCenter ? (
          <p>
            Want the QR code to fill your logo's shape as repeating tiles?{' '}
            <button
              type="button"
              onClick={() =>
                onUpdateConfig({
                  studioMode: 'shape_silhouette',
                  generationMode: 'artistic',
                  autoFunctionalRegion: false,
                })
              }
              className="font-bold text-[#1F4D3A] hover:underline cursor-pointer"
            >
              Switch to Logo Silhouette mode (Artistic) →
            </button>
          </p>
        ) : null}
      </div>
    </div>
  );
};
