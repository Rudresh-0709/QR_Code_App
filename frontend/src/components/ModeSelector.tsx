import React from 'react';
import { StudioMode } from '../types/qrLogo';
import { Target, Sparkles, QrCode } from 'lucide-react';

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
    description: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'center_logo',
      label: 'Center Logo',
      description: 'Brand in Center',
      icon: <Target size={18} className="text-emerald-400" />,
    },
    {
      id: 'shape_silhouette',
      label: 'Logo Silhouette',
      description: 'QR Inside Logo',
      icon: <Sparkles size={18} className="text-amber-400" />,
    },
    {
      id: 'classic_styled',
      label: 'Classic Styled',
      description: 'Clean Custom QR',
      icon: <QrCode size={18} className="text-indigo-400" />,
    },
  ];

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-1.5 shadow-lg mb-4">
      <div className="grid grid-cols-3 gap-1.5">
        {modes.map((m) => {
          const isActive = currentMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              disabled={disabled}
              onClick={() => onModeChange(m.id)}
              className={`flex flex-col items-center justify-center py-2.5 px-2 rounded-lg transition-all duration-200 text-center ${
                isActive
                  ? 'bg-slate-800 text-white shadow border border-slate-700/80 font-semibold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 font-medium'
              } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <div className="flex items-center gap-1.5 mb-0.5">
                {m.icon}
                <span className="text-xs sm:text-sm">{m.label}</span>
              </div>
              <span className="text-[10px] text-slate-400 hidden sm:block">
                {m.description}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
