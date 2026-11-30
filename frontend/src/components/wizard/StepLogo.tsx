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
  Wand2,
  Crosshair,
  Eye,
  Check,
} from 'lucide-react';
import type { QRLogoConfig, MaskPreviewResponse } from '../../types/qrLogo';
import { DEFAULT_CONFIG } from '../../hooks/useGenerateQRCodeLogo';
import { ImageCompareSlider } from '../common/ImageCompareSlider';

interface StepLogoProps {
  config: QRLogoConfig;
  logoFile: File | null;
  logoPreviewUrl: string | null;
  logoDimensions: { width: number; height: number } | null;
  maskPreview?: MaskPreviewResponse | null;
  isExtractingMask?: boolean;
  maskExtractError?: string | null;
  onLogoFileSelect: (file: File | null) => void;
  onLoadSampleLogo: () => void;
  onUpdateConfig: (partial: Partial<QRLogoConfig>) => void;
  onPreviewMask?: () => void;
  onClearMaskPreview?: () => void;
  disabled?: boolean;
}

export const StepLogo: React.FC<StepLogoProps> = ({
  config,
  logoFile,
  logoPreviewUrl,
  logoDimensions,
  maskPreview,
  isExtractingMask,
  maskExtractError,
  onLogoFileSelect,
  onLoadSampleLogo,
  onUpdateConfig,
  onPreviewMask,
  onClearMaskPreview,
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

  // Alignment presets for Fitted Single QR
  const applyAlignmentPreset = (x: number, y: number) => {
    onUpdateConfig({
      fitPositionX: x,
      fitPositionY: y,
    });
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
                ? 'Logo Silhouette mode fills an artistic shape with QR modules. Upload a high-contrast icon, symbol, or silhouette below to proceed.'
                : 'Your silhouette artwork is loaded. QR code modules and artificial pixels will be arranged to form this shape.'}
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
              className="text-xs font-semibold text-[#1F4D3A] hover:underline inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1F4D3A] rounded px-1 cursor-pointer"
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
                  className="px-3 py-1.5 rounded-xl border border-[#E4E2D9] bg-white text-xs font-semibold text-[#16211B] hover:bg-[#F5F4EF] inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <RefreshCw size={13} />
                  <span>Replace</span>
                </button>
                <button
                  type="button"
                  onClick={() => onLogoFileSelect(null)}
                  className="px-3 py-1.5 rounded-xl border border-rose-200 bg-white text-xs font-semibold text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          )}

          {/* Background Removal Middleware Panel */}
          {logoFile && (
            <div className="pt-4 border-t border-[#E4E2D9] space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wand2 size={16} className="text-[#1F4D3A]" />
                  <div>
                    <span className="text-xs font-bold text-[#16211B] block">
                      Background Removal Middleware
                    </span>
                    <span className="text-[10px] text-[#6B7468]">
                      Isolate shapes from logos with solid or white backgrounds
                    </span>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.autoRemoveBackground ?? false}
                    onChange={(e) => onUpdateConfig({ autoRemoveBackground: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-[#E4E2D9] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-[#E4E2D9] after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#1F4D3A]"></div>
                </label>
              </div>

              {config.autoRemoveBackground && (
                <div className="p-3.5 bg-[#F5F4EF]/70 border border-[#E4E2D9] rounded-xl space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Background Target Color */}
                    <div>
                      <label className="text-[11px] font-semibold text-[#16211B] block mb-1">
                        Target Background Color
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={config.removeBackgroundColor || '#FFFFFF'}
                          onChange={(e) => onUpdateConfig({ removeBackgroundColor: e.target.value })}
                          className="w-8 h-8 rounded-lg border border-[#E4E2D9] p-0.5 cursor-pointer bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => onUpdateConfig({ removeBackgroundColor: '#FFFFFF' })}
                          className={`px-2 py-1 text-[11px] font-medium rounded-lg border cursor-pointer ${
                            config.removeBackgroundColor === '#FFFFFF'
                              ? 'bg-[#1F4D3A] text-white border-[#1F4D3A]'
                              : 'bg-white border-[#E4E2D9] text-[#16211B] hover:bg-[#F5F4EF]'
                          }`}
                        >
                          White
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateConfig({ removeBackgroundColor: '#000000' })}
                          className={`px-2 py-1 text-[11px] font-medium rounded-lg border cursor-pointer ${
                            config.removeBackgroundColor === '#000000'
                              ? 'bg-[#1F4D3A] text-white border-[#1F4D3A]'
                              : 'bg-white border-[#E4E2D9] text-[#16211B] hover:bg-[#F5F4EF]'
                          }`}
                        >
                          Black
                        </button>
                      </div>
                    </div>

                    {/* Color Distance Tolerance Slider */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-[#16211B]">
                          Color Tolerance: {config.backgroundColorTolerance ?? 24}
                        </label>
                        <span className="text-[10px] text-[#6B7468]">Delta distance</span>
                      </div>
                      <input
                        type="range"
                        min="5"
                        max="80"
                        step="1"
                        value={config.backgroundColorTolerance ?? 24}
                        onChange={(e) => onUpdateConfig({ backgroundColorTolerance: parseInt(e.target.value, 10) })}
                        className="w-full accent-[#1F4D3A]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E4E2D9]/70">
                    <label className="flex items-center gap-2 text-xs text-[#16211B] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.invertSilhouette ?? false}
                        onChange={(e) => onUpdateConfig({ invertSilhouette: e.target.checked })}
                        className="rounded border-[#E4E2D9] text-[#1F4D3A] focus:ring-[#1F4D3A]"
                      />
                      <span className="text-[11px] font-medium">Invert Silhouette Mask</span>
                    </label>

                    {onPreviewMask && (
                      <button
                        type="button"
                        disabled={isExtractingMask}
                        onClick={onPreviewMask}
                        className="px-3 py-1 bg-white hover:bg-[#E6EFE8] text-[#1F4D3A] border border-[#1F4D3A]/30 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
                      >
                        {isExtractingMask ? (
                          <>
                            <RefreshCw size={12} className="animate-spin" />
                            <span>Extracting...</span>
                          </>
                        ) : (
                          <>
                            <Eye size={12} />
                            <span>Preview Mask Cutout</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Mask Preview Output: Interactive Before/After Split Comparison Slider */}
                  {maskPreview && (
                    <div className="mt-3 p-3.5 bg-white border border-[#E4E2D9] rounded-2xl shadow-xs space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#1F4D3A] animate-pulse" />
                          <span className="text-xs font-bold text-[#16211B]">
                            Interactive Cutout Comparison
                          </span>
                        </div>
                        {onClearMaskPreview && (
                          <button
                            type="button"
                            onClick={onClearMaskPreview}
                            className="text-xs text-[#6B7468] hover:text-rose-600 underline cursor-pointer"
                          >
                            Dismiss
                          </button>
                        )}
                      </div>

                      {logoPreviewUrl ? (
                        <ImageCompareSlider
                          originalImage={logoPreviewUrl}
                          processedImage={maskPreview.cleaned_image_base64}
                          originalLabel="Original Logo"
                          processedLabel="Silhouette Mask"
                          className="h-52 sm:h-60"
                        />
                      ) : (
                        <div
                          className="w-full h-44 rounded-xl border border-[#E4E2D9] p-2 flex items-center justify-center"
                          style={{
                            backgroundImage:
                              'linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)',
                            backgroundSize: '10px 10px',
                            backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0px',
                          }}
                        >
                          <img
                            src={maskPreview.cleaned_image_base64}
                            alt="Cleaned silhouette mask"
                            className="h-full object-contain"
                          />
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E4E2D9]/70 text-xs text-[#6B7468]">
                        <span className="flex items-center gap-1 text-[#1F4D3A] font-semibold">
                          <Check size={13} /> Silhouette Coverage: <strong>{maskPreview.coverage_percent}%</strong>
                        </span>
                        <span>Auto-detected: <code className="bg-[#F5F4EF] px-1.5 py-0.5 rounded font-mono text-[11px] text-[#16211B]">{maskPreview.detected_bg_color}</code></span>
                      </div>
                    </div>
                  )}

                  {maskExtractError && (
                    <div className="p-2 text-xs text-rose-600 bg-rose-50 rounded-lg border border-rose-200">
                      {maskExtractError}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Silhouette Fill / QR Layout Mode Selector (Artistic vs Balanced vs Fitted Single QR) */}
          {isSilhouette && (
            <div className="pt-4 border-t border-[#E4E2D9] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#16211B] block">
                  Silhouette Fill & Fitting Strategy
                </span>
                <span className="text-[11px] font-semibold text-[#1F4D3A] bg-[#E6EFE8] px-2 py-0.5 rounded-full">
                  {config.mode === 'fitted_single_qr'
                    ? 'Fitted Single QR + Artificial Pixels'
                    : config.generationMode === 'artistic'
                    ? 'Tile-Based Mosaic Only'
                    : 'Balanced Central QR'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* 1. Fitted Single QR + Artificial Pixels */}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onUpdateConfig({
                      mode: 'fitted_single_qr',
                      generationMode: 'balanced',
                      autoFunctionalRegion: false,
                    })
                  }
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    config.mode === 'fitted_single_qr'
                      ? 'bg-[#E6EFE8] border-[#1F4D3A] text-[#1F4D3A] ring-1 ring-[#1F4D3A] shadow-2xs font-semibold'
                      : 'bg-white border-[#E4E2D9] hover:border-[#1F4D3A]/40 text-[#16211B] hover:bg-[#FAFAF8]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold">Fitted Single QR</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold bg-white border border-current">
                      Custom Fit
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B7468] leading-relaxed">
                    Single scannable QR fitted inside the logo, with artificial modules filling the silhouette.
                  </p>
                </button>

                {/* 2. Pure Tile-Based Artistic Mode */}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onUpdateConfig({
                      mode: 'seamless_tiled_fill',
                      generationMode: 'artistic',
                      autoFunctionalRegion: false,
                      scanOptimizationEnabled: false,
                    })
                  }
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    config.mode !== 'fitted_single_qr' && config.generationMode === 'artistic'
                      ? 'bg-[#E6EFE8] border-[#1F4D3A] text-[#1F4D3A] ring-1 ring-[#1F4D3A] shadow-2xs font-semibold'
                      : 'bg-white border-[#E4E2D9] hover:border-[#1F4D3A]/40 text-[#16211B] hover:bg-[#FAFAF8]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold">Repeating Mosaic</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold bg-white border border-current">
                      Micro Tiles
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B7468] leading-relaxed">
                    Repeating pattern of smaller QR tiles seamlessly tessellated across the silhouette.
                  </p>
                </button>

                {/* 3. Balanced Mode with Center QR */}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onUpdateConfig({
                      mode: 'seamless_tiled_fill',
                      generationMode: 'balanced',
                      autoFunctionalRegion: true,
                      scanOptimizationEnabled: true,
                    })
                  }
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    config.mode !== 'fitted_single_qr' && config.generationMode !== 'artistic'
                      ? 'bg-[#E6EFE8] border-[#1F4D3A] text-[#1F4D3A] ring-1 ring-[#1F4D3A] shadow-2xs font-semibold'
                      : 'bg-white border-[#E4E2D9] hover:border-[#1F4D3A]/40 text-[#16211B] hover:bg-[#FAFAF8]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold">Balanced Chamber</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold bg-white border border-current">
                      Auto Chamber
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B7468] leading-relaxed">
                    Embeds an isolated functional QR code inside the central chamber with surrounding mosaic.
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* Fitted Single QR Custom Controls Card */}
          {isSilhouette && config.mode === 'fitted_single_qr' && (
            <div className="p-4 bg-[#F5F4EF] border border-[#E4E2D9] rounded-2xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Crosshair size={16} className="text-[#1F4D3A]" />
                  <div>
                    <span className="text-xs font-bold text-[#16211B] block">
                      Fitted QR Placement & Filler Controls
                    </span>
                    <span className="text-[10px] text-[#6B7468]">
                      Align the single QR code and adjust artificial module density
                    </span>
                  </div>
                </div>

                {/* Quick alignment buttons */}
                <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#E4E2D9]">
                  <button
                    type="button"
                    title="Top Left"
                    onClick={() => applyAlignmentPreset(0.3, 0.3)}
                    className="w-6 h-6 rounded text-[10px] font-bold text-[#16211B] hover:bg-[#E6EFE8] flex items-center justify-center cursor-pointer"
                  >
                    TL
                  </button>
                  <button
                    type="button"
                    title="Center"
                    onClick={() => applyAlignmentPreset(0.5, 0.5)}
                    className="w-6 h-6 rounded text-[10px] font-bold text-[#1F4D3A] bg-[#E6EFE8] flex items-center justify-center cursor-pointer"
                  >
                    C
                  </button>
                  <button
                    type="button"
                    title="Bottom Right"
                    onClick={() => applyAlignmentPreset(0.7, 0.7)}
                    className="w-6 h-6 rounded text-[10px] font-bold text-[#16211B] hover:bg-[#E6EFE8] flex items-center justify-center cursor-pointer"
                  >
                    BR
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Horizontal Position X */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-[#16211B]">
                      Position X: {Math.round((config.fitPositionX ?? 0.5) * 100)}%
                    </label>
                    <span className="text-[10px] text-[#6B7468]">Horizontal</span>
                  </div>
                  <input
                    type="range"
                    min="0.10"
                    max="0.90"
                    step="0.02"
                    value={config.fitPositionX ?? 0.5}
                    onChange={(e) => onUpdateConfig({ fitPositionX: parseFloat(e.target.value) })}
                    className="w-full accent-[#1F4D3A]"
                  />
                </div>

                {/* Vertical Position Y */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-[#16211B]">
                      Position Y: {Math.round((config.fitPositionY ?? 0.5) * 100)}%
                    </label>
                    <span className="text-[10px] text-[#6B7468]">Vertical</span>
                  </div>
                  <input
                    type="range"
                    min="0.10"
                    max="0.90"
                    step="0.02"
                    value={config.fitPositionY ?? 0.5}
                    onChange={(e) => onUpdateConfig({ fitPositionY: parseFloat(e.target.value) })}
                    className="w-full accent-[#1F4D3A]"
                  />
                </div>

                {/* QR Scale relative to silhouette */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-[#16211B]">
                      QR Code Scale: {Math.round((config.fitScale ?? 0.6) * 100)}%
                    </label>
                    <span className="text-[10px] text-[#6B7468]">Enlarge to minimize inner gap</span>
                  </div>
                  <input
                    type="range"
                    min="0.25"
                    max="0.90"
                    step="0.05"
                    value={config.fitScale ?? 0.6}
                    onChange={(e) => onUpdateConfig({ fitScale: parseFloat(e.target.value) })}
                    className="w-full accent-[#1F4D3A]"
                  />
                </div>

                {/* Quiet Zone Gap Clearance */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-[#16211B]">
                      QR-to-Logo Gap: {config.fitQuietZone ?? 4} mod
                    </label>
                    <span className="text-[10px] font-medium text-[#1F4D3A]">
                      {(config.fitQuietZone ?? 4) === 0
                        ? 'Seamless (0 gap)'
                        : (config.fitQuietZone ?? 4) === 1
                        ? 'Ultra-Tight (1 mod)'
                        : (config.fitQuietZone ?? 4) === 2
                        ? 'Compact (2 mod)'
                        : 'Standard (4 mod)'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="6"
                    step="1"
                    value={config.fitQuietZone ?? 4}
                    onChange={(e) => onUpdateConfig({ fitQuietZone: parseInt(e.target.value, 10) })}
                    className="w-full accent-[#1F4D3A]"
                  />
                  {/* Quick Gap Clearance Pills */}
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ fitQuietZone: 0 })}
                      className={`px-2 py-0.5 text-[10px] font-medium rounded-md border cursor-pointer transition-colors ${
                        (config.fitQuietZone ?? 4) === 0
                          ? 'bg-[#1F4D3A] text-white border-[#1F4D3A]'
                          : 'bg-white border-[#E4E2D9] text-[#16211B] hover:bg-[#F5F4EF]'
                      }`}
                    >
                      Seamless (0)
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ fitQuietZone: 1 })}
                      className={`px-2 py-0.5 text-[10px] font-medium rounded-md border cursor-pointer transition-colors ${
                        (config.fitQuietZone ?? 4) === 1
                          ? 'bg-[#1F4D3A] text-white border-[#1F4D3A]'
                          : 'bg-white border-[#E4E2D9] text-[#16211B] hover:bg-[#F5F4EF]'
                      }`}
                    >
                      Ultra-Tight (1)
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ fitQuietZone: 2 })}
                      className={`px-2 py-0.5 text-[10px] font-medium rounded-md border cursor-pointer transition-colors ${
                        (config.fitQuietZone ?? 4) === 2
                          ? 'bg-[#1F4D3A] text-white border-[#1F4D3A]'
                          : 'bg-white border-[#E4E2D9] text-[#16211B] hover:bg-[#F5F4EF]'
                      }`}
                    >
                      Compact (2)
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ fitQuietZone: 4 })}
                      className={`px-2 py-0.5 text-[10px] font-medium rounded-md border cursor-pointer transition-colors ${
                        (config.fitQuietZone ?? 4) === 4
                          ? 'bg-[#1F4D3A] text-white border-[#1F4D3A]'
                          : 'bg-white border-[#E4E2D9] text-[#16211B] hover:bg-[#F5F4EF]'
                      }`}
                    >
                      Standard (4)
                    </button>
                  </div>
                </div>

                {/* Artificial Filler Density */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-[#16211B]">
                      Filler Density: {Math.round((config.fillerDensity ?? 0.45) * 100)}%
                    </label>
                    <span className="text-[10px] text-[#6B7468]">Silhouette pixels</span>
                  </div>
                  <input
                    type="range"
                    min="0.10"
                    max="0.90"
                    step="0.05"
                    value={config.fillerDensity ?? 0.45}
                    onChange={(e) => onUpdateConfig({ fillerDensity: parseFloat(e.target.value) })}
                    className="w-full accent-[#1F4D3A]"
                  />
                </div>

                {/* Artificial Filler Opacity */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-[#16211B]">
                      Filler Opacity: {Math.round((config.fillerOpacity ?? 0.85) * 100)}%
                    </label>
                    <span className="text-[10px] text-[#6B7468]">Visual blend</span>
                  </div>
                  <input
                    type="range"
                    min="0.30"
                    max="1.00"
                    step="0.05"
                    value={config.fillerOpacity ?? 0.85}
                    onChange={(e) => onUpdateConfig({ fillerOpacity: parseFloat(e.target.value) })}
                    className="w-full accent-[#1F4D3A]"
                  />
                </div>

                {/* Canvas Margin & Border Trimming */}
                <div className="sm:col-span-2 pt-2 border-t border-[#E4E2D9]/70 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-[#16211B] block">
                      Canvas Margin & Border
                    </span>
                    <span className="text-[10px] text-[#6B7468]">
                      Auto-crop excess outer canvas space to hug logo silhouette edges
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ tightBorder: false })}
                      className={`px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer transition-all ${
                        !config.tightBorder
                          ? 'bg-[#1F4D3A] text-white border-[#1F4D3A] font-semibold shadow-2xs'
                          : 'bg-white text-[#16211B] border-[#E4E2D9] hover:bg-[#F5F4EF]'
                      }`}
                    >
                      Square Standard
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ tightBorder: true })}
                      className={`px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer transition-all ${
                        config.tightBorder
                          ? 'bg-[#1F4D3A] text-white border-[#1F4D3A] font-semibold shadow-2xs'
                          : 'bg-white text-[#16211B] border-[#E4E2D9] hover:bg-[#F5F4EF]'
                      }`}
                    >
                      Compact Minimal Border
                    </button>
                  </div>
                </div>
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
            Want the QR code to fill your logo's shape as repeating tiles or fitted QR?{' '}
            <button
              type="button"
              onClick={() =>
                onUpdateConfig({
                  studioMode: 'shape_silhouette',
                  mode: 'fitted_single_qr',
                  generationMode: 'balanced',
                  autoFunctionalRegion: false,
                })
              }
              className="font-bold text-[#1F4D3A] hover:underline cursor-pointer"
            >
              Switch to Logo Silhouette mode (Fitted QR) →
            </button>
          </p>
        ) : null}
      </div>
    </div>
  );
};
