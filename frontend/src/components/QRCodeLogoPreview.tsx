import React, { useState } from 'react';
import {
  Download,
  Eye,
  Grid,
  FileImage,
  Sparkles,
  BarChart3,
  Columns,
  RefreshCw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  ScanLine,
  Loader2,
} from 'lucide-react';
import { QRLogoGenerationResult, DownloadFormat } from '../types/qrLogo';
import { MetricsBadge } from './MetricsBadge';

interface Props {
  result: QRLogoGenerationResult | null;
  logoPreviewUrl: string | null;
  isGenerating: boolean;
  onDownload: (format: DownloadFormat, isDebug?: boolean) => void;
  selectedDownloadFormat: DownloadFormat;
  onDownloadFormatChange: (fmt: DownloadFormat) => void;
  onRegenerate?: () => void;
  onGenerate?: () => void;
  canGenerate?: boolean;
  isStale?: boolean;
}

type TabType = 'output' | 'debug' | 'source' | 'metrics';
type CanvasBg = 'checkerboard' | 'dark' | 'white';

export const QRCodeLogoPreview: React.FC<Props> = ({
  result,
  logoPreviewUrl,
  isGenerating,
  onDownload,
  selectedDownloadFormat,
  onDownloadFormatChange,
  onRegenerate,
  onGenerate,
  canGenerate,
  isStale,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('output');
  const [canvasBg, setCanvasBg] = useState<CanvasBg>('checkerboard');
  const [showSideBySide, setShowSideBySide] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1.0);

  const handleGenerateClick = onGenerate || onRegenerate;

  const handleZoomIn = () => setZoomLevel((z) => Math.min(2.5, parseFloat((z + 0.25).toFixed(2))));
  const handleZoomOut = () => setZoomLevel((z) => Math.max(0.4, parseFloat((z - 0.25).toFixed(2))));
  const handleFitToScreen = () => setZoomLevel(1.0);

  const renderScanStatusBadge = (status: string) => {
    if (status === 'software_checks_passed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-xs">
          <ShieldCheck size={14} className="text-emerald-600" />
          <span>Software scan checks passed</span>
        </span>
      );
    }
    if (status === 'limited_scan_reliability' || status === 'verified_crop_only') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 shadow-xs">
          <AlertTriangle size={14} className="text-amber-600" />
          <span>Limited scan reliability</span>
        </span>
      );
    }
    if (status === 'scan_checks_failed' || status === 'unverified') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300 shadow-xs">
          <XCircle size={14} className="text-rose-600" />
          <span>Scan checks failed</span>
        </span>
      );
    }
    if (status === 'validation_error') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-300 shadow-xs">
          <AlertTriangle size={14} className="text-red-600" />
          <span>Validation error</span>
        </span>
      );
    }
    if (status === 'not_checked') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-300">
          <ScanLine size={14} />
          <span>Not checked</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-300">
        <ScanLine size={14} />
        <span>Scan Check: {status || 'Pending'}</span>
      </span>
    );
  };

  // When no result has been generated yet
  if (!result && !isGenerating) {
    return (
      <div className="preview-empty-state">
        <div className="empty-state-graphic">
          <div className="empty-circle-outer">
            <Sparkles size={36} className="text-primary" />
          </div>
        </div>
        <h3 className="empty-title">Artwork Canvas Ready</h3>
        <p className="empty-subtitle">
          Configure your shapes, colors, and payload on the left panel, then click <strong>Generate QR Artwork</strong> to produce high-resolution scannable art.
        </p>
        {logoPreviewUrl && (
          <div className="empty-source-preview">
            <span className="source-tag">Uploaded Logo Mask:</span>
            <div className="thumb-frame">
              <img src={logoPreviewUrl} alt="Uploaded logo preview" />
            </div>
          </div>
        )}
        {handleGenerateClick && (
          <div className="mt-5 flex flex-col items-center gap-2">
            <button
              type="button"
              className="btn-preview-generate"
              onClick={handleGenerateClick}
              disabled={isGenerating || (canGenerate !== undefined && !canGenerate)}
            >
              {isGenerating ? (
                <>
                  <Loader2 size={16} className="spinner-icon" />
                  <span>Generating Artwork...</span>
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  <span>Generate QR Artwork</span>
                </>
              )}
            </button>
            {canGenerate === false && (
              <p className="text-[11px] text-slate-400 text-center">
                Upload a logo mask on the left panel to generate
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  // Loading state
  if (isGenerating) {
    return (
      <div className="preview-loading-state">
        <div className="pulse-spinner">
          <RefreshCw size={40} className="spinning text-primary" />
        </div>
        <h3 className="loading-title">Rendering Artistic QR Mosaics</h3>
        <p className="loading-subtitle">
          Sampling vector contours, tiling repeating QR symbols, and verifying Reed-Solomon codeword decodability...
        </p>
      </div>
    );
  }

  if (!result) return null;

  const { report, image_base64, debug_image_base64, generation_time_ms } = result;

  return (
    <div className="preview-panel-container">
      {/* Top Header & View Tabs */}
      <div className="preview-header">
        <div className="tabs-container">
          <button
            type="button"
            className={`tab-btn ${activeTab === 'output' ? 'active' : ''}`}
            onClick={() => setActiveTab('output')}
          >
            <Eye size={15} />
            <span>Artwork Output</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'debug' ? 'active' : ''}`}
            onClick={() => setActiveTab('debug')}
            title="View repeated QR tile bounding boundaries and coverage"
          >
            <Grid size={15} />
            <span>Debug Grid</span>
          </button>
          {logoPreviewUrl && (
            <button
              type="button"
              className={`tab-btn ${activeTab === 'source' ? 'active' : ''}`}
              onClick={() => setActiveTab('source')}
            >
              <FileImage size={15} />
              <span>Source Logo</span>
            </button>
          )}
          <button
            type="button"
            className={`tab-btn ${activeTab === 'metrics' ? 'active' : ''}`}
            onClick={() => setActiveTab('metrics')}
          >
            <BarChart3 size={15} />
            <span>Diagnostics</span>
          </button>
        </div>

        {/* View Controls (Zoom, Comparison & Background) */}
        <div className="view-controls flex items-center gap-2">
          {/* Zoom In/Out & Fit */}
          <div className="zoom-controls-group flex items-center bg-surface-base border border-border rounded-lg p-0.5">
            <button
              type="button"
              className="p-1 rounded text-secondary hover:text-primary hover:bg-surface-elevated transition-colors"
              onClick={handleZoomOut}
              title="Zoom out"
            >
              <ZoomOut size={14} />
            </button>
            <span className="px-1.5 text-[11px] font-mono font-medium text-primary">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              type="button"
              className="p-1 rounded text-secondary hover:text-primary hover:bg-surface-elevated transition-colors"
              onClick={handleZoomIn}
              title="Zoom in"
            >
              <ZoomIn size={14} />
            </button>
            <button
              type="button"
              className="p-1 rounded text-secondary hover:text-primary hover:bg-surface-elevated transition-colors border-l border-border/50 ml-0.5"
              onClick={handleFitToScreen}
              title="Fit to screen (100%)"
            >
              <Maximize2 size={13} />
            </button>
          </div>

          {activeTab === 'output' && (
            <>
              <button
                type="button"
                className={`btn-control-icon ${showSideBySide ? 'active' : ''}`}
                onClick={() => setShowSideBySide(!showSideBySide)}
                title="Toggle side-by-side comparison with original uploaded logo"
              >
                <Columns size={15} />
                <span className="control-label text-xs">Compare</span>
              </button>

              <div className="bg-toggle-group">
                <button
                  type="button"
                  className={`bg-toggle-btn ${canvasBg === 'checkerboard' ? 'active' : ''}`}
                  onClick={() => setCanvasBg('checkerboard')}
                  title="Checkerboard transparent canvas"
                >
                  🏁
                </button>
                <button
                  type="button"
                  className={`bg-toggle-btn ${canvasBg === 'dark' ? 'active' : ''}`}
                  onClick={() => setCanvasBg('dark')}
                  title="Dark canvas background"
                >
                  ⬛
                </button>
                <button
                  type="button"
                  className={`bg-toggle-btn ${canvasBg === 'white' ? 'active' : ''}`}
                  onClick={() => setCanvasBg('white')}
                  title="White canvas background"
                >
                  ⬜
                </button>
              </div>
            </>
          )}

          {onRegenerate && (
            <button
              type="button"
              className="btn-control-icon ml-1 text-primary hover:bg-primary/10"
              onClick={onRegenerate}
              title="Regenerate with current settings"
            >
              <RefreshCw size={14} />
              <span className="control-label text-xs">Regenerate</span>
            </button>
          )}
        </div>
      </div>

      {/* Stale Preview Warning Banner */}
      {isStale && (
        <div className="flex items-center justify-between px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-900 text-xs">
          <span className="font-semibold flex items-center gap-1.5">
            <AlertTriangle size={15} className="text-amber-600 shrink-0" />
            Changes not generated — Preview reflects previous settings
          </span>
          {handleGenerateClick && (
            <button
              type="button"
              onClick={handleGenerateClick}
              disabled={isGenerating || (canGenerate !== undefined && !canGenerate)}
              className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] transition-colors"
            >
              Update Preview
            </button>
          )}
        </div>
      )}

      {/* Scan Safety Status Bar */}
      <div className="scan-status-banner flex flex-wrap items-center justify-between px-4 py-2 bg-surface-subtle/80 border-b border-border/60 gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-secondary">Scan Safety:</span>
          {renderScanStatusBadge(report?.scan_status || 'not_checked')}
          {report?.generation_mode && (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-surface-elevated border border-border text-primary capitalize">
              {String(report.generation_mode).replace('_', ' ')}
            </span>
          )}
          {report?.occlusion_percent !== undefined && (
            <span className={`text-[11px] font-mono px-2 py-0.5 rounded-md border ${
              report.is_within_budget !== false
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200 font-bold'
            }`}>
              {report.occlusion_percent}% Occlusion (Budget: {report.max_safe_budget_percent ?? 30}%)
            </span>
          )}
        </div>
        {report?.functional_regions && report.functional_regions.length > 0 ? (
          <span className="text-[11px] text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
            Dedicated Scan Zone Active ({report.functional_regions[0].size_px}px, {report.functional_regions[0].module_px}px/mod)
          </span>
        ) : (
          <span className="text-[11px] text-secondary font-medium">
            {report?.center_style === 'watermark_dots'
              ? 'Artistic Micro-Dots QR'
              : report?.mode === 'center_logo'
              ? 'Brand Center Logo QR'
              : 'Seamless Tiled Fill'}
          </span>
        )}
      </div>

      {/* Main Preview Viewport */}
      <div className={`canvas-viewport ${canvasBg} overflow-auto`}>
        {activeTab === 'output' && (
          showSideBySide && logoPreviewUrl ? (
            <div className="side-by-side-layout">
              <div className="split-pane">
                <span className="pane-label">Original Logo Mask</span>
                <img
                  src={logoPreviewUrl}
                  alt="Source logo"
                  className="canvas-img"
                  style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
                />
              </div>
              <div className="split-divider" />
              <div className="split-pane">
                <span className="pane-label">Artistic QR Output</span>
                <img
                  src={image_base64}
                  alt="Generated QR Logo Art"
                  className="canvas-img"
                  style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
                />
              </div>
            </div>
          ) : (
            <div className="single-preview-wrapper flex items-center justify-center min-h-[420px] p-4">
              <img
                src={image_base64}
                alt="Generated QR Logo Art"
                className="canvas-img transition-transform duration-150"
                style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
              />
            </div>
          )
        )}

        {activeTab === 'debug' && (
          <div className="debug-preview-wrapper flex flex-col items-center p-4">
            <img
              src={debug_image_base64}
              alt="QR Tile Grid Debug Map"
              className="canvas-img transition-transform duration-150"
              style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
            />
            <div className="debug-legend mt-3 p-2 rounded-lg bg-surface-elevated/90 border border-border text-xs text-secondary">
              <span>Repeated QR tile bounding footprints fitted inside silhouette mask</span>
            </div>
          </div>
        )}

        {activeTab === 'source' && logoPreviewUrl && (
          <div className="source-preview-wrapper flex items-center justify-center p-4">
            <img
              src={logoPreviewUrl}
              alt="Original source logo"
              className="canvas-img transition-transform duration-150"
              style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
            />
          </div>
        )}

        {activeTab === 'metrics' && (
          <div className="metrics-detail-view p-4">
            <h4 className="detail-view-title text-sm font-bold text-primary mb-3">
              Generation Diagnostics & Codeword Accounting
            </h4>
            <div className="metrics-table-wrapper rounded-xl border border-border overflow-hidden">
              <table className="metrics-table w-full text-xs">
                <tbody>
                  <tr className="border-b border-border/60">
                    <th className="p-2.5 text-left text-secondary bg-surface-subtle font-medium">Payload Encoded</th>
                    <td className="p-2.5 font-mono text-primary font-semibold max-w-[280px] truncate" title={report?.payload || ''}>
                      {report?.payload?.startsWith('BEGIN:VCARD') ? '📇 vCard 3.0 Contact Card' : (report?.payload || '—')}
                    </td>
                  </tr>
                  <tr className="border-b border-border/60">
                    <th className="p-2.5 text-left text-secondary bg-surface-subtle font-medium">Canvas Resolution</th>
                    <td className="p-2.5 text-primary">
                      {report?.output_size ? `${report.output_size[0]} × ${report.output_size[1]} px` : '1000 × 1000 px'}
                    </td>
                  </tr>
                  <tr className="border-b border-border/60">
                    <th className="p-2.5 text-left text-secondary bg-surface-subtle font-medium">Tile Size (Module Px)</th>
                    <td className="p-2.5 text-primary">{report?.tile_size_px ?? 1000} px ({report?.module_px ?? 12} px/module)</td>
                  </tr>
                  <tr className="border-b border-border/60">
                    <th className="p-2.5 text-left text-secondary bg-surface-subtle font-medium">Repeated Tiles Count</th>
                    <td className="p-2.5 text-primary">
                      <strong>{report?.qr_count ?? 1} tiles</strong> ({report?.complete_tile_count ?? 1} complete, {report?.partial_tile_count ?? 0} mask-clipped)
                    </td>
                  </tr>
                  <tr className="border-b border-border/60">
                    <th className="p-2.5 text-left text-secondary bg-surface-subtle font-medium">Silhouette Area Coverage</th>
                    <td className="p-2.5">
                      <span className="font-bold text-emerald-600">{report?.coverage_percent ?? 100}%</span>
                    </td>
                  </tr>
                  <tr className="border-b border-border/60">
                    <th className="p-2.5 text-left text-secondary bg-surface-subtle font-medium">Scan Scannability Status</th>
                    <td className="p-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {renderScanStatusBadge(report.scan_status)}
                        {report.decoder_names && report.decoder_names.length > 0 && (
                          <span className="text-secondary text-[11px]">
                            ({report.decoder_names.join(', ')})
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-[11px] text-secondary flex flex-wrap gap-2">
                        <span>Multiscale: {report.multiscale_scannable ? '✅ 0.75x & 0.5x' : '⚠️ Close range only'}</span>
                        <span>Blur Resilient: {report.blur_resilient ? '✅ Optics Defocus Safe' : '⚠️ Sharp focus needed'}</span>
                        {report.robustness_score !== undefined && (
                          <span>Score: <strong>{Math.round(report.robustness_score * 100)}%</strong></span>
                        )}
                      </div>
                    </td>
                  </tr>
                  {report.functional_regions && report.functional_regions.length > 0 && (
                    <tr className="border-b border-border/60">
                      <th className="p-2.5 text-left text-secondary bg-surface-subtle font-medium">Dedicated Functional QR</th>
                      <td className="p-2.5 text-primary text-xs">
                        <div className="font-mono text-xs">
                          Size: {report.functional_regions[0].size_px}px ({report.functional_regions[0].module_px}px/module) • Quiet Zone: {report.functional_regions[0].quiet_zone_modules} mod
                        </div>
                        <div className="text-[11px] text-secondary">
                          Placed at: ({report.functional_regions[0].x}, {report.functional_regions[0].y}) • Version {report.functional_regions[0].version}-{report.functional_regions[0].error_correction}
                        </div>
                      </td>
                    </tr>
                  )}
                  {report?.shape_analysis && Object.keys(report.shape_analysis).length > 0 && (
                    <tr className="border-b border-border/60">
                      <th className="p-2.5 text-left text-secondary bg-surface-subtle font-medium">Silhouette Analysis</th>
                      <td className="p-2.5 text-primary text-xs">
                        <span className="capitalize font-semibold">{String(report.shape_analysis.shape_category || '').replace('_', ' ')}</span>
                        {' • '}
                        <span>{report.shape_analysis.num_connected_components || 1} component(s)</span>
                        {' • '}
                        <span>{report.shape_analysis.num_holes || 0} hole(s)</span>
                        {' • '}
                        <span>Max thickness: {report.shape_analysis.max_thickness_px || 0}px</span>
                      </td>
                    </tr>
                  )}
                  <tr className="border-b border-border/60">
                    <th className="p-2.5 text-left text-secondary bg-surface-subtle font-medium">Body & Eye Shapes</th>
                    <td className="p-2.5 text-primary capitalize">
                      Body: {report?.body_style || report?.render_style || 'standard'} • Outer Eye: {report?.eye_frame_style || 'rounded'} • Eye Ball: {report?.eye_ball_style || 'rounded'}
                    </td>
                  </tr>
                  <tr>
                    <th className="p-2.5 text-left text-secondary bg-surface-subtle font-medium">Generation Latency</th>
                    <td className="p-2.5 font-mono text-primary">{generation_time_ms ?? 0} ms</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {report?.reported_adjustments && report.reported_adjustments.length > 0 && (
              <div className="adjustments-box mt-3 p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs">
                <span className="font-semibold text-indigo-950 block mb-1">Optimizer Layout Actions:</span>
                <ul className="list-disc pl-4 space-y-0.5 text-indigo-900">
                  {report.reported_adjustments.map((adj, idx) => (
                    <li key={idx}>{adj}</li>
                  ))}
                </ul>
              </div>
            )}

            {report?.limitations && report.limitations.length > 0 && (
              <div className="limitations-box mt-3 p-3 rounded-xl bg-surface-subtle border border-border/70 text-xs">
                <span className="font-semibold text-primary block mb-1">Engine Notes:</span>
                <ul className="list-disc pl-4 space-y-0.5 text-secondary">
                  {report.limitations.map((lim, idx) => (
                    <li key={idx}>{lim}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Metrics Badges Bar */}
      <div className="metrics-badges-bar">
        <MetricsBadge
          label="Tile Size"
          value={report?.tile_size_px ?? 1000}
          unit="px"
          variant="indigo"
          tooltip="Physical pixel size of one repeated QR code"
        />
        <MetricsBadge
          label="Resolution"
          value={report?.output_size ? `${report.output_size[0]}×${report.output_size[1]}` : '1000×1000'}
          variant="default"
          tooltip="Output canvas dimensions"
        />
        <MetricsBadge
          label="Coverage"
          value={`${report?.coverage_percent ?? 100}%`}
          variant="success"
          tooltip="Percentage of silhouette area covered by QR tiles"
        />
        <MetricsBadge
          label="QR Tiles"
          value={report?.qr_count ?? 1}
          unit="total"
          variant="amber"
          tooltip={`${report?.complete_tile_count ?? 1} complete tiles, ${report?.partial_tile_count ?? 0} clipped`}
        />
        <MetricsBadge
          label="Latency"
          value={generation_time_ms ?? 0}
          unit="ms"
          variant="default"
          tooltip="Backend execution time"
        />
      </div>

      {/* Bottom Action Toolbar Below Artwork Output Section */}
      <div className="download-toolbar flex flex-wrap items-center justify-between p-3 bg-surface-elevated border-t border-border gap-3">
        <div className="flex items-center gap-2">
          {handleGenerateClick && (
            <button
              type="button"
              className="btn-preview-generate"
              onClick={handleGenerateClick}
              disabled={isGenerating || (canGenerate !== undefined && !canGenerate)}
              title="Generate artwork with current configuration"
            >
              {isGenerating ? (
                <>
                  <Loader2 size={15} className="spinner-icon" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles size={15} />
                  <span>Generate QR Artwork</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="format-picker flex items-center gap-1.5 text-xs mr-1">
            <label htmlFor="format-select" className="text-secondary font-medium">Format:</label>
            <select
              id="format-select"
              value={selectedDownloadFormat}
              onChange={(e) => onDownloadFormatChange(e.target.value as DownloadFormat)}
              className="format-dropdown py-1.5 px-2.5 rounded-lg border border-border bg-surface-base text-primary text-xs font-semibold focus:outline-hidden"
            >
              <option value="png">PNG (Transparent)</option>
              <option value="svg">SVG (Scalable Vector)</option>
              <option value="webp">WEBP (Compact)</option>
              <option value="jpeg">JPEG (Solid White)</option>
            </select>
          </div>

          <button
            type="button"
            className="btn-download-primary py-2 px-3.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs"
            onClick={() => onDownload(selectedDownloadFormat, false)}
          >
            <Download size={14} />
            <span>Download Artwork</span>
          </button>

          <button
            type="button"
            className="btn-download-secondary py-2 px-2.5 rounded-xl border border-border hover:bg-surface-elevated text-secondary hover:text-primary text-xs font-medium transition-all flex items-center gap-1.5"
            onClick={() => onDownload('png', true)}
            title="Download the tile footprint debug map"
          >
            <Grid size={13} />
            <span>Debug Grid</span>
          </button>
        </div>
      </div>
    </div>
  );
};
