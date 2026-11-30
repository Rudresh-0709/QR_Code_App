import React, { useState, useEffect } from 'react';
import {
  Building2,
  Users,
  QrCode,
  Layers,
  BarChart3,
  Search,
  Plus,
  RefreshCw,
  Sliders,
  Eye,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
  ShieldAlert,
  UserX,
  X,
  AlertCircle,
  Zap,
  Mail,
  Lock,
  User as UserIcon,
  Trash2,
  Ticket,
} from 'lucide-react';
import { orgApi } from '../services/orgApi';
import {
  OrgStats,
  MemberDetail,
  MemberQRItem,
  JoiningCodeItem,
  OrgWideQRItem,
} from '../types/organization';
import { useAuth } from '../context/AuthContext';
import { AppView } from '../components/common/AppHeader';

interface EnterpriseDashboardPageProps {
  onNavigate: (view: AppView) => void;
}

export const EnterpriseDashboardPage: React.FC<EnterpriseDashboardPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [stats, setStats] = useState<OrgStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active view tab: 'users' | 'qrs' | 'codes'
  const [activeTab, setActiveTab] = useState<'users' | 'qrs' | 'codes'>('users');

  // Search queries for each tab
  const [memberSearch, setMemberSearch] = useState('');
  const [qrSearch, setQrSearch] = useState('');
  const [codeSearch, setCodeSearch] = useState('');

  // Organization-wide QRs state
  const [orgQRs, setOrgQRs] = useState<OrgWideQRItem[]>([]);
  const [loadingOrgQRs, setLoadingOrgQRs] = useState(false);

  // Joining codes state
  const [joiningCodes, setJoiningCodes] = useState<JoiningCodeItem[]>([]);
  const [loadingCodes, setLoadingCodes] = useState(false);

  // Set Limit Modal State
  const [limitModalMember, setLimitModalMember] = useState<MemberDetail | null>(null);
  const [newLimitValue, setNewLimitValue] = useState<number | string>(10);
  const [isUnlimited, setIsUnlimited] = useState(false);
  const [isUpdatingLimit, setIsUpdatingLimit] = useState(false);
  const [limitError, setLimitError] = useState<string | null>(null);

  // Member QR Inspector Modal State
  const [inspectMember, setInspectMember] = useState<MemberDetail | null>(null);
  const [memberQRs, setMemberQRs] = useState<MemberQRItem[]>([]);
  const [loadingInspectQRs, setLoadingInspectQRs] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Direct Create User Modal State
  const [isCreateUserOpen, setIsCreateUserOpen] = useState(false);
  const [createUserEmail, setCreateUserEmail] = useState('');
  const [createUserPassword, setCreateUserPassword] = useState('');
  const [createUserName, setCreateUserName] = useState('');
  const [createUserRole, setCreateUserRole] = useState<'admin' | 'member'>('member');
  const [createUserLimit, setCreateUserLimit] = useState<number>(10);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [createUserError, setCreateUserError] = useState<string | null>(null);
  const [createUserSuccess, setCreateUserSuccess] = useState<string | null>(null);

  // Generate Joining Code Modal State
  const [isGenerateCodeOpen, setIsGenerateCodeOpen] = useState(false);
  const [codeEmail, setCodeEmail] = useState('');
  const [codeRole, setCodeRole] = useState<'admin' | 'member'>('member');
  const [codeLimit, setCodeLimit] = useState<number>(10);
  const [codeExpiresDays, setCodeExpiresDays] = useState<number>(30);
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const [generatedCodeResult, setGeneratedCodeResult] = useState<JoiningCodeItem | null>(null);
  const [generateCodeError, setGenerateCodeError] = useState<string | null>(null);
  const [copiedCodeText, setCopiedCodeText] = useState<string | null>(null);

  const fetchStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await orgApi.getStats();
      setStats(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load enterprise dashboard.');
    } finally {
      setLoading(false);
    }
  };

  const fetchOrgQRs = async () => {
    setLoadingOrgQRs(true);
    try {
      const qrs = await orgApi.getAllOrgQRs();
      setOrgQRs(qrs);
    } catch (err: any) {
      console.error('Failed to load organization QRs:', err);
    } finally {
      setLoadingOrgQRs(false);
    }
  };

  const fetchJoiningCodes = async () => {
    setLoadingCodes(true);
    try {
      const codes = await orgApi.listJoiningCodes();
      setJoiningCodes(codes);
    } catch (err: any) {
      console.error('Failed to load joining codes:', err);
    } finally {
      setLoadingCodes(false);
    }
  };

  // Initial load
  useEffect(() => {
    fetchStats();
    fetchOrgQRs();
    fetchJoiningCodes();
  }, []);

  // When active tab changes, refresh corresponding data
  const handleTabChange = (tab: 'users' | 'qrs' | 'codes') => {
    setActiveTab(tab);
    if (tab === 'qrs') {
      fetchOrgQRs();
    } else if (tab === 'codes') {
      fetchJoiningCodes();
    } else if (tab === 'users') {
      fetchStats();
    }
  };

  // Open Individual QR Inspector
  const handleOpenInspector = async (member: MemberDetail) => {
    setInspectMember(member);
    setLoadingInspectQRs(true);
    try {
      const res = await orgApi.getMemberQRs(member.user_id);
      setMemberQRs(res.qrs || []);
    } catch (err: any) {
      alert(err?.message || 'Failed to load member QRs.');
      setInspectMember(null);
    } finally {
      setLoadingInspectQRs(false);
    }
  };

  // Open Set Limit Modal
  const handleOpenSetLimit = (member: MemberDetail) => {
    setLimitModalMember(member);
    setLimitError(null);
    if (member.custom_qr_limit === -1) {
      setIsUnlimited(true);
      setNewLimitValue('');
    } else {
      setIsUnlimited(false);
      setNewLimitValue(
        member.custom_qr_limit !== null ? member.custom_qr_limit : member.effective_qr_limit
      );
    }
  };

  // Save QR Limit
  const handleSaveLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!limitModalMember) return;
    setIsUpdatingLimit(true);
    setLimitError(null);

    const limitToSave = isUnlimited ? -1 : Number(newLimitValue);
    if (!isUnlimited && (isNaN(limitToSave) || limitToSave < 0)) {
      setLimitError('Please enter a valid positive number or select unlimited.');
      setIsUpdatingLimit(false);
      return;
    }

    try {
      await orgApi.setMemberLimit(limitModalMember.user_id, limitToSave);
      setLimitModalMember(null);
      await fetchStats();
    } catch (err: any) {
      setLimitError(err?.message || 'Failed to update limit.');
    } finally {
      setIsUpdatingLimit(false);
    }
  };

  // Direct Create User Submit
  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createUserEmail.trim()) {
      setCreateUserError('Please enter a valid email address.');
      return;
    }
    if (!createUserPassword || createUserPassword.length < 6) {
      setCreateUserError('Password must be at least 6 characters long.');
      return;
    }

    setIsCreatingUser(true);
    setCreateUserError(null);
    setCreateUserSuccess(null);

    try {
      const res = await orgApi.createUser({
        email: createUserEmail.trim(),
        password: createUserPassword,
        full_name: createUserName.trim() || undefined,
        role: createUserRole,
        custom_qr_limit: Number(createUserLimit) || 10,
      });

      setCreateUserSuccess(
        `User account created successfully for ${res.user?.email}! Reference Joining Code: ${res.joining_code}`
      );
      setCreateUserEmail('');
      setCreateUserPassword('');
      setCreateUserName('');
      await fetchStats();
      await fetchJoiningCodes();
    } catch (err: any) {
      setCreateUserError(err?.message || 'Failed to create user account.');
    } finally {
      setIsCreatingUser(false);
    }
  };

  // Generate Joining Code Submit
  const handleGenerateCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGeneratingCode(true);
    setGenerateCodeError(null);
    setGeneratedCodeResult(null);

    try {
      const code = await orgApi.generateJoiningCode({
        email: codeEmail.trim() || undefined,
        role: codeRole,
        custom_qr_limit: Number(codeLimit) || 10,
        expires_in_days: Number(codeExpiresDays) || 30,
      });

      setGeneratedCodeResult(code);
      setCodeEmail('');
      await fetchJoiningCodes();
      await fetchStats();
    } catch (err: any) {
      setGenerateCodeError(err?.message || 'Failed to generate joining code.');
    } finally {
      setIsGeneratingCode(false);
    }
  };

  // Revoke Joining Code
  const handleRevokeCode = async (codeItem: JoiningCodeItem) => {
    if (confirm(`Revoke joining code "${codeItem.joining_code}"? It will no longer be usable.`)) {
      try {
        await orgApi.revokeJoiningCode(codeItem.id);
        await fetchJoiningCodes();
      } catch (err: any) {
        alert(err?.message || 'Failed to revoke joining code.');
      }
    }
  };

  // Remove Member
  const handleRemoveMember = async (member: MemberDetail) => {
    if (confirm(`Are you sure you want to remove ${member.full_name || member.email} from the organization?`)) {
      try {
        await orgApi.removeMember(member.user_id);
        await fetchStats();
      } catch (err: any) {
        alert(err?.message || 'Failed to remove member.');
      }
    }
  };

  // Copy Short Link
  const handleCopyLink = (slug: string, url: string) => {
    const fullUrl = url.startsWith('http') ? url : `${window.location.origin}${url}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  // Copy Joining Code
  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCodeText(code);
    setTimeout(() => setCopiedCodeText(null), 2000);
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-[#1F4D3A] border-t-transparent animate-spin" />
          <p className="text-xs font-semibold text-[#6B7468]">Loading Enterprise Dashboard...</p>
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="flex-1 py-16 px-4 max-w-xl mx-auto text-center">
        <div className="bg-white rounded-3xl p-8 border border-[#E4E2D9] shadow-sm">
          <ShieldAlert size={36} className="text-amber-600 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-[#16211B] mb-2">Enterprise Access Required</h2>
          <p className="text-xs text-[#6B7468] mb-6 leading-relaxed">
            {error || 'This dashboard is reserved for Enterprise Organization administrators.'}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('account')}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#1F4D3A] text-white hover:bg-[#183F2F] cursor-pointer"
            >
              Go to Account
            </button>
            <button
              type="button"
              onClick={fetchStats}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#F5F4EF] text-[#16211B] hover:bg-[#EBE8DF] border border-[#E4E2D9] cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { organization, total_members, total_qrs_created, total_qr_quota, total_qrs_left, total_scans, members } = stats;
  const quotaPercent = total_qr_quota > 0 ? Math.min(100, Math.round((total_qrs_created / total_qr_quota) * 100)) : 0;

  // Filtered lists
  const filteredMembers = members.filter(
    (m) =>
      m.full_name.toLowerCase().includes(memberSearch.toLowerCase()) ||
      m.email.toLowerCase().includes(memberSearch.toLowerCase()) ||
      m.role.toLowerCase().includes(memberSearch.toLowerCase())
  );

  const filteredQRs = orgQRs.filter(
    (qr) =>
      qr.title.toLowerCase().includes(qrSearch.toLowerCase()) ||
      qr.destination_url.toLowerCase().includes(qrSearch.toLowerCase()) ||
      (qr.user_name && qr.user_name.toLowerCase().includes(qrSearch.toLowerCase())) ||
      (qr.user_email && qr.user_email.toLowerCase().includes(qrSearch.toLowerCase()))
  );

  const filteredCodes = joiningCodes.filter(
    (c) =>
      c.joining_code.toLowerCase().includes(codeSearch.toLowerCase()) ||
      (c.email && c.email.toLowerCase().includes(codeSearch.toLowerCase())) ||
      c.role.toLowerCase().includes(codeSearch.toLowerCase())
  );

  return (
    <div className="flex-1 py-10 px-4 sm:px-6 max-w-[1240px] mx-auto w-full">
      {/* Enterprise Workspace Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E6EFE8] text-[#1F4D3A] text-xs font-bold mb-2 shadow-2xs">
            <Building2 size={13} className="text-[#1F4D3A]" />
            <span>Enterprise Workspace</span>
            <span className="w-1 h-1 rounded-full bg-[#1F4D3A]/40" />
            <span className="text-[11px] font-normal text-[#1F4D3A]/80">ID: {organization.slug}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#16211B] tracking-tight flex items-center gap-3">
            <span>{organization.name}</span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-purple-700 text-white shadow-2xs">
              Enterprise Admin
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7468] mt-1">
            Centrally manage user accounts, assign individual QR generation quotas, track all created QRs, and issue joining codes.
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex items-center flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              setIsCreateUserOpen(true);
              setCreateUserError(null);
              setCreateUserSuccess(null);
            }}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#1F4D3A] hover:bg-[#183F2F] text-white shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
          >
            <UserIcon size={14} />
            <span>Create User</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsGenerateCodeOpen(true);
              setGenerateCodeError(null);
              setGeneratedCodeResult(null);
            }}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white hover:bg-[#FAF9F5] text-[#1F4D3A] border border-[#1F4D3A]/30 shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Ticket size={14} />
            <span>Generate Joining Code</span>
          </button>

          <button
            type="button"
            onClick={() => {
              fetchStats();
              fetchOrgQRs();
              fetchJoiningCodes();
            }}
            title="Refresh statistics and data"
            className="p-2 rounded-xl border border-[#E4E2D9] bg-white text-[#6B7468] hover:text-[#16211B] hover:bg-[#F5F4EF] transition-all cursor-pointer shadow-2xs"
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* 4 Stat Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {/* Card 1: Team Users */}
        <div className="bg-white rounded-2xl p-5 border border-[#E4E2D9] shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#6B7468] mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Team Users</span>
            <div className="w-8 h-8 rounded-xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center">
              <Users size={16} />
            </div>
          </div>
          <div>
            <div className="text-3xl font-black text-[#16211B] tracking-tight">{total_members}</div>
            <p className="text-[11px] text-[#6B7468] mt-1">
              Active members in organization.
            </p>
          </div>
        </div>

        {/* Card 2: QRs Made by Them */}
        <div className="bg-white rounded-2xl p-5 border border-[#E4E2D9] shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#6B7468] mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Total QRs Made</span>
            <div className="w-8 h-8 rounded-xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center">
              <QrCode size={16} />
            </div>
          </div>
          <div>
            <div className="text-3xl font-black text-[#16211B] tracking-tight">{total_qrs_created}</div>
            <p className="text-[11px] text-[#6B7468] mt-1">
              Dynamic campaigns across all members.
            </p>
          </div>
        </div>

        {/* Card 3: Total QRs Left */}
        <div className="bg-white rounded-2xl p-5 border border-[#E4E2D9] shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#6B7468] mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Total QRs Left</span>
            <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
              <Layers size={16} />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-[#16211B] tracking-tight">
                {total_qrs_left === -1 ? 'Unlimited' : total_qrs_left}
              </span>
              {total_qr_quota > 0 && (
                <span className="text-xs text-[#6B7468]">of {total_qr_quota} pooled</span>
              )}
            </div>
            {total_qr_quota > 0 && (
              <div className="w-full bg-[#EBE8DF] h-1.5 rounded-full overflow-hidden mt-2">
                <div
                  className="bg-[#1F4D3A] h-full rounded-full transition-all"
                  style={{ width: `${quotaPercent}%` }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Card 4: Total Scans */}
        <div className="bg-white rounded-2xl p-5 border border-[#E4E2D9] shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#6B7468] mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Total Scans</span>
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <BarChart3 size={16} />
            </div>
          </div>
          <div>
            <div className="text-3xl font-black text-[#16211B] tracking-tight">{total_scans.toLocaleString()}</div>
            <p className="text-[11px] text-[#6B7468] mt-1">
              Lifetime scans on team QR codes.
            </p>
          </div>
        </div>
      </div>

      {/* Main Tabbed Interface */}
      <div className="bg-white rounded-3xl border border-[#E4E2D9] shadow-sm overflow-hidden mb-12">
        {/* Navigation Tab Bar */}
        <div className="border-b border-[#E4E2D9] px-6 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF9F5]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleTabChange('users')}
              className={`pb-3.5 px-3 text-xs font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
                activeTab === 'users'
                  ? 'border-[#1F4D3A] text-[#1F4D3A]'
                  : 'border-transparent text-[#6B7468] hover:text-[#16211B]'
              }`}
            >
              <Users size={15} />
              <span>Track Users & Limits</span>
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-[#EBE8DF] text-[#16211B] font-mono">
                {members.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('qrs')}
              className={`pb-3.5 px-3 text-xs font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
                activeTab === 'qrs'
                  ? 'border-[#1F4D3A] text-[#1F4D3A]'
                  : 'border-transparent text-[#6B7468] hover:text-[#16211B]'
              }`}
            >
              <QrCode size={15} />
              <span>Track All QRs</span>
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-[#EBE8DF] text-[#16211B] font-mono">
                {orgQRs.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('codes')}
              className={`pb-3.5 px-3 text-xs font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
                activeTab === 'codes'
                  ? 'border-[#1F4D3A] text-[#1F4D3A]'
                  : 'border-transparent text-[#6B7468] hover:text-[#16211B]'
              }`}
            >
              <Ticket size={15} />
              <span>Joining Codes</span>
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-[#EBE8DF] text-[#16211B] font-mono">
                {joiningCodes.length}
              </span>
            </button>
          </div>

          {/* Search Bar for Active Tab */}
          <div className="pb-3 sm:pb-0">
            {activeTab === 'users' && (
              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute inset-y-0 left-3 my-auto text-[#9CA39B]" />
                <input
                  type="text"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Search user or email..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[#E4E2D9] bg-white focus:outline-none focus:border-[#1F4D3A]"
                />
              </div>
            )}
            {activeTab === 'qrs' && (
              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute inset-y-0 left-3 my-auto text-[#9CA39B]" />
                <input
                  type="text"
                  value={qrSearch}
                  onChange={(e) => setQrSearch(e.target.value)}
                  placeholder="Search QR, creator, destination..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[#E4E2D9] bg-white focus:outline-none focus:border-[#1F4D3A]"
                />
              </div>
            )}
            {activeTab === 'codes' && (
              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute inset-y-0 left-3 my-auto text-[#9CA39B]" />
                <input
                  type="text"
                  value={codeSearch}
                  onChange={(e) => setCodeSearch(e.target.value)}
                  placeholder="Search code or email..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[#E4E2D9] bg-white focus:outline-none focus:border-[#1F4D3A]"
                />
              </div>
            )}
          </div>
        </div>

        {/* TAB 1: USERS & LIMITS */}
        {activeTab === 'users' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAF9F5] border-b border-[#E4E2D9] text-[11px] font-bold text-[#6B7468] uppercase tracking-wider">
                  <th className="py-3 px-6">Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">QRs Created / Limit</th>
                  <th className="py-3 px-4">Total Scans</th>
                  <th className="py-3 px-4">Joined</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E2D9] text-xs">
                {filteredMembers.map((member) => {
                  const limit = member.effective_qr_limit;
                  const created = member.qrs_created;
                  const percent = limit > 0 ? Math.min(100, Math.round((created / limit) * 100)) : 0;
                  const isLimitReached = limit > 0 && created >= limit;

                  return (
                    <tr key={member.id} className="hover:bg-[#FAF9F5]/80 transition-colors">
                      {/* Member Info */}
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[#1F4D3A] text-white flex items-center justify-center font-bold text-xs uppercase shadow-2xs">
                            {member.full_name ? member.full_name.charAt(0) : member.email.charAt(0)}
                          </div>
                          <div>
                            <div className="font-bold text-[#16211B] flex items-center gap-1.5">
                              <span>{member.full_name || 'Member'}</span>
                              {member.user_id === user?.id && (
                                <span className="text-[10px] font-semibold text-[#1F4D3A] bg-[#E6EFE8] px-1.5 py-0.2 rounded-md">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#6B7468] font-mono">{member.email}</div>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="py-4 px-4">
                        {member.role === 'owner' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            <ShieldCheck size={11} />
                            Owner
                          </span>
                        ) : member.role === 'admin' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">
                            <ShieldCheck size={11} />
                            Admin
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E6EFE8] text-[#1F4D3A]">
                            Member
                          </span>
                        )}
                      </td>

                      {/* QRs Created vs Limit */}
                      <td className="py-4 px-4 min-w-[160px]">
                        <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
                          <span className="text-[#16211B]">
                            {created} <span className="text-[#6B7468] font-normal">/ {limit === -1 ? 'Unlimited' : `${limit} QRs`}</span>
                          </span>
                          {isLimitReached && (
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1 rounded">
                              Limit Reached
                            </span>
                          )}
                        </div>
                        {limit > 0 && (
                          <div className="w-full bg-[#EBE8DF] h-1.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isLimitReached ? 'bg-rose-500' : 'bg-[#1F4D3A]'
                              }`}
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        )}
                      </td>

                      {/* Total Scans */}
                      <td className="py-4 px-4 font-semibold text-[#16211B]">
                        {member.total_scans.toLocaleString()}
                      </td>

                      {/* Joined Date */}
                      <td className="py-4 px-4 text-[#6B7468] text-[11px]">
                        {member.joined_at ? new Date(member.joined_at).toLocaleDateString() : 'N/A'}
                      </td>

                      {/* Actions: View QRs & Set Limit */}
                      <td className="py-4 px-6 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenInspector(member)}
                            className="px-2.5 py-1.5 rounded-xl border border-[#E4E2D9] bg-white hover:bg-[#F5F4EF] text-[#16211B] text-xs font-bold transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                            title="Inspect QR codes created by this user"
                          >
                            <Eye size={13} className="text-[#1F4D3A]" />
                            <span>View QRs</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenSetLimit(member)}
                            className="px-2.5 py-1.5 rounded-xl border border-[#E4E2D9] bg-[#E6EFE8]/50 hover:bg-[#E6EFE8] text-[#1F4D3A] text-xs font-bold transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                            title="Set QR generation limit for this individual"
                          >
                            <Sliders size={13} />
                            <span>Set Limit</span>
                          </button>

                          {member.role !== 'owner' && member.user_id !== user?.id && (
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(member)}
                              className="p-1.5 rounded-xl text-[#9CA39B] hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Remove member from organization"
                            >
                              <UserX size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {filteredMembers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#6B7468] text-xs">
                      No enterprise members found matching your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2: TRACK ALL QRS ACROSS ORGANIZATION */}
        {activeTab === 'qrs' && (
          <div className="p-6">
            {loadingOrgQRs ? (
              <div className="py-16 text-center text-xs text-[#6B7468]">
                <div className="w-6 h-6 rounded-full border-2 border-[#1F4D3A] border-t-transparent animate-spin mx-auto mb-2" />
                Loading organization QRs...
              </div>
            ) : filteredQRs.length === 0 ? (
              <div className="py-16 text-center text-[#6B7468] text-xs bg-[#FAF9F5] rounded-2xl border border-dashed border-[#E4E2D9]">
                <QrCode size={36} className="mx-auto mb-3 text-[#9CA39B]" />
                <p className="font-bold text-sm text-[#16211B]">No QR Codes Found</p>
                <p className="text-[11px] mt-1 max-w-sm mx-auto">
                  {qrSearch
                    ? 'No QR codes matched your search terms.'
                    : 'Team members have not generated any dynamic QR codes under this organization yet.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredQRs.map((qr) => (
                  <div
                    key={qr.id}
                    className="p-5 rounded-2xl border border-[#E4E2D9] bg-white hover:border-[#1F4D3A]/30 transition-all flex flex-col justify-between shadow-2xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <h4 className="font-bold text-sm text-[#16211B] truncate">{qr.title}</h4>
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-[#E6EFE8] text-[#1F4D3A] uppercase shrink-0">
                            {qr.content_type || 'url'}
                          </span>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                            qr.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              qr.is_active ? 'bg-emerald-500' : 'bg-gray-400'
                            }`}
                          />
                          {qr.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </div>

                      {/* Creator Info */}
                      <div className="flex items-center gap-2 text-xs text-[#6B7468] mb-3">
                        <UserIcon size={12} className="text-[#1F4D3A]" />
                        <span>Created by:</span>
                        <strong className="text-[#16211B]">{qr.user_name || 'Team Member'}</strong>
                        {qr.user_email && (
                          <span className="text-[11px] text-[#9CA39B] font-mono">({qr.user_email})</span>
                        )}
                      </div>

                      {/* Destination URL */}
                      <div className="p-2.5 rounded-xl bg-[#FAF9F5] border border-[#E4E2D9] text-xs font-mono text-[#6B7468] truncate mb-3">
                        <span className="text-[#9CA39B] select-none text-[10px] block font-sans font-bold uppercase">
                          Target Destination:
                        </span>
                        <span className="text-[#16211B]">{qr.destination_url}</span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E4E2D9] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#1F4D3A]">
                        <BarChart3 size={14} />
                        <span>{qr.total_scans.toLocaleString()} scans</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyLink(qr.slug, qr.short_url)}
                          className="px-2.5 py-1.5 rounded-xl border border-[#E4E2D9] text-[11px] font-bold text-[#16211B] hover:bg-[#F5F4EF] flex items-center gap-1 cursor-pointer transition-all shadow-2xs"
                        >
                          {copiedSlug === qr.slug ? (
                            <>
                              <Check size={12} className="text-emerald-600" />
                              <span className="text-emerald-700">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy size={12} />
                              <span>Copy Link</span>
                            </>
                          )}
                        </button>

                        <a
                          href={qr.short_url.startsWith('http') ? qr.short_url : `${window.location.origin}${qr.short_url}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-xl text-[#6B7468] hover:text-[#16211B] hover:bg-[#F5F4EF] transition-colors border border-[#E4E2D9]"
                          title="Open Short Link in new tab"
                        >
                          <ExternalLink size={14} />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: JOINING CODES */}
        {activeTab === 'codes' && (
          <div>
            <div className="p-6 border-b border-[#E4E2D9] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-[#16211B] flex items-center gap-2">
                  <Ticket size={16} className="text-[#1F4D3A]" />
                  <span>Active Enterprise Joining Codes</span>
                </h3>
                <p className="text-xs text-[#6B7468] mt-0.5">
                  Users can enter these codes during registration to immediately connect to your enterprise workspace.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsGenerateCodeOpen(true);
                  setGenerateCodeError(null);
                  setGeneratedCodeResult(null);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#1F4D3A] hover:bg-[#183F2F] text-white shadow-2xs transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
              >
                <Plus size={14} />
                <span>Generate New Code</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              {loadingCodes ? (
                <div className="py-16 text-center text-xs text-[#6B7468]">
                  <div className="w-6 h-6 rounded-full border-2 border-[#1F4D3A] border-t-transparent animate-spin mx-auto mb-2" />
                  Loading joining codes...
                </div>
              ) : filteredCodes.length === 0 ? (
                <div className="py-16 text-center text-[#6B7468] text-xs">
                  <Ticket size={36} className="mx-auto mb-3 text-[#9CA39B]" />
                  <p className="font-bold text-sm text-[#16211B]">No Active Joining Codes</p>
                  <p className="text-[11px] mt-1 max-w-sm mx-auto mb-4">
                    Generate a joining code to let team members register and join your organization.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsGenerateCodeOpen(true);
                      setGenerateCodeError(null);
                      setGeneratedCodeResult(null);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#1F4D3A] text-white hover:bg-[#183F2F] cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                  >
                    <Plus size={14} />
                    <span>Generate Code Now</span>
                  </button>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF9F5] border-b border-[#E4E2D9] text-[11px] font-bold text-[#6B7468] uppercase tracking-wider">
                      <th className="py-3 px-6">Joining Code</th>
                      <th className="py-3 px-4">Role Assigned</th>
                      <th className="py-3 px-4">QR Limit</th>
                      <th className="py-3 px-4">Assigned Email</th>
                      <th className="py-3 px-4">Expires</th>
                      <th className="py-3 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E2D9] text-xs">
                    {filteredCodes.map((codeItem) => (
                      <tr key={codeItem.id} className="hover:bg-[#FAF9F5]/80 transition-colors">
                        {/* Monospace Code */}
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-sm text-[#1F4D3A] bg-[#E6EFE8] px-2.5 py-1 rounded-lg">
                              {codeItem.joining_code}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(codeItem.joining_code)}
                              className="p-1.5 rounded-lg border border-[#E4E2D9] text-[#6B7468] hover:text-[#16211B] hover:bg-white cursor-pointer transition-all"
                              title="Copy code"
                            >
                              {copiedCodeText === codeItem.joining_code ? (
                                <Check size={13} className="text-emerald-600" />
                              ) : (
                                <Copy size={13} />
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Role */}
                        <td className="py-4 px-4">
                          <span className="capitalize font-semibold text-[#16211B]">
                            {codeItem.role}
                          </span>
                        </td>

                        {/* Limit */}
                        <td className="py-4 px-4 font-semibold text-[#16211B]">
                          {codeItem.custom_qr_limit === -1
                            ? 'Unlimited'
                            : `${codeItem.custom_qr_limit} QRs`}
                        </td>

                        {/* Assigned Email */}
                        <td className="py-4 px-4 text-[#6B7468] font-mono text-[11px]">
                          {codeItem.email || 'Open / Anyone with code'}
                        </td>

                        {/* Expiration */}
                        <td className="py-4 px-4 text-[#6B7468] text-[11px]">
                          {codeItem.expires_at ? new Date(codeItem.expires_at).toLocaleDateString() : 'Never'}
                        </td>

                        {/* Revoke */}
                        <td className="py-4 px-6 text-right">
                          <button
                            type="button"
                            onClick={() => handleRevokeCode(codeItem)}
                            className="p-2 rounded-xl text-[#9CA39B] hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Revoke code"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: CREATE USER ACCOUNT DIRECTLY */}
      {isCreateUserOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-[#E4E2D9] shadow-elevated max-w-md w-full p-6 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E2D9] mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center">
                  <UserIcon size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#16211B]">Create User Account</h3>
                  <p className="text-[11px] text-[#6B7468]">Directly provision credentials & QR quota</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateUserOpen(false)}
                className="p-1.5 rounded-xl text-[#6B7468] hover:text-[#16211B] hover:bg-[#F5F4EF] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {createUserError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{createUserError}</span>
              </div>
            )}

            {createUserSuccess && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 space-y-2">
                <div className="flex items-center gap-2 font-bold">
                  <Check size={15} />
                  <span>{createUserSuccess}</span>
                </div>
              </div>
            )}

            <form onSubmit={handleCreateUserSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#16211B] mb-1" htmlFor="cu-fullname">
                  Full Name (Optional)
                </label>
                <div className="relative">
                  <UserIcon size={15} className="absolute inset-y-0 left-3 my-auto text-[#9CA39B]" />
                  <input
                    id="cu-fullname"
                    type="text"
                    value={createUserName}
                    onChange={(e) => setCreateUserName(e.target.value)}
                    placeholder="Alice Smith"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E4E2D9] text-xs text-[#16211B] focus:outline-none focus:border-[#1F4D3A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#16211B] mb-1" htmlFor="cu-email">
                  User Email Address *
                </label>
                <div className="relative">
                  <Mail size={15} className="absolute inset-y-0 left-3 my-auto text-[#9CA39B]" />
                  <input
                    id="cu-email"
                    type="email"
                    required
                    value={createUserEmail}
                    onChange={(e) => setCreateUserEmail(e.target.value)}
                    placeholder="user@enterprise.com"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E4E2D9] text-xs text-[#16211B] focus:outline-none focus:border-[#1F4D3A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#16211B] mb-1" htmlFor="cu-password">
                  Password * (Min. 6 chars)
                </label>
                <div className="relative">
                  <Lock size={15} className="absolute inset-y-0 left-3 my-auto text-[#9CA39B]" />
                  <input
                    id="cu-password"
                    type="password"
                    required
                    minLength={6}
                    value={createUserPassword}
                    onChange={(e) => setCreateUserPassword(e.target.value)}
                    placeholder="Set temporary password"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E4E2D9] text-xs text-[#16211B] focus:outline-none focus:border-[#1F4D3A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#16211B] mb-1">
                    Role
                  </label>
                  <select
                    value={createUserRole}
                    onChange={(e) => setCreateUserRole(e.target.value as 'admin' | 'member')}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E2D9] text-xs text-[#16211B] bg-white focus:outline-none focus:border-[#1F4D3A]"
                  >
                    <option value="member">Member</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#16211B] mb-1">
                    QR Generation Limit
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10000"
                    value={createUserLimit}
                    onChange={(e) => setCreateUserLimit(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E2D9] text-xs text-[#16211B] focus:outline-none focus:border-[#1F4D3A]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E4E2D9]">
                <button
                  type="button"
                  onClick={() => setIsCreateUserOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#6B7468] hover:text-[#16211B] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isCreatingUser}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[#1F4D3A] text-white hover:bg-[#183F2F] cursor-pointer shadow-2xs disabled:opacity-50"
                >
                  {isCreatingUser ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: GENERATE JOINING CODE */}
      {isGenerateCodeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-[#E4E2D9] shadow-elevated max-w-md w-full p-6 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E2D9] mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center">
                  <Ticket size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#16211B]">Generate Joining Code</h3>
                  <p className="text-[11px] text-[#6B7468]">Share with team members to join</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsGenerateCodeOpen(false)}
                className="p-1.5 rounded-xl text-[#6B7468] hover:text-[#16211B] hover:bg-[#F5F4EF] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {generateCodeError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{generateCodeError}</span>
              </div>
            )}

            {generatedCodeResult && (
              <div className="mb-4 p-4 rounded-2xl bg-[#E6EFE8] border border-[#1F4D3A]/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1F4D3A]">Code Generated!</span>
                  <span className="text-[10px] text-[#6B7468]">
                    Expires: {new Date(generatedCodeResult.expires_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#E4E2D9]">
                  <span className="font-mono font-bold text-base text-[#1F4D3A]">
                    {generatedCodeResult.joining_code}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(generatedCodeResult.joining_code)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#1F4D3A] text-white hover:bg-[#183F2F] cursor-pointer flex items-center gap-1 shadow-2xs"
                  >
                    {copiedCodeText === generatedCodeResult.joining_code ? (
                      <>
                        <Check size={13} />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} />
                        <span>Copy Code</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-[#425048]">
                  Share this code with your team member. They can choose &quot;Enterprise &rarr; Join with Invite Code&quot; during registration.
                </p>
              </div>
            )}

            <form onSubmit={handleGenerateCodeSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#16211B] mb-1" htmlFor="gc-email">
                  Specific Email Restriction (Optional)
                </label>
                <input
                  id="gc-email"
                  type="email"
                  value={codeEmail}
                  onChange={(e) => setCodeEmail(e.target.value)}
                  placeholder="Leave empty for open invite code"
                  className="w-full px-3 py-2 rounded-xl border border-[#E4E2D9] text-xs text-[#16211B] focus:outline-none focus:border-[#1F4D3A]"
                />
                <p className="text-[10px] text-[#6B7468] mt-1">
                  Leave blank to allow any colleague with this code to register.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#16211B] mb-1">
                    Role Assigned
                  </label>
                  <select
                    value={codeRole}
                    onChange={(e) => setCodeRole(e.target.value as 'admin' | 'member')}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E2D9] text-xs text-[#16211B] bg-white focus:outline-none focus:border-[#1F4D3A]"
                  >
                    <option value="member">Member</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#16211B] mb-1">
                    QR Generation Limit
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10000"
                    value={codeLimit}
                    onChange={(e) => setCodeLimit(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E2D9] text-xs text-[#16211B] focus:outline-none focus:border-[#1F4D3A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#16211B] mb-1">
                  Valid Duration (Days)
                </label>
                <select
                  value={codeExpiresDays}
                  onChange={(e) => setCodeExpiresDays(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-[#E4E2D9] text-xs text-[#16211B] bg-white focus:outline-none focus:border-[#1F4D3A]"
                >
                  <option value={7}>7 Days</option>
                  <option value={30}>30 Days</option>
                  <option value={90}>90 Days</option>
                  <option value={365}>1 Year</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E4E2D9]">
                <button
                  type="button"
                  onClick={() => setIsGenerateCodeOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#6B7468] hover:text-[#16211B] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isGeneratingCode}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[#1F4D3A] text-white hover:bg-[#183F2F] cursor-pointer shadow-2xs disabled:opacity-50"
                >
                  {isGeneratingCode ? 'Generating...' : 'Generate Code'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: SET INDIVIDUAL USER QR LIMIT */}
      {limitModalMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-[#E4E2D9] shadow-elevated max-w-md w-full p-6 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E2D9] mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center">
                  <Sliders size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#16211B]">Set Individual QR Limit</h3>
                  <p className="text-[11px] text-[#6B7468]">
                    Configure limit for <strong className="text-[#16211B]">{limitModalMember.full_name || limitModalMember.email}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLimitModalMember(null)}
                className="p-1.5 rounded-xl text-[#6B7468] hover:text-[#16211B] hover:bg-[#F5F4EF] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {limitError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{limitError}</span>
              </div>
            )}

            <form onSubmit={handleSaveLimit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#16211B] mb-2">
                  Select Preset or Custom Quota
                </label>
                <div className="grid grid-cols-4 gap-2 mb-3">
                  {[5, 10, 25, 50].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setIsUnlimited(false);
                        setNewLimitValue(preset);
                      }}
                      className={`py-2 px-2 text-xs font-bold rounded-xl border text-center transition-all cursor-pointer ${
                        !isUnlimited && Number(newLimitValue) === preset
                          ? 'border-[#1F4D3A] bg-[#E6EFE8] text-[#1F4D3A]'
                          : 'border-[#E4E2D9] bg-white text-[#16211B] hover:border-[#1F4D3A]/40'
                      }`}
                    >
                      {preset} QRs
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setIsUnlimited(true)}
                  className={`w-full py-2.5 px-3 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    isUnlimited
                      ? 'border-[#1F4D3A] bg-[#E6EFE8] text-[#1F4D3A]'
                      : 'border-[#E4E2D9] bg-white text-[#16211B] hover:border-[#1F4D3A]/40'
                  }`}
                >
                  <Zap size={14} className="fill-current text-amber-500" />
                  <span>Unlimited QRs (-1)</span>
                </button>
              </div>

              {!isUnlimited && (
                <div>
                  <label className="block text-xs font-bold text-[#16211B] mb-1" htmlFor="custom-limit">
                    Or Enter Exact QR Limit
                  </label>
                  <input
                    id="custom-limit"
                    type="number"
                    min="0"
                    max="10000"
                    value={newLimitValue}
                    onChange={(e) => setNewLimitValue(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E2D9] text-xs font-bold text-[#16211B] focus:outline-none focus:border-[#1F4D3A]"
                    placeholder="e.g. 15"
                  />
                  <p className="text-[10px] text-[#6B7468] mt-1">
                    Currently created: {limitModalMember.qrs_created} dynamic QRs.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E4E2D9]">
                <button
                  type="button"
                  onClick={() => setLimitModalMember(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#6B7468] hover:text-[#16211B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingLimit}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[#1F4D3A] text-white hover:bg-[#183F2F] cursor-pointer shadow-2xs disabled:opacity-50"
                >
                  {isUpdatingLimit ? 'Saving...' : 'Update Limit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: INSPECT INDIVIDUAL USER'S QRS */}
      {inspectMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-[#E4E2D9] shadow-elevated max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden animate-scale-in">
            {/* Header */}
            <div className="p-6 border-b border-[#E4E2D9] flex items-center justify-between bg-[#FAF9F5]">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E6EFE8] text-[#1F4D3A] text-[10px] font-bold mb-1">
                  <QrCode size={11} />
                  <span>Member QR Inspector</span>
                </div>
                <h3 className="text-base font-extrabold text-[#16211B] tracking-tight">
                  QRs Created by {inspectMember.full_name || inspectMember.email}
                </h3>
                <p className="text-xs text-[#6B7468]">
                  Total: {memberQRs.length} dynamic codes &bull; Member Limit: {inspectMember.effective_qr_limit === -1 ? 'Unlimited' : `${inspectMember.effective_qr_limit} QRs`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectMember(null)}
                className="p-1.5 rounded-xl text-[#6B7468] hover:text-[#16211B] hover:bg-[#EBE8DF] cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Content List */}
            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {loadingInspectQRs ? (
                <div className="py-12 text-center text-xs text-[#6B7468]">
                  <div className="w-6 h-6 rounded-full border-2 border-[#1F4D3A] border-t-transparent animate-spin mx-auto mb-2" />
                  Loading member QRs...
                </div>
              ) : memberQRs.length === 0 ? (
                <div className="py-12 text-center text-[#6B7468] text-xs bg-[#FAF9F5] rounded-2xl border border-dashed border-[#E4E2D9]">
                  <QrCode size={32} className="mx-auto mb-2 text-[#9CA39B]" />
                  <p className="font-bold text-[#16211B]">No QR Codes Created Yet</p>
                  <p className="text-[11px] mt-1">This user has not created any dynamic QR codes under this enterprise yet.</p>
                </div>
              ) : (
                memberQRs.map((qr) => (
                  <div
                    key={qr.id}
                    className="p-4 rounded-2xl border border-[#E4E2D9] bg-white hover:border-[#1F4D3A]/30 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-xs text-[#16211B] truncate">{qr.title}</span>
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-[#E6EFE8] text-[#1F4D3A] uppercase">
                          {qr.content_type || 'url'}
                        </span>
                        <span
                          className={`w-2 h-2 rounded-full ${
                            qr.is_active ? 'bg-emerald-500' : 'bg-gray-300'
                          }`}
                          title={qr.is_active ? 'Active' : 'Disabled'}
                        />
                      </div>
                      <div className="text-[11px] text-[#6B7468] truncate font-mono">
                        {qr.destination_url}
                      </div>
                      <div className="flex items-center gap-3 mt-2 text-[10px] text-[#9CA39B]">
                        <span>Created: {new Date(qr.created_at).toLocaleDateString()}</span>
                        <span>&bull;</span>
                        <span className="font-bold text-[#16211B] flex items-center gap-1">
                          <BarChart3 size={11} className="text-[#1F4D3A]" />
                          {qr.total_scans} scans
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyLink(qr.slug, qr.short_url)}
                        className="px-2.5 py-1.5 rounded-xl border border-[#E4E2D9] text-[11px] font-bold text-[#16211B] hover:bg-[#F5F4EF] flex items-center gap-1 cursor-pointer transition-all"
                      >
                        {copiedSlug === qr.slug ? (
                          <>
                            <Check size={12} className="text-emerald-600" />
                            <span className="text-emerald-700">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            <span>Copy Short Link</span>
                          </>
                        )}
                      </button>

                      <a
                        href={qr.short_url.startsWith('http') ? qr.short_url : `${window.location.origin}${qr.short_url}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-xl text-[#6B7468] hover:text-[#16211B] hover:bg-[#F5F4EF] transition-colors"
                        title="Open Short Link in new tab"
                      >
                        <ExternalLink size={15} />
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-[#E4E2D9] bg-[#FAF9F5] flex justify-end">
              <button
                type="button"
                onClick={() => setInspectMember(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#1F4D3A] text-white hover:bg-[#183F2F] cursor-pointer"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
