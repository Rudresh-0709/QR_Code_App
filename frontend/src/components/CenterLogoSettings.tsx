import React from 'react';
import { CenterLogoConfig, CenterStylePreset, LogoShape, BodyShapeStyle, EyeFrameStyle, EyeBallStyle } from '../types/qrLogo';
import { Target, Circle, Square, Sparkles, Upload, X, Crop, Scissors } from 'lucide-react';

interface CenterLogoSettingsProps {
  config: CenterLogoConfig;
  onChange: (partial: Partial<CenterLogoConfig>) => void;
  onPresetChange?: (presetId: CenterStylePreset, updates: {
    centerLogoConfig: Partial<CenterLogoConfig>;
    bodyStyle?: BodyShapeStyle;
    eyeFrameStyle?: EyeFrameStyle;
    eyeBallStyle?: EyeBallStyle;
  }) => void;
  logoFile: File | null;
  logoPreviewUrl: string | null;
  onLogoFileSelect: (file: File | null) => void;
  onLoadSampleLogo?: () => void;
  disabled?: boolean;
}

export const CenterLogoSettings: React.FC<CenterLogoSettingsProps> = ({
  config,
  onChange,
  onPresetChange,
  logoFile,
  logoPreviewUrl,
  onLogoFileSelect,
  onLoadSampleLogo,
  disabled,
}) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const presets: Array<{
    id: CenterStylePreset;
    title: string;
    subtitle: string;
    description: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'badge',
      title: 'Brand Center Badge',
      subtitle: 'Centered Badge',
      description: 'Centered brand badge with clean circular halo, aspect-preserved logo, and coordinated finder eyes',
      icon: <Target size={18} aria-hidden="true" className="text-[#18181b]" />,
    },
    {
      id: 'watermark_dots',
      title: 'Artistic Micro-Dots',
      subtitle: 'Integrated Dot Matrix',
      description: 'High-density dot matrix grid with integrated logo colors and dot-matrix finder eyes',
      icon: <Sparkles size={18} aria-hidden="true" className="text-[#18181b]" />,
    },
  ];

  const shapes: Array<{ id: LogoShape; label: string; icon: React.ReactNode }> = [
    { id: 'circle', label: 'Circle', icon: <Circle size={14} /> },
    { id: 'rounded_rect', label: 'Rounded', icon: <div className="w-3.5 h-3.5 rounded-sm border-2 border-current" /> },
    { id: 'square', label: 'Square', icon: <Square size={14} /> },
    { id: 'raw', label: 'Original Shape', icon: <Crop size={14} /> },
  ];

  const isBadge = config.centerStyle === 'badge';

  const handleSelectPreset = (presetId: CenterStylePreset) => {
    if (presetId === 'badge') {
      const centerConfig: Partial<CenterLogoConfig> = {
        centerStyle: 'badge',
        logoShape: 'circle',
        moduleScale: 0.85,
        logoSizeRatio: 0.22,
        logoPaddingModules: 1.2,
        trimPadding: true,
        fitMode: 'contain',
        clipArtwork: true,
      };
      if (onPresetChange) {
        onPresetChange('badge', {
          centerLogoConfig: centerConfig,
          bodyStyle: 'dots',
          eyeFrameStyle: 'rounded',
          eyeBallStyle: 'rounded',
        });
      } else {
        onChange(centerConfig);
      }
    } else {
      const centerConfig: Partial<CenterLogoConfig> = {
        centerStyle: 'watermark_dots',
        logoShape: 'raw',
        moduleScale: 0.88,
        logoSizeRatio: 0.50,
        logoPaddingModules: 0.5,
        trimPadding: true,
        fitMode: 'contain',
        clipArtwork: false,
        qrVersion: config.qrVersion || 10,
      };
      if (onPresetChange) {
        onPresetChange('watermark_dots', {
          centerLogoConfig: centerConfig,
          bodyStyle: 'dots',
          eyeFrameStyle: 'circle',
          eyeBallStyle: 'circle',
        });
      } else {
        onChange(centerConfig);
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Style Preset Choice (Starbucks vs Google) */}
      <div>
        <label className="block text-xs font-black text-[#18181b] mb-2 uppercase tracking-wider">
          Visual Treatment Style
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {presets.map((p) => {
            const isSelected = config.centerStyle === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={disabled}
                onClick={() => handleSelectPreset(p.id)}
                className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                  isSelected
                    ? 'bg-[#fed766] border-[#18181b] shadow-[2px_2px_0px_#18181b] text-[#18181b]'
                    : 'bg-white border-slate-200 hover:border-[#18181b] hover:bg-[#faf8f2] text-slate-800'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    {p.icon}
                    <span className="text-xs sm:text-sm font-extrabold text-[#18181b]">{p.title}</span>
                  </div>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-[#18181b] bg-white text-[#18181b]">
                    {p.subtitle}
                  </span>
                </div>
                <p className="text-[11px] text-slate-700 leading-snug font-medium">{p.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Logo Upload Section */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold text-slate-900">
            Your logo
          </label>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-slate-300 text-slate-500 bg-slate-50">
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
                <p className="text-[11px] text-emerald-700 font-medium">Ready for centered composition</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg transition-colors border border-slate-200"
              >
                Change
              </button>
              <button
                type="button"
                onClick={() => onLogoFileSelect(null)}
                className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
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
              className="border-2 border-dashed border-slate-300 hover:border-[#18181b] rounded-2xl p-6 text-center cursor-pointer bg-white hover:bg-slate-50/50 transition-all flex flex-col items-center justify-center gap-1.5"
            >
              <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-700 mb-1">
                <Upload size={20} />
              </div>
              <p className="text-xs sm:text-sm font-semibold text-slate-900">
                Drop your logo here, or <span className="underline font-bold text-slate-900">browse files</span>.
              </p>
              <p className="text-[11px] text-slate-500">
                Use a clear image for the best result.
              </p>
            </div>

            {onLoadSampleLogo && (
              <div className="mt-2.5">
                <button
                  type="button"
                  onClick={onLoadSampleLogo}
                  disabled={disabled}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-300 hover:border-[#18181b] bg-white text-xs font-semibold text-slate-800 transition-colors shadow-2xs"
                >
                  <span className="w-5 h-5 rounded-md bg-emerald-50 border border-emerald-200 flex items-center justify-center text-xs">
                    🍃
                  </span>
                  <span>Try a sample</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Logo Positioning & Framing Options */}
      <div className="p-4 bg-white rounded-2xl border-2 border-[#18181b] shadow-[2px_2px_0px_#18181b] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black text-[#18181b] flex items-center gap-1.5">
            <Scissors size={14} aria-hidden="true" className="text-slate-700" />
            Logo Preparation & Fit
          </span>
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={config.trimPadding ?? true}
              onChange={(e) => onChange({ trimPadding: e.target.checked })}
              className="rounded accent-[#18181b] text-[#18181b] focus:ring-[#fed766]"
            />
            <span>Trim Transparent Padding</span>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Aspect Fit Mode
            </label>
            <select
              value={config.fitMode || 'contain'}
              onChange={(e) => onChange({ fitMode: e.target.value as 'contain' | 'crop' })}
              className="select-input py-1.5 px-2 text-xs"
            >
              <option value="contain">Contain (Preserve Entire Logo)</option>
              <option value="crop">Crop (Fill Shape)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Artwork Clipping
            </label>
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.clipArtwork ?? (config.logoShape !== 'raw')}
                onChange={(e) => onChange({ clipArtwork: e.target.checked })}
                className="rounded accent-[#18181b] text-[#18181b] focus:ring-[#fed766]"
              />
              <span>Clip Artwork to Shape</span>
            </label>
          </div>
        </div>
      </div>

      {/* 3. Shape & Size Controls */}
      {isBadge ? (
        /* Brand Center Badge Controls */
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-900 mb-1.5">
                Badge Shape
              </label>
              <div className="grid grid-cols-2 gap-1 bg-white p-1 rounded-xl border-2 border-[#18181b] shadow-2xs">
                {shapes.map((s) => {
                  const active = (config.logoShape || 'circle') === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onChange({ logoShape: s.id, clipArtwork: s.id !== 'raw' })}
                      className={`flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-xs font-bold transition-all ${
                        active
                          ? 'bg-[#deb026] text-[#18181b] border border-[#18181b] shadow-xs'
                          : 'text-slate-700 hover:text-[#18181b] hover:bg-[#faf8f2]'
                      }`}
                    >
                      {s.icon}
                      <span className="text-[11px] truncate">{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-bold text-slate-800">
                  Logo Size Ratio
                </label>
                <span className="text-xs font-mono font-bold text-[#18181b]">
                  {Math.round((config.logoSizeRatio || 0.22) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.15"
                max="0.32"
                step="0.01"
                value={config.logoSizeRatio || 0.22}
                onChange={(e) => onChange({ logoSizeRatio: parseFloat(e.target.value) })}
                className="slider-input w-full"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                <span>15% (Small)</span>
                <span>22% (Recommended)</span>
                <span>32% (Max)</span>
              </div>
            </div>
          </div>

          {/* Halo Quiet Zone Margin & Optional Border */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-bold text-slate-800">
                  White Halo Ring
                </label>
                <span className="text-xs font-mono font-bold text-[#18181b]">
                  {config.logoPaddingModules ?? 1.2} mod
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2.5"
                step="0.5"
                value={config.logoPaddingModules ?? 1.2}
                onChange={(e) => onChange({ logoPaddingModules: parseFloat(e.target.value) })}
                className="slider-input w-full"
              />
              <p className="text-[10px] text-slate-600 mt-0.5">
                Snug clearance ring around badge geometry (no square void)
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Badge Border Outline
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.logoBorderColor || '#FFFFFF'}
                  onChange={(e) => onChange({ logoBorderColor: e.target.value, logoBorderWidthPx: config.logoBorderWidthPx || 2 })}
                  className="w-8 h-8 rounded-lg border-2 border-[#18181b] cursor-pointer bg-white p-0.5 shadow-2xs"
                />
                <input
                  type="number"
                  min="0"
                  max="12"
                  step="1"
                  placeholder="Width px"
                  value={config.logoBorderWidthPx ?? 0}
                  onChange={(e) => onChange({ logoBorderWidthPx: parseInt(e.target.value) || 0 })}
                  className="w-16 px-2 py-1.5 bg-white border-2 border-[#18181b] rounded-lg text-xs font-mono font-bold text-[#18181b] text-center"
                />
                <span className="text-xs font-bold text-slate-700">px width</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Artistic Micro-Dots Controls */
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-bold text-slate-800">
                  Dot Diameter
                </label>
                <span className="text-xs font-mono font-bold text-[#18181b]">
                  {Math.round((config.moduleScale || 0.88) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.40"
                max="0.95"
                step="0.02"
                value={config.moduleScale || 0.88}
                onChange={(e) => onChange({ moduleScale: parseFloat(e.target.value) })}
                className="slider-input w-full"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                <span>0.40 (Fine)</span>
                <span>0.88 (Matrix Dots)</span>
                <span>0.95 (Bold)</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-bold text-slate-800">
                  Artwork Scale
                </label>
                <span className="text-xs font-mono font-bold text-[#18181b]">
                  {Math.round((config.logoSizeRatio || 0.50) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.15"
                max="0.65"
                step="0.01"
                value={config.logoSizeRatio || 0.50}
                onChange={(e) => onChange({ logoSizeRatio: parseFloat(e.target.value) })}
                className="slider-input w-full"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                <span>15%</span>
                <span>50% (Wide Matrix)</span>
                <span>65% (Max)</span>
              </div>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs font-bold text-slate-800">
                Module Density / QR Version
              </label>
              <span className="text-xs font-mono font-bold text-slate-700">
                {config.qrVersion ? `Version ${config.qrVersion} (${21 + 4 * (config.qrVersion - 1)}×${21 + 4 * (config.qrVersion - 1)})` : 'Auto (Smallest)'}
              </span>
            </div>
            <select
              value={config.qrVersion || ''}
              onChange={(e) => onChange({ qrVersion: e.target.value ? parseInt(e.target.value) : undefined })}
              className="select-input py-1.5 px-2 text-xs"
            >
              <option value="">Auto (Fit to payload)</option>
              <option value="3">Version 3 (29×29 modules - standard)</option>
              <option value="5">Version 5 (37×37 modules - fine dot mesh)</option>
              <option value="7">Version 7 (45×45 modules - ultra fine micro-dots)</option>
              <option value="10">Version 10 (57×57 modules - dense dot matrix)</option>
            </select>
            <p className="text-[11px] text-slate-600 mt-1 leading-snug">
              Higher versions provide denser micro-dots without changing or padding your payload content.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
