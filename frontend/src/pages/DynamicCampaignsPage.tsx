import React from 'react';
import {
  BarChart3,
  Plus,
} from 'lucide-react';
import { DynamicQRManager } from '../components/DynamicQRManager';
import { AppView } from '../components/common/AppHeader';
import { DynamicQRItem } from '../types/qrLogo';

interface DynamicCampaignsPageProps {
  onNavigate: (view: AppView) => void;
  onSelectDynamicQR?: (qr: DynamicQRItem) => void;
}

export const DynamicCampaignsPage: React.FC<DynamicCampaignsPageProps> = ({
  onNavigate,
  onSelectDynamicQR,
}) => {

  const handleSelect = (item: DynamicQRItem) => {
    if (onSelectDynamicQR) {
      onSelectDynamicQR(item);
    }
    onNavigate('studio');
  };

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
        />
      </div>
    </div>
  );
};
