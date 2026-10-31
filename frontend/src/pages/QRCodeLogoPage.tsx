import React, { useState } from 'react';
import {
  AlertCircle,
  X,
  User,
  RotateCcw,
  Sparkles,
  Download,
  Loader2,
} from 'lucide-react';
import { useGenerateQRCodeLogo, DEFAULT_CONFIG } from '../hooks/useGenerateQRCodeLogo';
import { ModeSelector } from '../components/ModeSelector';
import { DynamicQRManager } from '../components/DynamicQRManager';
import { WizardStepper, WizardStepId } from '../components/wizard/WizardStepper';
import { StepContent } from '../components/wizard/StepContent';
import { StepLogo } from '../components/wizard/StepLogo';
import { StepStyle } from '../components/wizard/StepStyle';
import { StepExport } from '../components/wizard/StepExport';
import { PersistentPreview } from '../components/wizard/PersistentPreview';
import type { DynamicQRItem } from '../types/qrLogo';
import { InteractiveGridBackground } from '../components/InteractiveGridBackground';


interface QRCodeLogoPageProps {
  hideHeader?: boolean;
  onNavigate?: (view: any) => void;
  isTemplatesOpenProp?: boolean;
  onCloseTemplates?: () => void;
  isHelpOpenProp?: boolean;
  onCloseHelp?: () => void;
}

export const QRCodeLogoPage: React.FC<QRCodeLogoPageProps> = ({
  hideHeader = false,
  onNavigate,
  isTemplatesOpenProp,
  onCloseTemplates,
  isHelpOpenProp,
  onCloseHelp,
}) => {
  const {
    logoFile,
    logoPreviewUrl,
    logoDimensions,
    config,
    tileLimits,
    result,
    isGenerating,
    isStale,
    error,
    backendOnline,
    setLogoFile,
    updateConfig,
    loadSampleLogo,
    generate,
    downloadResult,
    registry,
    selectContentType,
    updateContent,
    saveDynamic,
    needsDynamicSave,
    exportState,
    contentValidation,
    validation,
    maskPreview,
    isExtractingMask,
    maskExtractError,
    handlePreviewMask,
    clearMaskPreview,
  } = useGenerateQRCodeLogo({
    livePreview: true,
    previewDelayMs: 350,
    validationDelayMs: 1200,
  });

  const isExporting = exportState === 'updating';

  // Wizard Navigation State
  const [currentStep, setCurrentStep] = useState<WizardStepId>(1);
  const [completedSteps, setCompletedSteps] = useState<Set<WizardStepId>>(new Set());
  const [stepError, setStepError] = useState<string | null>(null);

  // Modals
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isDynamicManagerOpen, setIsDynamicManagerOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);

  const activeHelpOpen = isHelpOpenProp !== undefined ? isHelpOpenProp : isHelpOpen;
  const handleCloseHelp = () => {
    setIsHelpOpen(false);
    if (onCloseHelp) onCloseHelp();
  };

  const activeTemplatesOpen = isTemplatesOpenProp !== undefined ? isTemplatesOpenProp : isTemplatesOpen;
  const handleCloseTemplates = () => {
    setIsTemplatesOpen(false);
    if (onCloseTemplates) onCloseTemplates();
  };

  // Handle Dynamic QR selection
  const handleSelectDynamicQR = (item: DynamicQRItem) => {
    updateConfig({
      payload: item.destination_url,
      isDynamic: true,
      dynamicSlug: item.slug,
    });
  };

  // Step Validation & Forward Navigation Gating
  const handleNext = () => {
    setStepError(null);

    // Validate Step 1 (Content)
    if (currentStep === 1) {
      if (contentValidation && !contentValidation.valid) {
        const firstErr = Object.values(contentValidation.field_errors || {})[0];
        setStepError(firstErr || 'Please fill in required content fields before proceeding.');
        return;
      }
      if (!config.payload || !config.payload.trim()) {
        setStepError('Content payload cannot be empty.');
        return;
      }
      setCompletedSteps((prev) => new Set(prev).add(1));
      setCurrentStep(2);
      return;
    }

    // Validate Step 2 (Logo)
    if (currentStep === 2) {
      if (config.studioMode === 'shape_silhouette' && !logoFile) {
        setStepError('Logo Silhouette mode requires a silhouette shape image or mask.');
        return;
      }
      setCompletedSteps((prev) => new Set(prev).add(2));
      setCurrentStep(3);
      if (!result || isStale) {
        generate();
      }
      return;
    }

    // Validate Step 3 (Style)
    if (currentStep === 3) {
      setCompletedSteps((prev) => new Set(prev).add(3));
      setCurrentStep(4);
      return;
    }

    // Step 4 (Export Action)
    if (currentStep === 4) {
      if (!result || isStale) {
        generate();
        return;
      }
      downloadResult(config.downloadFormat || 'png');
    }
  };

  const handleBack = () => {
    setStepError(null);
    setCurrentStep((prev) => (Math.max(1, prev - 1) as WizardStepId));
  };

  const handleStepClick = (step: WizardStepId) => {
    setStepError(null);
    setCurrentStep(step);
    if (step >= 3 && (!result || isStale)) {
      generate();
    }
  };

  // Reset style settings while preserving content and uploaded logo
  const handleResetStyle = () => {
    updateConfig({
      colorMode: DEFAULT_CONFIG.colorMode,
      customColorType: DEFAULT_CONFIG.customColorType,
      solidColor: DEFAULT_CONFIG.solidColor,
      gradientType: DEFAULT_CONFIG.gradientType,
      gradientAngle: DEFAULT_CONFIG.gradientAngle,
      gradientStops: DEFAULT_CONFIG.gradientStops,
      gradientEnabled: DEFAULT_CONFIG.gradientEnabled,
      eyeFrameColor: DEFAULT_CONFIG.eyeFrameColor,
      eyeBallColor: DEFAULT_CONFIG.eyeBallColor,
      foregroundColor: DEFAULT_CONFIG.foregroundColor,
      backgroundColor: DEFAULT_CONFIG.backgroundColor,
      transparentBackground: DEFAULT_CONFIG.transparentBackground,
      bodyStyle: DEFAULT_CONFIG.bodyStyle,
      bodyRounding: DEFAULT_CONFIG.bodyRounding,
      smoothing: DEFAULT_CONFIG.smoothing,
      eyeFrameStyle: DEFAULT_CONFIG.eyeFrameStyle,
      eyeBallStyle: DEFAULT_CONFIG.eyeBallStyle,
      ctaFrameConfig: DEFAULT_CONFIG.ctaFrameConfig,
      centerLogoConfig: DEFAULT_CONFIG.centerLogoConfig,
      outputResolution: DEFAULT_CONFIG.outputResolution,
      skipScanValidation: DEFAULT_CONFIG.skipScanValidation,
      errorCorrection: DEFAULT_CONFIG.errorCorrection,
      tileSize: DEFAULT_CONFIG.tileSize,
      generationMode: DEFAULT_CONFIG.generationMode,
    });
  };

  return (
    <div className="min-h-screen bg-[#F5F4EF] text-[#16211B] relative flex flex-col font-sans selection:bg-[#E6EFE8] selection:text-[#1F4D3A]">
      {/* Faint QR-module grid background with center radial opacity fade */}
      <div className="qr-grid-background" aria-hidden="true">
        <InteractiveGridBackground />
      </div>

      {/* Main Container */}
      <div className="relative z-10 flex flex-col flex-1">
        {/* Navigation Header */}
        {!hideHeader && (
        <header className="w-full py-4 sm:py-5">
          <div className="max-w-[1180px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
            {/* Brand Logo & Name */}
            <div className="flex items-center gap-2.5 shrink-0">
              <div
                className="w-8 h-8 rounded-lg bg-[#1F4D3A] text-white flex items-center justify-center font-bold text-sm shadow-xs"
                aria-hidden="true"
              >
                <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                  <circle cx="17.5" cy="17.5" r="2.5" fill="currentColor" />
                </svg>
              </div>
              <span className="font-extrabold text-base tracking-tight text-[#16211B]">
                QR Logo Studio
              </span>
            </div>

            {/* Navigation Links */}
            <div className="flex items-center gap-3 sm:gap-6">
              <button
                type="button"
                onClick={() => setIsHelpOpen(true)}
                className="text-xs sm:text-sm font-medium text-[#4B5563] hover:text-[#16211B] transition-colors cursor-pointer"
              >
                How it works
              </button>

              <button
                type="button"
                onClick={() => setIsDynamicManagerOpen(true)}
                className="text-xs sm:text-sm font-medium text-[#4B5563] hover:text-[#16211B] transition-colors cursor-pointer"
              >
                Dynamic QRs
              </button>

              <button
                type="button"
                onClick={() => setIsTemplatesOpen(true)}
                className="text-xs sm:text-sm font-medium text-[#4B5563] hover:text-[#16211B] transition-colors cursor-pointer"
              >
                Templates
              </button>

              {/* Status Pill Badge */}
              <div
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F4EA] text-[#065F46] text-xs font-medium shadow-2xs"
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
                <span>
                  {backendOnline === true ? 'Connected' : backendOnline === false ? 'Offline' : 'Connecting'}
                </span>
              </div>

              {/* API Docs Link */}
              <a
                href="http://127.0.0.1:8000/docs"
                target="_blank"
                rel="noreferrer"
                className="text-xs sm:text-sm font-medium text-[#4B5563] hover:text-[#16211B] inline-flex items-center gap-1 transition-colors"
                title="FastAPI Interactive Swagger Docs"
              >
                <span>API Docs</span>
                <span className="text-[13px] leading-none">↗</span>
              </a>

              {/* My Account */}
              <button
                type="button"
                onClick={() => {
                  if (onNavigate) {
                    onNavigate('account');
                  } else {
                    setIsAccountOpen(true);
                  }
                }}
                className="text-xs sm:text-sm font-medium text-[#4B5563] hover:text-[#16211B] transition-colors cursor-pointer hidden md:inline-block"
              >
                My Account
              </button>
            </div>
          </div>
        </header>
        )}

        {/* Main Content Area */}
        <main className="w-full max-w-[1180px] mx-auto px-4 sm:px-6 flex-1 flex flex-col pb-10">
          {/* Hero Row: Left headline & Right segmented mode control */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8 sm:mb-10 pt-2 sm:pt-4">
            <div className="max-w-2xl">
              {/* Feature / Trust Pill */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#E6EFE8] text-[#1F4D3A] text-xs font-bold tracking-wider uppercase mb-3.5 border border-[#1F4D3A]/15 shadow-2xs">
                <Sparkles size={13} className="text-[#1F4D3A]" />
                <span>Next-Gen Branded QR Studio</span>
                <span className="w-1 h-1 rounded-full bg-[#1F4D3A]/30" />
                <span className="normal-case font-semibold text-[11px] text-[#1F4D3A]/80">100% Optical Pass Guarantee</span>
              </div>

              {/* Big Hero Headline */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-[#16211B] leading-[1.08] font-display">
                Generate QR codes that <span className="text-[#1F4D3A] underline decoration-[#1F4D3A]/30 decoration-wavy decoration-2">people actually scan.</span>
              </h1>

              {/* Sub-headline */}
              <p className="text-sm sm:text-base text-[#6B7468] mt-3.5 leading-relaxed max-w-xl">
                The all-in-one platform for custom logo silhouettes, dynamic URL redirects, and 4K vector exports. Turn static barcodes into memorable brand touchpoints.
              </p>
            </div>

            {/* Segmented Mode Control (Right-aligned in hero band) */}
            <div className="shrink-0 lg:pb-1">
              <ModeSelector
                currentMode={config.studioMode || 'center_logo'}
                onModeChange={(mode) => updateConfig({ studioMode: mode })}
                disabled={isGenerating}
              />
            </div>
          </div>

          {/* Two-Card Responsive Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Card: 7 Columns - The Wizard Card */}
            <div className="lg:col-span-7 bg-white rounded-[28px] border border-[#E4E2D9] p-6 sm:p-7 shadow-sm flex flex-col">
              <div>
                {/* Stepper directly inside card top */}
                <WizardStepper
                  currentStep={currentStep}
                  completedSteps={completedSteps}
                  onStepClick={handleStepClick}
                />

                {/* Step Error Notice if present */}
                {stepError && (
                  <div className="mt-4 p-3 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertCircle size={15} className="shrink-0" />
                      <span>{stepError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStepError(null)}
                      className="text-rose-500 hover:text-rose-800 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                {/* Step Body */}
                <div className="mt-4">
                  {currentStep === 1 && (
                    <StepContent
                      config={config}
                      registry={registry}
                      contentValidation={contentValidation}
                      needsDynamicSave={needsDynamicSave}
                      onSelectContentType={selectContentType}
                      onUpdateContent={updateContent}
                      onUpdateConfig={updateConfig}
                      onSaveDynamic={saveDynamic}
                    />
                  )}

                  {currentStep === 2 && (
                    <StepLogo
                      config={config}
                      logoFile={logoFile}
                      logoPreviewUrl={logoPreviewUrl}
                      logoDimensions={logoDimensions}
                      maskPreview={maskPreview}
                      isExtractingMask={isExtractingMask}
                      maskExtractError={maskExtractError}
                      onLogoFileSelect={setLogoFile}
                      onLoadSampleLogo={loadSampleLogo}
                      onUpdateConfig={updateConfig}
                      onPreviewMask={handlePreviewMask}
                      onClearMaskPreview={clearMaskPreview}
                    />
                  )}

                  {currentStep === 3 && (
                    <StepStyle
                      config={config}
                      limits={tileLimits}
                      logoFile={logoFile}
                      logoPreviewUrl={logoPreviewUrl}
                      onUpdateConfig={updateConfig}
                      onResetStyle={handleResetStyle}
                      onLogoFileSelect={setLogoFile}
                    />
                  )}

                  {currentStep === 4 && (
                    <StepExport
                      config={config}
                      result={result}
                      validation={validation}
                      isGenerating={isGenerating}
                      isStale={isStale}
                      exportState={exportState}
                      onUpdateConfig={updateConfig}
                      onDownload={downloadResult}
                      onGenerate={generate}
                      disabled={isGenerating}
                    />
                  )}
                </div>
              </div>

              {/* Card Footer: [← Back] and [Next: {Step} →] */}
              <div className="pt-4 mt-6 border-t border-[#F0EFEA] flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={currentStep === 1 || isGenerating}
                  onClick={handleBack}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] ${
                    currentStep === 1
                      ? 'opacity-40 text-[#6B7468] cursor-not-allowed bg-transparent'
                      : 'text-[#16211B] bg-white border border-[#E4E2D9] hover:bg-[#F5F4EF] hover:border-[#1F4D3A] cursor-pointer'
                  }`}
                >
                  <span>← Back</span>
                </button>

                {currentStep === 3 && (
                  <button
                    type="button"
                    onClick={handleResetStyle}
                    className="inline-flex items-center gap-1 text-xs text-[#6B7468] hover:text-[#16211B] transition-colors cursor-pointer"
                  >
                    <RotateCcw size={12} />
                    <span>Reset style</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleNext}
                  disabled={isGenerating || isExporting}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#1F4D3A] hover:bg-[#16382B] shadow-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] cursor-pointer"
                >
                  {currentStep === 1 ? (
                    <span>Next: Logo →</span>
                  ) : currentStep === 2 ? (
                    <span>Next: Style →</span>
                  ) : currentStep === 3 ? (
                    <span>Next: Export →</span>
                  ) : isGenerating ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Rendering...</span>
                    </>
                  ) : (!result || isStale) ? (
                    <>
                      <Sparkles size={14} />
                      <span>Generate QR code</span>
                    </>
                  ) : isExporting ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Exporting...</span>
                    </>
                  ) : (
                    <>
                      <Download size={14} />
                      <span>Download .{config.downloadFormat?.toUpperCase() || 'PNG'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right Card: 5 Columns - The QR Preview Card */}
            <div className="lg:col-span-5 bg-white rounded-[28px] border border-[#E4E2D9] p-6 sm:p-7 shadow-sm sticky top-6">
              <PersistentPreview
                result={result}
                validation={validation}
                isGenerating={isGenerating}
                isStale={isStale}
                error={error}
                config={config}
                exportState={exportState}
                onUpdateConfig={updateConfig}
                onDownload={downloadResult}
                onGenerate={generate}
                disabled={isGenerating}
              />
            </div>
          </div>

          {/* Bottom Page Footer */}
          <footer className="text-center mt-12 text-xs text-[#8B9388]">
            QR Logo Studio — High-precision brand badges and artistic dot-matrix QR codes with measured Reed-Solomon error-correction budgets.
          </footer>
        </main>
      </div>

      {/* Dynamic QR & Tracking Analytics Modal */}
      <DynamicQRManager
        isOpen={isDynamicManagerOpen}
        onClose={() => setIsDynamicManagerOpen(false)}
        onSelectDynamicQR={handleSelectDynamicQR}
      />

      {/* Templates Modal */}
      {activeTemplatesOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16211B]/40 backdrop-blur-xs">
          <div className="bg-white border border-[#E4E2D9] rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-elevated relative animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={handleCloseTemplates}
              className="absolute top-4 right-4 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[#6B7468] hover:text-[#16211B] hover:bg-[#F5F4EF] transition-colors cursor-pointer"
              aria-label="Close dialog"
            >
              <X size={18} aria-hidden="true" />
            </button>

            <h3 className="text-xl font-bold text-[#16211B] tracking-tight mb-2">
              Curated Style Templates
            </h3>
            <p className="text-xs sm:text-sm text-[#6B7468] mb-6">
              Choose from designer-crafted palettes, module shapes, and framing presets:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  title: 'Forest Brand',
                  desc: 'Signature dark green with mint accent',
                  apply: () =>
                    updateConfig({
                      foregroundColor: '#1F3D25',
                      solidColor: '#1F3D25',
                      backgroundColor: '#FFFFFF',
                      eyeFrameColor: '#2FBF5B',
                      eyeBallColor: '#1F3D25',
                      bodyStyle: 'dots',
                      eyeFrameStyle: 'rounded',
                      eyeBallStyle: 'rounded',
                    }),
                },
                {
                  title: 'Midnight Slate',
                  desc: 'Deep navy modules with crisp white canvas',
                  apply: () =>
                    updateConfig({
                      foregroundColor: '#0F172A',
                      solidColor: '#0F172A',
                      backgroundColor: '#FFFFFF',
                      eyeFrameColor: '#0284C7',
                      eyeBallColor: '#0F172A',
                      bodyStyle: 'dots',
                      eyeFrameStyle: 'rounded',
                      eyeBallStyle: 'rounded',
                    }),
                },
                {
                  title: 'Corporate Crisp',
                  desc: 'Clean square precision with high contrast',
                  apply: () =>
                    updateConfig({
                      foregroundColor: '#18181B',
                      solidColor: '#18181B',
                      backgroundColor: '#FFFFFF',
                      eyeFrameColor: '#18181B',
                      eyeBallColor: '#18181B',
                      bodyStyle: 'square',
                      eyeFrameStyle: 'square',
                      eyeBallStyle: 'square',
                    }),
                },
              ].map((tmpl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    tmpl.apply();
                    handleCloseTemplates();
                  }}
                  className="p-4 rounded-2xl border border-[#E4E2D9] text-left hover:border-[#1F4D3A] hover:bg-[#F5F4EF] transition-all cursor-pointer"
                >
                  <span className="font-bold text-xs text-[#16211B] block">{tmpl.title}</span>
                  <span className="text-[11px] text-[#6B7468] block mt-1">{tmpl.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* My Account Modal */}
      {isAccountOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16211B]/40 backdrop-blur-xs">
          <div className="bg-white border border-[#E4E2D9] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-elevated relative animate-in fade-in zoom-in-95 duration-150">
            <button
              type="button"
              onClick={() => setIsAccountOpen(false)}
              className="absolute top-4 right-4 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[#6B7468] hover:text-[#16211B] hover:bg-[#F5F4EF] transition-colors cursor-pointer"
              aria-label="Close dialog"
            >
              <X size={18} aria-hidden="true" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center">
                <User size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#16211B]">Studio Workspace</h3>
                <span className="text-xs text-[#6B7468]">Local Developer Mode</span>
              </div>
            </div>

            <div className="p-3.5 bg-[#F5F4EF] rounded-2xl border border-[#E4E2D9] text-xs space-y-2 text-[#4B5563]">
              <div className="flex justify-between">
                <span>Backend Status:</span>
                <span className="font-bold text-[#1F4D3A]">
                  {backendOnline ? 'Connected (Port 8000)' : 'Offline'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Storage Engine:</span>
                <span className="font-semibold text-[#16211B]">SQLite WAL + Fast Artifacts</span>
              </div>
              <div className="flex justify-between">
                <span>License:</span>
                <span className="font-semibold text-[#16211B]">Standard Studio v1.0</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsAccountOpen(false)}
              className="mt-6 w-full py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-[#1F4D3A] text-white hover:bg-[#16382B] shadow-xs transition-all cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* "How it works" Modal */}
      {activeHelpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16211B]/40 backdrop-blur-xs">
          <div className="bg-white border border-[#E4E2D9] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-elevated relative animate-in fade-in zoom-in-95 duration-150">
            <button
              type="button"
              onClick={handleCloseHelp}
              className="absolute top-4 right-4 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[#6B7468] hover:text-[#16211B] hover:bg-[#F5F4EF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] cursor-pointer"
              aria-label="Close dialog"
            >
              <X size={18} aria-hidden="true" />
            </button>

            <h3 className="text-xl font-bold text-[#16211B] tracking-tight mb-2">
              How QR Logo Studio Works
            </h3>
            <p className="text-xs sm:text-sm text-[#6B7468] mb-6">
              Create production-grade, validated QR codes tailored to your brand in four guided steps:
            </p>

            <div className="space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center font-bold text-sm shrink-0">
                  1
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#16211B]">Content & Destination</h4>
                  <p className="text-xs text-[#6B7468] mt-0.5">
                    Select from 57 supported formats including URLs with campaign UTM parameters, vCards, Wi-Fi networks, and cryptocurrency requests.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center font-bold text-sm shrink-0">
                  2
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#16211B]">Brand Logo & Mask</h4>
                  <p className="text-xs text-[#6B7468] mt-0.5">
                    Upload your vector or raster brand mark, trim transparent margins, or provide a silhouette shape mask.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center font-bold text-sm shrink-0">
                  3
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#16211B]">Style & Color Palette</h4>
                  <p className="text-xs text-[#6B7468] mt-0.5">
                    Customize body shapes, corner finder eyes, solid hues or multi-stop gradients, and CTA banner frames.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center font-bold text-sm shrink-0">
                  4
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#16211B]">Automated Verification & Export</h4>
                  <p className="text-xs text-[#6B7468] mt-0.5">
                    Inspect decoder reliability evidence and download in vector SVG, print-ready PDF, PNG, WEBP, or JPEG.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCloseHelp}
              className="mt-6 w-full py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-[#1F4D3A] text-white hover:bg-[#16382B] shadow-xs transition-all cursor-pointer"
            >
              Got it, let's build!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
