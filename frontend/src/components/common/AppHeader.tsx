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
  const [isHovered, setIsHovered] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMouseEnter = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    // Snappy 180ms debounce for natural feel without sluggishness
    hoverTimeoutRef.current = setTimeout(() => {
      if (!isUserMenuOpen && !isMobileMenuOpen) {
        setIsHovered(false);
      }
    }, 180);
  };

  const handleLogout = async () => {
    setIsUserMenuOpen(false);
    setIsHovered(false);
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

  const navItems = [
    {
      id: 'studio' as AppView,
      label: 'Studio',
      icon: QrCode,
      onClick: () => onNavigate('studio'),
    },
    {
      id: 'campaigns' as AppView,
      label: 'Dynamic QRs',
      icon: BarChart3,
      onClick: () => onNavigate('campaigns'),
    },
    {
      id: 'templates' as const,
      label: 'Templates',
      icon: Layers,
      onClick: () => {
        if (onOpenTemplates) onOpenTemplates();
      },
    },
    {
      id: 'pricing' as AppView,
      label: 'Pricing',
      icon: CreditCard,
      onClick: () => onNavigate('pricing'),
    },
  ];

  // Expanded if hovered, user dropdown open, or mobile menu open
  const isExpanded = isHovered || isUserMenuOpen || isMobileMenuOpen;

  return (
    <header className="sticky top-3 sm:top-4 z-50 w-full flex justify-center px-4 pointer-events-none transition-all">
      {/* Dynamic Island Capsule in Cream & Forest Green */}
      <div
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{
          transition: 'max-width 300ms cubic-bezier(0.16, 1, 0.3, 1), padding 300ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 250ms ease, border-color 250ms ease',
          willChange: 'max-width',
        }}
        className={`pointer-events-auto relative overflow-hidden rounded-full border border-[#E4E2D9] bg-[#FAF9F5]/95 text-[#16211B] backdrop-blur-xl shadow-lg shadow-[#1F4D3A]/5 hover:shadow-xl hover:shadow-[#1F4D3A]/10 hover:border-[#1F4D3A]/30 ${
          isExpanded
            ? 'w-full max-w-[1020px] px-4 sm:px-6 py-2 sm:py-2.5'
            : 'w-auto max-w-[280px] px-3 py-1.5'
        }`}
      >
        <div className="flex items-center justify-between gap-3 min-h-[38px]">
          {/* =========================================================================
              COLLAPSED STATE: Cream Pill with App Logo + 4 Option Logos + Live Indicator
             ========================================================================= */}
          {!isExpanded ? (
            <div className="flex items-center gap-2 select-none w-full justify-between">
              {/* App Brand Logo */}
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="w-7 h-7 rounded-xl bg-[#1F4D3A] text-white flex items-center justify-center font-bold text-xs shadow-xs hover:scale-110 active:scale-95 transition-transform cursor-pointer shrink-0"
                title="QRStudio Home"
              >
                <svg
                  className="w-4 h-4 text-white"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                  <circle cx="17.5" cy="17.5" r="2.5" fill="currentColor" />
                </svg>
              </button>

              <div className="w-px h-4 bg-[#E4E2D9]" />

              {/* 4 Option Logos/Icons */}
              <div className="flex items-center gap-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className={`relative w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#1F4D3A] text-white shadow-xs font-bold scale-105'
                          : 'text-[#6B7468] hover:text-[#16211B] hover:bg-[#E6EFE8]'
                      }`}
                      title={item.label}
                    >
                      <Icon size={14} />
                      {isActive && (
                        <span className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-emerald-400" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="w-px h-4 bg-[#E4E2D9]" />

              {/* Status Dot */}
              <div
                className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#E6EFE8] text-[#1F4D3A] text-[11px] font-medium shrink-0"
                title={`System: ${backendOnline === true ? 'Online' : backendOnline === false ? 'Offline' : 'Connecting'}`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    backendOnline === true
                      ? 'bg-[#10B981]'
                      : backendOnline === false
                      ? 'bg-rose-500'
                      : 'bg-amber-400 animate-pulse'
                  }`}
                />
              </div>

              {/* User Avatar Mini Glyph (if logged in) */}
              {isAuthenticated && user && (
                <div
                  className="w-6 h-6 rounded-full bg-[#1F4D3A] text-white flex items-center justify-center font-bold text-[10px] uppercase shadow-xs shrink-0"
                  title={user.full_name || user.email}
                >
                  {user.full_name ? user.full_name.charAt(0) : user.email.charAt(0)}
                </div>
              )}
            </div>
          ) : (
            /* =========================================================================
                EXPANDED STATE: Full Brand Title, Full Option Labels, Status & Auth Controls
               ========================================================================= */
            <div className="w-full flex items-center justify-between gap-4 animate-in fade-in duration-200">
              {/* Brand Logo & Title */}
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate('studio')}
                  className="flex items-center gap-2.5 text-left group cursor-pointer focus:outline-none"
                >
                  <div className="w-8 h-8 rounded-xl bg-[#1F4D3A] text-white flex items-center justify-center font-bold text-sm shadow-xs group-hover:scale-105 transition-transform">
                    <svg
                      className="w-4.5 h-4.5 text-white"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <rect x="3" y="3" width="7" height="7" rx="1.5" />
                      <rect x="14" y="3" width="7" height="7" rx="1.5" />
                      <rect x="3" y="14" width="7" height="7" rx="1.5" />
                      <circle cx="17.5" cy="17.5" r="2.5" fill="currentColor" />
                    </svg>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-base tracking-tight text-[#16211B] font-display">
                      QRStudio
                    </span>
                    <span className="hidden sm:inline-flex text-[10px] font-bold tracking-wider uppercase px-1.5 py-0.5 bg-[#E6EFE8] text-[#1F4D3A] border border-[#1F4D3A]/20 rounded-md">
                      SaaS
                    </span>
                  </div>
                </button>
              </div>

              {/* Center Navigation Tabs with Full Labels (Desktop) */}
              <nav className="hidden md:flex items-center gap-1 bg-[#EAE8DE]/70 p-1 rounded-2xl border border-[#E4E2D9]">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-[#1F4D3A] text-white shadow-xs font-bold'
                          : 'text-[#6B7468] hover:text-[#16211B] hover:bg-white'
                      }`}
                    >
                      <Icon size={14} className={isActive ? 'text-white' : 'text-[#1F4D3A]'} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Right Action Controls */}
              <div className="flex items-center gap-2.5">
                {/* Live System Status */}
                <div
                  className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E6EFE8] text-[#1F4D3A] text-xs font-medium border border-[#1F4D3A]/15 shadow-2xs"
                  role="status"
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
                  <span className="text-[11px] font-semibold text-[#1F4D3A]">
                    {backendOnline === true
                      ? 'Online'
                      : backendOnline === false
                      ? 'Offline'
                      : 'Connecting'}
                  </span>
                </div>

                {/* User Auth Dropdown or Login/Register buttons */}
                {isAuthenticated && user ? (
                  <div className="relative" ref={userMenuRef}>
                    <button
                      type="button"
                      onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                      className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 bg-white border border-[#E4E2D9] rounded-2xl hover:border-[#1F4D3A] transition-all shadow-2xs cursor-pointer text-[#16211B]"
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
                      <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E4E2D9] rounded-2xl shadow-elevated p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 text-[#16211B]">
                        <div className="px-3 py-2 border-b border-[#E4E2D9]/60 mb-1">
                          <p className="text-xs font-bold text-[#16211B] truncate">
                            {user.full_name || 'My Account'}
                          </p>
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
                      className="px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold bg-[#1F4D3A] hover:bg-[#183F2F] text-white shadow-xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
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
          )}
        </div>

        {/* Mobile Drawer Menu when expanded */}
        {isExpanded && isMobileMenuOpen && (
          <div className="md:hidden border-t border-[#E4E2D9] mt-3 pt-3 pb-2 space-y-1.5 animate-in slide-in-from-top-2 duration-150">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    item.onClick();
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-sm font-bold text-[#16211B] hover:bg-[#E6EFE8] flex items-center gap-2.5"
                >
                  <Icon size={16} className="text-[#1F4D3A]" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            {isAuthenticated && (
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onNavigate('account');
                }}
                className="w-full text-left px-3 py-2 rounded-xl text-sm font-bold text-[#16211B] hover:bg-[#E6EFE8] flex items-center gap-2.5"
              >
                <UserIcon size={16} className="text-[#1F4D3A]" />
                <span>Account & API Keys</span>
              </button>
            )}

            {onOpenHelp && (
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onOpenHelp();
                }}
                className="w-full text-left px-3 py-2 rounded-xl text-sm font-semibold text-[#6B7468] hover:bg-[#E6EFE8]"
              >
                How it works
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
