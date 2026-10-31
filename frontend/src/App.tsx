import React, { useState, useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import { AppHeader, AppView } from './components/common/AppHeader';
import { AppFooter } from './components/common/AppFooter';
import { QRCodeLogoPage } from './pages/QRCodeLogoPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { PricingPage } from './pages/PricingPage';
import { AccountPage } from './pages/AccountPage';
import { DynamicCampaignsPage } from './pages/DynamicCampaignsPage';
import { qrLogoApi } from './services/qrLogoApi';
import { InteractiveGridBackground } from './components/InteractiveGridBackground';

const AppContent: React.FC = () => {
  const [currentView, setCurrentView] = useState<AppView>('studio');
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  // Sync with window.location.hash for shareable URLs and browser navigation
  useEffect(() => {
    const parseHash = (): AppView => {
      const hash = window.location.hash.replace('#/', '').replace('#', '').trim().toLowerCase();
      if (['studio', 'campaigns', 'pricing', 'account', 'login', 'register'].includes(hash)) {
        return hash as AppView;
      }
      return 'studio';
    };

    setCurrentView(parseHash());

    const handleHashChange = () => {
      setCurrentView(parseHash());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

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
