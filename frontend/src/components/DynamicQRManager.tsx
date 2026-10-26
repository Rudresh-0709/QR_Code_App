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
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelectDynamicQR?: (qr: DynamicQRItem) => void;
}

export const DynamicQRManager: React.FC<Props> = ({
  isOpen,
  onClose,
  onSelectDynamicQR,
}) => {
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
    if (isOpen) {
      fetchQRs();
    }
  }, [isOpen]);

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
              <BarChart2 size={20} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Dynamic QRs & Tracking</h2>
              <p className="text-xs text-slate-400">
                Manage editable destination URLs, monitor live scan analytics, and configure Free-tier ads.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCreating(!isCreating)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium transition-colors shadow-sm"
            >
              <Plus size={14} />
              <span>New Dynamic QR</span>
            </button>
            <button
              onClick={fetchQRs}
              title="Refresh List"
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Create Form Drawer */}
        {isCreating && (
          <form onSubmit={handleCreateSubmit} className="p-5 bg-slate-800/40 border-b border-slate-800 animate-slide-down">
            <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <Plus size={16} className="text-emerald-400" />
              <span>Create New Trackable Dynamic QR</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Destination URL *</label>
                <input
                  type="url"
                  required
                  placeholder="https://example.com/target-landing-page"
                  value={newDestUrl}
                  onChange={(e) => setNewDestUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Campaign Title</label>
                <input
                  type="text"
                  placeholder="e.g. Summer Promo 2026"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Custom Short Slug (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. promo26 (Leave blank for auto-generated)"
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Redirect Tier</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setNewTier('free')}
                    className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium border text-left transition-all ${
                      newTier === 'free'
                        ? 'bg-amber-500/10 border-amber-500/40 text-amber-300'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    <div className="font-semibold">Free Tier</div>
                    <div className="text-[10px] opacity-80">5s Interstitial Ad Splash</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewTier('pro')}
                    className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium border text-left transition-all ${
                      newTier === 'pro'
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    <div className="font-semibold">Pro Tier</div>
                    <div className="text-[10px] opacity-80">Instant 302 Redirection</div>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-3 py-1.5 bg-slate-800 text-slate-300 hover:bg-slate-700 rounded-lg text-xs font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createSubmitting}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5"
              >
                {createSubmitting ? 'Creating...' : 'Create Dynamic QR'}
              </button>
            </div>
          </form>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl text-xs flex items-center gap-2">
              <AlertTriangle size={16} />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              <RefreshCw size={24} className="animate-spin mx-auto mb-2 text-emerald-400" />
              <span>Loading dynamic QR codes...</span>
            </div>
          ) : qrs.length === 0 ? (
            <div className="py-16 text-center text-slate-400 border border-dashed border-slate-800 rounded-2xl">
              <BarChart2 size={36} className="mx-auto mb-2 text-slate-600" />
              <p className="text-sm font-medium text-slate-300">No Dynamic QRs Created Yet</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
                Dynamic QR codes let you change your destination URL after printing, track scans, and show sponsor splash ads.
              </p>
              <button
                onClick={() => setIsCreating(true)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5"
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
                    className="p-4 bg-slate-800/40 border border-slate-800 hover:border-slate-700 rounded-xl transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-white text-sm truncate">{qr.title}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                          {qr.content_type || 'URL'}
                        </span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-medium uppercase tracking-wider ${
                            qr.tier === 'pro'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          }`}
                        >
                          {qr.tier === 'pro' ? 'Pro (Direct)' : 'Free (With Ads)'}
                        </span>
                        {!qr.is_active && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 font-medium">
                            Inactive
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="text-slate-500">Short Link:</span>
                        <a
                          href={qr.short_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-emerald-400 hover:underline flex items-center gap-1 font-mono text-[11px]"
                        >
                          <span>{shortUrlFull}</span>
                          <ExternalLink size={12} />
                        </a>
                        <button
                          onClick={() => handleCopyLink(qr.slug, qr.short_url)}
                          className="p-1 hover:text-white transition-colors"
                          title="Copy Link"
                        >
                          {copiedSlug === qr.slug ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                        </button>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
                        <span className="text-slate-500">Target:</span>
                        <span className="text-slate-300 truncate font-mono text-[11px]" title={qr.destination_url}>
                          {qr.destination_url}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {/* Scan Counter Pill */}
                      <div className="px-3 py-1.5 bg-slate-900 border border-slate-700/80 rounded-lg text-center min-w-[72px]">
                        <div className="text-sm font-bold text-emerald-400 leading-tight">
                          {qr.total_scans.toLocaleString()}
                        </div>
                        <div className="text-[9px] uppercase tracking-wider text-slate-500 font-semibold">
                          Total Scans
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleOpenAnalytics(qr.slug)}
                          title="View Analytics"
                          className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors border border-slate-700/60"
                        >
                          <BarChart2 size={16} />
                        </button>
                        <button
                          onClick={() => handleStartEdit(qr)}
                          title="Edit Destination Link"
                          className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors border border-slate-700/60"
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
                            className="px-2.5 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 rounded-lg text-xs font-medium transition-colors border border-emerald-500/30 flex items-center gap-1"
                          >
                            <span>Use in QR</span>
                            <ArrowRight size={12} />
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(qr.slug)}
                          title="Delete Dynamic QR"
                          className="p-2 bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 rounded-lg transition-colors border border-slate-700/60"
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
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Edit2 size={16} className="text-emerald-400" />
                  <span>Edit Target URL & Settings</span>
                </h3>
                <button onClick={() => setEditingQR(null)} className="text-slate-400 hover:text-white">
                  <X size={16} />
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Campaign Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">New Destination URL *</label>
                <input
                  type="url"
                  required
                  value={editDestUrl}
                  onChange={(e) => setEditDestUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Existing printed QR codes remain 100% valid. Scanners will immediately route to this new URL.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Tier</label>
                <select
                  value={editTier}
                  onChange={(e) => setEditTier(e.target.value as 'free' | 'pro')}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="free">Free Tier (5s Sponsor Ad Interstitial)</option>
                  <option value="pro">Pro Tier (Instant 302 Redirection)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingQR(null)}
                  className="px-3 py-1.5 bg-slate-800 text-slate-300 hover:bg-slate-700 rounded-lg text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={handleSaveEdit}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium flex items-center gap-1.5"
                >
                  {isUpdating ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Analytics Modal Drilldown */}
        {selectedSlug && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/90">
                <div>
                  <h3 className="text-base font-semibold text-white flex items-center gap-2">
                    <BarChart2 size={18} className="text-emerald-400" />
                    <span>Analytics: {analytics?.title || selectedSlug}</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Slug: <code className="text-emerald-400">/q/{selectedSlug}</code>
                  </p>
                </div>
                <button
                  onClick={() => {
                    setSelectedSlug(null);
                    setAnalytics(null);
                  }}
                  className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {loadingAnalytics ? (
                  <div className="py-20 text-center text-slate-400">
                    <RefreshCw size={24} className="animate-spin mx-auto mb-2 text-emerald-400" />
                    <span>Calculating real-time analytics...</span>
                  </div>
                ) : analytics ? (
                  <>
                    {/* Top Metric Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="p-3.5 bg-slate-800/50 border border-slate-800 rounded-xl">
                        <div className="text-xs text-slate-400 font-medium">Total Scans</div>
                        <div className="text-2xl font-bold text-white mt-1">
                          {analytics.total_scans.toLocaleString()}
                        </div>
                      </div>
                      <div className="p-3.5 bg-slate-800/50 border border-slate-800 rounded-xl">
                        <div className="text-xs text-slate-400 font-medium">Unique Visitors</div>
                        <div className="text-2xl font-bold text-emerald-400 mt-1">
                          {analytics.unique_scans.toLocaleString()}
                        </div>
                      </div>
                      <div className="p-3.5 bg-slate-800/50 border border-slate-800 rounded-xl">
                        <div className="text-xs text-slate-400 font-medium">Gateway Tier</div>
                        <div className="text-sm font-semibold text-amber-300 mt-2 uppercase tracking-wider">
                          {analytics.tier}
                        </div>
                      </div>
                      <div className="p-3.5 bg-slate-800/50 border border-slate-800 rounded-xl">
                        <div className="text-xs text-slate-400 font-medium">Created On</div>
                        <div className="text-xs font-medium text-slate-300 mt-2">
                          {analytics.created_at.split('T')[0]}
                        </div>
                      </div>
                    </div>

                    {/* 14-Day Timeline Bar Chart */}
                    <div className="p-4 bg-slate-800/30 border border-slate-800 rounded-xl">
                      <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                        <Calendar size={14} className="text-emerald-400" />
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
                                className="w-full bg-emerald-500/80 hover:bg-emerald-400 rounded-t transition-all"
                              />
                              <span className="text-[9px] text-slate-500 group-hover:text-slate-300 rotate-[-45deg] origin-top-left mt-1">
                                {point.date.slice(5)}
                              </span>
                              {/* Tooltip */}
                              <div className="absolute -top-7 left-1/2 -translate-x-1/2 hidden group-hover:block bg-slate-950 px-2 py-0.5 rounded text-[10px] text-white whitespace-nowrap border border-slate-700 shadow-lg">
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
                      <div className="p-4 bg-slate-800/30 border border-slate-800 rounded-xl">
                        <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                          <Smartphone size={14} className="text-emerald-400" />
                          <span>Device Breakdown</span>
                        </h4>
                        <div className="space-y-2.5">
                          {analytics.devices.length === 0 ? (
                            <p className="text-xs text-slate-500">No scan data recorded yet.</p>
                          ) : (
                            analytics.devices.map((d) => (
                              <div key={d.name} className="space-y-1">
                                <div className="flex justify-between text-xs">
                                  <span className="text-slate-300 capitalize">{d.name}</span>
                                  <span className="text-slate-400">
                                    {d.count} ({d.percentage}%)
                                  </span>
                                </div>
                                <div className="w-full bg-slate-700/60 h-1.5 rounded-full overflow-hidden">
                                  <div
                                    style={{ width: `${d.percentage}%` }}
                                    className="bg-emerald-500 h-full rounded-full"
                                  />
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Top Countries */}
                      <div className="p-4 bg-slate-800/30 border border-slate-800 rounded-xl">
                        <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                          <Globe size={14} className="text-emerald-400" />
                          <span>Top Geographic Regions</span>
                        </h4>
                        <div className="space-y-2.5">
                          {analytics.top_countries.length === 0 ? (
                            <p className="text-xs text-slate-500">No scan data recorded yet.</p>
                          ) : (
                            analytics.top_countries.map((c) => (
                              <div key={c.name} className="space-y-1">
                                <div className="flex justify-between text-xs">
                                  <span className="text-slate-300">{c.name}</span>
                                  <span className="text-slate-400">
                                    {c.count} ({c.percentage}%)
                                  </span>
                                </div>
                                <div className="w-full bg-slate-700/60 h-1.5 rounded-full overflow-hidden">
                                  <div
                                    style={{ width: `${c.percentage}%` }}
                                    className="bg-indigo-500 h-full rounded-full"
                                  />
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Recent Scan Audit Log */}
                    <div className="p-4 bg-slate-800/30 border border-slate-800 rounded-xl">
                      <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                        <Eye size={14} className="text-emerald-400" />
                        <span>Recent Scan Stream</span>
                      </h4>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-800 text-slate-400">
                              <th className="pb-2 font-medium">Time (UTC)</th>
                              <th className="pb-2 font-medium">Device</th>
                              <th className="pb-2 font-medium">OS</th>
                              <th className="pb-2 font-medium">Browser</th>
                              <th className="pb-2 font-medium">Location</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60 text-slate-300">
                            {analytics.recent_scans.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="py-3 text-center text-slate-500">
                                  No scans recorded yet. Scan the QR code or visit the short URL to see live entries.
                                </td>
                              </tr>
                            ) : (
                              analytics.recent_scans.map((scan) => (
                                <tr key={scan.id} className="hover:bg-slate-800/20">
                                  <td className="py-2 font-mono text-[11px] text-slate-400">
                                    {scan.scanned_at.replace('T', ' ').slice(0, 19)}
                                  </td>
                                  <td className="py-2 capitalize">{scan.device_type}</td>
                                  <td className="py-2">{scan.os}</td>
                                  <td className="py-2">{scan.browser}</td>
                                  <td className="py-2">{scan.country || 'Unknown'}</td>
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
    </div>
  );
};
