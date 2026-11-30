import React from 'react';
import {
  RotateCcw,
  ArrowRight,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { QRLogoConfig, TileSizeLimits, ArtisticPreset } from '../types/qrLogo';
import { QRCodeLogoSettings } from './QRCodeLogoSettings';
import { isConfigContentValid } from '../utils/payload';

interface Props {
  config: QRLogoConfig;
  limits: TileSizeLimits;
  onConfigChange: (partial: Partial<QRLogoConfig>) => void;
  onApplyPreset: (preset: ArtisticPreset) => void;
  logoFile: File | null;
  logoPreviewUrl: string | null;
  onLogoFileSelect: (file: File | null) => void;
  onLoadSampleLogo: () => void;
  onSubmit: () => void;
  needsDynamicSave?: boolean;
  onResetAll?: () => void;
  isGenerating: boolean;
  error: string | null;
  backendOnline: boolean | null;
}

export const QRCodeLogoForm: React.FC<Props> = ({
  config,
  limits,
  onConfigChange,
  onApplyPreset,
  logoFile,
  logoPreviewUrl,
  onLogoFileSelect,
  onLoadSampleLogo,
  onSubmit,
  needsDynamicSave,
  onResetAll,
  isGenerating,
  error,
  backendOnline,
}) => {
  const hasPayload = isConfigContentValid(config);
  const isShapeMode = config.studioMode === 'shape_silhouette';
  const isFormValid = isShapeMode ? Boolean(logoFile && hasPayload) : Boolean(hasPayload);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || isGenerating) return;
    onSubmit();
  };

  return (
    <form className="generator-form flex flex-col gap-5" onSubmit={handleSubmit}>
      {/* Form Title from UI Concept Mockup */}
      <div className="flex items-center justify-between pb-1">
        <h2 className="text-2xl sm:text-3xl font-black text-[#18181b] tracking-tight flex items-center gap-2">
          <span>Make it yours</span>
          <span className="w-2.5 h-2.5 rounded-full bg-[#deb026]" />
        </h2>
      </div>

      {/* Backend Status Notification */}
      {backendOnline === false && (
        <div className="status-banner offline flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
          <AlertCircle size={16} className="text-amber-600 shrink-0" />
          <span>Backend server is offline. Run <code>python -m uvicorn app.main:app --port 8000</code> in terminal.</span>
        </div>
      )}

      {/* Collapsible Customization Sections */}
      <QRCodeLogoSettings
        config={config}
        limits={limits}
        onChange={onConfigChange}
        onApplyPreset={onApplyPreset}
        logoFile={logoFile}
        logoPreviewUrl={logoPreviewUrl}
        onLogoFileSelect={onLogoFileSelect}
        onLoadSampleLogo={onLoadSampleLogo}
        disabled={isGenerating}
      />

      {/* Error Message Banner */}
      {error && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold">
          <AlertCircle size={18} className="text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Bottom Action Row (Matching Mockup with Reset All and Generate Button) */}
      <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
        {onResetAll ? (
          <button
            type="button"
            onClick={onResetAll}
            disabled={isGenerating}
            className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-700 hover:text-[#18181b] px-3.5 py-2.5 rounded-xl border-2 border-slate-200 hover:border-[#18181b] bg-white shadow-2xs hover:bg-[#faf8f2] transition-all cursor-pointer disabled:opacity-50"
          >
            <RotateCcw size={15} />
            <span>Reset all</span>
          </button>
        ) : <div />}

        <div className="flex flex-col items-end gap-1.5 w-full sm:w-auto">
          <button
            type="submit"
            disabled={!isFormValid || isGenerating}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl font-black text-sm sm:text-base text-[#18181b] bg-[#deb026] hover:bg-[#eab92d] border-2 border-[#18181b] shadow-[4px_4px_0px_#18181b] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[3px_3px_0px_#18181b] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0"
          >
            {isGenerating ? (
              <>
                <Loader2 size={18} className="animate-spin text-[#18181b]" />
                <span>Generating QR...</span>
              </>
            ) : (
              <>
                <span>{needsDynamicSave ? 'Save dynamic link' : 'Generate QR code'}</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>

          {isShapeMode && !logoFile && (
            <p className="text-[11px] text-slate-500 text-right">
              Upload a logo mask or try sample above to generate
            </p>
          )}
          {logoFile && !hasPayload && (
            <p className="text-[11px] text-slate-500 text-right">
              {(config.payloadMode === 'vcard' || config.contentType === 'vcard')
                ? 'Enter contact details above to generate'
                : 'Enter a destination URL or text above to generate'}
            </p>
          )}
        </div>
      </div>
    </form>
  );
};
