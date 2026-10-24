import React from 'react';
import {
  Sparkles,
  Flower2,
  Square,
  Crown,
  CircleDot,
  Grid,
  Sun,
  Contrast,
  Check,
} from 'lucide-react';
import { ARTISTIC_PRESETS, ArtisticPreset, QRLogoConfig } from '../types/qrLogo';

interface Props {
  currentConfig: QRLogoConfig;
  onApplyPreset: (preset: ArtisticPreset) => void;
  disabled?: boolean;
}

export const QRPresetSelector: React.FC<Props> = ({
  currentConfig,
  onApplyPreset,
  disabled,
}) => {
  const getIcon = (name: string) => {
    switch (name) {
      case 'Flower2': return <Flower2 size={16} className="text-pink-500" />;
      case 'Square': return <Square size={16} className="text-slate-700" />;
      case 'Crown': return <Crown size={16} className="text-amber-500" />;
      case 'CircleDot': return <CircleDot size={16} className="text-purple-500" />;
      case 'Grid': return <Grid size={16} className="text-teal-500" />;
      case 'Sun': return <Sun size={16} className="text-amber-600" />;
      case 'Contrast': return <Contrast size={16} className="text-slate-900" />;
      default: return <Sparkles size={16} className="text-indigo-500" />;
    }
  };

  // Determine which preset matches current config if any
  const matchedPresetId = ARTISTIC_PRESETS.find((p) => {
    return (
      currentConfig.artisticStyle === p.settings.artisticStyle &&
      currentConfig.gradientEnabled === p.settings.gradientEnabled &&
      (!p.settings.gradientEnabled ||
        (currentConfig.gradientColorStart === p.settings.gradientColorStart &&
         currentConfig.gradientColorEnd === p.settings.gradientColorEnd))
    );
  })?.id;

  return (
    <div className="presets-showcase-box">
      <div className="presets-showcase-header">
        <Sparkles size={16} className="text-amber-500 inline mr-1.5" />
        <span className="font-semibold text-slate-800">Artistic Style Presets</span>
        <span className="text-xs text-slate-500 ml-auto">1-click designer styles</span>
      </div>

      <div className="presets-carousel-grid">
        {ARTISTIC_PRESETS.map((preset) => {
          const isActive = matchedPresetId === preset.id;
          const startColor = preset.settings.gradientColorStart || preset.settings.foregroundColor || '#000000';
          const endColor = preset.settings.gradientColorEnd || startColor;

          return (
            <button
              key={preset.id}
              type="button"
              className={`preset-card ${isActive ? 'active' : ''}`}
              onClick={() => onApplyPreset(preset)}
              disabled={disabled}
            >
              <div className="preset-card-top">
                <div
                  className="preset-color-badge"
                  style={{
                    background: `linear-gradient(135deg, ${startColor}, ${endColor})`,
                  }}
                >
                  {getIcon(preset.iconName)}
                </div>
                <span className="preset-badge-tag">{preset.badge}</span>
                {isActive && <Check size={14} className="check-icon" />}
              </div>

              <div className="preset-card-body">
                <span className="preset-name">{preset.name}</span>
                <span className="preset-desc">{preset.description}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
