import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
} from 'framer-motion';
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

export type AppView =
  | 'studio'
  | 'campaigns'
  | 'pricing'
  | 'account'
  | 'login'
  | 'register'
  | 'verify';

interface AppHeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  backendOnline: boolean | null;
  onOpenTemplates?: () => void;
  onOpenHelp?: () => void;
}

const SPRING = {
  type: 'spring' as const,
  stiffness: 350,
  damping: 30,
  mass: 1,
};

const TRANSITION = {
  ...SPRING,
  layout: SPRING,
  opacity: { duration: 0.15, ease: 'easeOut' as const },
};

const REVEAL = {
  initial: { opacity: 0, x: -6 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -4 },
};

const buttonClass =
  'cursor-pointer rounded-full transition-colors duration-150 ' +
  'focus-visible:outline-none focus-visible:ring-2 ' +
  'focus-visible:ring-[#1F4D3A]/50 focus-visible:ring-offset-2';

const menuItemClass =
  'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl ' +
  'text-xs font-semibold text-[#16211B] hover:bg-[#EBE8DF] ' +
  'transition-colors duration-150 cursor-pointer text-left ' +
  'focus-visible:outline-none focus-visible:ring-2 ' +
  'focus-visible:ring-[#1F4D3A]/50';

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
    <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#E6EFE8] text-[#1F4D3A]">
      Free
    </span>
  );
};

export const AppHeader: React.FC<AppHeaderProps> = ({
  currentView,
  onNavigate,
  backendOnline,
  onOpenTemplates,
  onOpenHelp,
}) => {
  const { user, isAuthenticated, logout } = useAuth();

  const [isHovered, setIsHovered] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const islandRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const userMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);

  const layoutId = useId();
  const userMenuId = useId();
  const mobileMenuId = useId();

  const isExpanded =
    isHovered ||
    isFocusWithin ||
    isUserMenuOpen ||
    isMobileMenuOpen;

  const statusLabel =
    backendOnline === true
      ? 'Online'
      : backendOnline === false
        ? 'Offline'
        : 'Connecting';

  const statusColor =
    backendOnline === true
      ? 'bg-[#10B981]'
      : backendOnline === false
        ? 'bg-rose-500'
        : 'bg-amber-400 motion-safe:animate-pulse';

  const clearHoverTimeout = () => {
    if (hoverTimeoutRef.current !== null) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;

      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(target)
      ) {
        setIsUserMenuOpen(false);
      }

      if (
        islandRef.current &&
        !islandRef.current.contains(target)
      ) {
        setIsMobileMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);

      if (hoverTimeoutRef.current !== null) {
        clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

  const handleMouseEnter = () => {
    clearHoverTimeout();
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    clearHoverTimeout();

    // Menus independently keep the capsule expanded.
    // This avoids stale menu state inside the timeout.
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHovered(false);
      hoverTimeoutRef.current = null;
    }, 200);
  };

  const handleNavigate = (view: AppView) => {
    setIsUserMenuOpen(false);
    setIsMobileMenuOpen(false);
    onNavigate(view);
  };

  const handleLogout = async () => {
    clearHoverTimeout();
    setIsUserMenuOpen(false);
    setIsMobileMenuOpen(false);
    setIsHovered(false);

    const activeElement = document.activeElement;
    if (
      activeElement instanceof HTMLElement &&
      islandRef.current?.contains(activeElement)
    ) {
      activeElement.blur();
    }

    setIsFocusWithin(false);
    await logout();
    onNavigate('studio');
  };

  const navItems = [
    {
      id: 'studio',
      label: 'Studio',
      icon: QrCode,
      onClick: () => handleNavigate('studio'),
    },
    {
      id: 'campaigns',
      label: 'Dynamic QRs',
      icon: BarChart3,
      onClick: () => handleNavigate('campaigns'),
    },
    {
      id: 'templates',
      label: 'Templates',
      icon: Layers,
      onClick: () => {
        setIsMobileMenuOpen(false);
        onOpenTemplates?.();
      },
    },
    {
      id: 'pricing',
      label: 'Pricing',
      icon: CreditCard,
      onClick: () => handleNavigate('pricing'),
    },
  ] as const;

  return (
    <MotionConfig transition={TRANSITION} reducedMotion="user">
      <LayoutGroup id={layoutId}>
        {/* A stable header height prevents content below from jumping. */}
        <header className="sticky top-3 sm:top-4 z-50 h-[68px] w-full flex justify-center items-start px-4 pointer-events-none">
          <motion.div
            ref={islandRef}
            layout
            initial={false}
            transition={TRANSITION}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onFocusCapture={() => {
              clearHoverTimeout();
              setIsFocusWithin(true);
            }}
            onBlurCapture={(event) => {
              if (
                !event.currentTarget.contains(
                  event.relatedTarget as Node | null,
                )
              ) {
                setIsFocusWithin(false);
              }
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return;

              if (isUserMenuOpen) {
                setIsUserMenuOpen(false);
                userMenuButtonRef.current?.focus();
              } else if (isMobileMenuOpen) {
                setIsMobileMenuOpen(false);
                mobileMenuButtonRef.current?.focus();
              }
            }}
            className={`pointer-events-auto relative flex items-center justify-between gap-2 border-2 bg-[#FAF9F5]/95 backdrop-blur-md text-[#16211B] shadow-xs select-none ${
              isExpanded
                ? 'w-full max-w-[1040px] px-3 sm:px-5 lg:px-7 py-3'
                : 'w-fit max-w-full px-3 sm:px-4 py-2'
            }`}
            style={{
              borderRadius: 999,
              borderColor: isExpanded
                ? 'rgba(31, 77, 58, 0.3)'
                : '#EBE8DF',
            }}
          >
            {/* Brand */}
            <motion.div layout="position" className="shrink-0">
              <motion.button
                layout
                type="button"
                onClick={() => handleNavigate('studio')}
                className={`${buttonClass} relative flex items-center text-left group`}
                aria-label="QRStudio Home"
                title="QRStudio Home"
              >
                <motion.div
                  layout="position"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#1F4D3A] text-white flex items-center justify-center shadow-xs shrink-0"
                >
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    aria-hidden="true"
                  >
                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    <circle
                      cx="17.5"
                      cy="17.5"
                      r="2.5"
                      fill="currentColor"
                    />
                  </svg>
                </motion.div>

                <AnimatePresence initial={false} mode="popLayout">
                  {isExpanded && (
                    <motion.span
                      key="brand-title"
                      layout="position"
                      {...REVEAL}
                      className="ml-2.5 hidden lg:flex items-center gap-2 whitespace-nowrap"
                    >
                      <span className="font-extrabold text-base tracking-tight font-display">
                        QRStudio
                      </span>
                      <span className="inline-flex text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 bg-[#EBE8DF] text-[#1F4D3A] border border-[#DFDCD3] rounded-full">
                        SaaS
                      </span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </motion.div>

            {/* Desktop navigation */}
            <motion.div
              layout="position"
              className="hidden md:flex items-center gap-1.5 shrink-0"
            >
              <motion.div
                layout="position"
                className="w-px h-5 bg-[#DFDCD3] shrink-0"
              />

              <motion.nav
                layout
                aria-label="Main navigation"
                className="flex items-center gap-1"
              >
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentView === item.id;

                  return (
                    <motion.button
                      key={item.id}
                      layout
                      type="button"
                      onClick={item.onClick}
                      aria-label={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      title={item.label}
                      whileTap={{ scale: 0.96 }}
                      className={`${buttonClass} relative flex items-center justify-center h-9 ${
                        isExpanded ? 'px-2.5 lg:px-3.5' : 'px-2.5'
                      } ${
                        isActive
                          ? 'bg-[#1F4D3A] text-white shadow-xs'
                          : 'text-[#4B5563] hover:text-[#16211B] hover:bg-[#EBE8DF]/70'
                      }`}
                    >
                      <motion.span
                        layout="position"
                        className="flex items-center justify-center shrink-0"
                      >
                        <Icon size={15} aria-hidden="true" />
                      </motion.span>

                      <AnimatePresence initial={false} mode="popLayout">
                        {isExpanded && (
                          <motion.span
                            key={`${item.id}-label`}
                            layout="position"
                            {...REVEAL}
                            className="hidden lg:block ml-1.5 text-sm font-medium whitespace-nowrap"
                          >
                            {item.label}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.button>
                  );
                })}
              </motion.nav>

              <motion.div
                layout="position"
                className="w-px h-5 bg-[#DFDCD3] shrink-0"
              />
            </motion.div>

            {/* Status + auth */}
            <motion.div
              layout
              className="relative flex items-center gap-2 sm:gap-2.5 shrink-0"
            >
              {/* Persistent status dot; only its label enters/exits. */}
              <motion.div
                layout
                role="status"
                aria-label={`System: ${statusLabel}`}
                title={`System: ${statusLabel}`}
                className="relative flex items-center justify-center px-2.5 py-1.5 rounded-full bg-[#EBE8DF] border border-[#DFDCD3] text-[#1F4D3A]"
              >
                <motion.span
                  layout="position"
                  className={`block w-2 h-2 rounded-full shrink-0 ${statusColor}`}
                />

                <AnimatePresence initial={false} mode="popLayout">
                  {isExpanded && (
                    <motion.span
                      key="status-label"
                      layout="position"
                      {...REVEAL}
                      aria-hidden="true"
                      className="hidden lg:block ml-1.5 text-[11px] font-semibold whitespace-nowrap"
                    >
                      {statusLabel}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.div>

              <motion.div
                ref={userMenuRef}
                layout
                className="relative flex items-center"
              >
                <AnimatePresence initial={false} mode="popLayout">
                  {isAuthenticated && user ? (
                    <motion.div
                      key="authenticated"
                      layout
                      initial={{ opacity: 0, x: 6 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 6 }}
                      className="relative"
                    >
                      <motion.button
                        ref={userMenuButtonRef}
                        layout
                        type="button"
                        onClick={() => {
                          if (!isExpanded) {
                            handleNavigate('account');
                            return;
                          }

                          setIsMobileMenuOpen(false);
                          setIsUserMenuOpen((open) => !open);
                        }}
                        whileTap={{ scale: 0.97 }}
                        aria-label={
                          isExpanded
                            ? 'Open account options'
                            : 'View account'
                        }
                        aria-expanded={isUserMenuOpen}
                        aria-controls={userMenuId}
                        title={`${user.full_name || user.email} (View Account)`}
                        className={`${buttonClass} relative flex items-center border ${
                          isExpanded
                            ? 'pl-1.5 pr-2.5 py-1.5 bg-[#FAF9F5] border-[#DFDCD3] hover:border-[#1F4D3A]/40 shadow-2xs'
                            : 'p-0 border-transparent'
                        }`}
                      >
                        <motion.span
                          layout="position"
                          className="w-7 h-7 rounded-full bg-[#1F4D3A] text-white flex items-center justify-center font-bold text-xs uppercase shadow-2xs shrink-0"
                        >
                          {user.full_name
                            ? user.full_name.charAt(0)
                            : user.email.charAt(0)}
                        </motion.span>

                        <AnimatePresence initial={false} mode="popLayout">
                          {isExpanded && (
                            <motion.span
                              key="profile-details"
                              layout="position"
                              {...REVEAL}
                              className="ml-2 flex items-center gap-2"
                            >
                              <span className="hidden sm:block text-left">
                                <span className="block text-xs font-semibold leading-none truncate max-w-[100px]">
                                  {user.full_name ||
                                    user.email.split('@')[0]}
                                </span>
                                <span className="block mt-0.5">
                                  {getTierBadge(user.plan_tier)}
                                </span>
                              </span>

                              <motion.span
                                animate={{
                                  rotate: isUserMenuOpen ? 180 : 0,
                                }}
                                className="flex text-[#4B5563]"
                              >
                                <ChevronDown
                                  size={14}
                                  aria-hidden="true"
                                />
                              </motion.span>
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </motion.button>

                      <AnimatePresence>
                        {isUserMenuOpen && (
                          <motion.div
                            id={userMenuId}
                            key="user-dropdown"
                            layout="position"
                            initial={{ opacity: 0, y: -6, scale: 0.97 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -4, scale: 0.98 }}
                            style={{ transformOrigin: 'top right' }}
                            className="absolute right-0 top-full mt-2 w-56 bg-[#FAF9F5] border border-[#DFDCD3] rounded-2xl shadow-elevated p-1.5 z-50"
                          >
                            <div className="px-3 py-2 border-b border-[#DFDCD3] mb-1">
                              <p className="text-xs font-bold truncate">
                                {user.full_name || 'My Account'}
                              </p>
                              <p className="text-[11px] text-[#4B5563] truncate">
                                {user.email}
                              </p>
                              <div className="mt-1.5 flex items-center gap-1.5">
                                {getTierBadge(user.plan_tier)}
                                <span className="text-[11px] text-[#4B5563]">
                                  Subscriber
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleNavigate('account')}
                              className={menuItemClass}
                            >
                              <UserIcon
                                size={14}
                                className="text-[#1F4D3A]"
                              />
                              <span>Account & Quotas</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleNavigate('account')}
                              className={menuItemClass}
                            >
                              <Key
                                size={14}
                                className="text-[#1F4D3A]"
                              />
                              <span>Developer API Keys</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleNavigate('pricing')}
                              className={menuItemClass}
                            >
                              <Sparkles
                                size={14}
                                className="text-[#1F4D3A]"
                              />
                              <span>Upgrade Plan</span>
                            </button>

                            <div className="border-t border-[#DFDCD3] my-1" />

                            <button
                              type="button"
                              onClick={handleLogout}
                              className={`${menuItemClass} !text-rose-600 hover:!bg-rose-50`}
                            >
                              <LogOut size={14} />
                              <span>Sign Out</span>
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  ) : isExpanded ? (
                    <motion.div
                      key="guest-auth"
                      layout
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 6 }}
                      className="flex items-center gap-1 sm:gap-2"
                    >
                      <motion.button
                        layout="position"
                        type="button"
                        onClick={() => handleNavigate('login')}
                        whileTap={{ scale: 0.97 }}
                        className={`${buttonClass} px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-[#4B5563] hover:text-[#16211B] hover:bg-[#EBE8DF]/70 whitespace-nowrap`}
                      >
                        Log In
                      </motion.button>

                      <motion.button
                        layout="position"
                        type="button"
                        onClick={() => handleNavigate('register')}
                        whileTap={{ scale: 0.95 }}
                        className={`${buttonClass} px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold bg-[#1F4D3A] hover:bg-[#183F2F] text-white shadow-xs whitespace-nowrap`}
                      >
                        Start Free
                      </motion.button>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </motion.div>

              {/* Always available on touch devices, even when collapsed. */}
              <motion.button
                ref={mobileMenuButtonRef}
                layout="position"
                type="button"
                onClick={() => {
                  setIsUserMenuOpen(false);
                  setIsMobileMenuOpen((open) => !open);
                }}
                whileTap={{ scale: 0.9 }}
                aria-label={
                  isMobileMenuOpen
                    ? 'Close navigation'
                    : 'Open navigation'
                }
                aria-expanded={isMobileMenuOpen}
                aria-controls={mobileMenuId}
                className={`${buttonClass} relative w-8 h-8 flex items-center justify-center text-[#16211B] hover:bg-[#DFDCD3] md:hidden`}
              >
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span
                    key={isMobileMenuOpen ? 'close' : 'menu'}
                    initial={{ opacity: 0, rotate: -45, scale: 0.85 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, rotate: 45, scale: 0.85 }}
                    className="flex items-center justify-center"
                  >
                    {isMobileMenuOpen ? (
                      <X size={20} />
                    ) : (
                      <Menu size={20} />
                    )}
                  </motion.span>
                </AnimatePresence>
              </motion.button>
            </motion.div>

            {/* Mobile drawer */}
            <AnimatePresence>
              {isMobileMenuOpen && (
                <motion.div
                  id={mobileMenuId}
                  key="mobile-drawer"
                  layout="position"
                  initial={{ opacity: 0, y: -8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  style={{ transformOrigin: 'top center' }}
                  className="absolute top-full left-0 right-0 mt-2 bg-[#FAF9F5] border border-[#DFDCD3] rounded-2xl p-3 shadow-xl md:hidden space-y-1.5"
                >
                  <nav
                    aria-label="Mobile navigation"
                    className="space-y-1.5"
                  >
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = currentView === item.id;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={item.onClick}
                          aria-current={isActive ? 'page' : undefined}
                          className={`${menuItemClass} !text-sm ${
                            isActive ? 'bg-[#E6EFE8]' : ''
                          }`}
                        >
                          <Icon
                            size={16}
                            className="text-[#1F4D3A]"
                          />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}

                    {isAuthenticated && (
                      <button
                        type="button"
                        onClick={() => handleNavigate('account')}
                        className={`${menuItemClass} !text-sm`}
                      >
                        <UserIcon
                          size={16}
                          className="text-[#1F4D3A]"
                        />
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
                        className={`${menuItemClass} !text-sm !font-medium !text-[#4B5563]`}
                      >
                        How it works
                      </button>
                    )}
                  </nav>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </header>
      </LayoutGroup>
    </MotionConfig>
  );
};
