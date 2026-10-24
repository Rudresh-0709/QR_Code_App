import React from 'react';
import { CTAFrameConfig, CTAFrameStyle } from '../types/qrLogo';
import { MessageSquareText, Smartphone, Square, Tag, XCircle } from 'lucide-react';

interface CTAFrameSettingsProps {
  config: CTAFrameConfig;
  onChange: (partial: Partial<CTAFrameConfig>) => void;
  disabled?: boolean;
}

export const CTAFrameSettings: React.FC<CTAFrameSettingsProps> = ({
  config,
  onChange,
  disabled,
}) => {
  const frameStyles: Array<{
    id: CTAFrameStyle;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'none', label: 'None', icon: <XCircle size={15} /> },
    { id: 'bottom_badge', label: 'Bottom Badge', icon: <Tag size={15} /> },
    { id: 'top_ribbon', label: 'Top Ribbon', icon: <MessageSquareText size={15} /> },
    { id: 'minimal_box', label: 'Minimal Box', icon: <Square size={15} /> },
    { id: 'phone_frame', label: 'Phone Mockup', icon: <Smartphone size={15} /> },
  ];

  const quickSuggestions = [
    'SCAN ME',
    'VISIT WEBSITE',
    'CONNECT TO WI-FI',
    'SAVE CONTACT',
    'FOLLOW US',
  ];

  return (
    <div className="space-y-3.5">
      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-2 uppercase tracking-wider">
          CTA Frame Style
        </label>
        <div className="grid grid-cols-5 gap-1.5 bg-slate-900/60 p-1 rounded-xl border border-slate-800">
          {frameStyles.map((f) => {
            const active = config.frameStyle === f.id;
            return (
              <button
                key={f.id}
                type="button"
                disabled={disabled}
                onClick={() => onChange({ frameStyle: f.id })}
                className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg text-center transition-all ${
                  active
                    ? 'bg-slate-800 text-emerald-400 font-semibold shadow border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <span className="mb-1">{f.icon}</span>
                <span className="text-[10px] truncate w-full">{f.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {config.frameStyle !== 'none' && (
        <div className="space-y-3 bg-slate-900/40 p-3.5 rounded-xl border border-slate-800">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Banner Text
            </label>
            <input
              type="text"
              value={config.ctaText}
              onChange={(e) => onChange({ ctaText: e.target.value })}
              placeholder="SCAN ME"
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500 font-semibold uppercase tracking-wider"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {quickSuggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => onChange({ ctaText: sug })}
                  className="text-[10px] px-2 py-0.5 bg-slate-800/80 hover:bg-slate-700 text-slate-300 rounded border border-slate-700/60 transition-colors"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Banner Background
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.ctaFrameBgColor}
                  onChange={(e) => onChange({ ctaFrameBgColor: e.target.value })}
                  className="w-8 h-8 rounded border border-slate-700 cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={config.ctaFrameBgColor}
                  onChange={(e) => onChange({ ctaFrameBgColor: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white uppercase font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Text Color
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.ctaTextColor}
                  onChange={(e) => onChange({ ctaTextColor: e.target.value })}
                  className="w-8 h-8 rounded border border-slate-700 cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={config.ctaTextColor}
                  onChange={(e) => onChange({ ctaTextColor: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white uppercase font-mono"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
