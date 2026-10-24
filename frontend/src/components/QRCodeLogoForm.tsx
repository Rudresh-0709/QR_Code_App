import React from 'react';
import {
  Sparkles,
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
  const hasPayload = isConfigContentValid(config);
  const isShapeMode = config.studioMode === 'shape_silhouette';
  const isFormValid = isShapeMode ? Boolean(logoFile && hasPayload) : Boolean(hasPayload);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;
    onSubmit();
  };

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
              <span>
                {config.studioMode === 'center_logo'
                  ? 'Generate Center-Logo QR'
                  : config.studioMode === 'classic_styled'
                  ? 'Generate Styled QR'
                  : 'Generate QR Silhouette Artwork'}
              </span>
            </>
          )}
        </button>

        {isShapeMode && !logoFile && (
          <p className="submit-hint">
            Upload a logo mask or load sample above to generate silhouette
          </p>
        )}
        {logoFile && !hasPayload && (
          <p className="submit-hint">
            {(config.payloadMode === 'vcard' || config.contentType === 'vcard')
              ? 'Enter contact details (name, phone, or email) to generate vCard QR'
              : 'Enter a destination URL or text payload above to generate'}
          </p>
        )}
      </div>
    </form>
  );
};
