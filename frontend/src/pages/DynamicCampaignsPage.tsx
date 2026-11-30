import React from 'react';
import {
  BarChart3,
  Plus,
  Lock,
  ArrowRight,
  QrCode,
  Smartphone,
} from 'lucide-react';
import { DynamicQRManager } from '../components/DynamicQRManager';
import { AppView } from '../components/common/AppHeader';
import { DynamicQRItem } from '../types/qrLogo';
import { useAuth } from '../context/AuthContext';

interface DynamicCampaignsPageProps {
  onNavigate: (view: AppView) => void;
  onSelectDynamicQR?: (qr: DynamicQRItem) => void;
}

export const DynamicCampaignsPage: React.FC<DynamicCampaignsPageProps> = ({
  onNavigate,
  onSelectDynamicQR,
}) => {
  const { isAuthenticated, isLoading } = useAuth();

  const handleSelect = (item: DynamicQRItem) => {
    if (onSelectDynamicQR) {
      onSelectDynamicQR(item);
    }
    onNavigate('studio');
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center py-24 px-4 text-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#1F4D3A] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex-1 py-10 px-4 sm:px-6 max-w-[1240px] mx-auto w-full">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6EFE8] text-[#1F4D3A] text-xs font-bold mb-2 shadow-2xs">
              <BarChart3 size={12} className="text-[#1F4D3A]" />
              <span>Campaign Analytics Hub</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#16211B] tracking-tight">
              Dynamic QR Codes & Scan Intelligence
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7468] mt-1">
              Update destination links in real time without reprinting codes and monitor user scans worldwide.
            </p>
          </div>
        </div>

        {/* Auth Required Gate Card */}
        <div className="max-w-xl mx-auto bg-white border border-[#E4E2D9] rounded-3xl p-8 sm:p-10 shadow-sm text-center my-6">
          <div className="w-14 h-14 rounded-2xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center mx-auto mb-4 shadow-2xs">
            <Lock size={26} />
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#16211B] mb-2 tracking-tight">
            Sign in to access your Dynamic QRs
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7468] mb-6 max-w-md mx-auto leading-relaxed">
            Dynamic QR management and real-time scan analytics are tied to your account. Sign in or register to view, edit, and track your codes.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-sm mx-auto mb-2">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="w-full sm:w-auto flex-1 py-3 px-6 rounded-xl font-bold text-xs bg-[#1F4D3A] text-white hover:bg-[#183F2F] shadow-xs cursor-pointer flex items-center justify-center gap-2 transition-all"
            >
              <span>Sign In</span>
              <ArrowRight size={14} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="w-full sm:w-auto flex-1 py-3 px-6 rounded-xl font-bold text-xs bg-[#F5F4EF] text-[#16211B] hover:bg-[#EBE8DF] border border-[#E4E2D9] transition-all cursor-pointer"
            >
              Create Free Account
            </button>
          </div>
        </div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl mx-auto mt-8">
          <div className="bg-white/80 border border-[#E4E2D9] rounded-2xl p-5 shadow-2xs">
            <div className="w-8 h-8 rounded-xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center mb-3">
              <QrCode size={16} />
            </div>
            <h3 className="text-xs font-bold text-[#16211B] mb-1">Editable Destinations</h3>
            <p className="text-[11px] text-[#6B7468] leading-relaxed">
              Change landing pages, phone numbers, or social handles anytime without reprinting physical codes.
            </p>
          </div>

          <div className="bg-white/80 border border-[#E4E2D9] rounded-2xl p-5 shadow-2xs">
            <div className="w-8 h-8 rounded-xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center mb-3">
              <BarChart3 size={16} />
            </div>
            <h3 className="text-xs font-bold text-[#16211B] mb-1">Real-Time Scan Counters</h3>
            <p className="text-[11px] text-[#6B7468] leading-relaxed">
              Monitor unique scans, total clicks, and engagement velocity from a centralized dashboard.
            </p>
          </div>

          <div className="bg-white/80 border border-[#E4E2D9] rounded-2xl p-5 shadow-2xs">
            <div className="w-8 h-8 rounded-xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center mb-3">
              <Smartphone size={16} />
            </div>
            <h3 className="text-xs font-bold text-[#16211B] mb-1">Device & Location Insights</h3>
            <p className="text-[11px] text-[#6B7468] leading-relaxed">
              Understand audience operating systems, mobile devices, and browser breakdowns per campaign.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 py-10 px-4 sm:px-6 max-w-[1240px] mx-auto w-full">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6EFE8] text-[#1F4D3A] text-xs font-bold mb-2 shadow-2xs">
            <BarChart3 size={12} className="text-[#1F4D3A]" />
            <span>Campaign Analytics Hub</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#16211B] tracking-tight">
            Dynamic QR Codes & Scan Intelligence
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7468] mt-1">
            Update destination links in real time without reprinting codes and monitor user scans worldwide.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[#1F4D3A] hover:bg-[#183F2F] text-white shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Plus size={14} />
            <span>New QR Code</span>
          </button>
        </div>
      </div>

      {/* Render the full Dynamic QR Manager */}
      <div className="w-full">
        <DynamicQRManager
          isOpen={true}
          inline={true}
          onClose={() => onNavigate('studio')}
          onSelectDynamicQR={handleSelect}
          onNavigate={onNavigate}
        />
      </div>
    </div>
  );
};
