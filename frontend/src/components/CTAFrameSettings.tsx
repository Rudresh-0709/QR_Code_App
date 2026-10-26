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
        <label className="block text-xs font-bold text-slate-900 mb-2">
          CTA Frame Style
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-[#fcfbf7] p-1.5 rounded-2xl border-2 border-[#18181b]">
          {frameStyles.map((f) => {
            const active = config.frameStyle === f.id;
            return (
              <button
                key={f.id}
                type="button"
                disabled={disabled}
                onClick={() => onChange({ frameStyle: f.id })}
                className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-xl text-center transition-all ${
                  active
                    ? 'bg-[#deb026] text-[#18181b] font-extrabold shadow-[2px_2px_0px_#18181b] border-2 border-[#18181b]'
                    : 'bg-white text-slate-700 hover:text-[#18181b] hover:bg-[#faf8f2] border-2 border-slate-200 hover:border-[#18181b]'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <span className="mb-1">{f.icon}</span>
                <span className="text-[11px] truncate w-full">{f.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {config.frameStyle !== 'none' && (
        <div className="space-y-3 bg-white p-4 rounded-2xl border-2 border-[#18181b] shadow-[2px_2px_0px_#18181b]">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Banner Text
            </label>
            <input
              type="text"
              value={config.ctaText}
              onChange={(e) => onChange({ ctaText: e.target.value })}
              placeholder="SCAN ME"
              className="w-full px-3.5 py-2.5 bg-white border-2 border-[#18181b] rounded-xl text-sm font-bold text-[#18181b] focus:outline-none focus:ring-2 focus:ring-[#fed766] uppercase tracking-wider transition-all"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {quickSuggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => onChange({ ctaText: sug })}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#faf8f2] hover:bg-[#fed766] text-[#18181b] border border-[#18181b] shadow-2xs transition-colors"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Text Color
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.ctaTextColor || '#FFFFFF'}
                  onChange={(e) => onChange({ ctaTextColor: e.target.value })}
                  className="w-9 h-9 rounded-xl cursor-pointer border-2 border-[#18181b] p-0.5 bg-white shadow-2xs"
                />
                <input
                  type="text"
                  value={config.ctaTextColor || '#FFFFFF'}
                  onChange={(e) => onChange({ ctaTextColor: e.target.value })}
                  className="w-full px-2.5 py-2 bg-white border-2 border-[#18181b] rounded-xl text-xs font-mono font-bold text-[#18181b]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Banner Background Color
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.ctaFrameBgColor || '#000000'}
                  onChange={(e) => onChange({ ctaFrameBgColor: e.target.value })}
                  className="w-9 h-9 rounded-xl cursor-pointer border-2 border-[#18181b] p-0.5 bg-white shadow-2xs"
                />
                <input
                  type="text"
                  value={config.ctaFrameBgColor || '#000000'}
                  onChange={(e) => onChange({ ctaFrameBgColor: e.target.value })}
                  className="w-full px-2.5 py-2 bg-white border-2 border-[#18181b] rounded-xl text-xs font-mono font-bold text-[#18181b]"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
