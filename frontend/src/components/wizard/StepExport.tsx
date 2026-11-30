import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  FileCode,
  FileImage,
  Printer,
  Loader2,
  Info,
  Sparkles,
  CreditCard,
} from 'lucide-react';
import type {
  QRLogoConfig,
  QRLogoGenerationResult,
  DownloadFormat,
} from '../../types/qrLogo';
import type { ScanValidation, AsyncState } from '../../types/content';

interface StepExportProps {
  config: QRLogoConfig;
  result: QRLogoGenerationResult | null;
  validation: ScanValidation | null;
  isGenerating: boolean;
  isStale: boolean;
  exportState: AsyncState;
  onUpdateConfig: (partial: Partial<QRLogoConfig>) => void;
  onDownload?: (format: DownloadFormat) => void;
  onGenerate?: () => void;
  disabled?: boolean;
}

const FORMAT_OPTIONS: Array<{
  id: DownloadFormat;
  label: string;
  ext: string;
  desc: string;
  badge?: string;
  icon: React.ComponentType<any>;
}> = [
  { id: 'png', label: 'PNG Image', ext: '.png', desc: 'Lossless raster with alpha channel', badge: 'Recommended', icon: FileImage },
  { id: 'svg', label: 'Vector SVG', ext: '.svg', desc: 'Scalable vector geometry for print & web', badge: 'Vector', icon: FileCode },
  { id: 'pdf', label: 'Print PDF', ext: '.pdf', desc: 'Exact physical dimensions for signage', badge: 'Print', icon: Printer },
  { id: 'webp', label: 'WebP', ext: '.webp', desc: 'Modern high-compression web graphic', icon: FileImage },
  { id: 'jpeg', label: 'JPEG', ext: '.jpg', desc: 'Opaque white background for standard viewers', icon: FileImage },
];

export const StepExport: React.FC<StepExportProps> = ({
  config,
  result,
  validation,
  isGenerating,
  isStale,
  onUpdateConfig,
  onGenerate,
}) => {
  const currentFormat = config.downloadFormat || 'png';

  // Extract scan validation status
  const scanStatus = validation?.status || result?.report?.scan_status || 'not_checked';
  const decodersTested = validation?.decoders_tested || result?.report?.decoders_tested || [];
  const decodersPassed = validation?.decoders_passed || result?.report?.decoders_passed || [];
  const robustnessScore = validation?.robustness_score ?? result?.report?.robustness_score;

  const getStatusBadge = () => {
    if (isStale || isGenerating) {
      return {
        label: 'Verifying artwork...',
        color: 'bg-[#F5F4EF] text-[#6B7468] border-[#E4E2D9]',
        icon: Loader2,
        spin: true,
      };
    }
    switch (scanStatus) {
      case 'software_checks_passed':
        return {
          label: 'Software checks passed',
          color: 'bg-[#E6EFE8] text-[#1F4D3A] border-[#1F4D3A]/20',
          icon: CheckCircle2,
          desc: 'Decoded successfully across standard automated smartphone camera decoders.',
        };
      case 'limited_scan_reliability':
        return {
          label: decodersPassed.length > 0 ? 'Software checks passed' : 'Limited scan reliability',
          color: decodersPassed.length > 0 ? 'bg-[#E6EFE8] text-[#1F4D3A] border-[#1F4D3A]/20' : 'bg-amber-50 text-amber-800 border-amber-200',
          icon: decodersPassed.length > 0 ? CheckCircle2 : AlertTriangle,
          desc: decodersPassed.length > 0
            ? 'Decoded successfully across standard automated smartphone camera decoders.'
            : 'Decoded with base checks, but deep angle/lighting robustness checks were limited. Recommended to test on physical phones.',
        };
      case 'scan_checks_failed':
        return {
          label: 'Scan reliability warning',
          color: 'bg-amber-50 text-amber-700 border-amber-200',
          icon: AlertTriangle,
          desc: 'Automated checks could not read the payload. You can still download this design. Increase contrast or size if you want to improve scanning.',
        };
      case 'validation_unavailable':
        return {
          label: 'Validation decoders unavailable',
          color: 'bg-slate-50 text-slate-700 border-slate-200',
          icon: HelpCircle,
          desc: 'Decoder libraries are not installed on this server. Visual output is valid.',
        };
      default:
        return {
          label: 'Not checked',
          color: 'bg-[#F5F4EF] text-[#6B7468] border-[#E4E2D9]',
          icon: Info,
          desc: 'Fast mode is enabled or scan verification was skipped.',
        };
    }
  };

  const statusInfo = getStatusBadge();
  const StatusIcon = statusInfo.icon;

  return (
    <div className="space-y-6">
      {/* 0. Generation Notice if ungenerated or modified */}
      {(!result || isStale) && (
        <div className="p-4 rounded-2xl bg-[#F5F4EF] border border-[#E4E2D9] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div>
            <p className="text-xs font-bold text-[#16211B]">
              {!result ? 'QR code is ready to generate' : 'Settings have changed'}
            </p>
            <p className="text-[11px] text-[#6B7468]">
              {!result
                ? 'Generate your QR code artwork to view and download your file.'
                : 'Regenerate your QR code to apply the latest design updates.'}
            </p>
          </div>
          {onGenerate && (
            <button
              type="button"
              onClick={onGenerate}
              disabled={isGenerating}
              className="shrink-0 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1F4D3A] hover:bg-[#16382B] transition-all shadow-xs cursor-pointer inline-flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A]"
            >
              {isGenerating ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>Rendering...</span>
                </>
              ) : (
                <>
                  <Sparkles size={13} />
                  <span>{!result ? 'Generate QR code' : 'Update preview'}</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* 1. Format Selection */}
      <div>
        <label className="block text-xs font-bold text-[#16211B] uppercase tracking-wider mb-2">
          Select Output Format
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {FORMAT_OPTIONS.map((fmt) => {
            const isSelected = currentFormat === fmt.id;
            const Icon = fmt.icon;

            return (
              <button
                key={fmt.id}
                type="button"
                onClick={() => onUpdateConfig({ downloadFormat: fmt.id })}
                className={`p-3 rounded-2xl border text-left transition-all relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] ${
                  isSelected
                    ? 'bg-[#E6EFE8] border-[#1F4D3A] text-[#1F4D3A] shadow-xs'
                    : 'bg-white border-[#E4E2D9] text-[#16211B] hover:bg-[#F8F8F5]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5 font-bold text-xs">
                    <Icon size={14} className={isSelected ? 'text-[#1F4D3A]' : 'text-[#6B7468]'} />
                    <span>{fmt.label}</span>
                  </div>
                  {fmt.badge && (
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                        isSelected
                          ? 'bg-[#1F4D3A] text-white'
                          : 'bg-[#F5F4EF] text-[#6B7468] border border-[#E4E2D9]'
                      }`}
                    >
                      {fmt.badge}
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-[#6B7468] leading-tight">{fmt.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Output Specifications & Diagnostics */}
      <div className="bg-white border border-[#E4E2D9] rounded-2xl p-4 sm:p-5 shadow-card space-y-4">
        <label className="block text-xs font-bold text-[#16211B] uppercase tracking-wider">
          Export Specifications
        </label>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-[#F5F4EF] rounded-xl border border-[#E4E2D9]">
            <span className="text-[10px] text-[#6B7468] uppercase tracking-wider block">Dimensions</span>
            <span className="font-bold text-[#16211B] font-mono mt-0.5 block">
              {config.outputResolution || 1000} × {config.outputResolution || 1000} px
            </span>
          </div>

          <div className="p-3 bg-[#F5F4EF] rounded-xl border border-[#E4E2D9]">
            <span className="text-[10px] text-[#6B7468] uppercase tracking-wider block">Background</span>
            <span className="font-bold text-[#16211B] mt-0.5 block">
              {config.transparentBackground ? 'Transparent Alpha' : 'Opaque Canvas'}
            </span>
          </div>

          <div className="p-3 bg-[#F5F4EF] rounded-xl border border-[#E4E2D9] col-span-2 sm:col-span-1">
            <span className="text-[10px] text-[#6B7468] uppercase tracking-wider block">Error Correction</span>
            <span className="font-bold text-[#16211B] mt-0.5 block">
              Level {config.errorCorrection || 'H'} (Up to 30% recovery)
            </span>
          </div>
        </div>

        {/* Validation Status Card */}
        <div className={`p-4 rounded-2xl border ${statusInfo.color} space-y-2`}>
          <div className="flex items-center gap-2 font-bold text-xs">
            <StatusIcon size={16} className={statusInfo.spin ? 'animate-spin' : ''} />
            <span>{statusInfo.label}</span>
          </div>
          {statusInfo.desc && <p className="text-xs leading-relaxed opacity-90">{statusInfo.desc}</p>}

          {/* Decoder pass list if available */}
          {decodersTested.length > 0 && !isStale && !isGenerating && (
            <div className="pt-2 border-t border-current/10 flex items-center gap-4 text-[11px]">
              <span className="font-semibold">Decoders tested:</span>
              <div className="flex items-center gap-2">
                {decodersTested.map((dec) => {
                  const passed = decodersPassed.includes(dec);
                  if (dec.toLowerCase() === 'opencv' && !passed) {
                    return (
                      <span
                        key={dec}
                        className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded text-[#6B7468]"
                      >
                        opencv (unavailable)
                      </span>
                    );
                  }
                  return (
                    <span
                      key={dec}
                      className={`inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded ${
                        passed ? 'bg-white/70 font-semibold' : 'text-[#6B7468]'
                      }`}
                    >
                      {passed ? '✓' : '•'} {dec}
                    </span>
                  );
                })}
              </div>
              {typeof robustnessScore === 'number' && robustnessScore > 0 && (
                <span className="ml-auto font-mono font-bold">
                  Score: {Math.round(robustnessScore * 100)}%
                </span>
              )}
            </div>
          )}
        </div>

        {/* Visiting Card CTA Bridge */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-[#1F4D3A]/10 to-[#1F4D3A]/5 border border-[#1F4D3A]/20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1F4D3A] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
              <CreditCard size={20} />
            </div>
            <div>
              <h5 className="font-bold text-xs text-[#16211B]">Make a Visiting Card with this QR</h5>
              <p className="text-[11px] text-[#6B7468] mt-0.5">
                Embed this styled QR code directly into professional, print-ready business cards.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (result?.image_base64) {
                try {
                  const raw = localStorage.getItem('qrstudio_visiting_card_v1');
                  const parsed = raw ? JSON.parse(raw) : {};
                  const dataUrl = result.image_base64.startsWith('data:')
                    ? result.image_base64
                    : `data:image/png;base64,${result.image_base64}`;
                  parsed.qrCustomDataUrl = dataUrl;
                  parsed.qrMode = 'custom_studio';
                  localStorage.setItem('qrstudio_visiting_card_v1', JSON.stringify(parsed));
                } catch (e) {
                  // ignore
                }
              }
              window.location.hash = '#/cards';
            }}
            className="px-4 py-2 rounded-xl bg-[#1F4D3A] hover:bg-[#16382B] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <span>Design Card →</span>
          </button>
        </div>

        <p className="text-[11px] text-[#6B7468] leading-relaxed">
          * Note: Automated checks test standard decoding software. Physical scanning varies by smartphone camera sensor, print surface reflectivity, and ambient light. Always inspect a printed test proof.
        </p>
      </div>
    </div>
  );
};
