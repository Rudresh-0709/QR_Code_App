import React from 'react';
import { StudioMode } from '../types/qrLogo';

interface ModeSelectorProps {
  currentMode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
  disabled?: boolean;
}

export const ModeSelector: React.FC<ModeSelectorProps> = ({
  currentMode,
  onModeChange,
  disabled,
}) => {
  const modes: Array<{
    id: StudioMode;
    label: string;
    shortLabel?: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'center_logo',
      label: 'Center logo',
      shortLabel: 'Center',
      icon: (
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor">
          <rect x="2.5" y="2.5" width="5" height="5" rx="1" strokeWidth="1.5" />
          <rect x="12.5" y="2.5" width="5" height="5" rx="1" strokeWidth="1.5" />
          <rect x="2.5" y="12.5" width="5" height="5" rx="1" strokeWidth="1.5" />
          <circle cx="10" cy="10" r="2" fill="currentColor" />
        </svg>
      ),
    },
    {
      id: 'shape_silhouette',
      label: 'Logo silhouette',
      shortLabel: 'Silhouette',
      icon: (
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor">
          <rect x="2.5" y="2.5" width="5" height="5" rx="1" strokeWidth="1.5" />
          <rect x="12.5" y="2.5" width="5" height="5" rx="1" strokeWidth="1.5" />
          <rect x="2.5" y="12.5" width="5" height="5" rx="1" strokeWidth="1.5" />
          <path d="M12 12 Q14 10 16 12 Q18 14 16 16 Z" fill="currentColor" />
        </svg>
      ),
    },
    {
      id: 'classic_styled',
      label: 'Classic styled',
      shortLabel: 'Classic',
      icon: (
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor">
          <rect x="2.5" y="2.5" width="5" height="5" rx="1" strokeWidth="1.5" />
          <rect x="12.5" y="2.5" width="5" height="5" rx="1" strokeWidth="1.5" />
          <rect x="2.5" y="12.5" width="5" height="5" rx="1" strokeWidth="1.5" />
          <rect x="12.5" y="12.5" width="5" height="5" rx="1" strokeWidth="1.5" />
        </svg>
      ),
    },
  ];

  return (
    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap sm:flex-nowrap justify-center">
      {modes.map((m) => {
        const isActive = currentMode === m.id;
        return (
          <button
            key={m.id}
            type="button"
            disabled={disabled}
            onClick={() => onModeChange(m.id)}
            className={`flex items-center gap-1 sm:gap-1.5 py-1 sm:py-1.5 px-2 sm:px-3 md:px-4 rounded-xl text-xs sm:text-sm font-extrabold transition-all duration-150 select-none whitespace-nowrap ${
              isActive
                ? 'bg-[#deb026] text-[#18181b] border-2 border-[#18181b] shadow-[2px_2px_0px_#18181b]'
                : 'bg-white text-slate-700 hover:text-[#18181b] hover:bg-[#faf8f2] border-2 border-slate-200 hover:border-[#18181b]'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            {m.icon}
            <span className="sm:hidden">{m.shortLabel}</span>
            <span className="hidden sm:inline">{m.label}</span>
          </button>
        );
      })}
    </div>
  );
};
