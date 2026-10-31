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
import { motion, AnimatePresence } from 'framer-motion';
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
    // 260ms debounce to prevent flickering when moving between elements
    hoverTimeoutRef.current = setTimeout(() => {
      if (!isUserMenuOpen && !isMobileMenuOpen) {
        setIsHovered(false);
      }
    }, 260);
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
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
          <Zap size={10} className="fill-current text-amber-300" />
          {tier}
        </span>
      );
    }
    if (tier === 'enterprise') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-purple-700/40 text-purple-200 border border-purple-500/30">
          Enterprise
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/10 text-white/80 border border-white/10">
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

  // The island is expanded if hovered, or if user menu/mobile drawer is active
  const isExpanded = isHovered || isUserMenuOpen || isMobileMenuOpen;

  return (
    <header className="sticky top-3.5 z-50 w-full flex justify-center px-4 pointer-events-none transition-all">
      <motion.div
        layout
        transition={{ type: 'spring', stiffness: 350, damping: 28 }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`pointer-events-auto relative overflow-visible rounded-full border border-white/15 bg-[#16211B]/95 text-white backdrop-blur-xl shadow-2xl transition-shadow duration-300 hover:shadow-emerald-950/40 ${
          isExpanded
            ? 'w-full max-w-[1040px] px-4 sm:px-6 py-2.5'
            : 'w-auto px-3.5 py-2'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          {/* =========================================================================
              COLLAPSED STATE: Shows App Logo + 4 Option Logos + Live Indicator
             ========================================================================= */}
          {!isExpanded ? (
            <div className="flex items-center gap-2.5 select-none">
              {/* App Brand Logo */}
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="w-7 h-7 rounded-xl bg-[#1F4D3A] text-white flex items-center justify-center font-bold text-xs shadow-xs hover:scale-110 transition-transform cursor-pointer"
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

              <div className="w-px h-4 bg-white/20" />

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
                      className={`relative w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                        isActive
                          ? 'bg-emerald-500/25 text-emerald-400 ring-1 ring-emerald-500/40 shadow-xs scale-105'
                          : 'text-white/60 hover:text-white hover:bg-white/10'
                      }`}
                      title={item.label}
                    >
                      <Icon size={15} />
                      {isActive && (
                        <span className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-emerald-400" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="w-px h-4 bg-white/20" />

              {/* Status Dot / Live Indicator */}
              <div
                className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/10 text-white/90 text-[11px] font-medium"
                title={`System: ${backendOnline === true ? 'Online' : backendOnline === false ? 'Offline' : 'Connecting'}`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    backendOnline === true
                      ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                      : backendOnline === false
                      ? 'bg-rose-500'
                      : 'bg-amber-400 animate-pulse'
                  }`}
                />
              </div>

              {/* User Avatar Mini Glyph (if logged in) */}
              {isAuthenticated && user && (
                <div
                  className="w-6 h-6 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-[10px] uppercase shadow-xs ring-1 ring-emerald-400/40"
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
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.18 }}
              className="w-full flex items-center justify-between gap-4"
            >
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
                    <span className="font-extrabold text-base tracking-tight text-white">
                      QRStudio
                    </span>
                    <span className="hidden sm:inline-flex text-[10px] font-bold tracking-wider uppercase px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-md">
                      SaaS
                    </span>
                  </div>
                </button>
              </div>

              {/* Center Navigation Tabs with Full Labels (Desktop) */}
              <nav className="hidden md:flex items-center gap-1 bg-white/10 p-1 rounded-2xl border border-white/10 shadow-inner">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-emerald-600 text-white shadow-xs font-bold'
                          : 'text-white/70 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <Icon size={14} className={isActive ? 'text-white' : 'text-emerald-400'} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Right Action Controls */}
              <div className="flex items-center gap-2.5">
                {/* Live System Status */}
                <div
                  className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-white text-xs font-medium border border-white/10"
                  role="status"
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      backendOnline === true
                        ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                        : backendOnline === false
                        ? 'bg-rose-500'
                        : 'bg-amber-400 animate-pulse'
                    }`}
                  />
                  <span className="text-[11px] font-semibold text-white/90">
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
                      className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 bg-white/10 border border-white/15 rounded-2xl hover:border-emerald-400/60 transition-all shadow-xs cursor-pointer text-white"
                      aria-expanded={isUserMenuOpen}
                    >
                      <div className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs uppercase shadow-xs">
                        {user.full_name ? user.full_name.charAt(0) : user.email.charAt(0)}
                      </div>
                      <div className="text-left hidden sm:block">
                        <span className="block text-xs font-bold text-white leading-none truncate max-w-[100px]">
                          {user.full_name || user.email.split('@')[0]}
                        </span>
                        <div className="mt-0.5">{getTierBadge(user.plan_tier)}</div>
                      </div>
                      <ChevronDown size={14} className="text-white/70" />
                    </button>

                    {/* User Dropdown Menu */}
                    {isUserMenuOpen && (
                      <div className="absolute right-0 mt-2 w-56 bg-[#16211B] border border-white/15 rounded-2xl shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 text-white">
                        <div className="px-3 py-2 border-b border-white/10 mb-1">
                          <p className="text-xs font-bold text-white truncate">
                            {user.full_name || 'My Account'}
                          </p>
                          <p className="text-[11px] text-white/60 truncate">{user.email}</p>
                          <div className="mt-1.5 flex items-center gap-1.5">
                            {getTierBadge(user.plan_tier)}
                            <span className="text-[11px] text-white/60">Subscriber</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            onNavigate('account');
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-white/90 hover:bg-white/10 transition-colors cursor-pointer text-left"
                        >
                          <UserIcon size={14} className="text-emerald-400" />
                          <span>Account & Quotas</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            onNavigate('account');
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-white/90 hover:bg-white/10 transition-colors cursor-pointer text-left"
                        >
                          <Key size={14} className="text-emerald-400" />
                          <span>Developer API Keys</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            onNavigate('pricing');
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-white/90 hover:bg-white/10 transition-colors cursor-pointer text-left"
                        >
                          <Sparkles size={14} className="text-emerald-400" />
                          <span>Upgrade Plan</span>
                        </button>

                        <div className="border-t border-white/10 my-1" />

                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer text-left"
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
                      className="px-3 py-1.5 text-xs sm:text-sm font-semibold text-white/80 hover:text-white transition-colors cursor-pointer"
                    >
                      Log In
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('register')}
                      className="px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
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
                  className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/10 md:hidden cursor-pointer"
                  aria-label="Toggle Navigation"
                >
                  {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                </button>
              </div>
            </motion.div>
          )}
        </div>

        {/* Mobile Drawer Menu when expanded */}
        <AnimatePresence>
          {isExpanded && isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden border-t border-white/10 mt-3 pt-3 pb-2 space-y-1.5"
            >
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
                    className="w-full text-left px-3 py-2 rounded-xl text-sm font-bold text-white hover:bg-white/10 flex items-center gap-2.5"
                  >
                    <Icon size={16} className="text-emerald-400" />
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
                  className="w-full text-left px-3 py-2 rounded-xl text-sm font-bold text-white hover:bg-white/10 flex items-center gap-2.5"
                >
                  <UserIcon size={16} className="text-emerald-400" />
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
                  className="w-full text-left px-3 py-2 rounded-xl text-sm font-semibold text-white/70 hover:bg-white/10"
                >
                  How it works
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </header>
  );
};
