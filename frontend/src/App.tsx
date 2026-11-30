import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { getStoredToken } from './services/authApi';
import { AppHeader, AppView } from './components/common/AppHeader';
import { AppFooter } from './components/common/AppFooter';
import { QRCodeLogoPage } from './pages/QRCodeLogoPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { PricingPage } from './pages/PricingPage';
import { AccountPage } from './pages/AccountPage';
import { DynamicCampaignsPage } from './pages/DynamicCampaignsPage';
import { EnterpriseDashboardPage } from './pages/EnterpriseDashboardPage';
import { VisitingCardPage } from './pages/VisitingCardPage';
import { qrLogoApi } from './services/qrLogoApi';
import { InteractiveGridBackground } from './components/InteractiveGridBackground';

const AppContent: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [currentView, setCurrentView] = useState<AppView>(() => {
    const rawHash = window.location.hash.replace('#/', '').replace('#', '').trim().toLowerCase();
    const hash = rawHash.split('?')[0];
    if (['home', 'studio', 'campaigns', 'cards', 'enterprise', 'pricing', 'account', 'login', 'register', 'verify'].includes(hash)) {
      return hash as AppView;
    }
    return getStoredToken() ? 'campaigns' : 'home';
  });
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  // Sync with window.location.hash for shareable URLs and browser navigation
  useEffect(() => {
    const parseHash = (): AppView => {
      const rawHash = window.location.hash.replace('#/', '').replace('#', '').trim().toLowerCase();
      const hash = rawHash.split('?')[0];
      if (user?.account_type === 'enterprise' && (hash === 'studio' || hash === 'campaigns')) {
        return 'enterprise';
      }
      if (['home', 'studio', 'campaigns', 'cards', 'enterprise', 'pricing', 'account', 'login', 'register', 'verify'].includes(hash)) {
        return hash as AppView;
      }
      if (user?.account_type === 'enterprise') {
        return 'enterprise';
      }
      return getStoredToken() ? 'campaigns' : 'home';
    };

    setCurrentView(parseHash());

    const handleHashChange = () => {
      setCurrentView(parseHash());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [user]);

  // When user is confirmed authenticated on visit/login, direct them to their primary workspace
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      const rawHash = window.location.hash.replace('#/', '').replace('#', '').trim().toLowerCase();
      const hash = rawHash.split('?')[0];
      if (user?.account_type === 'enterprise') {
        if (!hash || hash === 'login' || hash === 'register' || hash === 'studio' || hash === 'campaigns') {
          navigateTo('enterprise');
        }
      } else {
        if (!hash || hash === 'login' || hash === 'register') {
          navigateTo('campaigns');
        }
      }
    }
  }, [isAuthenticated, isLoading, user]);

  // Health check polling
  useEffect(() => {
    let mounted = true;
    const check = async () => {
      const online = await qrLogoApi.checkHealth();
      if (mounted) setBackendOnline(online);
    };
    check();
    const interval = setInterval(check, 15000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const navigateTo = (view: AppView) => {
    setCurrentView(view);
    window.location.hash = `#/${view}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F5F4EF] text-[#16211B] relative flex flex-col font-sans selection:bg-[#E6EFE8] selection:text-[#1F4D3A]">
      {/* Dynamic QR background grid */}
      <div className="qr-grid-background" aria-hidden="true">
        <InteractiveGridBackground />
      </div>

      {/* Main Container Shell */}
      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Unified SaaS Navigation Header */}
        <AppHeader
          currentView={currentView}
          onNavigate={navigateTo}
          backendOnline={backendOnline}
          onOpenTemplates={() => {
            if (currentView !== 'studio') {
              navigateTo('studio');
            }
            setIsTemplatesOpen(true);
          }}
          onOpenHelp={() => setIsHelpOpen(true)}
        />

        {/* View Content Router with generous clearance below floating dynamic island */}
        <main className="flex-1 flex flex-col pt-8 sm:pt-12">
          {currentView === 'home' && (
            <HomePage onNavigate={navigateTo} />
          )}

          {currentView === 'studio' && (
            <QRCodeLogoPage
              hideHeader={true}
              onNavigate={navigateTo}
              isTemplatesOpenProp={isTemplatesOpen}
              onCloseTemplates={() => setIsTemplatesOpen(false)}
              isHelpOpenProp={isHelpOpen}
              onCloseHelp={() => setIsHelpOpen(false)}
            />
          )}

          {currentView === 'campaigns' && (
            <DynamicCampaignsPage onNavigate={navigateTo} />
          )}

          {currentView === 'cards' && (
            <VisitingCardPage onNavigate={navigateTo} />
          )}

          {currentView === 'enterprise' && (
            <EnterpriseDashboardPage onNavigate={navigateTo} />
          )}

          {currentView === 'pricing' && (
            <PricingPage onNavigate={navigateTo} />
          )}

          {currentView === 'account' && (
            <AccountPage onNavigate={navigateTo} />
          )}

          {currentView === 'login' && (
            <LoginPage onNavigate={navigateTo} />
          )}

          {currentView === 'register' && (
            <RegisterPage onNavigate={navigateTo} />
          )}

          {currentView === 'verify' && (
            <VerifyEmailPage onNavigate={navigateTo} />
          )}
        </main>

        {/* Unified SaaS Footer */}
        <AppFooter
          onNavigate={navigateTo}
          onOpenHelp={() => setIsHelpOpen(true)}
        />
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

export default App;
