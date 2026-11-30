import React, { useState, useEffect } from 'react';
import {
  DynamicQRItem,
  DynamicAnalyticsData,
} from '../types/qrLogo';
import { qrLogoApi } from '../services/qrLogoApi';
import {
  BarChart2,
  ExternalLink,
  Edit2,
  Trash2,
  Check,
  Copy,
  Plus,
  RefreshCw,
  X,
  Smartphone,
  Globe,
  Calendar,
  Eye,
  AlertTriangle,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppView } from './common/AppHeader';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelectDynamicQR?: (qr: DynamicQRItem) => void;
  inline?: boolean;
  onNavigate?: (view: AppView) => void;
}

export const DynamicQRManager: React.FC<Props> = ({
  isOpen,
  onClose,
  onSelectDynamicQR,
  inline = false,
  onNavigate,
}) => {
  const { isAuthenticated } = useAuth();
  const [qrs, setQrs] = useState<DynamicQRItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Selected for Analytics Modal
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<DynamicAnalyticsData | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Edit Destination State
  const [editingQR, setEditingQR] = useState<DynamicQRItem | null>(null);
  const [editDestUrl, setEditDestUrl] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editTier, setEditTier] = useState<'free' | 'pro'>('free');
  const [isUpdating, setIsUpdating] = useState(false);

  // Create New Dynamic QR State
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDestUrl, setNewDestUrl] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newTier, setNewTier] = useState<'free' | 'pro'>('free');
  const [createSubmitting, setCreateSubmitting] = useState(false);

  // Copied state
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const fetchQRs = async () => {
    if (!isAuthenticated) {
      setQrs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const items = await qrLogoApi.listDynamicQRs();
      setQrs(items);
    } catch (err: any) {
      setError(err?.message || 'Failed to load dynamic QR codes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && isAuthenticated) {
      fetchQRs();
    } else if (!isAuthenticated) {
      setQrs([]);
    }
  }, [isOpen, isAuthenticated]);

  const handleCopyLink = (slug: string, url: string) => {
    const fullUrl = url.startsWith('http') ? url : `${window.location.origin}${url}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  const handleOpenAnalytics = async (slug: string) => {
    setSelectedSlug(slug);
    setLoadingAnalytics(true);
    try {
      const data = await qrLogoApi.getDynamicAnalytics(slug);
      setAnalytics(data);
    } catch (err: any) {
      alert(`Error loading analytics: ${err.message}`);
      setSelectedSlug(null);
    } finally {
      setLoadingAnalytics(false);
    }
  };

  const handleStartEdit = (qr: DynamicQRItem) => {
    setEditingQR(qr);
    setEditDestUrl(qr.destination_url);
    setEditTitle(qr.title);
    setEditTier(qr.tier);
  };

  const handleSaveEdit = async () => {
    if (!editingQR) return;
    if (!editDestUrl.trim()) {
      alert('Destination URL cannot be empty');
      return;
    }
    setIsUpdating(true);
    try {
      const updated = await qrLogoApi.updateDynamicQR(editingQR.slug, {
        destination_url: editDestUrl.trim(),
        title: editTitle.trim(),
        tier: editTier,
      });
      setQrs((prev) => prev.map((q) => (q.slug === updated.slug ? updated : q)));
      setEditingQR(null);
    } catch (err: any) {
      alert(`Failed to update: ${err.message}`);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async (slug: string) => {
    if (!window.confirm(`Are you sure you want to delete dynamic QR '${slug}'? Scans will no longer redirect.`)) {
      return;
    }
    try {
      await qrLogoApi.deleteDynamicQR(slug);
      setQrs((prev) => prev.filter((q) => q.slug !== slug));
      if (selectedSlug === slug) {
        setSelectedSlug(null);
        setAnalytics(null);
      }
    } catch (err: any) {
      alert(`Failed to delete: ${err.message}`);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      alert('Please log in to create dynamic QR codes.');
      onClose();
      if (onNavigate) onNavigate('login');
      else window.location.hash = '#/login';
      return;
    }
    if (!newDestUrl.trim()) return;
    setCreateSubmitting(true);
    try {
      const created = await qrLogoApi.createDynamicQR({
        destination_url: newDestUrl.trim(),
        title: newTitle.trim() || 'Untitled Dynamic QR',
        slug: newSlug.trim() || undefined,
        tier: newTier,
      });
      setQrs((prev) => [created, ...prev]);
      setIsCreating(false);
      setNewDestUrl('');
      setNewTitle('');
      setNewSlug('');
      if (onSelectDynamicQR) {
        onSelectDynamicQR(created);
      }
    } catch (err: any) {
      alert(`Failed to create: ${err.message}`);
    } finally {
      setCreateSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const modalBody = (
    <div className={`bg-white border border-[#E4E2D9] rounded-[28px] w-full flex flex-col overflow-hidden ${
      inline ? 'shadow-sm' : 'max-w-4xl max-h-[90vh] shadow-2xl'
    }`}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#E4E2D9] bg-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center shadow-xs">
              <BarChart2 size={20} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#16211B]">Dynamic QRs & Tracking</h2>
              <p className="text-xs text-[#6B7468]">
                Manage editable destination URLs, monitor live scan analytics, and configure redirect tiers.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (!isAuthenticated) {
                  onClose();
                  if (onNavigate) onNavigate('login');
                  else window.location.hash = '#/login';
                  return;
                }
                setIsCreating(!isCreating);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1F4D3A] hover:bg-[#16382B] text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer focus-visible:ring-2 focus-visible:ring-[#1F4D3A]"
            >
              <Plus size={14} />
              <span>New Dynamic QR</span>
            </button>
            <button
              onClick={fetchQRs}
              title="Refresh List"
              className="p-2 text-[#6B7468] hover:text-[#16211B] rounded-xl hover:bg-[#F5F4EF] transition-colors cursor-pointer"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={onClose}
              title="Close"
              className="p-2 text-[#6B7468] hover:text-[#16211B] rounded-xl hover:bg-[#F5F4EF] transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Create Form Drawer */}
        {isCreating && (
          <form onSubmit={handleCreateSubmit} className="p-5 bg-[#FAFAF8] border-b border-[#E4E2D9] animate-slide-down">
            <h3 className="text-sm font-bold text-[#16211B] mb-3 flex items-center gap-2">
              <Plus size={16} className="text-[#1F4D3A]" />
              <span>Create New Trackable Dynamic QR</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-xs font-semibold text-[#16211B] mb-1">Destination URL *</label>
                <input
                  type="url"
                  required
                  placeholder="https://example.com/target-landing-page"
                  value={newDestUrl}
                  onChange={(e) => setNewDestUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs text-[#16211B] placeholder-[#6B7468] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A] focus:border-[#1F4D3A] shadow-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#16211B] mb-1">Campaign Title</label>
                <input
                  type="text"
                  placeholder="e.g. Summer Promo 2026"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs text-[#16211B] placeholder-[#6B7468] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A] focus:border-[#1F4D3A] shadow-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
              <div>
                <label className="block text-xs font-semibold text-[#16211B] mb-1">Custom Short Slug (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. promo26 (Leave blank for auto-generated)"
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs text-[#16211B] placeholder-[#6B7468] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A] focus:border-[#1F4D3A] shadow-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#16211B] mb-1">Redirect Tier</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setNewTier('free')}
                    className={`flex-1 px-3 py-2 rounded-xl text-xs font-medium border text-left transition-all cursor-pointer ${
                      newTier === 'free'
                        ? 'bg-amber-50 border-amber-300 text-amber-900 shadow-xs'
                        : 'bg-white border-[#E4E2D9] text-[#6B7468] hover:bg-[#F5F4EF]'
                    }`}
                  >
                    <div className="font-bold text-amber-950">Free Tier</div>
                    <div className="text-[10px] opacity-80">5s Interstitial Ad Splash</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewTier('pro')}
                    className={`flex-1 px-3 py-2 rounded-xl text-xs font-medium border text-left transition-all cursor-pointer ${
                      newTier === 'pro'
                        ? 'bg-[#E6EFE8] border-[#1F4D3A] text-[#1F4D3A] shadow-xs'
                        : 'bg-white border-[#E4E2D9] text-[#6B7468] hover:bg-[#F5F4EF]'
                    }`}
                  >
                    <div className="font-bold">Pro Tier</div>
                    <div className="text-[10px] opacity-80">Instant 302 Redirection</div>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-3.5 py-2 bg-white text-[#6B7468] hover:text-[#16211B] hover:bg-[#F5F4EF] border border-[#E4E2D9] rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createSubmitting}
                className="px-4 py-2 bg-[#1F4D3A] hover:bg-[#16382B] text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                {createSubmitting ? 'Creating...' : 'Create Dynamic QR'}
              </button>
            </div>
          </form>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {!isAuthenticated ? (
            <div className="py-16 text-center text-[#6B7468] border border-dashed border-[#E4E2D9] rounded-2xl bg-[#FAFAF8] px-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center mx-auto mb-3">
                <Lock size={24} />
              </div>
              <p className="text-sm font-bold text-[#16211B]">Sign In Required</p>
              <p className="text-xs text-[#6B7468] max-w-sm mx-auto mt-1 mb-4">
                Dynamic QR codes and scan analytics require an account. Please sign in or register to view and manage your codes.
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onNavigate) {
                      onNavigate('login');
                    } else {
                      window.location.hash = '#/login';
                    }
                  }}
                  className="px-4 py-2 bg-[#1F4D3A] hover:bg-[#16382B] text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                >
                  <span>Sign In</span>
                  <ArrowRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onNavigate) {
                      onNavigate('register');
                    } else {
                      window.location.hash = '#/register';
                    }
                  }}
                  className="px-4 py-2 bg-white text-[#16211B] border border-[#E4E2D9] hover:bg-[#F5F4EF] rounded-xl text-xs font-semibold transition-all shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                >
                  <span>Create Account</span>
                </button>
              </div>
            </div>
          ) : error ? (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs flex items-center gap-2">
              <AlertTriangle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          ) : loading ? (
            <div className="py-16 text-center text-[#6B7468] text-sm">
              <RefreshCw size={24} className="animate-spin mx-auto mb-2 text-[#1F4D3A]" />
              <span>Loading dynamic QR codes...</span>
            </div>
          ) : qrs.length === 0 ? (
            <div className="py-16 text-center text-[#6B7468] border border-dashed border-[#E4E2D9] rounded-2xl bg-[#FAFAF8]">
              <div className="w-12 h-12 rounded-2xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center mx-auto mb-3">
                <BarChart2 size={24} />
              </div>
              <p className="text-sm font-bold text-[#16211B]">No Dynamic QRs Created Yet</p>
              <p className="text-xs text-[#6B7468] max-w-sm mx-auto mt-1 mb-4">
                Dynamic QR codes let you change your destination URL after printing, track scans, and show sponsor splash ads.
              </p>
              <button
                onClick={() => setIsCreating(true)}
                className="px-4 py-2 bg-[#1F4D3A] hover:bg-[#16382B] text-white rounded-xl text-xs font-bold transition-all shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} />
                <span>Create Your First Dynamic QR</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {qrs.map((qr) => {
                const shortUrlFull = qr.short_url.startsWith('http')
                  ? qr.short_url
                  : `${window.location.origin}${qr.short_url}`;

                return (
                  <div
                    key={qr.id}
                    className="p-4 bg-white border border-[#E4E2D9] hover:border-[#1F4D3A]/40 rounded-2xl transition-all shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-[#16211B] text-sm truncate">{qr.title}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider bg-[#F5F4EF] text-[#6B7468] border border-[#E4E2D9]">
                          {qr.content_type || 'URL'}
                        </span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider ${
                            qr.tier === 'pro'
                              ? 'bg-[#E6EFE8] text-[#1F4D3A] border border-[#1F4D3A]/20'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {qr.tier === 'pro' ? 'Pro (Direct)' : 'Free (With Ads)'}
                        </span>
                        {!qr.is_active && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                            Inactive
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-[#6B7468]">
                        <span className="text-[#6B7468]">Short Link:</span>
                        <a
                          href={qr.short_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#1F4D3A] font-semibold hover:underline flex items-center gap-1 font-mono text-[11px]"
                        >
                          <span>{shortUrlFull}</span>
                          <ExternalLink size={12} />
                        </a>
                        <button
                          onClick={() => handleCopyLink(qr.slug, qr.short_url)}
                          className="p-1 text-[#6B7468] hover:text-[#16211B] transition-colors cursor-pointer"
                          title="Copy Link"
                        >
                          {copiedSlug === qr.slug ? <Check size={12} className="text-[#1F4D3A]" /> : <Copy size={12} />}
                        </button>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-[#6B7468] truncate">
                        <span className="text-[#6B7468]">Target:</span>
                        <span className="text-[#16211B] truncate font-mono text-[11px]" title={qr.destination_url}>
                          {qr.destination_url}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {/* Scan Counter Pill */}
                      <div className="px-3.5 py-2 bg-[#FAFAF8] border border-[#E4E2D9] rounded-xl text-center min-w-[76px]">
                        <div className="text-base font-extrabold text-[#1F4D3A] leading-tight">
                          {qr.total_scans.toLocaleString()}
                        </div>
                        <div className="text-[9px] uppercase tracking-wider text-[#6B7468] font-semibold">
                          Total Scans
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenAnalytics(qr.slug)}
                          title="View Analytics"
                          className="p-2 bg-white hover:bg-[#F5F4EF] text-[#6B7468] hover:text-[#16211B] rounded-xl transition-colors border border-[#E4E2D9] cursor-pointer"
                        >
                          <BarChart2 size={16} />
                        </button>
                        <button
                          onClick={() => handleStartEdit(qr)}
                          title="Edit Destination Link"
                          className="p-2 bg-white hover:bg-[#F5F4EF] text-[#6B7468] hover:text-[#16211B] rounded-xl transition-colors border border-[#E4E2D9] cursor-pointer"
                        >
                          <Edit2 size={16} />
                        </button>
                        {onSelectDynamicQR && (
                          <button
                            onClick={() => {
                              onSelectDynamicQR(qr);
                              onClose();
                            }}
                            title="Load into Studio Generator"
                            className="px-3 py-1.5 bg-[#1F4D3A] hover:bg-[#16382B] text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                          >
                            <span>Use in QR</span>
                            <ArrowRight size={12} />
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(qr.slug)}
                          title="Delete Dynamic QR"
                          className="p-2 bg-white hover:bg-rose-50 text-[#6B7468] hover:text-rose-600 rounded-xl transition-colors border border-[#E4E2D9] hover:border-rose-200 cursor-pointer"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Edit Destination Modal */}
        {editingQR && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#16211B]/40 backdrop-blur-xs">
            <div className="bg-white border border-[#E4E2D9] rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4E2D9] pb-3">
                <h3 className="text-sm font-bold text-[#16211B] flex items-center gap-2">
                  <Edit2 size={16} className="text-[#1F4D3A]" />
                  <span>Edit Target URL & Settings</span>
                </h3>
                <button
                  onClick={() => setEditingQR(null)}
                  className="text-[#6B7468] hover:text-[#16211B] p-1 rounded-lg hover:bg-[#F5F4EF] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16211B] mb-1">Campaign Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A] focus:border-[#1F4D3A]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16211B] mb-1">New Destination URL *</label>
                <input
                  type="url"
                  required
                  value={editDestUrl}
                  onChange={(e) => setEditDestUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A] focus:border-[#1F4D3A]"
                />
                <p className="text-[11px] text-[#6B7468] mt-1">
                  Existing printed QR codes remain 100% valid. Scanners will immediately route to this new URL.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16211B] mb-1">Tier</label>
                <select
                  value={editTier}
                  onChange={(e) => setEditTier(e.target.value as 'free' | 'pro')}
                  className="w-full px-3 py-2 bg-white border border-[#E4E2D9] rounded-xl text-xs text-[#16211B] focus:outline-none focus:ring-2 focus:ring-[#1F4D3A] focus:border-[#1F4D3A]"
                >
                  <option value="free">Free Tier (5s Sponsor Ad Interstitial)</option>
                  <option value="pro">Pro Tier (Instant 302 Redirection)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E4E2D9]">
                <button
                  type="button"
                  onClick={() => setEditingQR(null)}
                  className="px-3.5 py-2 bg-white text-[#6B7468] hover:text-[#16211B] hover:bg-[#F5F4EF] border border-[#E4E2D9] rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={handleSaveEdit}
                  className="px-4 py-2 bg-[#1F4D3A] hover:bg-[#16382B] text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {isUpdating ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Analytics Modal Drilldown */}
        {selectedSlug && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#16211B]/40 backdrop-blur-xs">
            <div className="bg-white border border-[#E4E2D9] rounded-[28px] w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E2D9] bg-white">
                <div>
                  <h3 className="text-base font-bold text-[#16211B] flex items-center gap-2">
                    <BarChart2 size={18} className="text-[#1F4D3A]" />
                    <span>Analytics: {analytics?.title || selectedSlug}</span>
                  </h3>
                  <p className="text-xs text-[#6B7468]">
                    Slug: <code className="text-[#1F4D3A] font-semibold bg-[#E6EFE8] px-1.5 py-0.5 rounded">/q/{selectedSlug}</code>
                  </p>
                </div>
                <button
                  onClick={() => {
                    setSelectedSlug(null);
                    setAnalytics(null);
                  }}
                  className="p-2 text-[#6B7468] hover:text-[#16211B] rounded-xl hover:bg-[#F5F4EF] transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {loadingAnalytics ? (
                  <div className="py-20 text-center text-[#6B7468]">
                    <RefreshCw size={24} className="animate-spin mx-auto mb-2 text-[#1F4D3A]" />
                    <span>Calculating real-time analytics...</span>
                  </div>
                ) : analytics ? (
                  <>
                    {/* Top Metric Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="p-4 bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl">
                        <div className="text-xs text-[#6B7468] font-semibold">Total Scans</div>
                        <div className="text-2xl font-extrabold text-[#16211B] mt-1">
                          {analytics.total_scans.toLocaleString()}
                        </div>
                      </div>
                      <div className="p-4 bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl">
                        <div className="text-xs text-[#6B7468] font-semibold">Unique Visitors</div>
                        <div className="text-2xl font-extrabold text-[#1F4D3A] mt-1">
                          {analytics.unique_scans.toLocaleString()}
                        </div>
                      </div>
                      <div className="p-4 bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl">
                        <div className="text-xs text-[#6B7468] font-semibold">Gateway Tier</div>
                        <div className="text-sm font-bold text-amber-800 mt-2 uppercase tracking-wider">
                          {analytics.tier}
                        </div>
                      </div>
                      <div className="p-4 bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl">
                        <div className="text-xs text-[#6B7468] font-semibold">Created On</div>
                        <div className="text-xs font-semibold text-[#16211B] mt-2">
                          {analytics.created_at.split('T')[0]}
                        </div>
                      </div>
                    </div>

                    {/* 14-Day Timeline Bar Chart */}
                    <div className="p-5 bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl">
                      <h4 className="text-xs font-bold text-[#16211B] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                        <Calendar size={14} className="text-[#1F4D3A]" />
                        <span>Daily Scans (Past 14 Days)</span>
                      </h4>
                      <div className="h-32 flex items-end gap-1.5 pt-4">
                        {analytics.daily_timeline.map((point) => {
                          const maxScans = Math.max(...analytics.daily_timeline.map((p) => p.scans), 1);
                          const heightPct = Math.max(Math.round((point.scans / maxScans) * 100), 4);
                          return (
                            <div key={point.date} className="flex-1 flex flex-col items-center gap-1 group relative">
                              <div
                                style={{ height: `${heightPct}%` }}
                                className="w-full bg-[#1F4D3A] hover:bg-[#16382B] rounded-t transition-all cursor-pointer"
                              />
                              <span className="text-[9px] text-[#6B7468] group-hover:text-[#16211B] rotate-[-45deg] origin-top-left mt-1">
                                {point.date.slice(5)}
                              </span>
                              {/* Tooltip */}
                              <div className="absolute -top-7 left-1/2 -translate-x-1/2 hidden group-hover:block bg-[#16211B] px-2 py-0.5 rounded text-[10px] text-white whitespace-nowrap shadow-md z-10">
                                {point.scans} scans
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Device & Browser Breakdowns */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Devices */}
                      <div className="p-5 bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl">
                        <h4 className="text-xs font-bold text-[#16211B] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                          <Smartphone size={14} className="text-[#1F4D3A]" />
                          <span>Device Breakdown</span>
                        </h4>
                        <div className="space-y-3">
                          {analytics.devices.length === 0 ? (
                            <p className="text-xs text-[#6B7468]">No scan data recorded yet.</p>
                          ) : (
                            analytics.devices.map((d) => (
                              <div key={d.name} className="space-y-1">
                                <div className="flex justify-between text-xs">
                                  <span className="text-[#16211B] font-medium capitalize">{d.name}</span>
                                  <span className="text-[#6B7468]">
                                    {d.count} ({d.percentage}%)
                                  </span>
                                </div>
                                <div className="w-full bg-[#E4E2D9] h-2 rounded-full overflow-hidden">
                                  <div
                                    style={{ width: `${d.percentage}%` }}
                                    className="bg-[#1F4D3A] h-full rounded-full"
                                  />
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Top Countries */}
                      <div className="p-5 bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl">
                        <h4 className="text-xs font-bold text-[#16211B] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                          <Globe size={14} className="text-[#1F4D3A]" />
                          <span>Top Geographic Regions</span>
                        </h4>
                        <div className="space-y-3">
                          {analytics.top_countries.length === 0 ? (
                            <p className="text-xs text-[#6B7468]">No scan data recorded yet.</p>
                          ) : (
                            analytics.top_countries.map((c) => (
                              <div key={c.name} className="space-y-1">
                                <div className="flex justify-between text-xs">
                                  <span className="text-[#16211B] font-medium">{c.name}</span>
                                  <span className="text-[#6B7468]">
                                    {c.count} ({c.percentage}%)
                                  </span>
                                </div>
                                <div className="w-full bg-[#E4E2D9] h-2 rounded-full overflow-hidden">
                                  <div
                                    style={{ width: `${c.percentage}%` }}
                                    className="bg-[#2FBF5B] h-full rounded-full"
                                  />
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Recent Scan Audit Log */}
                    <div className="p-5 bg-[#FAFAF8] border border-[#E4E2D9] rounded-2xl">
                      <h4 className="text-xs font-bold text-[#16211B] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                        <Eye size={14} className="text-[#1F4D3A]" />
                        <span>Recent Scan Stream</span>
                      </h4>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-[#E4E2D9] text-[#6B7468]">
                              <th className="pb-2 font-semibold">Time (UTC)</th>
                              <th className="pb-2 font-semibold">Device</th>
                              <th className="pb-2 font-semibold">OS</th>
                              <th className="pb-2 font-semibold">Browser</th>
                              <th className="pb-2 font-semibold">Location</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F0EFEA] text-[#16211B]">
                            {analytics.recent_scans.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="py-4 text-center text-[#6B7468]">
                                  No scans recorded yet. Scan the QR code or visit the short URL to see live entries.
                                </td>
                              </tr>
                            ) : (
                              analytics.recent_scans.map((scan) => (
                                <tr key={scan.id} className="hover:bg-white/60">
                                  <td className="py-2.5 font-mono text-[11px] text-[#6B7468]">
                                    {scan.scanned_at.replace('T', ' ').slice(0, 19)}
                                  </td>
                                  <td className="py-2.5 capitalize">{scan.device_type}</td>
                                  <td className="py-2.5">{scan.os}</td>
                                  <td className="py-2.5">{scan.browser}</td>
                                  <td className="py-2.5">{scan.country || 'Unknown'}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </div>
  );

  if (inline) {
    return modalBody;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16211B]/40 backdrop-blur-xs animate-fade-in">
      {modalBody}
    </div>
  );
};
