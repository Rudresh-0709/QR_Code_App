import React, { useState, useMemo } from 'react';
import {
  X,
  Sparkles,
  Check,
  Search,
  ArrowRight,
  Zap,
} from 'lucide-react';
import {
  TEMPLATES,
  StyleTemplate,
  TemplateCategory,
  isTemplateActive,
} from '../utils/templates';
import { TemplateQRPreview } from './TemplateQRPreview';
import type { QRLogoConfig } from '../types/qrLogo';

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentConfig: QRLogoConfig;
  onApplyTemplate: (template: StyleTemplate) => void;
}

const CATEGORIES: TemplateCategory[] = [
  'All',
  'Popular',
  'Luxury',
  'Tech',
  'Corporate',
  'Creative',
  'Minimal',
];

export const TemplatesModal: React.FC<TemplatesModalProps> = ({
  isOpen,
  onClose,
  currentConfig,
  onApplyTemplate,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<TemplateCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [justAppliedId, setJustAppliedId] = useState<string | null>(null);

  const filteredTemplates = useMemo(() => {
    return TEMPLATES.filter((tmpl) => {
      const matchesCategory =
        selectedCategory === 'All' || tmpl.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        tmpl.name.toLowerCase().includes(q) ||
        tmpl.description.toLowerCase().includes(q) ||
        tmpl.bodyStyle.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  if (!isOpen) return null;

  const handleApply = (template: StyleTemplate) => {
    onApplyTemplate(template);
    setJustAppliedId(template.id);
    setTimeout(() => {
      setJustAppliedId(null);
      onClose();
    }, 400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#16211B]/50 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="templates-modal-title"
    >
      <div className="bg-white border border-[#E4E2D9] rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-elevated overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E4E2D9] flex items-center justify-between bg-white shrink-0">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F4D3A] mb-1">
              Curated Styles
            </div>
            <h2
              id="templates-modal-title"
              className="text-xl sm:text-2xl font-bold text-[#16211B] tracking-tight"
            >
              Style Templates
            </h2>
            <p className="text-xs sm:text-sm text-[#6B7468] mt-0.5">
              Choose from designer-crafted module shapes, custom eyes, and signature color harmonies.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[#6B7468] hover:text-[#16211B] hover:bg-[#F5F4EF] transition-colors cursor-pointer"
            aria-label="Close dialog"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Toolbar: Categories & Search */}
        <div className="px-6 py-3 border-b border-[#E4E2D9] bg-[#FAFAF8] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          {/* Category Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#1F4D3A] text-white shadow-2xs'
                      : 'bg-white border border-[#E4E2D9] text-[#6B7468] hover:text-[#16211B] hover:bg-[#F5F4EF]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Quick Search */}
          <div className="relative w-full sm:w-56 shrink-0">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7468]" />
            <input
              type="text"
              placeholder="Search styles..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#E4E2D9] rounded-xl text-[#16211B] placeholder-[#6B7468] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/50 focus:border-[#1F4D3A]"
            />
          </div>
        </div>

        {/* Template Cards Grid */}
        <div className="p-6 overflow-y-auto flex-1 bg-[#FDFDFC]">
          {filteredTemplates.length === 0 ? (
            <div className="py-16 text-center text-[#6B7468]">
              <p className="text-sm font-semibold text-[#16211B]">No templates match your search</p>
              <p className="text-xs mt-1">Try selecting another category or clearing the search query.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTemplates.map((tmpl) => {
                const isActive = isTemplateActive(tmpl, currentConfig);
                const isJustApplied = justAppliedId === tmpl.id;

                return (
                  <div
                    key={tmpl.id}
                    onClick={() => handleApply(tmpl)}
                    className={`group relative rounded-2xl border p-4 transition-all cursor-pointer text-left flex flex-col justify-between ${
                      isActive || isJustApplied
                        ? 'border-[#1F4D3A] bg-[#E6EFE8]/30 ring-2 ring-[#1F4D3A]/20 shadow-xs'
                        : 'border-[#E4E2D9] bg-white hover:border-[#1F4D3A] hover:shadow-sm'
                    }`}
                  >
                    <div>
                      {/* Top Preview & Badge Row */}
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <TemplateQRPreview
                          template={tmpl}
                          size={88}
                          className="group-hover:scale-102 transition-transform duration-200"
                        />

                        <div className="flex flex-col items-end gap-1.5">
                          {tmpl.badge && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#E6EFE8] text-[#1F4D3A] shadow-2xs">
                              {tmpl.badge === 'Popular' && <Zap size={10} className="fill-current text-amber-500" />}
                              {tmpl.badge}
                            </span>
                          )}

                          {isActive ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1F4D3A] mt-1">
                              <Check size={14} className="stroke-[3]" />
                              <span>Active</span>
                            </span>
                          ) : isJustApplied ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1F4D3A] mt-1 animate-pulse">
                              <Check size={14} />
                              <span>Applied!</span>
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {/* Template Title & Details */}
                      <h3 className="font-extrabold text-sm text-[#16211B] tracking-tight group-hover:text-[#1F4D3A] transition-colors">
                        {tmpl.name}
                      </h3>
                      <p className="text-[11px] text-[#6B7468] mt-1 line-clamp-2 leading-relaxed">
                        {tmpl.description}
                      </p>
                    </div>

                    {/* Bottom Metadata & Color Swatches */}
                    <div className="pt-3 mt-3 border-t border-[#E4E2D9]/60 flex items-center justify-between text-[11px]">
                      {/* Color Palette Indicators */}
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/10 shadow-2xs"
                          style={{ backgroundColor: tmpl.foregroundColor }}
                          title={`Foreground: ${tmpl.foregroundColor}`}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/10 shadow-2xs"
                          style={{ backgroundColor: tmpl.eyeFrameColor }}
                          title={`Eye Frame: ${tmpl.eyeFrameColor}`}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/10 shadow-2xs"
                          style={{ backgroundColor: tmpl.backgroundColor }}
                          title={`Background: ${tmpl.backgroundColor}`}
                        />
                      </div>

                      <span className="capitalize font-semibold text-[#6B7468] group-hover:text-[#16211B] flex items-center gap-1 text-[11px]">
                        <span>{tmpl.bodyStyle.replace('_', ' ')}</span>
                        <ArrowRight size={12} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer info bar */}
        <div className="px-6 py-3 border-t border-[#E4E2D9] bg-[#FAFAF8] text-[11px] text-[#6B7468] flex items-center justify-between shrink-0">
          <span>Clicking any template instantly applies colors, module shapes, and finder eyes.</span>
          <span className="font-semibold text-[#16211B]">{filteredTemplates.length} styles available</span>
        </div>
      </div>
    </div>
  );
};
