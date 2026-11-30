import React from 'react';
import { Lock, CreditCard } from 'lucide-react';
import { VisitingCardStudio } from '../components/visiting-cards/VisitingCardStudio';
import { AppView } from '../components/common/AppHeader';
import { useAuth } from '../context/AuthContext';

interface VisitingCardPageProps {
  onNavigate?: (view: AppView) => void;
}

export const VisitingCardPage: React.FC<VisitingCardPageProps> = ({ onNavigate }) => {
  const { user, isAuthenticated } = useAuth();
  const tier = user?.plan_tier ?? 'free';
  const hasPaidAccess = isAuthenticated && (tier === 'pro' || tier === 'starter' || tier === 'enterprise');

  if (!hasPaidAccess) {
    return (
      <div className="flex-1 w-full max-w-xl mx-auto px-4 py-20 flex items-center justify-center">
        <div className="w-full bg-white rounded-3xl border border-[#E4E2D9] p-8 text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center mx-auto mb-4">
            <Lock size={22} />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#16211B] mb-2">
            Visitor Card Generation
          </h1>
          <p className="text-sm text-[#555E53] mb-6 leading-relaxed">
            Visitor card generation and print-ready PDF exports are available on paid plans (Pro Studio &amp; Enterprise).
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate?.('pricing')}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#1F4D3A] hover:bg-[#183F2F] text-white text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <CreditCard size={14} />
              <span>View Paid Plans</span>
            </button>
            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => onNavigate?.('login')}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#F5F4EF] hover:bg-[#EBE8DF] text-[#16211B] border border-[#E4E2D9] text-xs font-bold transition-all cursor-pointer"
              >
                Log In
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 w-full pb-16">
      <VisitingCardStudio
        onNavigateToStudio={() => onNavigate && onNavigate('studio')}
      />
    </div>
  );
};
