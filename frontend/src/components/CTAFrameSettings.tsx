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
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-bold text-[#16211B] mb-2 uppercase tracking-wider">
          CTA Frame Style
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-[#F5F4EF] p-1.5 rounded-2xl border border-[#E4E2D9]">
          {frameStyles.map((f) => {
            const active = config.frameStyle === f.id;
            return (
              <button
                key={f.id}
                type="button"
                disabled={disabled}
                onClick={() => onChange({ frameStyle: f.id })}
                className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-xl text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] ${
                  active
                    ? 'bg-[#1F4D3A] text-white font-bold shadow-sm'
                    : 'bg-white text-[#6B7468] hover:text-[#16211B] hover:bg-[#F8F8F5] border border-[#E4E2D9]'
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
        <div className="space-y-3 bg-white p-4 rounded-2xl border border-[#E4E2D9] shadow-card">
          <div>
            <label className="block text-xs font-bold text-[#16211B] mb-1">
              Banner Text
            </label>
            <input
              type="text"
              value={config.ctaText}
              onChange={(e) => onChange({ ctaText: e.target.value })}
              placeholder="SCAN ME"
              className="w-full px-3.5 py-2.5 bg-white border border-[#E4E2D9] rounded-xl text-sm font-semibold text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A] uppercase tracking-wider transition-all"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {quickSuggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => onChange({ ctaText: sug })}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#F5F4EF] hover:bg-[#E6EFE8] text-[#16211B] border border-[#E4E2D9] transition-colors"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-bold text-[#16211B] mb-1">
                Text Color
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.ctaTextColor || '#FFFFFF'}
                  onChange={(e) => onChange({ ctaTextColor: e.target.value })}
                  className="w-9 h-9 rounded-xl cursor-pointer border border-[#E4E2D9] p-0.5 bg-white"
                />
                <input
                  type="text"
                  value={config.ctaTextColor || '#FFFFFF'}
                  onChange={(e) => onChange({ ctaTextColor: e.target.value })}
                  className="w-full px-2.5 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs font-mono font-medium text-[#16211B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#16211B] mb-1">
                Banner Background Color
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.ctaFrameBgColor || '#000000'}
                  onChange={(e) => onChange({ ctaFrameBgColor: e.target.value })}
                  className="w-9 h-9 rounded-xl cursor-pointer border border-[#E4E2D9] p-0.5 bg-white"
                />
                <input
                  type="text"
                  value={config.ctaFrameBgColor || '#000000'}
                  onChange={(e) => onChange({ ctaFrameBgColor: e.target.value })}
                  className="w-full px-2.5 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs font-mono font-medium text-[#16211B]"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
