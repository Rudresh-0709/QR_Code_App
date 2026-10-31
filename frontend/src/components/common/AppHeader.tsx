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
    // 200ms natural debounce
    hoverTimeoutRef.current = setTimeout(() => {
      if (!isUserMenuOpen && !isMobileMenuOpen) {
        setIsHovered(false);
      }
    }, 200);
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

  // The island is expanded if hovered, user dropdown open, or mobile menu open
  const isExpanded = isHovered || isUserMenuOpen || isMobileMenuOpen;

  return (
    <header className="sticky top-3 sm:top-4 z-50 w-full flex justify-center px-4 pointer-events-none transition-all">
      {/* 
        Persistent Dynamic Island Capsule 
        Hardware-accelerated CSS transition with fluid cubic-bezier curve.
        Elements remain mounted to prevent DOM flicker / layout popping.
      */}
      <div
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`pointer-events-auto relative rounded-full border-2 border-[#EBE8DF] bg-[#FAF9F5]/95 backdrop-blur-md text-[#16211B] shadow-xs hover:border-[#1F4D3A]/30 flex items-center justify-between transition-all duration-200 ease-out select-none ${
          isExpanded
            ? 'w-full max-w-[1040px] px-5 sm:px-7 py-3 sm:py-3.5 min-h-[58px]'
            : 'w-auto max-w-[290px] px-3.5 py-2.5 min-h-[48px]'
        }`}
      >
        {/* Left: Brand Logo + Smoothly Unfurling Title */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="flex items-center text-left group cursor-pointer focus:outline-none"
            title="QRStudio Home"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#1F4D3A] text-white flex items-center justify-center font-bold text-xs shadow-xs group-hover:scale-105 active:scale-95 transition-transform duration-75 shrink-0">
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
            </div>

            {/* Brand Title: Expands smoothly on hover */}
            <div
              className={`flex items-center gap-2 overflow-hidden transition-all duration-200 ease-out ${
                isExpanded ? 'max-w-[170px] opacity-100 ml-2.5' : 'max-w-0 opacity-0 pointer-events-none'
              }`}
            >
              <span className="font-extrabold text-base tracking-tight text-[#16211B] font-display whitespace-nowrap">
                QRStudio
              </span>
              <span className="hidden sm:inline-flex text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 bg-[#EBE8DF] text-[#1F4D3A] border border-[#DFDCD3] rounded-full whitespace-nowrap">
                SaaS
              </span>
            </div>
          </button>
        </div>

        {/* Center / Navigation: Persistent 4 Option Logos with Sliding Text Labels */}
        <div className="flex items-center gap-1.5 shrink-0 mx-1">
          <div className="w-px h-5 bg-[#DFDCD3] shrink-0" />

          <nav className="flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className={`flex items-center rounded-full transition-colors duration-75 cursor-pointer select-none ${
                    isActive
                      ? 'bg-[#1F4D3A] text-white shadow-xs font-semibold'
                      : 'text-[#4B5563] hover:text-[#16211B] hover:bg-[#EBE8DF]/70'
                  } ${
                    isExpanded
                      ? 'px-3.5 py-2 text-xs sm:text-sm'
                      : 'w-8 h-8 sm:w-9 sm:h-9 justify-center'
                  }`}
                  title={item.label}
                >
                  <Icon
                    size={15}
                    className={`shrink-0 transition-colors duration-75 ${
                      isActive ? 'text-white' : 'text-[#4B5563]'
                    }`}
                  />
                  {/* Text label slides out on hover */}
                  <span
                    className={`overflow-hidden transition-all duration-150 ease-out whitespace-nowrap ${
                      isExpanded
                        ? 'max-w-[100px] opacity-100 ml-1.5 font-medium'
                        : 'max-w-0 opacity-0 pointer-events-none'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="w-px h-5 bg-[#DFDCD3] shrink-0" />
        </div>

        {/* Right: Collapsed Dot OR Expanded Auth & Status Controls */}
        <div className="flex items-center shrink-0">
          {!isExpanded ? (
            /* Collapsed Right: Compact System Status Dot + User Avatar (if logged in) */
            <div className="flex items-center gap-1.5 pl-0.5">
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EBE8DF] border border-[#DFDCD3] text-[#1F4D3A] text-[11px] font-medium"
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

              {isAuthenticated && user && (
                <div
                  className="w-7 h-7 rounded-full bg-[#1F4D3A] text-white flex items-center justify-center font-bold text-[11px] uppercase shadow-xs shrink-0"
                  title={user.full_name || user.email}
                >
                  {user.full_name ? user.full_name.charAt(0) : user.email.charAt(0)}
                </div>
              )}
            </div>
          ) : (
            /* Expanded Right: Full System Badge + Auth Buttons / User Profile */
            <div className="flex items-center gap-2.5 animate-in fade-in duration-100">
              {/* Live Status Pill */}
              <div
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EBE8DF] text-[#1F4D3A] text-xs font-medium border border-[#DFDCD3] shadow-2xs"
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

              {/* User Dropdown OR Log In & Start Free */}
              {isAuthenticated && user ? (
                <div className="relative" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                    className="flex items-center gap-2 pl-2 pr-3 py-1.5 bg-[#FAF9F5] border border-[#DFDCD3] rounded-full hover:border-[#1F4D3A]/40 transition-colors duration-75 shadow-2xs cursor-pointer text-[#16211B]"
                    aria-expanded={isUserMenuOpen}
                  >
                    <div className="w-7 h-7 rounded-full bg-[#1F4D3A] text-white flex items-center justify-center font-bold text-xs uppercase shadow-2xs">
                      {user.full_name ? user.full_name.charAt(0) : user.email.charAt(0)}
                    </div>
                    <div className="text-left hidden sm:block">
                      <span className="block text-xs font-semibold text-[#16211B] leading-none truncate max-w-[100px]">
                        {user.full_name || user.email.split('@')[0]}
                      </span>
                      <div className="mt-0.5">{getTierBadge(user.plan_tier)}</div>
                    </div>
                    <ChevronDown size={14} className="text-[#4B5563]" />
                  </button>

                  {/* Dropdown Menu */}
                  {isUserMenuOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-[#FAF9F5] border border-[#DFDCD3] rounded-2xl shadow-elevated p-1.5 z-50 animate-in fade-in zoom-in-95 duration-75 text-[#16211B]">
                      <div className="px-3 py-2 border-b border-[#DFDCD3] mb-1">
                        <p className="text-xs font-bold text-[#16211B] truncate">
                          {user.full_name || 'My Account'}
                        </p>
                        <p className="text-[11px] text-[#4B5563] truncate">{user.email}</p>
                        <div className="mt-1.5 flex items-center gap-1.5">
                          {getTierBadge(user.plan_tier)}
                          <span className="text-[11px] text-[#4B5563]">Subscriber</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          onNavigate('account');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#16211B] hover:bg-[#EBE8DF] transition-colors duration-75 cursor-pointer text-left"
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
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#16211B] hover:bg-[#EBE8DF] transition-colors duration-75 cursor-pointer text-left"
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
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#16211B] hover:bg-[#EBE8DF] transition-colors duration-75 cursor-pointer text-left"
                      >
                        <Sparkles size={14} className="text-[#1F4D3A]" />
                        <span>Upgrade Plan</span>
                      </button>

                      <div className="border-t border-[#DFDCD3] my-1" />

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors duration-75 cursor-pointer text-left"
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
                    className="px-3.5 py-2 text-xs sm:text-sm font-medium text-[#4B5563] hover:text-[#16211B] hover:bg-[#EBE8DF]/70 rounded-full transition-colors duration-75 cursor-pointer whitespace-nowrap"
                  >
                    Log In
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('register')}
                    className="px-4 py-2 rounded-full text-xs sm:text-sm font-semibold bg-[#1F4D3A] hover:bg-[#183F2F] text-white shadow-xs transition-colors duration-75 cursor-pointer flex items-center active:scale-95 whitespace-nowrap"
                  >
                    <span>Start Free</span>
                  </button>
                </div>
              )}

              {/* Mobile Menu Hamburger */}
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="p-1.5 rounded-full text-[#16211B] hover:bg-[#DFDCD3] md:hidden cursor-pointer transition-colors duration-75"
                aria-label="Toggle Navigation"
              >
                {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          )}
        </div>

        {/* Mobile Drawer Menu when expanded on phone */}
        {isExpanded && isMobileMenuOpen && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-[#FAF9F5] border border-[#DFDCD3] rounded-2xl p-3 shadow-xl md:hidden space-y-1.5 animate-in slide-in-from-top-2 duration-150">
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
                  className="w-full text-left px-3 py-2 rounded-xl text-sm font-semibold text-[#16211B] hover:bg-[#EBE8DF] transition-colors duration-75 flex items-center gap-2.5 cursor-pointer"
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
                className="w-full text-left px-3 py-2 rounded-xl text-sm font-semibold text-[#16211B] hover:bg-[#EBE8DF] transition-colors duration-75 flex items-center gap-2.5 cursor-pointer"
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
                className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-[#4B5563] hover:bg-[#EBE8DF] transition-colors duration-75 cursor-pointer"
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
