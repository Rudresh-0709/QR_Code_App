import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  ChevronDown,
  User as UserIcon,
  Key,
  CreditCard,
  LogOut,
  QrCode,
  BarChart3,
  Layers,
  Menu,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export type AppView = 'studio' | 'campaigns' | 'pricing' | 'account' | 'login' | 'register';

interface AppHeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  backendOnline: boolean | null;
  onOpenTemplates?: () => void;
  onOpenHelp?: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  currentView,
  onNavigate,
  backendOnline,
  onOpenTemplates,
  onOpenHelp,
}) => {
  const { user, isAuthenticated, logout } = useAuth();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setIsUserMenuOpen(false);
    await logout();
    onNavigate('studio');
  };

  const getTierBadge = (tier: string) => {
    if (tier === 'pro' || tier === 'starter') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#1F4D3A] text-white shadow-2xs">
          <Zap size={10} className="fill-current text-amber-300" />
          {tier}
        </span>
      );
    }
    if (tier === 'enterprise') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-purple-700 text-white shadow-2xs">
          Enterprise
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#E6EFE8] text-[#1F4D3A]">
        Free
      </span>
    );
  };

  return (
    <header className="w-full bg-[#F5F4EF]/90 backdrop-blur-md sticky top-0 z-40 border-b border-[#E4E2D9]/70 py-3.5 transition-all">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Brand Logo & Name */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="flex items-center gap-2.5 text-left group cursor-pointer focus:outline-none"
          >
            <div className="w-8 h-8 rounded-xl bg-[#1F4D3A] text-white flex items-center justify-center font-bold text-sm shadow-xs group-hover:scale-105 transition-transform">
              <svg className="w-4.5 h-4.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <circle cx="17.5" cy="17.5" r="2.5" fill="currentColor" />
              </svg>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base tracking-tight text-[#16211B]">
                QRStudio
              </span>
              <span className="hidden sm:inline-flex text-[10px] font-bold tracking-wider uppercase px-1.5 py-0.5 bg-[#E6EFE8] text-[#1F4D3A] rounded-md">
                SaaS
              </span>
            </div>
          </button>
        </div>

        {/* Center Navigation Tabs (Desktop) */}
        <nav className="hidden md:flex items-center gap-1 bg-[#EAE8DE]/60 p-1 rounded-2xl border border-[#E4E2D9]/80 shadow-2xs">
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              currentView === 'studio'
                ? 'bg-white text-[#16211B] shadow-xs'
                : 'text-[#6B7468] hover:text-[#16211B]'
            }`}
          >
            <QrCode size={14} />
            <span>Studio</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('campaigns')}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              currentView === 'campaigns'
                ? 'bg-white text-[#16211B] shadow-xs'
                : 'text-[#6B7468] hover:text-[#16211B]'
            }`}
          >
            <BarChart3 size={14} />
            <span>Dynamic QRs</span>
          </button>

          {onOpenTemplates && (
            <button
              type="button"
              onClick={onOpenTemplates}
              className="px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-[#6B7468] hover:text-[#16211B] transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Layers size={14} />
              <span>Templates</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('pricing')}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              currentView === 'pricing'
                ? 'bg-white text-[#16211B] shadow-xs'
                : 'text-[#6B7468] hover:text-[#16211B]'
            }`}
          >
            <CreditCard size={14} />
            <span>Pricing</span>
          </button>
        </nav>

        {/* Right Action Controls */}
        <div className="flex items-center gap-3">
          {/* Backend Status Pill */}
          <div
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E6F4EA] text-[#065F46] text-xs font-medium shadow-2xs"
            role="status"
            aria-live="polite"
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                backendOnline === true
                  ? 'bg-[#10B981]'
                  : backendOnline === false
                  ? 'bg-rose-500'
                  : 'bg-amber-400 animate-pulse'
              }`}
            />
            <span className="text-[11px] font-semibold">
              {backendOnline === true ? 'Online' : backendOnline === false ? 'Offline' : 'Connecting'}
            </span>
          </div>

          {/* User Auth Dropdown or Login/Register buttons */}
          {isAuthenticated && user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 bg-white border border-[#E4E2D9] rounded-2xl hover:border-[#1F4D3A] transition-all shadow-2xs cursor-pointer"
                aria-expanded={isUserMenuOpen}
              >
                <div className="w-7 h-7 rounded-full bg-[#1F4D3A] text-white flex items-center justify-center font-bold text-xs uppercase shadow-2xs">
                  {user.full_name ? user.full_name.charAt(0) : user.email.charAt(0)}
                </div>
                <div className="text-left hidden sm:block">
                  <span className="block text-xs font-bold text-[#16211B] leading-none truncate max-w-[100px]">
                    {user.full_name || user.email.split('@')[0]}
                  </span>
                  <div className="mt-0.5">{getTierBadge(user.plan_tier)}</div>
                </div>
                <ChevronDown size={14} className="text-[#6B7468]" />
              </button>

              {/* User Dropdown Menu */}
              {isUserMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E4E2D9] rounded-2xl shadow-elevated p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-3 py-2 border-b border-[#E4E2D9]/60 mb-1">
                    <p className="text-xs font-bold text-[#16211B] truncate">{user.full_name || 'My Account'}</p>
                    <p className="text-[11px] text-[#6B7468] truncate">{user.email}</p>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      {getTierBadge(user.plan_tier)}
                      <span className="text-[11px] text-[#6B7468]">Subscriber</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      onNavigate('account');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#16211B] hover:bg-[#F5F4EF] transition-colors cursor-pointer text-left"
                  >
                    <UserIcon size={14} className="text-[#1F4D3A]" />
                    <span>Account & Quotas</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      onNavigate('account');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#16211B] hover:bg-[#F5F4EF] transition-colors cursor-pointer text-left"
                  >
                    <Key size={14} className="text-[#1F4D3A]" />
                    <span>Developer API Keys</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      onNavigate('pricing');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#16211B] hover:bg-[#F5F4EF] transition-colors cursor-pointer text-left"
                  >
                    <Sparkles size={14} className="text-[#1F4D3A]" />
                    <span>Upgrade Plan</span>
                  </button>

                  <div className="border-t border-[#E4E2D9]/60 my-1" />

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left"
                  >
                    <LogOut size={14} />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="px-3 py-1.5 text-xs sm:text-sm font-semibold text-[#16211B] hover:text-[#1F4D3A] transition-colors cursor-pointer"
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold bg-[#1F4D3A] hover:bg-[#183F2F] text-white shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
              >
                <span>Start Free</span>
                <Sparkles size={13} className="text-amber-300" />
              </button>
            </div>
          )}

          {/* Mobile Menu Hamburger */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-1.5 rounded-xl text-[#16211B] hover:bg-[#EAE8DE] md:hidden cursor-pointer"
            aria-label="Toggle Navigation"
          >
            {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t border-[#E4E2D9] px-4 pt-3 pb-4 bg-[#F5F4EF] space-y-2 animate-in slide-in-from-top-2 duration-150">
          <button
            type="button"
            onClick={() => {
              setIsMobileMenuOpen(false);
              onNavigate('studio');
            }}
            className="w-full text-left px-3 py-2 rounded-xl text-sm font-bold text-[#16211B] hover:bg-white flex items-center gap-2"
          >
            <QrCode size={16} className="text-[#1F4D3A]" />
            Studio Generator
          </button>
          <button
            type="button"
            onClick={() => {
              setIsMobileMenuOpen(false);
              onNavigate('campaigns');
            }}
            className="w-full text-left px-3 py-2 rounded-xl text-sm font-bold text-[#16211B] hover:bg-white flex items-center gap-2"
          >
            <BarChart3 size={16} className="text-[#1F4D3A]" />
            Dynamic QRs & Analytics
          </button>
          <button
            type="button"
            onClick={() => {
              setIsMobileMenuOpen(false);
              onNavigate('pricing');
            }}
            className="w-full text-left px-3 py-2 rounded-xl text-sm font-bold text-[#16211B] hover:bg-white flex items-center gap-2"
          >
            <CreditCard size={16} className="text-[#1F4D3A]" />
            Plans & Pricing
          </button>
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false);
                onNavigate('account');
              }}
              className="w-full text-left px-3 py-2 rounded-xl text-sm font-bold text-[#16211B] hover:bg-white flex items-center gap-2"
            >
              <UserIcon size={16} className="text-[#1F4D3A]" />
              Account & API Keys
            </button>
          )}
          {onOpenHelp && (
            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false);
                onOpenHelp();
              }}
              className="w-full text-left px-3 py-2 rounded-xl text-sm font-semibold text-[#6B7468] hover:bg-white"
            >
              How it works
            </button>
          )}
        </div>
      )}
    </header>
  );
};
