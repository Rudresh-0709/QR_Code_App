import React from 'react';
import {
  Sparkles,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { QRLogoConfig, TileSizeLimits, ArtisticPreset } from '../types/qrLogo';
import { QRCodeLogoSettings } from './QRCodeLogoSettings';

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
  isGenerating,
  error,
  backendOnline,
}) => {
  const isVCardMode = config.payloadMode === 'vcard';
  const hasVCardData = Boolean(
    config.vcardData?.firstName?.trim() ||
    config.vcardData?.lastName?.trim() ||
    config.vcardData?.phone?.trim() ||
    config.vcardData?.email?.trim() ||
    config.vcardData?.company?.trim()
  );
  const hasPayload = isVCardMode
    ? (hasVCardData || Boolean(config.payload && config.payload.trim()))
    : Boolean(config.payload && config.payload.trim());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logoFile) return;
    if (!hasPayload) return;
    onSubmit();
  };

  const isFormValid = Boolean(logoFile && hasPayload);

  return (
    <form className="generator-form" onSubmit={handleSubmit}>
      {/* Backend Status Notification */}
      {backendOnline === false && (
        <div className="status-banner offline">
          <AlertCircle size={16} />
          <span>Backend server is offline. Run <code>python -m uvicorn app.main:app --port 8000</code> in terminal.</span>
        </div>
      )}

      {/* 7 Collapsible Customization Sections */}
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
        <div className="limit-warning-alert danger">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Submit Button */}
      <div className="submit-action-container">
        <button
          type="submit"
          className="btn-primary-generate"
          disabled={!isFormValid || isGenerating}
        >
          {isGenerating ? (
            <>
              <Loader2 size={18} className="spinner-icon" />
              <span>Generating Artistic QR Silhouette...</span>
            </>
          ) : (
            <>
              <Sparkles size={18} />
              <span>Generate QR Artwork</span>
            </>
          )}
        </button>

        {!logoFile && (
          <p className="submit-hint">
            Upload a logo mask or load sample above to generate
          </p>
        )}
        {logoFile && !hasPayload && (
          <p className="submit-hint">
            {isVCardMode
              ? 'Enter contact details (name, phone, or email) to generate vCard QR'
              : 'Enter a destination URL or text payload above to generate'}
          </p>
        )}
      </div>
    </form>
  );
};
