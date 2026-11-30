import React from 'react';
import { CenterLogoConfig, CenterStylePreset, LogoShape, BodyShapeStyle, EyeFrameStyle, EyeBallStyle } from '../types/qrLogo';
import { Circle, Square, Sparkles, Upload, X, Crop } from 'lucide-react';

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
  logoFile,
  logoPreviewUrl,
  onLogoFileSelect,
  onLoadSampleLogo,
  disabled,
}) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const shapes: Array<{ id: LogoShape; label: string; icon: React.ReactNode }> = [
    { id: 'circle', label: 'Circle', icon: <Circle size={14} /> },
    { id: 'rounded_rect', label: 'Rounded', icon: <div className="w-3.5 h-3.5 rounded-sm border-2 border-current" /> },
    { id: 'square', label: 'Square', icon: <Square size={14} /> },
    { id: 'raw', label: 'Original Shape', icon: <Crop size={14} /> },
  ];

  return (
    <div className="space-y-4">
      {/* 2. Logo Status & Quick Switch */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold text-[#16211B] uppercase tracking-wider">
            Brand Logo Artwork
          </label>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#E6EFE8] text-[#1F4D3A]">
            {logoFile ? 'Loaded' : 'Optional'}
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
          <div className="flex items-center justify-between p-3.5 bg-white rounded-2xl border border-[#E4E2D9] shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#FAFAF8] border border-[#E4E2D9] p-1 flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src={logoPreviewUrl}
                  alt="Logo preview"
                  className="max-w-full max-h-full object-contain"
                />
              </div>
              <div>
                <p className="text-xs font-bold text-[#16211B] truncate max-w-[200px]">
                  {logoFile?.name || 'Selected Logo'}
                </p>
                <p className="text-[11px] text-[#1F4D3A] font-medium">Ready for centered composition</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs px-3 py-1.5 bg-white hover:bg-[#F5F4EF] text-[#16211B] font-semibold rounded-xl transition-colors border border-[#E4E2D9] shadow-2xs cursor-pointer"
              >
                Change
              </button>
              <button
                type="button"
                onClick={() => onLogoFileSelect(null)}
                className="p-1.5 text-[#6B7468] hover:text-rose-600 transition-colors cursor-pointer"
                title="Remove logo"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        ) : (
          <div>
            <button type="button" disabled={disabled} onClick={() => fileInputRef.current?.click()}
              className="w-full border-2 border-dashed border-[#E4E2D9] hover:border-[#1F4D3A] rounded-2xl p-6 text-center bg-white flex flex-col items-center gap-1.5">
              <Upload size={20} />
              <span className="text-sm font-semibold">Choose your logo</span>
              <span className="text-xs text-[#6B7468]">Use a clear image for the best result.</span>
            </button>
            {onLoadSampleLogo && <button type="button" onClick={onLoadSampleLogo} disabled={disabled}
              className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-[#1F4D3A]">
              <Sparkles size={13} /> Try a sample logo
            </button>}
          </div>
        )}
      </div>
      <fieldset disabled={disabled} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs font-bold text-[#16211B] mb-1.5">Badge Shape</p>
            <div className="grid grid-cols-2 gap-1 bg-[#F5F4EF] p-1 rounded-xl border border-[#E4E2D9]">
              {shapes.map((shape) => <button key={shape.id} type="button"
                aria-pressed={(config.logoShape || 'circle') === shape.id}
                onClick={() => onChange({ logoShape: shape.id, clipArtwork: shape.id !== 'raw' })}
                className={`flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-xs font-bold ${(config.logoShape || 'circle') === shape.id ? 'bg-[#1F4D3A] text-white' : 'text-[#6B7468] hover:bg-white'}`}>
                {shape.icon}<span>{shape.label}</span>
              </button>)}
            </div>
          </div>
          <div>
            <label htmlFor="badge-logo-size" className="flex justify-between text-xs font-bold text-[#16211B] mb-1.5">
              <span>Logo Size Ratio</span><span>{Math.round((config.logoSizeRatio || 0.22) * 100)}%</span>
            </label>
            <input id="badge-logo-size" type="range" min="0.15" max="0.32" step="0.01"
              value={config.logoSizeRatio || 0.22} onChange={(e) => onChange({ logoSizeRatio: Number(e.target.value) })}
              className="slider-input w-full" />
            <div className="flex justify-between text-[10px] text-[#6B7468]"><span>15% (Small)</span><span>32% (Max)</span></div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div>
            <label htmlFor="badge-halo" className="flex justify-between text-xs font-bold text-[#16211B] mb-1">
              <span>White Halo Ring</span><span>{config.logoPaddingModules ?? 1.2} mod</span>
            </label>
            <input id="badge-halo" type="range" min="0.5" max="2.5" step="0.5"
              value={config.logoPaddingModules ?? 1.2} onChange={(e) => onChange({ logoPaddingModules: Number(e.target.value) })}
              className="slider-input w-full" />
            <p className="text-[10px] text-[#6B7468]">Snug clearance ring around badge geometry</p>
          </div>
          <div>
            <p className="text-xs font-bold text-[#16211B] mb-1">Badge Border Outline</p>
            <div className="flex items-center gap-2">
              <input type="color" aria-label="Badge border color" value={config.logoBorderColor || '#FFFFFF'}
                onChange={(e) => onChange({ logoBorderColor: e.target.value, logoBorderWidthPx: config.logoBorderWidthPx || 2 })}
                className="w-8 h-8 rounded-lg border border-[#E4E2D9] bg-white p-0.5" />
              <input type="number" aria-label="Badge border width" min="0" max="12" step="1"
                value={config.logoBorderWidthPx ?? 0} onChange={(e) => onChange({ logoBorderWidthPx: Number(e.target.value) })}
                className="w-16 px-2 py-1.5 bg-white border border-[#E4E2D9] rounded-lg text-xs text-center" />
              <span className="text-xs text-[#6B7468]">px width</span>
            </div>
          </div>
        </div>
      </fieldset>
    </div>
  );
};
