import React from 'react';
import { QRCodeLogoForm } from '../components/QRCodeLogoForm';
import { QRCodeLogoPreview } from '../components/QRCodeLogoPreview';
import { useGenerateQRCodeLogo } from '../hooks/useGenerateQRCodeLogo';
import { QrCode, ExternalLink } from 'lucide-react';

export const QRCodeLogoPage: React.FC = () => {
  const {
    logoFile,
    logoPreviewUrl,
    config,
    tileLimits,
    result,
    isGenerating,
    error,
    backendOnline,
    setLogoFile,
    updateConfig,
    applyPreset,
    loadSampleLogo,
    generate,
    downloadResult,
  } = useGenerateQRCodeLogo();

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
  const canGenerate = Boolean(logoFile && hasPayload);

  return (
    <div className="page-shell">
      {/* Top Navigation / App Header */}
      <header className="app-header">
        <div className="header-container">
          <div className="brand-group">
            <div className="brand-icon-box">
              <QrCode size={24} className="text-white" />
            </div>
            <div>
              <h1 className="brand-title">QR Logo Studio</h1>
              <p className="brand-subtitle">
                Artistic QR Code Silhouette Generator
              </p>
            </div>
          </div>

          <div className="header-actions">
            <div className="backend-status-pill">
              {backendOnline === true && (
                <>
                  <span className="status-dot online" />
                  <span>API Connected</span>
                </>
              )}
              {backendOnline === false && (
                <>
                  <span className="status-dot offline" />
                  <span>API Offline</span>
                </>
              )}
              {backendOnline === null && (
                <>
                  <span className="status-dot checking" />
                  <span>Connecting...</span>
                </>
              )}
            </div>

            <a
              href="http://127.0.0.1:8000/docs"
              target="_blank"
              rel="noreferrer"
              className="btn-header-link"
              title="FastAPI Interactive Swagger Docs"
            >
              <span>API Docs</span>
              <ExternalLink size={14} />
            </a>
          </div>
        </div>
      </header>

      {/* Main Workspace Layout */}
      <main className="main-content-layout">
        <div className="workspace-grid">
          {/* Left Panel: Configuration & Generation Form */}
          <aside className="controls-panel">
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
              isGenerating={isGenerating}
              error={error}
              backendOnline={backendOnline}
            />
          </aside>

          {/* Right Panel: Interactive Previews, Debug, and Output */}
          <section className="preview-panel">
            <QRCodeLogoPreview
              result={result}
              logoPreviewUrl={logoPreviewUrl}
              isGenerating={isGenerating}
              onDownload={downloadResult}
              selectedDownloadFormat={config.downloadFormat}
              onDownloadFormatChange={(fmt) => updateConfig({ downloadFormat: fmt })}
              onRegenerate={generate}
              onGenerate={generate}
              canGenerate={canGenerate}
            />
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="app-footer">
        <p>
          QR Logo Studio — Generates seamless repeating QR code mosaics clipped to transparent PNG silhouettes with RS codeword integrity and full decoder validation.
        </p>
      </footer>
    </div>
  );
};
