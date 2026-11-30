import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  VisitingCardData,
  ExportPdfOptions,
  SheetPaperSize,
  PreflightIssue,
} from '../../types/visitingCard';
import {
  generateSingleCardPdf,
  generateImpositionSheetPdf,
  downloadBlob,
  renderNodeToHiResDataUrl,
} from '../../services/cardPdfGenerator';
import * as cardPreflightModule from '../../utils/cardPreflight';
import { exportCardAsStandaloneHtml } from '../../utils/htmlCardTemplate';
import {
  X,
  Download,
  FileText,
  Grid,
  Image as ImageIcon,
  Code,
  Copy,
  Check,
  Printer,
  Loader2,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';

const { findCardTextIssues } = cardPreflightModule;
const runCardPreflight = (cardPreflightModule as unknown as {
  runCardPreflight?: (
    frontContainer: HTMLElement,
    backContainer: HTMLElement,
    card: VisitingCardData
  ) => PreflightIssue[];
}).runCardPreflight;

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: VisitingCardData;
  frontRef: React.RefObject<HTMLDivElement>;
  backRef: React.RefObject<HTMLDivElement>;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  card,
  frontRef,
  backRef,
}) => {
  const [exportMode, setExportMode] = useState<'single_pdf' | 'sheet_pdf' | 'png' | 'html'>('single_pdf');
  const [includeBleed, setIncludeBleed] = useState(true);
  const [includeCropMarks, setIncludeCropMarks] = useState(true);
  const [paperSize, setPaperSize] = useState<SheetPaperSize>('letter');
  const [duplexMode, setDuplexMode] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [preflightIssues, setPreflightIssues] = useState<PreflightIssue[]>([]);
  const [exportError, setExportError] = useState<string | null>(null);
  const copyTimeoutRef = useRef<number | null>(null);

  const executePreflight = useCallback((): PreflightIssue[] => {
    if (!frontRef.current || !backRef.current) return [];

    let issues: PreflightIssue[] = [];
    if (typeof runCardPreflight === 'function') {
      issues = runCardPreflight(frontRef.current, backRef.current, card);
    } else {
      // Fallback in case runCardPreflight is being dispatched concurrently
      const rawIssues = [
        ...findCardTextIssues(frontRef.current, card, 'front'),
        ...findCardTextIssues(backRef.current, card, 'back'),
      ];
      issues = rawIssues.map((issue) => ({
        severity: 'error' as const,
        side: issue.side,
        field: issue.field,
        code: 'CLIPPED' as const,
        message: `${issue.field} on ${issue.side} is clipped, overlapping, or outside the safe margin.`,
      }));
    }

    // Guard missing dynamic bridge ID if not already flagged by preflight
    if (
      card.qrMode === 'dynamic_vcard' &&
      !card.dynamicBridgeId &&
      card.qrPlacement !== 'none' &&
      !issues.some((issue) => issue.code === 'MISSING_BRIDGE')
    ) {
      issues.unshift({
        severity: 'error',
        side: 'front',
        field: 'QR Code',
        code: 'MISSING_BRIDGE',
        message: 'Activate your live contact link before exporting this card.',
      });
    }

    return issues;
  }, [card, frontRef, backRef]);

  useEffect(() => {
    if (!isOpen) {
      setPreflightIssues([]);
      setExportError(null);
      setCopiedHtml(false);
      if (copyTimeoutRef.current !== null) {
        window.clearTimeout(copyTimeoutRef.current);
        copyTimeoutRef.current = null;
      }
      return;
    }

    let isMounted = true;
    const checkPreflight = async () => {
      if (typeof document !== 'undefined' && document.fonts) {
        try {
          await document.fonts.ready;
        } catch {
          // ignore font loading error
        }
      }
      if (isMounted) {
        setPreflightIssues(executePreflight());
      }
    };

    checkPreflight();

    return () => {
      isMounted = false;
      if (copyTimeoutRef.current !== null) {
        window.clearTimeout(copyTimeoutRef.current);
        copyTimeoutRef.current = null;
      }
    };
  }, [isOpen, executePreflight]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const errorIssues = preflightIssues.filter((i) => i.severity === 'error');
  const warningIssues = preflightIssues.filter((i) => i.severity === 'warning');
  const hasErrors = errorIssues.length > 0;

  const prepareExport = async (): Promise<boolean> => {
    if (!frontRef.current || !backRef.current) return false;
    setExportError(null);

    if (typeof document !== 'undefined' && document.fonts) {
      try {
        await document.fonts.ready;
      } catch {
        // ignore font loading error
      }
    }

    const currentIssues = executePreflight();
    setPreflightIssues(currentIssues);

    const blockingIssues = currentIssues.filter((issue) => issue.severity === 'error');
    return blockingIssues.length === 0;
  };

  const handleDownload = async () => {
    if (!(await prepareExport()) || !frontRef.current || !backRef.current) return;

    setIsExporting(true);

    try {
      const filenameBase = (card.fullName || 'business-card')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '-');

      if (exportMode === 'single_pdf') {
        const pdfBlob = await generateSingleCardPdf(
          card,
          frontRef.current,
          backRef.current,
          { includeBleed, includeCropMarks }
        );
        downloadBlob(pdfBlob, `${filenameBase}-print-ready.pdf`);
      } else if (exportMode === 'sheet_pdf') {
        const options: ExportPdfOptions = {
          format: 'sheet_pdf',
          paperSize,
          includeBleed: false,
          includeCropMarks: true,
          duplexMode,
          cardsPerPage: 10,
        };
        const sheetBlob = await generateImpositionSheetPdf(
          card,
          frontRef.current,
          backRef.current,
          options
        );
        downloadBlob(sheetBlob, `${filenameBase}-sheet-10up.pdf`);
      } else if (exportMode === 'png') {
        const frontPng = await renderNodeToHiResDataUrl(frontRef.current, 3.125);
        const backPng = await renderNodeToHiResDataUrl(backRef.current, 3.125);

        // Download front
        const a1 = document.createElement('a');
        a1.href = frontPng;
        a1.download = `${filenameBase}-front.png`;
        a1.click();

        // Download back with small delay
        setTimeout(() => {
          const a2 = document.createElement('a');
          a2.href = backPng;
          a2.download = `${filenameBase}-back.png`;
          a2.click();
        }, 500);
      } else if (exportMode === 'html') {
        const htmlContent = exportCardAsStandaloneHtml(
          frontRef.current,
          backRef.current,
          card
        );
        const sanitizedTitle =
          (card.title || card.fullName || 'business-card')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'business-card';
        const htmlBlob = new Blob([htmlContent], {
          type: 'text/html;charset=utf-8',
        });
        downloadBlob(htmlBlob, `${sanitizedTitle}-visiting-card.html`);
      }

      onClose();
    } catch (err) {
      console.error('Export failed', err);
      setExportError(
        err instanceof Error
          ? err.message
          : 'Export encountered an issue. Please try again.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyHtml = async () => {
    if (!(await prepareExport()) || !frontRef.current || !backRef.current) return;

    try {
      const htmlContent = exportCardAsStandaloneHtml(
        frontRef.current,
        backRef.current,
        card
      );
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(htmlContent);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = htmlContent;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedHtml(true);
      if (copyTimeoutRef.current !== null) {
        window.clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = window.setTimeout(() => {
        setCopiedHtml(false);
        copyTimeoutRef.current = null;
      }, 2000);
    } catch (err) {
      console.error('Copy HTML failed', err);
      setExportError(
        err instanceof Error
          ? err.message
          : 'Failed to copy HTML to clipboard. Please try downloading instead.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col text-stone-800">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 bg-stone-50/60">
          <div className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-[#1F4D3A]" />
            <h3 id="export-modal-title" className="font-bold text-base text-stone-900">
              Export Print-Ready Card
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="p-1.5 rounded-full hover:bg-stone-200 text-stone-500 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 flex flex-col gap-5 overflow-y-auto max-h-[75vh]">
          {/* Runtime Export Error Banner */}
          {exportError && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3 text-rose-900 text-xs animate-fade-in"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-rose-950">Export Failed</div>
                <p className="text-[11px] text-rose-700 mt-0.5 leading-relaxed">
                  {exportError}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportError(null)}
                aria-label="Dismiss error"
                className="text-rose-400 hover:text-rose-700 text-xs p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Preflight Blocker Banner (severity === 'error') */}
          {errorIssues.length > 0 && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-3.5 bg-rose-50 border border-rose-200/90 rounded-2xl flex items-start gap-3 text-rose-900 text-xs"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="font-bold flex items-center gap-1.5 text-rose-950">
                  <span>Preflight Issues Detected ({errorIssues.length})</span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider bg-rose-200/80 text-rose-800 px-1.5 py-0.5 rounded">
                    Blocking
                  </span>
                </div>
                <p className="text-[11px] text-rose-700 mt-1 leading-relaxed">
                  Resolve the following issue{errorIssues.length > 1 ? 's' : ''} in the editor before exporting:
                </p>
                <ul className="mt-2 space-y-1.5 text-[11px] text-rose-800">
                  {errorIssues.map((issue, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-rose-500 font-bold shrink-0">•</span>
                      <span className="leading-snug">
                        <strong className="font-semibold text-rose-900 capitalize">
                          [{issue.side}] {issue.field}:
                        </strong>{' '}
                        {issue.message}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Preflight Advisory Notice (severity === 'warning') */}
          {warningIssues.length > 0 && (
            <div
              role="status"
              aria-live="polite"
              className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-2xl flex items-start gap-3 text-amber-900 text-xs"
            >
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="font-bold flex items-center gap-1.5 text-amber-950">
                  <span>Print Quality Notices ({warningIssues.length})</span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider bg-amber-200/80 text-amber-800 px-1.5 py-0.5 rounded">
                    Advisory
                  </span>
                </div>
                <p className="text-[11px] text-amber-800/90 mt-1 leading-relaxed">
                  Export is allowed, but the following may impact physical print legibility:
                </p>
                <ul className="mt-2 space-y-1 text-[11px] text-amber-800">
                  {warningIssues.map((issue, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-amber-500 font-bold shrink-0">•</span>
                      <span className="leading-snug">
                        <strong className="font-semibold text-amber-900 capitalize">
                          [{issue.side}] {issue.field}:
                        </strong>{' '}
                        {issue.message}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Export Type Selection */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setExportMode('single_pdf')}
              className={`p-3 rounded-2xl border flex flex-col items-center text-center transition-all ${
                exportMode === 'single_pdf'
                  ? 'border-[#1F4D3A] bg-emerald-50/50 ring-2 ring-[#1F4D3A]/20'
                  : 'border-stone-200 hover:border-stone-300'
              }`}
            >
              <FileText className="w-6 h-6 text-[#1F4D3A] mb-1.5" />
              <span className="text-xs font-bold text-stone-900">Pro Print PDF</span>
              <span className="text-[10px] text-stone-500 mt-0.5">Commercial print shops</span>
            </button>

            <button
              type="button"
              onClick={() => setExportMode('sheet_pdf')}
              className={`p-3 rounded-2xl border flex flex-col items-center text-center transition-all ${
                exportMode === 'sheet_pdf'
                  ? 'border-[#1F4D3A] bg-emerald-50/50 ring-2 ring-[#1F4D3A]/20'
                  : 'border-stone-200 hover:border-stone-300'
              }`}
            >
              <Grid className="w-6 h-6 text-[#1F4D3A] mb-1.5" />
              <span className="text-xs font-bold text-stone-900">10-Up Sheet</span>
              <span className="text-[10px] text-stone-500 mt-0.5">Home/Office printers</span>
            </button>

            <button
              type="button"
              onClick={() => setExportMode('png')}
              className={`p-3 rounded-2xl border flex flex-col items-center text-center transition-all ${
                exportMode === 'png'
                  ? 'border-[#1F4D3A] bg-emerald-50/50 ring-2 ring-[#1F4D3A]/20'
                  : 'border-stone-200 hover:border-stone-300'
              }`}
            >
              <ImageIcon className="w-6 h-6 text-[#1F4D3A] mb-1.5" />
              <span className="text-xs font-bold text-stone-900">HD PNG Images</span>
              <span className="text-[10px] text-stone-500 mt-0.5">Digital &amp; Wallet</span>
            </button>

            <button
              type="button"
              onClick={() => setExportMode('html')}
              className={`p-3 rounded-2xl border flex flex-col items-center text-center transition-all ${
                exportMode === 'html'
                  ? 'border-[#1F4D3A] bg-emerald-50/50 ring-2 ring-[#1F4D3A]/20'
                  : 'border-stone-200 hover:border-stone-300'
              }`}
            >
              <Code className="w-6 h-6 text-[#1F4D3A] mb-1.5" />
              <span className="text-xs font-bold text-stone-900">HTML Card (.html)</span>
              <span className="text-[10px] text-stone-500 mt-0.5">Portable web card</span>
            </button>
          </div>

          {/* Conditional Options */}
          {exportMode === 'single_pdf' && (
            <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200/80 space-y-3">
              <h5 className="text-xs font-bold text-stone-700 uppercase tracking-wide">
                Professional Print Options
              </h5>
              <label className="flex items-center gap-2.5 text-xs text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeBleed}
                  onChange={(e) => setIncludeBleed(e.target.checked)}
                  className="rounded text-[#1F4D3A] focus:ring-[#1F4D3A]"
                />
                <span>Include 1/8&quot; (3.175mm) Bleed Margin</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCropMarks}
                  onChange={(e) => setIncludeCropMarks(e.target.checked)}
                  className="rounded text-[#1F4D3A] focus:ring-[#1F4D3A]"
                />
                <span>Include Industrial Crop / Trim Marks</span>
              </label>
            </div>
          )}

          {exportMode === 'sheet_pdf' && (
            <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200/80 space-y-3">
              <h5 className="text-xs font-bold text-stone-700 uppercase tracking-wide">
                Imposition Sheet Options
              </h5>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaperSize('letter')}
                  className={`p-2 rounded-xl text-xs font-medium border text-center transition-all ${
                    paperSize === 'letter'
                      ? 'border-[#1F4D3A] bg-white text-[#1F4D3A] font-bold shadow-xs'
                      : 'border-stone-200 text-stone-600'
                  }`}
                >
                  US Letter (8.5 × 11 in)
                  <span className="block text-[9.5px] text-stone-400">Avery 5371 compatible</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaperSize('a4')}
                  className={`p-2 rounded-xl text-xs font-medium border text-center transition-all ${
                    paperSize === 'a4'
                      ? 'border-[#1F4D3A] bg-white text-[#1F4D3A] font-bold shadow-xs'
                      : 'border-stone-200 text-stone-600'
                  }`}
                >
                  ISO A4 (210 × 297 mm)
                  <span className="block text-[9.5px] text-stone-400">Standard international</span>
                </button>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-stone-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={duplexMode}
                  onChange={(e) => setDuplexMode(e.target.checked)}
                  className="rounded text-[#1F4D3A] focus:ring-[#1F4D3A]"
                />
                <span>Include Duplex Back Side (Aligned for double-sided printing)</span>
              </label>
            </div>
          )}

          {exportMode === 'html' && (
            <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200/80 space-y-3">
              <h5 className="text-xs font-bold text-stone-700 uppercase tracking-wide">
                Standalone HTML Options
              </h5>
              <p className="text-[11px] text-stone-600 leading-relaxed">
                Exports a self-contained <code className="text-[10px] bg-stone-200/70 px-1 py-0.5 rounded">.html</code> file with both card sides, embedded styles, and browser print support.
              </p>
              <button
                type="button"
                onClick={handleCopyHtml}
                disabled={isExporting || hasErrors}
                aria-disabled={isExporting || hasErrors}
                className="w-full py-2 px-3 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {copiedHtml ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copied HTML!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy HTML</span>
                  </>
                )}
              </button>
            </div>
          )}

          <div className="text-[11px] text-stone-500 bg-amber-50/70 p-3 rounded-xl border border-amber-200/60 leading-relaxed">
            {exportMode === 'html' ? (
              <>
                <strong>HTML tip:</strong> Open the exported <code className="text-[10px]">.html</code> file in any browser to view, share, or print directly at 100% scale.
              </>
            ) : (
              <>
                <strong>Print tip:</strong> Print at 100% scale. Single-card PDFs use generic CMYK; ask your printer to check colors against their press profile and provide a proof. Sheet PDFs use RGB.
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-stone-100 bg-stone-50/60">
          <div className="text-[11px] text-stone-500">
            {hasErrors ? (
              <span className="text-rose-600 font-medium">Export blocked by preflight errors</span>
            ) : warningIssues.length > 0 ? (
              <span className="text-amber-600 font-medium">Print notices found (export allowed)</span>
            ) : null}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-200 transition-colors"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleDownload}
              disabled={isExporting || hasErrors}
              aria-disabled={isExporting || hasErrors}
              title={hasErrors ? 'Download is disabled until preflight errors are resolved.' : undefined}
              className="px-5 py-2.5 rounded-xl bg-[#1F4D3A] hover:bg-[#16382A] text-white text-xs font-bold shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {exportMode === 'html'
                      ? 'Generating HTML...'
                      : exportMode === 'png'
                        ? 'Generating Images...'
                        : 'Generating PDF...'}
                  </span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>
                    Download {exportMode === 'html' ? 'HTML' : exportMode === 'png' ? 'Images' : 'PDF'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
