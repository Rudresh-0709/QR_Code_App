import React, { useState } from 'react';
import {
  Download,
  Grid,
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
  const [canvasBg, setCanvasBg] = useState<CanvasBg>('white');
  const [showSideBySide, setShowSideBySide] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1.0);

  const handleGenerateClick = onGenerate || onRegenerate;

  const handleZoomIn = () => setZoomLevel((z) => Math.min(2.5, parseFloat((z + 0.25).toFixed(2))));
  const handleZoomOut = () => setZoomLevel((z) => Math.max(0.4, parseFloat((z - 0.25).toFixed(2))));
  const handleFitToScreen = () => setZoomLevel(1.0);

  const renderScanStatusBadge = (status: string) => {
    if (status === 'software_checks_passed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
          <ShieldCheck size={13} className="text-emerald-700" />
          <span>Scan checks passed</span>
        </span>
      );
    }
    if (status === 'limited_scan_reliability' || status === 'verified_crop_only') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
          <AlertTriangle size={13} className="text-amber-700" />
          <span>Limited scan reliability</span>
        </span>
      );
    }
    if (status === 'scan_checks_failed' || status === 'unverified') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
          <XCircle size={13} className="text-rose-700" />
          <span>Scan checks failed</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-300">
        <ScanLine size={13} />
        <span>Scan: {status || 'Ready'}</span>
      </span>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Panel Top Title Row matching UI Concept */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-2xl sm:text-3xl font-black text-[#18181b] tracking-tight flex items-center gap-2">
            <span>QR preview</span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#deb026]" />
          </h2>
          {!result && (
            <span className="text-[11px] font-extrabold px-3 py-0.5 rounded-full border border-[#18181b] bg-[#faf8f2] text-[#18181b] shadow-2xs">
              Example
            </span>
          )}
          {result && renderScanStatusBadge(result.report?.scan_status || 'not_checked')}
        </div>

        {/* View Tabs */}
        {result && (
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'output'
                  ? 'bg-white text-[#18181b] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              onClick={() => setActiveTab('output')}
            >
              Output
            </button>
            <button
              type="button"
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'debug'
                  ? 'bg-white text-[#18181b] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              onClick={() => setActiveTab('debug')}
            >
              Grid
            </button>
            {logoPreviewUrl && (
              <button
                type="button"
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'source'
                    ? 'bg-white text-[#18181b] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                onClick={() => setActiveTab('source')}
              >
                Source
              </button>
            )}
            <button
              type="button"
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'metrics'
                  ? 'bg-white text-[#18181b] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              onClick={() => setActiveTab('metrics')}
            >
              Diagnostics
            </button>
          </div>
        )}
      </div>

      {/* Main Preview Card Container */}
      <div className="bg-white rounded-3xl border-2 border-[#18181b] overflow-hidden shadow-[4px_4px_0px_#18181b] relative">
        {/* Secondary View Controls Bar (when result is present) */}
        {result && (
          <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-200 text-xs">
            {/* Zoom Controls */}
            <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-lg p-0.5">
              <button
                type="button"
                className="p-1 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                onClick={handleZoomOut}
                title="Zoom out"
              >
                <ZoomOut size={13} />
              </button>
              <span className="px-1.5 text-[11px] font-mono font-semibold text-slate-800">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                type="button"
                className="p-1 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                onClick={handleZoomIn}
                title="Zoom in"
              >
                <ZoomIn size={13} />
              </button>
              <button
                type="button"
                className="p-1 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-100 border-l border-slate-200 ml-0.5"
                onClick={handleFitToScreen}
                title="Fit to 100%"
              >
                <Maximize2 size={12} />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {activeTab === 'output' && logoPreviewUrl && (
                <button
                  type="button"
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border ${
                    showSideBySide
                      ? 'bg-[#fed766] border-[#18181b] text-[#18181b]'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                  onClick={() => setShowSideBySide(!showSideBySide)}
                  title="Toggle side-by-side comparison"
                >
                  <Columns size={13} />
                  <span>Compare</span>
                </button>
              )}

              {/* Background Style Switcher */}
              <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white">
                <button
                  type="button"
                  className={`px-2 py-0.5 text-xs ${canvasBg === 'white' ? 'bg-slate-200' : 'hover:bg-slate-100'}`}
                  onClick={() => setCanvasBg('white')}
                  title="White background"
                >
                  ⬜
                </button>
                <button
                  type="button"
                  className={`px-2 py-0.5 text-xs ${canvasBg === 'checkerboard' ? 'bg-slate-200' : 'hover:bg-slate-100'}`}
                  onClick={() => setCanvasBg('checkerboard')}
                  title="Transparent checkerboard"
                >
                  🏁
                </button>
                <button
                  type="button"
                  className={`px-2 py-0.5 text-xs ${canvasBg === 'dark' ? 'bg-slate-200' : 'hover:bg-slate-100'}`}
                  onClick={() => setCanvasBg('dark')}
                  title="Dark background"
                >
                  ⬛
                </button>
              </div>

              {onRegenerate && (
                <button
                  type="button"
                  className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:text-[#18181b] hover:bg-slate-100"
                  onClick={onRegenerate}
                  title="Regenerate"
                >
                  <RefreshCw size={13} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Stale Warning Banner */}
        {isStale && (
          <div className="flex items-center justify-between px-3 py-2 bg-amber-50 border-b border-amber-200 text-amber-900 text-xs">
            <span className="font-semibold flex items-center gap-1.5">
              <AlertTriangle size={14} className="text-amber-600 shrink-0" />
              Settings changed — update preview to see changes
            </span>
            {handleGenerateClick && (
              <button
                type="button"
                onClick={handleGenerateClick}
                disabled={isGenerating || (canGenerate !== undefined && !canGenerate)}
                className="px-2 py-0.5 rounded-md bg-[#fed766] border border-[#18181b] text-[#18181b] font-bold text-[11px] shadow-2xs hover:bg-[#ffe566]"
              >
                Update
              </button>
            )}
          </div>
        )}

        {/* Loading Overlay */}
        {isGenerating && (
          <div className="absolute inset-0 bg-white/90 z-20 flex flex-col items-center justify-center p-6 text-center">
            <Loader2 size={36} className="animate-spin text-[#18181b] mb-3" />
            <h4 className="text-base font-bold text-[#18181b]">Rendering QR Code...</h4>
            <p className="text-xs text-slate-500 max-w-xs mt-1">
              Applying shapes, colors, and verifying Reed-Solomon codeword scan safety.
            </p>
          </div>
        )}

        {/* Viewport Content */}
        <div
          className={`min-h-[380px] sm:min-h-[420px] flex items-center justify-center p-6 overflow-auto ${
            canvasBg === 'checkerboard'
              ? 'bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#ffffff_0%_50%)_50%/16px_16px]'
              : canvasBg === 'dark'
              ? 'bg-slate-900'
              : 'bg-white'
          }`}
        >
          {result ? (
            activeTab === 'output' ? (
              showSideBySide && logoPreviewUrl ? (
                <div className="flex flex-col sm:flex-row items-center justify-around w-full gap-4">
                  <div className="flex flex-col items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                      Original Logo
                    </span>
                    <img
                      src={logoPreviewUrl}
                      alt="Source logo"
                      className="max-h-[340px] max-w-full object-contain"
                      style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
                    />
                  </div>
                  <div className="w-[1px] h-48 bg-slate-200 hidden sm:block" />
                  <div className="flex flex-col items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                      Generated QR
                    </span>
                    <img
                      src={result.image_base64}
                      alt="Generated QR Artwork"
                      className="max-h-[340px] max-w-full object-contain"
                      style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center">
                  <img
                    src={result.image_base64}
                    alt="Generated QR Code"
                    className="max-h-[360px] sm:max-h-[400px] max-w-full object-contain rounded-lg transition-transform duration-100"
                    style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
                  />
                </div>
              )
            ) : activeTab === 'debug' ? (
              <div className="flex flex-col items-center p-2">
                <img
                  src={result.debug_image_base64}
                  alt="QR Tile Grid Debug Map"
                  className="max-h-[360px] max-w-full object-contain rounded-lg"
                  style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
                />
                <p className="text-[11px] text-slate-500 mt-2">
                  Repeated QR tile footprints & bounding boundaries
                </p>
              </div>
            ) : activeTab === 'source' && logoPreviewUrl ? (
              <div className="flex items-center justify-center p-2">
                <img
                  src={logoPreviewUrl}
                  alt="Original Source Logo"
                  className="max-h-[360px] max-w-full object-contain rounded-lg"
                  style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
                />
              </div>
            ) : activeTab === 'metrics' ? (
              <div className="w-full max-w-xl p-2 bg-white text-slate-900">
                <h4 className="text-sm font-bold text-[#18181b] mb-2">
                  Diagnostics & Codeword Verification
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                  <table className="w-full border-collapse">
                    <tbody>
                      <tr className="border-b border-slate-100">
                        <th className="p-2 text-left bg-slate-50 font-semibold text-slate-600">Scan Status</th>
                        <td className="p-2">{renderScanStatusBadge(result.report?.scan_status || 'not_checked')}</td>
                      </tr>
                      <tr className="border-b border-slate-100">
                        <th className="p-2 text-left bg-slate-50 font-semibold text-slate-600">Resolution</th>
                        <td className="p-2 font-mono">
                          {result.report?.output_size ? `${result.report.output_size[0]} × ${result.report.output_size[1]} px` : '1000 × 1000 px'}
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100">
                        <th className="p-2 text-left bg-slate-50 font-semibold text-slate-600">Tile Size</th>
                        <td className="p-2 font-mono">{result.report?.tile_size_px ?? 1000} px ({result.report?.module_px ?? 12} px/module)</td>
                      </tr>
                      <tr className="border-b border-slate-100">
                        <th className="p-2 text-left bg-slate-50 font-semibold text-slate-600">QR Tiles</th>
                        <td className="p-2 font-mono">{result.report?.qr_count ?? 1} total</td>
                      </tr>
                      <tr className="border-b border-slate-100">
                        <th className="p-2 text-left bg-slate-50 font-semibold text-slate-600">Coverage</th>
                        <td className="p-2 font-bold text-emerald-700">{result.report?.coverage_percent ?? 100}%</td>
                      </tr>
                      <tr>
                        <th className="p-2 text-left bg-slate-50 font-semibold text-slate-600">Latency</th>
                        <td className="p-2 font-mono">{result.generation_time_ms ?? 0} ms</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null
          ) : (
            /* Example QR Code Preview (matching UI Concept mockup before user generation) */
            <div className="flex flex-col items-center justify-center p-4">
              <svg className="w-56 h-56 sm:w-64 sm:h-64 text-[#1b3a28]" viewBox="0 0 100 100" fill="currentColor">
                {/* Clean QR Finder Eyes */}
                <rect x="5" y="5" width="26" height="26" rx="4" fill="none" stroke="currentColor" strokeWidth="3" />
                <rect x="11" y="11" width="14" height="14" rx="2" fill="currentColor" />

                <rect x="69" y="5" width="26" height="26" rx="4" fill="none" stroke="currentColor" strokeWidth="3" />
                <rect x="75" y="11" width="14" height="14" rx="2" fill="currentColor" />

                <rect x="5" y="69" width="26" height="26" rx="4" fill="none" stroke="currentColor" strokeWidth="3" />
                <rect x="11" y="75" width="14" height="14" rx="2" fill="currentColor" />

                {/* Micro-matrix modules */}
                <circle cx="38" cy="12" r="2.2" />
                <circle cx="46" cy="12" r="2.2" />
                <circle cx="54" cy="12" r="2.2" />
                <circle cx="62" cy="12" r="2.2" />
                <circle cx="38" cy="20" r="2.2" />
                <circle cx="50" cy="20" r="2.2" />
                <circle cx="58" cy="20" r="2.2" />
                <circle cx="42" cy="28" r="2.2" />
                <circle cx="54" cy="28" r="2.2" />
                <circle cx="62" cy="28" r="2.2" />

                <circle cx="12" cy="38" r="2.2" />
                <circle cx="20" cy="38" r="2.2" />
                <circle cx="28" cy="38" r="2.2" />
                <circle cx="12" cy="46" r="2.2" />
                <circle cx="24" cy="46" r="2.2" />
                <circle cx="16" cy="54" r="2.2" />
                <circle cx="28" cy="54" r="2.2" />
                <circle cx="20" cy="62" r="2.2" />

                <circle cx="72" cy="38" r="2.2" />
                <circle cx="80" cy="38" r="2.2" />
                <circle cx="88" cy="38" r="2.2" />
                <circle cx="76" cy="46" r="2.2" />
                <circle cx="84" cy="46" r="2.2" />
                <circle cx="72" cy="54" r="2.2" />
                <circle cx="88" cy="54" r="2.2" />
                <circle cx="80" cy="62" r="2.2" />

                <circle cx="38" cy="72" r="2.2" />
                <circle cx="46" cy="72" r="2.2" />
                <circle cx="58" cy="72" r="2.2" />
                <circle cx="38" cy="80" r="2.2" />
                <circle cx="50" cy="80" r="2.2" />
                <circle cx="62" cy="80" r="2.2" />
                <circle cx="42" cy="88" r="2.2" />
                <circle cx="54" cy="88" r="2.2" />
                <circle cx="62" cy="88" r="2.2" />

                {/* Center Badge Leaf from Mockup */}
                <circle cx="50" cy="50" r="13" fill="#ffffff" />
                <path d="M50 40 C57 40, 60 48, 55 58 C46 58, 43 50, 50 40 Z" fill="#3b7a57" />
                <path d="M50 42 C45 48, 48 54, 54 57" stroke="#ffffff" strokeWidth="1" fill="none" strokeLinecap="round" />
              </svg>
            </div>
          )}
        </div>
      </div>

      {/* Helper Caption below preview matching UI Concept Mockup */}
      <p className="text-xs text-slate-500 text-center font-medium">
        {result ? 'Test the final download with your phone.' : 'Generate to check your QR code.'}
      </p>

      {/* Metrics Badges Bar (when generated) */}
      {result?.report && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          <MetricsBadge
            label="Resolution"
            value={result.report.output_size ? `${result.report.output_size[0]}×${result.report.output_size[1]}` : '1000×1000'}
            variant="default"
          />
          <MetricsBadge
            label="Tile Size"
            value={result.report.tile_size_px ?? 1000}
            unit="px"
            variant="indigo"
          />
          <MetricsBadge
            label="Coverage"
            value={`${result.report.coverage_percent ?? 100}%`}
            variant="success"
          />
          <MetricsBadge
            label="Latency"
            value={result.generation_time_ms ?? 0}
            unit="ms"
            variant="default"
          />
        </div>
      )}

      {/* Download Toolbar matching UI Concept Mockup */}
      <div className="flex items-center gap-2 pt-2">
        <select
          value={selectedDownloadFormat}
          onChange={(e) => onDownloadFormatChange(e.target.value as DownloadFormat)}
          className="px-3.5 py-2.5 rounded-xl border-2 border-[#18181b] bg-white text-[#18181b] text-xs sm:text-sm font-extrabold shadow-[2px_2px_0px_#18181b] focus:outline-none cursor-pointer"
        >
          <option value="png">PNG</option>
          <option value="svg">SVG</option>
          <option value="webp">WEBP</option>
          <option value="jpeg">JPEG</option>
        </select>

        <button
          type="button"
          disabled={!result}
          onClick={() => onDownload(selectedDownloadFormat, false)}
          className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-black text-xs sm:text-sm text-[#18181b] bg-[#deb026] hover:bg-[#eab92d] border-2 border-[#18181b] shadow-[3px_3px_0px_#18181b] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0px_#18181b] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
        >
          <Download size={16} />
          <span>Download</span>
        </button>

        {result && (
          <button
            type="button"
            onClick={() => onDownload('png', true)}
            title="Download the tile footprint debug map"
            className="px-3 py-2.5 rounded-xl font-bold text-xs text-[#18181b] bg-white hover:bg-[#faf8f2] border-2 border-[#18181b] shadow-[2px_2px_0px_#18181b] transition-all"
          >
            <Grid size={15} />
          </button>
        )}
      </div>
    </div>
  );
};
