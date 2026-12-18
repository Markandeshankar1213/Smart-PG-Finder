import { useState } from 'react';
import { MailCheck, X } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore.js';

export default function EmailVerificationBanner() {
  const { user, sendVerificationOtp, verifyEmail } = useAuthStore();
  const [dismissed, setDismissed] = useState(false);
  const [otpOpen, setOtpOpen] = useState(false);
  const [otp, setOtp] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (!user || user.isEmailVerified || dismissed) return null;

  const handleSendOtp = async () => {
    try {
      setSending(true);
      setError('');
      const res = await sendVerificationOtp();
      setMessage(res.message || `Verification code sent to ${user.email}`);
      setOtpOpen(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to send verification code.');
    } finally {
      setSending(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    try {
      setVerifying(true);
      setError('');
      await verifyEmail(otp);
      setOtpOpen(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or expired code.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <MailCheck className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            Verify your email (<strong>{user.email}</strong>) to secure your account and receive alerts.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSendOtp}
            disabled={sending}
            className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
          >
            {sending ? 'Sending...' : otpOpen ? 'Resend Code' : 'Verify Email'}
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss email verification reminder"
            className="rounded-lg p-1 text-amber-700 hover:bg-amber-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {message && <p className="mt-2 font-medium text-emerald-800">{message}</p>}
      {error && <p className="mt-2 font-medium text-rose-700">{error}</p>}

      {otpOpen && (
        <form onSubmit={handleVerify} className="mt-3 flex flex-wrap items-center gap-2">
          <input
            type="text"
            inputMode="numeric"
            required
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="Enter 6-digit OTP"
            className="w-44 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold tracking-widest text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={verifying || otp.length !== 6}
            className="rounded-lg bg-indigo-600 px-3.5 py-1.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {verifying ? 'Verifying...' : 'Confirm OTP'}
          </button>
        </form>
      )}
    </div>
  );
}
