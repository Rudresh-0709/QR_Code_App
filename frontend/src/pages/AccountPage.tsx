import React, { useState } from 'react';
import {
  User as UserIcon,
  Key,
  Copy,
  Check,
  RefreshCw,
  Eye,
  EyeOff,
  Sparkles,
  Terminal,
  Building2,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppView } from '../components/common/AppHeader';
import { API_BASE } from '../config';

interface AccountPageProps {
  onNavigate: (view: AppView) => void;
}

export const AccountPage: React.FC<AccountPageProps> = ({ onNavigate }) => {
  const { user, usage, regenerateApiKey, updateProfile, logout } = useAuth();
  const [showApiKey, setShowApiKey] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [activeSnippetTab, setActiveSnippetTab] = useState<'curl' | 'python' | 'js'>('curl');

  // Profile Edit State
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [fullNameInput, setFullNameInput] = useState(user?.full_name || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  if (!user) {
    return (
      <div className="flex-1 flex items-center justify-center py-20 px-4 text-center">
        <div className="max-w-md bg-white rounded-3xl p-8 border border-[#E4E2D9] shadow-sm">
          <UserIcon size={36} className="text-[#1F4D3A] mx-auto mb-3" />
          <h2 className="text-xl font-bold text-[#16211B]">Sign in to access your account</h2>
          <p className="text-xs text-[#6B7468] mt-1 mb-6">
            Please sign in to view subscription quotas, manage developer API keys, and update your profile.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="w-full py-2.5 rounded-xl font-bold text-xs bg-[#1F4D3A] text-white hover:bg-[#183F2F] shadow-xs cursor-pointer"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  const handleCopyKey = () => {
    if (user.api_key) {
      navigator.clipboard.writeText(user.api_key);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    }
  };

  const handleRegenerateKey = async () => {
    if (confirm('Are you sure you want to regenerate your API key? Any existing integrations will need to be updated with the new key.')) {
      setIsRegenerating(true);
      try {
        await regenerateApiKey();
      } catch (err: unknown) {
        alert(err instanceof Error ? err.message : 'Regeneration failed');
      } finally {
        setIsRegenerating(false);
      }
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    setProfileSuccess(null);
    try {
      await updateProfile(fullNameInput);
      setProfileSuccess('Profile updated successfully.');
      setIsEditingProfile(false);
      setTimeout(() => setProfileSuccess(null), 3000);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Quota computations
  const dynamicLimit = usage?.dynamic_qrs_limit ?? 3;
  const dynamicCount = usage?.dynamic_qrs_count ?? 0;
  const dynamicPercent = dynamicLimit > 0 ? Math.min(100, Math.round((dynamicCount / dynamicLimit) * 100)) : 20;

  const scansLimit = usage?.monthly_scans_limit ?? 1000;
  const scansCount = usage?.monthly_scans ?? 0;
  const scansPercent = scansLimit > 0 ? Math.min(100, Math.round((scansCount / scansLimit) * 100)) : 10;

  // Code snippets
  const curlSnippet = `curl -X POST "${API_BASE}/api/shape-qr/generate" \\
  -H "X-API-Key: ${user.api_key}" \\
  -F "payload=https://example.com" \\
  -F "mode=center_logo"`;

  const pythonSnippet = `import requests

url = "${API_BASE}/api/shape-qr/generate"
headers = {"X-API-Key": "${user.api_key}"}
files = {"payload": (None, "https://example.com")}

response = requests.post(url, headers=headers, files=files)
with open("qr_output.png", "wb") as f:
    f.write(response.content)`;

  const jsSnippet = `const formData = new FormData();
formData.append('payload', 'https://example.com');
formData.append('mode', 'center_logo');

const res = await fetch('${API_BASE}/api/shape-qr/generate', {
  method: 'POST',
  headers: { 'X-API-Key': '${user.api_key}' },
  body: formData
});
const blob = await res.blob();`;

  return (
    <div className="flex-1 py-10 px-4 sm:px-6 max-w-[1100px] mx-auto w-full">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#16211B] tracking-tight">
            Account & Developer Settings
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7468] mt-1">
            Manage your subscription, monitor monthly quotas, and configure API integrations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('pricing')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#1F4D3A] text-white hover:bg-[#183F2F] shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
          >
            <span>Manage Plan</span>
          </button>
          <button
            type="button"
            onClick={logout}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-[#E4E2D9] text-[#6B7468] hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>

      {profileSuccess && (
        <div className="mb-6 p-3 rounded-2xl bg-[#E6EFE8] border border-[#1F4D3A]/20 text-[#1F4D3A] text-xs font-bold">
          ✓ {profileSuccess}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (8 cols): Profile & Usage */}
        <div className="lg:col-span-7 space-y-6">
          {/* User Profile Card */}
          <div className="bg-white rounded-[28px] border border-[#E4E2D9] p-6 sm:p-7 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#6B7468]">
                Profile Information
              </h3>
              {!isEditingProfile && (
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(true)}
                  className="text-xs font-bold text-[#1F4D3A] hover:underline cursor-pointer"
                >
                  Edit Name
                </button>
              )}
            </div>

            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-[#1F4D3A] text-white flex items-center justify-center font-bold text-xl uppercase shadow-xs">
                {user.full_name ? user.full_name.charAt(0) : user.email.charAt(0)}
              </div>
              <div className="flex-1">
                {isEditingProfile ? (
                  <form onSubmit={handleSaveProfile} className="flex items-center gap-2 mt-1">
                    <input
                      type="text"
                      value={fullNameInput}
                      onChange={(e) => setFullNameInput(e.target.value)}
                      placeholder="Your full name"
                      className="px-3 py-1.5 text-xs rounded-xl border border-[#E4E2D9] focus:outline-none focus:border-[#1F4D3A]"
                    />
                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="px-3 py-1.5 text-xs font-bold bg-[#1F4D3A] text-white rounded-xl cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="px-2 py-1.5 text-xs text-[#6B7468] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div>
                    <h2 className="text-base font-extrabold text-[#16211B]">{user.full_name || 'No Name Set'}</h2>
                    <p className="text-xs text-[#6B7468]">{user.email}</p>
                  </div>
                )}

                <div className="flex items-center gap-2 mt-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#1F4D3A] text-white">
                    {user.plan_tier} Plan
                  </span>
                  <span className="text-[11px] text-[#9CA39B]">Member since 2026</span>
                </div>
              </div>
            </div>
          </div>

          {/* Enterprise Organization Card (if member of an organization) */}
          {(user.account_type === 'enterprise' || usage?.organization) && (
            <div className="bg-white rounded-[28px] border border-[#E4E2D9] p-6 sm:p-7 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                    <Building2 size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#16211B]">
                      {usage?.organization?.name || 'Enterprise Organization'}
                    </h3>
                    <p className="text-[11px] text-[#6B7468]">
                      Role: <strong className="capitalize text-[#16211B]">{user.org_role || usage?.organization?.role || 'Member'}</strong>
                    </p>
                  </div>
                </div>

                {(user.org_role === 'owner' || user.org_role === 'admin' || usage?.organization?.role === 'owner' || usage?.organization?.role === 'admin') && (
                  <button
                    type="button"
                    onClick={() => onNavigate('enterprise')}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white shadow-2xs flex items-center gap-1.5 cursor-pointer transition-all"
                  >
                    <span>Admin Dashboard</span>
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>

              <div className="p-3.5 rounded-2xl bg-[#F5F4EF] border border-[#E4E2D9] grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[11px] text-[#6B7468] block">Your Allocated QR Limit</span>
                  <span className="font-extrabold text-[#16211B] text-sm mt-0.5 block">
                    {usage?.individual_qr_limit === -1 ? 'Unlimited' : `${usage?.individual_qr_limit ?? 10} QRs`}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#6B7468] block">Organization Quota Left</span>
                  <span className="font-extrabold text-[#16211B] text-sm mt-0.5 block">
                    {usage?.org_total_qrs_left === -1 ? 'Unlimited' : `${usage?.org_total_qrs_left ?? 500} QRs remaining`}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Plan Quotas & Usage Meters */}
          <div className="bg-white rounded-[28px] border border-[#E4E2D9] p-6 sm:p-7 shadow-sm">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#6B7468] mb-5">
              Current Plan Quotas & Usage
            </h3>

            <div className="space-y-5">
              {/* Dynamic QRs Meter */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                  <span className="text-[#16211B]">Active Dynamic QRs</span>
                  <span className="text-[#1F4D3A]">
                    {dynamicLimit === -1 ? `${dynamicCount} (Unlimited)` : `${dynamicCount} / ${dynamicLimit}`}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#F5F4EF] overflow-hidden border border-[#E4E2D9]/60">
                  <div
                    className="h-full bg-[#1F4D3A] rounded-full transition-all duration-500"
                    style={{ width: `${dynamicLimit === -1 ? 15 : dynamicPercent}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#6B7468] mt-1">
                  {dynamicLimit === -1
                    ? 'Pro subscribers enjoy unlimited dynamic QR code generation.'
                    : `${Math.max(0, dynamicLimit - dynamicCount)} slots remaining on Free tier.`}
                </p>
              </div>

              {/* Monthly Scans Meter */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                  <span className="text-[#16211B]">Monthly Scans (This Cycle)</span>
                  <span className="text-[#1F4D3A]">
                    {scansLimit === -1 ? `${scansCount} (Unlimited)` : `${scansCount} / ${scansLimit.toLocaleString()}`}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#F5F4EF] overflow-hidden border border-[#E4E2D9]/60">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                    style={{ width: `${scansLimit === -1 ? 8 : scansPercent}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#6B7468] mt-1">
                  Resets on the 1st of every calendar month.
                </p>
              </div>
            </div>

            {user.plan_tier === 'free' && (
              <div className="mt-6 p-4 rounded-2xl bg-[#E6EFE8]/70 border border-[#1F4D3A]/15 flex items-center justify-between gap-3">
                <div className="text-xs">
                  <span className="font-bold text-[#1F4D3A] block">Unlock Unlimited Dynamic QRs</span>
                  <span className="text-[#6B7468] text-[11px]">Get vector SVG export, custom slugs, and 100k scans/month.</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('pricing')}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#1F4D3A] text-white shrink-0 hover:bg-[#183F2F] cursor-pointer"
                >
                  Upgrade
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (5 cols): Developer API Keys */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-[28px] border border-[#E4E2D9] p-6 sm:p-7 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Key size={16} className="text-[#1F4D3A]" />
                <h3 className="text-sm font-bold text-[#16211B]">Developer API Key</h3>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F4EA] text-[#065F46]">
                Active
              </span>
            </div>

            <p className="text-xs text-[#6B7468] mb-4">
              Use this secret key in the <code>X-API-Key</code> HTTP header to generate QR codes programmatically.
            </p>

            {/* API Key Box */}
            <div className="p-3 rounded-2xl bg-[#F5F4EF] border border-[#E4E2D9] mb-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-[#16211B] truncate select-all">
                  {showApiKey ? user.api_key : `${user.api_key.slice(0, 10)}••••••••••••••••`}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="p-1.5 rounded-lg text-[#6B7468] hover:text-[#16211B] hover:bg-white transition-colors cursor-pointer"
                    title={showApiKey ? 'Hide Key' : 'Reveal Key'}
                  >
                    {showApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyKey}
                    className="p-1.5 rounded-lg text-[#6B7468] hover:text-[#16211B] hover:bg-white transition-colors cursor-pointer"
                    title="Copy API Key"
                  >
                    {copiedKey ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={handleRegenerateKey}
                disabled={isRegenerating}
                className="text-xs font-semibold text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={12} className={isRegenerating ? 'animate-spin' : ''} />
                <span>Regenerate Key</span>
              </button>

              <a
                href={`${API_BASE}/docs`}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-bold text-[#1F4D3A] hover:underline inline-flex items-center gap-0.5"
              >
                <span>Docs</span>
                <span>↗</span>
              </a>
            </div>
          </div>

          {/* Code Snippets Card */}
          <div className="bg-[#16211B] text-white rounded-[28px] p-6 shadow-sm border border-[#2A3730]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Terminal size={15} className="text-emerald-400" />
                <span className="text-xs font-bold">API Quickstart</span>
              </div>
              <div className="flex items-center gap-1 bg-white/10 rounded-lg p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => setActiveSnippetTab('curl')}
                  className={`px-2 py-0.5 rounded cursor-pointer ${
                    activeSnippetTab === 'curl' ? 'bg-[#1F4D3A] text-white font-bold' : 'text-gray-300'
                  }`}
                >
                  cURL
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSnippetTab('python')}
                  className={`px-2 py-0.5 rounded cursor-pointer ${
                    activeSnippetTab === 'python' ? 'bg-[#1F4D3A] text-white font-bold' : 'text-gray-300'
                  }`}
                >
                  Python
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSnippetTab('js')}
                  className={`px-2 py-0.5 rounded cursor-pointer ${
                    activeSnippetTab === 'js' ? 'bg-[#1F4D3A] text-white font-bold' : 'text-gray-300'
                  }`}
                >
                  JS
                </button>
              </div>
            </div>

            <pre className="text-[11px] font-mono text-emerald-200/90 overflow-x-auto p-3 bg-black/40 rounded-xl leading-relaxed">
              {activeSnippetTab === 'curl' && curlSnippet}
              {activeSnippetTab === 'python' && pythonSnippet}
              {activeSnippetTab === 'js' && jsSnippet}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
