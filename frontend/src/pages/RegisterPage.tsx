import React, { useState } from 'react';
import {
  Mail,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  Sparkles,
  ArrowRight,
  AlertCircle,
  Loader2,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PlanTier } from '../types/auth';
import { AppView } from '../components/common/AppHeader';

interface RegisterPageProps {
  onNavigate: (view: AppView) => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({ onNavigate }) => {
  const { register, error, clearError } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<PlanTier>('free');
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    if (!email.trim()) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }
    if (!agreeTerms) {
      setLocalError('Please agree to the terms of service.');
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        email: email.trim(),
        password,
        full_name: fullName.trim() || undefined,
        plan_tier: selectedPlan,
      });
      onNavigate('studio');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      setLocalError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayError = localError || error;

  return (
    <div className="flex-1 flex items-center justify-center py-10 px-4 sm:px-6">
      <div className="w-full max-w-[960px] grid grid-cols-1 lg:grid-cols-12 bg-white rounded-[28px] border border-[#E4E2D9] shadow-elevated overflow-hidden">
        {/* Left Side: Benefits & Plan Preview */}
        <div className="lg:col-span-5 bg-[#1F4D3A] text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-white/5 pointer-events-none" />

          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-emerald-200 text-xs font-semibold mb-6">
              <Sparkles size={13} className="text-amber-300" />
              <span>Get Started Free</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">
              Elevate Your QR Codes To Enterprise Standard.
            </h2>
            <p className="text-emerald-100/80 text-xs sm:text-sm mt-3 leading-relaxed">
              Design beautiful QR codes with company logos, edit destinations on the fly, and download crisp vector assets.
            </p>

            <div className="mt-8 space-y-4">
              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15">
                <div className="flex items-center justify-between text-xs font-bold text-white mb-1">
                  <span>Free Starter Account</span>
                  <span className="text-emerald-300 font-extrabold">$0 Forever</span>
                </div>
                <p className="text-[11px] text-emerald-100/70">
                  Includes 3 Dynamic QRs, 1,000 scans/month, and full studio customization.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15">
                <div className="flex items-center justify-between text-xs font-bold text-white mb-1">
                  <span className="flex items-center gap-1">
                    <Zap size={12} className="text-amber-300 fill-current" />
                    Pro Studio Features
                  </span>
                  <span className="text-amber-300 font-extrabold">Full Access</span>
                </div>
                <p className="text-[11px] text-emerald-100/70">
                  Unlimited dynamic codes, SVG exports, logo silhouette engine, and deep analytics.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-white/15 text-emerald-200/80 text-[11px]">
            No credit card required. Upgrade or downgrade anytime from your account settings.
          </div>
        </div>

        {/* Right Side: Register Form */}
        <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-center bg-white">
          <div className="max-w-md w-full mx-auto">
            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#16211B] tracking-tight">
                Create your account
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7468] mt-1.5">
                Start creating custom branded QR codes and tracking campaigns in seconds.
              </p>
            </div>

            {/* Error Notification */}
            {displayError && (
              <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{displayError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Plan Tier Selector */}
              <div>
                <label className="block text-xs font-bold text-[#16211B] mb-1.5">
                  Choose Starting Plan
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedPlan('free')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      selectedPlan === 'free'
                        ? 'border-[#1F4D3A] bg-[#E6EFE8]/40 ring-1 ring-[#1F4D3A]'
                        : 'border-[#E4E2D9] hover:border-[#1F4D3A]/40'
                    }`}
                  >
                    <span className="block text-xs font-bold text-[#16211B]">Free Starter</span>
                    <span className="text-[11px] text-[#6B7468] mt-0.5 block">$0 / month</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedPlan('pro')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative ${
                      selectedPlan === 'pro'
                        ? 'border-[#1F4D3A] bg-[#E6EFE8]/40 ring-1 ring-[#1F4D3A]'
                        : 'border-[#E4E2D9] hover:border-[#1F4D3A]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="block text-xs font-bold text-[#16211B]">Pro Studio</span>
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#1F4D3A] text-white">Trial</span>
                    </div>
                    <span className="text-[11px] text-[#6B7468] mt-0.5 block">14-day free access</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#16211B] mb-1.5" htmlFor="register-name">
                  Full Name
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#9CA39B]">
                    <UserIcon size={16} />
                  </div>
                  <input
                    id="register-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jane Doe"
                    autoComplete="name"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E4E2D9] bg-white text-xs sm:text-sm text-[#16211B] placeholder-[#9CA39B] focus:outline-none focus:border-[#1F4D3A] focus:ring-2 focus:ring-[#1F4D3A]/15 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#16211B] mb-1.5" htmlFor="register-email">
                  Work or Personal Email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#9CA39B]">
                    <Mail size={16} />
                  </div>
                  <input
                    id="register-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jane@company.com"
                    autoComplete="email"
                    required
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E4E2D9] bg-white text-xs sm:text-sm text-[#16211B] placeholder-[#9CA39B] focus:outline-none focus:border-[#1F4D3A] focus:ring-2 focus:ring-[#1F4D3A]/15 transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#16211B] mb-1.5" htmlFor="register-password">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#9CA39B]">
                      <Lock size={16} />
                    </div>
                    <input
                      id="register-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 6 chars"
                      autoComplete="new-password"
                      required
                      className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-[#E4E2D9] bg-white text-xs sm:text-sm text-[#16211B] placeholder-[#9CA39B] focus:outline-none focus:border-[#1F4D3A] focus:ring-2 focus:ring-[#1F4D3A]/15 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#9CA39B] hover:text-[#16211B] cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#16211B] mb-1.5" htmlFor="register-confirm-password">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#9CA39B]">
                      <Lock size={16} />
                    </div>
                    <input
                      id="register-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      autoComplete="new-password"
                      required
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E4E2D9] bg-white text-xs sm:text-sm text-[#16211B] placeholder-[#9CA39B] focus:outline-none focus:border-[#1F4D3A] focus:ring-2 focus:ring-[#1F4D3A]/15 transition-all"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-start pt-1">
                <input
                  id="agree-terms"
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-[#1F4D3A] border-[#E4E2D9] focus:ring-[#1F4D3A]"
                />
                <label htmlFor="agree-terms" className="ml-2 block text-xs text-[#6B7468] leading-tight">
                  I agree to the Terms of Service and Privacy Policy.
                </label>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 py-3 px-4 rounded-xl font-bold text-xs sm:text-sm bg-[#1F4D3A] hover:bg-[#183F2F] text-white shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Creating your account...</span>
                  </>
                ) : (
                  <>
                    <span>Complete Free Registration</span>
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>

            <div className="mt-8 pt-6 border-t border-[#E4E2D9] text-center">
              <p className="text-xs text-[#6B7468]">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="font-bold text-[#1F4D3A] hover:underline cursor-pointer"
                >
                  Sign in here
                </button>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
