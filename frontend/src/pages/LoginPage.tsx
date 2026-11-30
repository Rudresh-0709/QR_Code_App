import React, { useState } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppView } from '../components/common/AppHeader';
import { GoogleAuthButton } from '../components/common/GoogleAuthButton';

interface LoginPageProps {
  onNavigate: (view: AppView) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate }) => {
  const { login, resendVerification, error, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resendStatus, setResendStatus] = useState<string | null>(null);

  const handleResendUnverified = async () => {
    if (!email.trim()) {
      setLocalError('Please enter your email address to receive a verification link.');
      return;
    }
    try {
      const res = await resendVerification(email.trim());
      setResendStatus(res.message || 'Verification link sent to your email.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to resend verification email.';
      setResendStatus(msg);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    if (!email.trim()) {
      setLocalError('Please enter your email address.');
      return;
    }
    if (!password) {
      setLocalError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      onNavigate('campaigns');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed. Please check credentials.';
      setLocalError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFillDemo = async () => {
    setEmail('demo@qrstudio.com');
    setPassword('password123');
    setLocalError(null);
    clearError();
    setIsSubmitting(true);
    try {
      await login({ email: 'demo@qrstudio.com', password: 'password123' });
      onNavigate('campaigns');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Demo login failed.';
      setLocalError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayError = localError || error;

  return (
    <div className="flex-1 flex items-center justify-center py-10 px-4 sm:px-6">
      <div className="w-full max-w-[960px] grid grid-cols-1 lg:grid-cols-12 bg-white rounded-[28px] border border-[#E4E2D9] shadow-elevated overflow-hidden">
        {/* Left Side: SaaS Brand Value Banner */}
        <div className="lg:col-span-5 bg-[#1F4D3A] text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          {/* Subtle decorative circles */}
          <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-white/5 pointer-events-none" />

          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-emerald-200 text-xs font-semibold mb-6">
              <Sparkles size={13} className="text-amber-300" />
              <span>QRStudio Cloud</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">
              Turn Scans Into Actionable Insights.
            </h2>
            <p className="text-emerald-100/80 text-xs sm:text-sm mt-3 leading-relaxed">
              Create high-resolution branded QR codes, update destination URLs anytime, and monitor scans worldwide.
            </p>

            <div className="mt-8 space-y-3.5">
              <div className="flex items-center gap-3 text-xs sm:text-sm">
                <CheckCircle2 size={16} className="text-emerald-300 shrink-0" />
                <span>Unlimited Vector SVG & EPS downloads</span>
              </div>
              <div className="flex items-center gap-3 text-xs sm:text-sm">
                <CheckCircle2 size={16} className="text-emerald-300 shrink-0" />
                <span>Real-time scan tracking & device metrics</span>
              </div>
              <div className="flex items-center gap-3 text-xs sm:text-sm">
                <CheckCircle2 size={16} className="text-emerald-300 shrink-0" />
                <span>Custom logo masks & silhouette engine</span>
              </div>
              <div className="flex items-center gap-3 text-xs sm:text-sm">
                <CheckCircle2 size={16} className="text-emerald-300 shrink-0" />
                <span>Developer REST API with live keys</span>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-white/15 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center shrink-0">
              <ShieldCheck size={18} className="text-emerald-300" />
            </div>
            <div>
              <p className="text-xs font-bold">Safe & Compliant</p>
              <p className="text-[11px] text-emerald-200/70">100% Scan-safe Reed-Solomon engine</p>
            </div>
          </div>
        </div>

        {/* Right Side: Login Form */}
        <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-center bg-white">
          <div className="max-w-md w-full mx-auto">
            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#16211B] tracking-tight">
                Welcome back
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7468] mt-1.5">
                Sign in to manage your QR codes, view scan analytics, and export designs.
              </p>
            </div>

            {/* 1-Click Demo Login Banner */}
            <div className="mb-6 p-4 rounded-2xl bg-[#F5F4EF] border border-[#E4E2D9] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1F4D3A]">
                  <Zap size={14} className="fill-current text-amber-500" />
                  <span>Instant Demo Testing</span>
                </div>
                <p className="text-[11px] text-[#6B7468] mt-0.5">
                  Try all Pro features with 1 click without manual typing.
                </p>
              </div>
              <button
                type="button"
                onClick={handleFillDemo}
                disabled={isSubmitting}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#1F4D3A] hover:bg-[#183F2F] text-white shadow-2xs transition-all cursor-pointer shrink-0 disabled:opacity-50"
              >
                1-Click Demo Login
              </button>
            </div>

            {/* Google Sign In Option */}
            <GoogleAuthButton mode="signin" className="mb-5" />

            {/* Divider */}
            <div className="relative flex py-1 items-center mb-5">
              <div className="flex-grow border-t border-[#E4E2D9]"></div>
              <span className="flex-shrink mx-3 text-[11px] font-semibold text-[#6B7468] uppercase tracking-wider">
                Or sign in with email
              </span>
              <div className="flex-grow border-t border-[#E4E2D9]"></div>
            </div>

            {/* Error Notification */}
            {displayError && (
              <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>{displayError}</span>
                </div>
                {displayError.toLowerCase().includes('verified') && (
                  <button
                    type="button"
                    onClick={handleResendUnverified}
                    className="text-left font-bold text-[#1F4D3A] hover:underline cursor-pointer text-[11px] mt-1"
                  >
                    Click here to resend your verification email &rarr;
                  </button>
                )}
              </div>
            )}

            {resendStatus && (
              <div className="mb-5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                {resendStatus}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#16211B] mb-1.5" htmlFor="login-email">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#9CA39B]">
                    <Mail size={16} />
                  </div>
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    autoComplete="email"
                    required
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E4E2D9] bg-white text-xs sm:text-sm text-[#16211B] placeholder-[#9CA39B] focus:outline-none focus:border-[#1F4D3A] focus:ring-2 focus:ring-[#1F4D3A]/15 transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-[#16211B]" htmlFor="login-password">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => alert('Demo account password is: password123')}
                    className="text-[11px] font-semibold text-[#1F4D3A] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#9CA39B]">
                    <Lock size={16} />
                  </div>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#E4E2D9] bg-white text-xs sm:text-sm text-[#16211B] placeholder-[#9CA39B] focus:outline-none focus:border-[#1F4D3A] focus:ring-2 focus:ring-[#1F4D3A]/15 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#9CA39B] hover:text-[#16211B] cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center">
                <input
                  id="remember-me"
                  type="checkbox"
                  defaultChecked
                  className="w-4 h-4 rounded text-[#1F4D3A] border-[#E4E2D9] focus:ring-[#1F4D3A]"
                />
                <label htmlFor="remember-me" className="ml-2 block text-xs text-[#6B7468]">
                  Keep me signed in for 30 days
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
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Dashboard</span>
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>

            <div className="mt-8 pt-6 border-t border-[#E4E2D9] text-center">
              <p className="text-xs text-[#6B7468]">
                Don&apos;t have an account yet?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="font-bold text-[#1F4D3A] hover:underline cursor-pointer"
                >
                  Create free account
                </button>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
