import React, { useState } from 'react';
import { QRCodeLogoForm } from '../components/QRCodeLogoForm';
import { QRCodeLogoPreview } from '../components/QRCodeLogoPreview';
import { DynamicQRManager } from '../components/DynamicQRManager';
import { DoodleBackground } from '../components/DoodleBackground';
import { NotchedPanel } from '../components/NotchedPanel';
import { ModeSelector } from '../components/ModeSelector';
import { useGenerateQRCodeLogo } from '../hooks/useGenerateQRCodeLogo';
import { isConfigContentValid } from '../utils/payload';
import { ExternalLink, BarChart2, HelpCircle, X } from 'lucide-react';
import { DynamicQRItem } from '../types/qrLogo';

export const QRCodeLogoPage: React.FC = () => {
  const [isDynamicManagerOpen, setIsDynamicManagerOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const {
    logoFile,
    logoPreviewUrl,
    config,
    tileLimits,
    result,
    isGenerating,
    isStale,
    error,
    backendOnline,
    setLogoFile,
    updateConfig,
    applyPreset,
    loadSampleLogo,
    generate,
    downloadResult,
    resetAll,
  } = useGenerateQRCodeLogo();

  const hasPayload = isConfigContentValid(config);
  const isShapeMode = config.studioMode === 'shape_silhouette';
  const canGenerate = isShapeMode ? Boolean(logoFile && hasPayload) : Boolean(hasPayload);

  const handleSelectDynamicQR = (item: DynamicQRItem) => {
    updateConfig({
      contentType: 'url',
      payload: item.short_url,
    });
  };

  return (
    <div className="min-h-screen bg-[#fcfbf7] text-[#18181b] relative font-sans flex flex-col selection:bg-[#fed766] selection:text-[#18181b]">
      {/* Hand-Drawn Doodle Background Layer */}
      <DoodleBackground />

      {/* Main Content Area (Sharp UI above blurred background) */}
      <div className="relative z-10 flex flex-col flex-1">
        {/* Compact Product Header */}
        <header className="w-full bg-[#fcfbf7]/95 backdrop-blur-xs border-b-2 border-[#18181b] sticky top-0 z-40">
          <div className="max-w-[1040px] mx-auto px-2.5 sm:px-6 py-2 flex items-center justify-between gap-1.5 sm:gap-2">
            {/* Brand Logo & Name */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <div
                className="w-9 h-9 rounded-xl bg-[#18181b] text-white flex items-center justify-center font-black text-base shadow-[2px_2px_0px_#18181b] border-2 border-[#18181b]"
                aria-hidden="true"
              >
                <svg className="w-5 h-5 text-[#fed766]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                  <circle cx="17.5" cy="17.5" r="2.5" fill="currentColor" />
                </svg>
              </div>
              <span className="font-extrabold text-sm sm:text-lg tracking-tight text-[#18181b]">
                QR Logo Studio
              </span>
            </div>

            {/* Navigation Actions */}
            <div className="flex items-center gap-1.5 sm:gap-2.5">
              {/* How it works button - reachable on mobile via compact outlined button, >=44px touch target */}
              <button
                type="button"
                onClick={() => setIsHelpOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold text-[#18181b] bg-white border-2 border-[#18181b] shadow-[2px_2px_0px_#18181b] hover:bg-[#faf8f2] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fed766] transition-all cursor-pointer"
                title="How it works"
                aria-label="How it works"
              >
                <HelpCircle size={15} aria-hidden="true" className="shrink-0 text-[#18181b]" />
                <span className="hidden sm:inline">How it works</span>
              </button>

              {/* Dynamic QRs button - reachable on mobile, >=44px touch target */}
              <button
                type="button"
                onClick={() => setIsDynamicManagerOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold text-[#18181b] bg-white border-2 border-[#18181b] shadow-[2px_2px_0px_#18181b] hover:bg-[#faf8f2] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fed766] transition-all cursor-pointer"
                title="Manage Dynamic QR Links & Scan Analytics"
                aria-label="Dynamic QRs"
              >
                <BarChart2 size={15} aria-hidden="true" className="text-emerald-700 shrink-0" />
                <span className="hidden sm:inline">Dynamic QRs</span>
              </button>

              {/* Backend Status Pill - coherent outlined style, >=44px touch target/height, accessible name and non-color indicator */}
              <div
                className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold text-[#18181b] bg-white border-2 border-[#18181b] shadow-[2px_2px_0px_#18181b]"
                role="status"
                aria-live="polite"
                title={`API Status: ${backendOnline === true ? 'Connected' : backendOnline === false ? 'Offline' : 'Connecting'}`}
              >
                <span
                  aria-hidden="true"
                  className={`w-2.5 h-2.5 rounded-full border border-[#18181b] shrink-0 ${
                    backendOnline === true
                      ? 'bg-emerald-500'
                      : backendOnline === false
                      ? 'bg-rose-500'
                      : 'bg-[#fed766] animate-pulse'
                  }`}
                />
                <span className="text-[10px] sm:text-[11px] font-extrabold text-[#18181b]">
                  {backendOnline === true ? (
                    <>
                      <span className="sm:hidden">ON</span>
                      <span className="hidden sm:inline">API Connected</span>
                    </>
                  ) : backendOnline === false ? (
                    <>
                      <span className="sm:hidden">OFF</span>
                      <span className="hidden sm:inline">Offline</span>
                    </>
                  ) : (
                    <>
                      <span className="sm:hidden">...</span>
                      <span className="hidden sm:inline">Connecting</span>
                    </>
                  )}
                </span>
                <span className="sr-only">
                  {backendOnline === true ? 'API Connected' : backendOnline === false ? 'API Offline' : 'API Connecting'}
                </span>
              </div>

              {/* API Docs - preserves existing responsive visibility (hidden md:inline-flex), >=44px height */}
              <a
                href="http://127.0.0.1:8000/docs"
                target="_blank"
                rel="noreferrer"
                className="hidden md:inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold text-[#18181b] bg-white border-2 border-[#18181b] shadow-[2px_2px_0px_#18181b] hover:bg-[#faf8f2] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fed766] transition-all cursor-pointer"
                title="FastAPI Interactive Swagger Docs"
                aria-label="API Docs (opens in new tab)"
              >
                <span>API Docs</span>
                <ExternalLink size={13} aria-hidden="true" className="shrink-0 text-[#18181b]" />
              </a>
            </div>
          </div>
        </header>

        {/* Compact Hero Headline Section with Background-Derived Visual Personality */}
        <section className="pt-5 sm:pt-8 pb-3 sm:pb-4 text-center px-3 sm:px-4 max-w-3xl mx-auto flex flex-col items-center">
          {/* Subtle Studio Pill Tag Echoing Background Motifs */}
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-[#fcfbf7]/90 backdrop-blur-xs border-2 border-[#18181b] shadow-[2px_2px_0px_#18181b] mb-2.5 sm:mb-3 select-none">
            <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-[#deb026] border border-[#18181b]" />
            <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#18181b]">
              Artistic QR Studio
            </span>
            <span aria-hidden="true" className="text-xs">✨</span>
          </div>

          <h1 className="text-2xl sm:text-4xl md:text-5xl lg:text-[3.25rem] font-black text-[#18181b] tracking-tight leading-tight flex flex-wrap items-center justify-center gap-x-2 sm:gap-x-3 gap-y-1.5">
            <span className="bg-[#fcfbf7]/85 backdrop-blur-xs px-2.5 py-0.5 rounded-xl border border-[#18181b]/15 shadow-2xs">Small code.</span>
            <span className="relative inline-block">
              <span className="relative z-10 px-2.5 sm:px-3 py-0.5 rounded-xl sm:rounded-2xl bg-[#deb026] border-2 border-[#18181b] shadow-[2px_2px_0px_#18181b] sm:shadow-[3px_3px_0px_#18181b] inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap text-[#18181b]">
                <span>Big personality.</span>
                <svg
                  aria-hidden="true"
                  className="w-4 h-4 sm:w-5 sm:h-5 text-[#18181b] shrink-0"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  {/* Playful rounded cross icon matching background motif */}
                  <path d="M10 3a2 2 0 0 1 4 0v5h5a2 2 0 1 1 0 4h-5v5a2 2 0 1 1-4 0v-5H5a2 2 0 1 1 0-4h5V3z" />
                </svg>
              </span>
            </span>
          </h1>

          <div className="mt-3 sm:mt-3.5 max-w-lg mx-auto">
            <p className="text-xs sm:text-sm md:text-base text-[#18181b] font-bold inline-block px-3 sm:px-3.5 py-1.5 rounded-xl bg-[#fcfbf7]/90 backdrop-blur-xs border border-[#18181b]/15 shadow-2xs">
              Create custom QR codes with your logo, colors, and style.
            </p>
          </div>
        </section>

        {/* Workspace: Signature Notched Outer Panel enclosing Full Form & Preview */}
        <main className="w-full px-4 sm:px-8 pb-16 flex-1">
          <NotchedPanel
            modeSelector={
              <ModeSelector
                currentMode={config.studioMode || 'center_logo'}
                onModeChange={(mode) => updateConfig({ studioMode: mode })}
                disabled={isGenerating}
              />
            }
          >
            {/* Desktop 2-Column Grid / Mobile Stacked Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-6 lg:gap-8 items-start">
              {/* Left Column: Natural scrolling long form */}
              <div className="min-w-0">
                <QRCodeLogoForm
                  config={config}
                  limits={tileLimits}
                  onConfigChange={updateConfig}
                  onApplyPreset={applyPreset}
                  logoFile={logoFile}
                  logoPreviewUrl={logoPreviewUrl}
                  onLogoFileSelect={setLogoFile}
                  onLoadSampleLogo={loadSampleLogo}
                  onSubmit={generate}
                  onResetAll={resetAll}
                  isGenerating={isGenerating}
                  error={error}
                  backendOnline={backendOnline}
                />
              </div>

              {/* Right Column: Preview & Diagnostics (Sticky when viewport allows) */}
              <div className="lg:sticky lg:top-20 self-start min-w-0">
                <QRCodeLogoPreview
                  result={result}
                  logoPreviewUrl={logoPreviewUrl}
                  isGenerating={isGenerating}
                  isStale={isStale}
                  onDownload={downloadResult}
                  selectedDownloadFormat={config.downloadFormat}
                  onDownloadFormatChange={(fmt) => updateConfig({ downloadFormat: fmt })}
                  onRegenerate={generate}
                  onGenerate={generate}
                  canGenerate={canGenerate}
                />
              </div>
            </div>
          </NotchedPanel>
        </main>

        {/* Compact Footer */}
        <footer className="w-full border-t border-slate-200/80 py-4 text-center text-xs text-slate-500 bg-[#fcfbf7]">
          <p>
            QR Logo Studio — High-precision brand badges and artistic dot-matrix QR codes with measured Reed-Solomon error-correction budgets.
          </p>
        </footer>
      </div>

      {/* Dynamic QR & Tracking Analytics Modal */}
      <DynamicQRManager
        isOpen={isDynamicManagerOpen}
        onClose={() => setIsDynamicManagerOpen(false)}
        onSelectDynamicQR={handleSelectDynamicQR}
      />

      {/* "How it works" Modal */}
      {isHelpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#18181b]/50 backdrop-blur-xs">
          <div className="bg-white border-2 border-[#18181b] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-hard relative">
            <button
              type="button"
              onClick={() => setIsHelpOpen(false)}
              className="absolute top-4 right-4 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-[#18181b] hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fed766]"
              aria-label="Close dialog"
            >
              <X size={20} aria-hidden="true" />
            </button>

            <h3 className="text-xl font-extrabold text-[#18181b] tracking-tight mb-2">
              How QR Logo Studio works
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 mb-6">
              Generate scannable, high-personality QR codes with your brand identity in three simple steps:
            </p>

            <div className="space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-xl bg-[#fed766] border border-[#18181b] text-[#18181b] flex items-center justify-center font-extrabold text-sm shrink-0">
                  1
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#18181b]">Choose your mode & content</h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Select Center Logo, Logo Silhouette, or Classic Styled. Choose your payload type (Website, vCard, Wi-Fi, WhatsApp, etc.).
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-xl bg-[#fed766] border border-[#18181b] text-[#18181b] flex items-center justify-center font-extrabold text-sm shrink-0">
                  2
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#18181b]">Customize style & colors</h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Upload your brand logo, pick from custom body shapes and eye styles, and adjust colors with solid or gradient options.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-xl bg-[#fed766] border border-[#18181b] text-[#18181b] flex items-center justify-center font-extrabold text-sm shrink-0">
                  3
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#18181b]">Generate & export</h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Click Generate to verify optical camera readability, check Reed-Solomon margins, and download high-resolution PNG, SVG, or WEBP.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsHelpOpen(false)}
              className="mt-6 w-full py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-[#fed766] text-[#18181b] border-2 border-[#18181b] shadow-hard-sm hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
            >
              Got it, let's create!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
