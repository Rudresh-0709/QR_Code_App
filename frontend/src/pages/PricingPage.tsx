import React, { useState } from 'react';
import {
  Check,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PlanTier } from '../types/auth';
import { AppView } from '../components/common/AppHeader';

interface PricingPageProps {
  onNavigate: (view: AppView) => void;
}

export const PricingPage: React.FC<PricingPageProps> = ({ onNavigate }) => {
  const { user, isAuthenticated, upgradePlan } = useAuth();
  const [isAnnual, setIsAnnual] = useState(true);
  const [upgradingTier, setUpgradingTier] = useState<PlanTier | null>(null);
  const [upgradeSuccess, setUpgradeSuccess] = useState<string | null>(null);

  const currentTier = user?.plan_tier || 'free';

  const handleSelectPlan = async (tier: PlanTier) => {
    if (!isAuthenticated) {
      onNavigate('register');
      return;
    }
    if (tier === currentTier) {
      return;
    }

    setUpgradingTier(tier);
    setUpgradeSuccess(null);
    try {
      await upgradePlan(tier);
      setUpgradeSuccess(`Successfully switched to the ${tier.toUpperCase()} plan!`);
      setTimeout(() => setUpgradeSuccess(null), 4000);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Upgrade failed');
    } finally {
      setUpgradingTier(null);
    }
  };

  return (
    <div className="flex-1 py-12 px-4 sm:px-6 max-w-[1240px] mx-auto w-full">
      {/* Header Headline */}
      <div className="text-center max-w-2xl mx-auto mb-10">
        <h1 className="font-display text-3xl sm:text-4xl font-normal text-[#16211B] tracking-tight">
          Simple plans for creators and modern teams.
        </h1>
        <p className="text-xs sm:text-sm text-[#6B7468] mt-2.5">
          Everything you need to design, customize, and track scan-safe QR codes for your brand.
        </p>

        {/* Monthly / Annual Toggle */}
        <div className="inline-flex items-center gap-2 mt-6 p-1 bg-white rounded-2xl border border-[#E4E2D9] shadow-xs">
          <button
            type="button"
            onClick={() => setIsAnnual(false)}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              !isAnnual
                ? 'bg-[#1F4D3A] text-white shadow-xs'
                : 'text-[#6B7468] hover:text-[#16211B]'
            }`}
          >
            Monthly Billing
          </button>
          <button
            type="button"
            onClick={() => setIsAnnual(true)}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              isAnnual
                ? 'bg-[#1F4D3A] text-white shadow-xs'
                : 'text-[#6B7468] hover:text-[#16211B]'
            }`}
          >
            <span>Annual Billing</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-400 text-[#16211B] font-extrabold">
              Save 20%
            </span>
          </button>
        </div>
      </div>

      {upgradeSuccess && (
        <div className="max-w-md mx-auto mb-8 p-3 rounded-2xl bg-[#E6EFE8] border border-[#1F4D3A]/20 text-[#1F4D3A] text-xs font-bold text-center animate-in fade-in zoom-in-95 duration-200">
          ✓ {upgradeSuccess}
        </div>
      )}

      {/* 3 Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch mb-16">
        {/* Tier 1: Free Starter */}
        <div className={`bg-white rounded-[28px] border p-7 shadow-sm flex flex-col justify-between transition-all ${
          currentTier === 'free' ? 'border-[#1F4D3A] ring-1 ring-[#1F4D3A]' : 'border-[#E4E2D9]'
        }`}>
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#6B7468]">
                Starter
              </span>
              {currentTier === 'free' && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#E6EFE8] text-[#1F4D3A]">
                  Current Plan
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-1 mb-2">
              <span className="text-3xl sm:text-4xl font-extrabold text-[#16211B]">$0</span>
              <span className="text-xs text-[#6B7468]">/ month forever</span>
            </div>
            <p className="text-xs text-[#6B7468] mb-6">
              Perfect for personal projects, testing custom logos, and quick static QR codes.
            </p>

            <div className="space-y-3 pt-6 border-t border-[#E4E2D9] text-xs">
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-[#1F4D3A] shrink-0" />
                <span>Up to <strong>3 Dynamic QR Codes</strong></span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-[#1F4D3A] shrink-0" />
                <span><strong>1,000 scans</strong> per month</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-[#1F4D3A] shrink-0" />
                <span>PNG image export</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-[#1F4D3A] shrink-0" />
                <span>Center logo badges & custom colors</span>
              </div>
              <div className="flex items-center gap-2.5 text-[#9CA39B]">
                <span className="w-3.5 text-center shrink-0">✕</span>
                <span className="line-through">Vector SVG / EPS export</span>
              </div>
              <div className="flex items-center gap-2.5 text-[#9CA39B]">
                <span className="w-3.5 text-center shrink-0">✕</span>
                <span className="line-through">Logo silhouette art engine</span>
              </div>
              <div className="flex items-center gap-2.5 text-[#9CA39B]">
                <span className="w-3.5 text-center shrink-0">✕</span>
                <span className="line-through">Visitor card generation</span>
              </div>
            </div>
          </div>

          <div className="mt-8">
            <button
              type="button"
              disabled={currentTier === 'free'}
              onClick={() => handleSelectPlan('free')}
              className={`w-full py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
                currentTier === 'free'
                  ? 'bg-[#F5F4EF] text-[#9CA39B] cursor-default'
                  : 'bg-white border border-[#E4E2D9] text-[#16211B] hover:bg-[#F5F4EF]'
              }`}
            >
              {currentTier === 'free' ? 'Active Plan' : 'Downgrade to Free'}
            </button>
          </div>
        </div>

        {/* Tier 2: Pro Studio (Most Popular) */}
        <div className="bg-[#1F4D3A] text-white rounded-[28px] border-2 border-[#1F4D3A] p-7 shadow-elevated flex flex-col justify-between relative overflow-hidden">
          {/* Top highlight ribbon */}
          <div className="absolute top-4 right-5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-400 text-[#16211B] shadow-2xs">
              <Zap size={11} className="fill-current" />
              Most Popular
            </span>
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-200">
                Pro Studio
              </span>
            </div>

            <div className="flex items-baseline gap-1 mb-2">
              <span className="text-3xl sm:text-4xl font-extrabold text-white">
                ${isAnnual ? '15' : '19'}
              </span>
              <span className="text-xs text-emerald-100/80">/ month {isAnnual ? '(billed annually)' : ''}</span>
            </div>
            <p className="text-xs text-emerald-100/80 mb-6">
              For businesses, marketers, and designers needing vector graphics and deep tracking.
            </p>

            <div className="space-y-3 pt-6 border-t border-white/20 text-xs">
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-emerald-300 shrink-0" />
                <span><strong>Unlimited Dynamic QRs</strong></span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-emerald-300 shrink-0" />
                <span><strong>100,000 scans</strong> per month</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-emerald-300 shrink-0" />
                <span><strong>Vector SVG & Print EPS</strong> downloads</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-emerald-300 shrink-0" />
                <span>Logo Silhouette Art QR engine</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-emerald-300 shrink-0" />
                <span>Full Geolocation & Device Analytics</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-emerald-300 shrink-0" />
                <span>Custom short URL slugs (e.g. <code>/q/mybrand</code>)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-emerald-300 shrink-0" />
                <span><strong>Visitor card generation</strong> & print-ready PDF</span>
              </div>
            </div>
          </div>

          <div className="mt-8">
            <button
              type="button"
              disabled={currentTier === 'pro' || upgradingTier === 'pro'}
              onClick={() => handleSelectPlan('pro')}
              className={`w-full py-3 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer shadow-xs ${
                currentTier === 'pro'
                  ? 'bg-white/20 text-white cursor-default'
                  : 'bg-white text-[#1F4D3A] hover:bg-emerald-50 hover:scale-[1.01]'
              }`}
            >
              {upgradingTier === 'pro' ? (
                'Switching plan...'
              ) : currentTier === 'pro' ? (
                'Current Active Plan'
              ) : (
                'Upgrade to Pro Studio'
              )}
            </button>
          </div>
        </div>

        {/* Tier 3: Enterprise */}
        <div className={`bg-white rounded-[28px] border p-7 shadow-sm flex flex-col justify-between transition-all ${
          currentTier === 'enterprise' ? 'border-[#1F4D3A] ring-1 ring-[#1F4D3A]' : 'border-[#E4E2D9]'
        }`}>
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#6B7468]">
                Enterprise
              </span>
              {currentTier === 'enterprise' && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#E6EFE8] text-[#1F4D3A]">
                  Current Plan
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-1 mb-2">
              <span className="text-3xl sm:text-4xl font-extrabold text-[#16211B]">
                ${isAnnual ? '39' : '49'}
              </span>
              <span className="text-xs text-[#6B7468]">/ month {isAnnual ? '(billed annually)' : ''}</span>
            </div>
            <p className="text-xs text-[#6B7468] mb-6">
              For high-volume campaigns, API-driven workflows, and corporate teams.
            </p>

            <div className="space-y-3 pt-6 border-t border-[#E4E2D9] text-xs">
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-[#1F4D3A] shrink-0" />
                <span><strong>Unlimited Dynamic QRs & Scans</strong></span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-[#1F4D3A] shrink-0" />
                <span><strong>Developer API Key</strong> with 10k req/min</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-[#1F4D3A] shrink-0" />
                <span>Bulk CSV generation (1,000 QRs per batch)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-[#1F4D3A] shrink-0" />
                <span>Custom redirect domains / White-labeling</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check size={15} className="text-[#1F4D3A] shrink-0" />
                <span>Priority 24/7 dedicated support</span>
              </div>
            </div>
          </div>

          <div className="mt-8">
            <button
              type="button"
              disabled={currentTier === 'enterprise' || upgradingTier === 'enterprise'}
              onClick={() => handleSelectPlan('enterprise')}
              className={`w-full py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
                currentTier === 'enterprise'
                  ? 'bg-[#F5F4EF] text-[#9CA39B] cursor-default'
                  : 'bg-[#1F4D3A] hover:bg-[#183F2F] text-white shadow-xs'
              }`}
            >
              {upgradingTier === 'enterprise' ? (
                'Switching plan...'
              ) : currentTier === 'enterprise' ? (
                'Current Active Plan'
              ) : (
                'Switch to Enterprise'
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Feature Comparison Matrix */}
      <div className="bg-white rounded-[28px] border border-[#E4E2D9] p-6 sm:p-8 shadow-sm">
        <h3 className="text-xl font-bold text-[#16211B] mb-6 tracking-tight">
          Detailed Feature Comparison
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[#E4E2D9] text-[#6B7468]">
                <th className="py-3 px-4 font-bold">Capabilities</th>
                <th className="py-3 px-4 font-bold text-center">Starter ($0)</th>
                <th className="py-3 px-4 font-bold text-center text-[#1F4D3A]">Pro ($19/mo)</th>
                <th className="py-3 px-4 font-bold text-center">Enterprise ($49/mo)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E2D9]/60">
              <tr>
                <td className="py-3 px-4 font-semibold text-[#16211B]">Dynamic QR Codes</td>
                <td className="py-3 px-4 text-center">3</td>
                <td className="py-3 px-4 text-center font-bold text-[#1F4D3A]">Unlimited</td>
                <td className="py-3 px-4 text-center font-bold">Unlimited</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-[#16211B]">Monthly Scan Quota</td>
                <td className="py-3 px-4 text-center">1,000</td>
                <td className="py-3 px-4 text-center font-bold text-[#1F4D3A]">100,000</td>
                <td className="py-3 px-4 text-center font-bold">Unlimited</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-[#16211B]">Export Formats</td>
                <td className="py-3 px-4 text-center">PNG (1024px)</td>
                <td className="py-3 px-4 text-center font-bold text-[#1F4D3A]">PNG, SVG, EPS</td>
                <td className="py-3 px-4 text-center font-bold">All + Vector PDF</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-[#16211B]">Scan Analytics</td>
                <td className="py-3 px-4 text-center">Total Scans</td>
                <td className="py-3 px-4 text-center font-bold text-[#1F4D3A]">Geo, Device, OS, Browser</td>
                <td className="py-3 px-4 text-center font-bold">Deep + Raw CSV Export</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-[#16211B]">Developer API Keys</td>
                <td className="py-3 px-4 text-center text-[#9CA39B]">✕</td>
                <td className="py-3 px-4 text-center font-bold text-[#1F4D3A]">✓ Standard</td>
                <td className="py-3 px-4 text-center font-bold">✓ High Capacity</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-[#16211B]">Logo Silhouette Engine</td>
                <td className="py-3 px-4 text-center text-[#9CA39B]">✕</td>
                <td className="py-3 px-4 text-center font-bold text-[#1F4D3A]">✓ Included</td>
                <td className="py-3 px-4 text-center font-bold">✓ Included</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
