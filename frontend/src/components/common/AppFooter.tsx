import React from 'react';
import { AppView } from './AppHeader';
import { API_BASE } from '../../config';

interface AppFooterProps {
  onNavigate: (view: AppView) => void;
  onOpenHelp?: () => void;
}

export const AppFooter: React.FC<AppFooterProps> = ({ onNavigate, onOpenHelp }) => {
  return (
    <footer className="w-full border-t border-[#E4E2D9] bg-white/70 backdrop-blur-xs py-8 text-[#6B7468] text-xs mt-auto">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Brand & Mission */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-3 text-left cursor-pointer group"
          >
            <div className="w-6 h-6 rounded-lg bg-[#1F4D3A] group-hover:bg-[#16382B] text-white flex items-center justify-center font-bold text-xs transition-colors">
              QR
            </div>
            <div>
              <span className="font-extrabold text-sm text-[#16211B] tracking-tight group-hover:text-[#1F4D3A] transition-colors">QRStudio</span>
              <p className="text-[11px] text-[#6B7468]">Enterprise-grade QR codes with personality & deep tracking.</p>
            </div>
          </button>

          {/* Quick Nav Links */}
          <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="text-[#6B7468] hover:text-[#16211B] transition-colors cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="text-[#6B7468] hover:text-[#16211B] transition-colors cursor-pointer"
            >
              Studio
            </button>
            <button
              type="button"
              onClick={() => onNavigate('campaigns')}
              className="text-[#6B7468] hover:text-[#16211B] transition-colors cursor-pointer"
            >
              Dynamic Campaigns
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pricing')}
              className="text-[#6B7468] hover:text-[#16211B] transition-colors cursor-pointer"
            >
              Pricing
            </button>
            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                className="text-[#6B7468] hover:text-[#16211B] transition-colors cursor-pointer"
              >
                Documentation
              </button>
            )}
            <a
              href={`${API_BASE}/docs`}
              target="_blank"
              rel="noreferrer"
              className="text-[#6B7468] hover:text-[#16211B] inline-flex items-center gap-0.5 transition-colors"
            >
              <span>API Reference</span>
              <span className="text-[10px]">↗</span>
            </a>
          </div>

          {/* Copyright & System Health */}
          <div className="flex items-center gap-2 text-[11px] text-[#9CA39B]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>Systems Normal</span>
            <span>•</span>
            <span>© {new Date().getFullYear()} QRStudio Cloud</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
