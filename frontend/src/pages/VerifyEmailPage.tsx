import React, { useState, useEffect, useRef } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  Mail,
  ArrowRight,
  Sparkles,
  RefreshCw,
  Send,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppView } from '../components/common/AppHeader';

interface VerifyEmailPageProps {
  onNavigate: (view: AppView) => void;
}

export const VerifyEmailPage: React.FC<VerifyEmailPageProps> = ({ onNavigate }) => {
  const { verifyToken, resendVerification, refreshUser } = useAuth();
  const [status, setStatus] = useState<'verifying' | 'success' | 'error' | 'idle'>('verifying');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [resendEmail, setResendEmail] = useState<string>('');
  const [resending, setResending] = useState<boolean>(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [manualToken, setManualToken] = useState<string>('');

  const hasProcessedRef = useRef(false);

  // Extract query parameters from hash or search
  const parseParams = (): Record<string, string> => {
    const raw = window.location.hash.includes('?')
      ? window.location.hash.split('?')[1]
      : window.location.search.replace('?', '');
    const params = new URLSearchParams(raw);
    const result: Record<string, string> = {};
    params.forEach((value, key) => {
      result[key] = value;
    });
    return result;
  };

  useEffect(() => {
    if (hasProcessedRef.current) return;
    const params = parseParams();

    if (params.email) {
      setResendEmail(params.email);
    }

    // Direct redirect back from server GET /api/auth/verify?token=...
    if (params.status === 'success') {
      hasProcessedRef.current = true;
      setStatus('success');
      setSuccessMessage('Your email has been verified and your account is created in the database!');
      if (params.token) {
        // Save token and reload current user session
        localStorage.setItem('qrstudio_auth_token', params.token);
        refreshUser();
      }
      setTimeout(() => {
        onNavigate('campaigns');
      }, 2000);
      return;
    }

    if (params.status === 'error') {
      hasProcessedRef.current = true;
      setStatus('error');
      setErrorMessage(params.message || 'Verification link is invalid or has expired.');
      return;
    }

    // If a verification token is provided in the URL, verify it via API
    if (params.token) {
      hasProcessedRef.current = true;
      setStatus('verifying');
      const token = params.token.trim();
      verifyToken(token)
        .then(() => {
          setStatus('success');
          setSuccessMessage('Email verified successfully! You are now registered and logged in.');
          setTimeout(() => {
            onNavigate('campaigns');
          }, 2000);
        })
        .catch((err: unknown) => {
          setStatus('error');
          const msg = err instanceof Error ? err.message : 'Verification failed.';
          setErrorMessage(msg);
        });
      return;
    }

    // No token found
    setStatus('idle');
  }, [verifyToken, refreshUser]);

  const handleManualVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualToken.trim()) return;

    setStatus('verifying');
    setErrorMessage('');
    try {
      await verifyToken(manualToken.trim());
      setStatus('success');
      setSuccessMessage('Email verified successfully! You are now registered and logged in.');
    } catch (err: unknown) {
      setStatus('error');
      const msg = err instanceof Error ? err.message : 'Verification failed.';
      setErrorMessage(msg);
    }
  };

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim()) return;

    setResending(true);
    setResendNotice(null);
    try {
      const res = await resendVerification(resendEmail.trim());
      setResendNotice(res.message || 'A fresh verification link has been sent to your email.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to resend verification email.';
      setResendNotice(msg);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6">
      <div className="w-full max-w-md bg-white rounded-[28px] border border-[#E4E2D9] shadow-elevated p-8 sm:p-10 text-center relative overflow-hidden">
        {/* Subtle decorative circles */}
        <div className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-[#1F4D3A]/5 pointer-events-none" />

        {/* Verifying Spinner State */}
        {status === 'verifying' && (
          <div className="py-6">
            <div className="w-16 h-16 rounded-full bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center mx-auto mb-5 shadow-xs">
              <Loader2 size={32} className="animate-spin text-[#1F4D3A]" />
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#16211B] tracking-tight">
              Verifying Your Email
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7468] mt-2 max-w-xs mx-auto leading-relaxed">
              Confirming your security token and creating your account in the local database...
            </p>
          </div>
        )}

        {/* Success State */}
        {status === 'success' && (
          <div className="py-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-5 shadow-xs ring-4 ring-emerald-50">
              <CheckCircle2 size={34} />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6EFE8] text-[#1F4D3A] text-xs font-bold mb-3">
              <Sparkles size={13} className="text-amber-500 fill-current" />
              <span>Registration Completed</span>
            </div>

            <h1 className="text-2xl font-extrabold text-[#16211B] tracking-tight">
              Account Activated!
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7468] mt-2 leading-relaxed">
              {successMessage || 'Your email address has been verified and registered in the database.'}
            </p>

            <div className="mt-8 space-y-3">
              <button
                type="button"
                onClick={() => onNavigate('campaigns')}
                className="w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm bg-[#1F4D3A] hover:bg-[#183F2F] text-white shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <span>View Your Dynamic Campaigns</span>
                <ArrowRight size={15} />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs text-[#1F4D3A] bg-[#F5F4EF] hover:bg-[#EAE8DF] transition-all cursor-pointer"
              >
                Go to QR Creation Studio
              </button>
            </div>
          </div>
        )}

        {/* Error State */}
        {status === 'error' && (
          <div className="py-4">
            <div className="w-16 h-16 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-5 shadow-xs ring-4 ring-rose-50">
              <AlertCircle size={34} />
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-[#16211B] tracking-tight">
              Verification Failed
            </h1>
            <p className="text-xs sm:text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3 mt-3 leading-relaxed">
              {errorMessage || 'The verification link is invalid or has expired.'}
            </p>

            {/* Resend Option */}
            <div className="mt-6 pt-6 border-t border-[#E4E2D9] text-left">
              <p className="text-xs font-bold text-[#16211B] mb-2 flex items-center gap-1.5">
                <RefreshCw size={14} className="text-[#1F4D3A]" />
                <span>Resend Verification Email</span>
              </p>
              <form onSubmit={handleResend} className="space-y-2">
                <input
                  type="email"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder="name@company.com"
                  required
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E4E2D9] text-xs text-[#16211B] focus:outline-none focus:border-[#1F4D3A]"
                />
                <button
                  type="submit"
                  disabled={resending}
                  className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-[#1F4D3A] hover:bg-[#183F2F] text-white flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {resending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                  <span>Send Fresh Verification Link</span>
                </button>
              </form>

              {resendNotice && (
                <p className="text-[11px] text-[#1F4D3A] font-semibold mt-2 bg-[#E6EFE8] p-2 rounded-lg">
                  {resendNotice}
                </p>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-[#E4E2D9] flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="font-bold text-[#1F4D3A] hover:underline cursor-pointer"
              >
                &larr; Back to Sign Up
              </button>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="font-bold text-[#6B7468] hover:text-[#16211B] cursor-pointer"
              >
                Go to Sign In
              </button>
            </div>
          </div>
        )}

        {/* Idle State: No token in URL */}
        {status === 'idle' && (
          <div className="py-4">
            <div className="w-16 h-16 rounded-full bg-[#E6EFE8] text-[#1F4D3A] flex items-center justify-center mx-auto mb-5 shadow-xs">
              <Mail size={30} />
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-[#16211B] tracking-tight">
              Enter Verification Code
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7468] mt-2 leading-relaxed">
              If you received a verification link or token, paste it below to activate your account:
            </p>

            <form onSubmit={handleManualVerify} className="mt-6 space-y-3">
              <input
                type="text"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="Paste verification token here"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4E2D9] text-xs sm:text-sm text-[#16211B] focus:outline-none focus:border-[#1F4D3A]"
              />
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm bg-[#1F4D3A] hover:bg-[#183F2F] text-white cursor-pointer"
              >
                Verify &amp; Activate Account
              </button>
            </form>

            <div className="mt-8 pt-6 border-t border-[#E4E2D9] text-center">
              <p className="text-xs text-[#6B7468]">
                Need to register?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="font-bold text-[#1F4D3A] hover:underline cursor-pointer"
                >
                  Create account
                </button>
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
