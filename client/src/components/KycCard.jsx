import { useState } from 'react';
import { BadgeCheck, Clock, ShieldCheck, UploadCloud, XCircle } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuthStore } from '../store/useAuthStore.js';

export default function KycCard({ title = 'Identity & Trust Verification (KYC)' }) {
  const { user, fetchMe } = useAuthStore();
  const kyc = user?.kyc || { status: 'none' };

  const [docType, setDocType] = useState(
    user?.role === 'owner' ? 'Property Ownership / Govt ID' : 'Student / Work ID'
  );
  const [organizationOrCollege, setOrganizationOrCollege] = useState(
    kyc.organizationOrCollege || ''
  );
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setFeedback({ type: '', text: '' });
      const fd = new FormData();
      fd.append('docType', docType);
      fd.append('organizationOrCollege', organizationOrCollege.trim());
      if (file) fd.append('document', file);

      const { data } = await api.post('/trust/kyc', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await fetchMe();
      setFile(null);
      setFeedback({ type: 'success', text: data.message || 'KYC submitted!' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to submit KYC.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-indigo-600" />
          <h3 className="font-display text-base font-bold text-slate-900">{title}</h3>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
            kyc.status === 'verified'
              ? 'bg-emerald-50 text-emerald-700'
              : kyc.status === 'pending'
              ? 'bg-amber-50 text-amber-800'
              : kyc.status === 'rejected'
              ? 'bg-rose-50 text-rose-700'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          {kyc.status === 'verified' && <BadgeCheck className="h-3.5 w-3.5" />}
          {kyc.status === 'pending' && <Clock className="h-3.5 w-3.5" />}
          {kyc.status === 'rejected' && <XCircle className="h-3.5 w-3.5" />}
          {kyc.status === 'none' ? 'Not Verified' : kyc.status}
        </span>
      </div>

      <p className="mt-1 text-xs text-slate-500">
        {kyc.status === 'verified'
          ? `Verified (${kyc.docType}${kyc.organizationOrCollege ? ` — ${kyc.organizationOrCollege}` : ''}). Your verified trust badge is visible to other members.`
          : 'Get a Verified Badge to boost trust on roommate requests, property visits, and listings.'}
      </p>

      {kyc.status === 'rejected' && kyc.reviewedNotes && (
        <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
          Review note: {kyc.reviewedNotes}
        </p>
      )}

      {kyc.status !== 'verified' && (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Verification Type
              </label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                <option value="Student / Work ID">Student / Work ID</option>
                <option value="Government ID (Masked)">Government ID (Masked)</option>
                <option value="Property Ownership / Govt ID">
                  Property Ownership / Govt ID
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                College / Company / Registration Name
              </label>
              <input
                type="text"
                value={organizationOrCollege}
                onChange={(e) => setOrganizationOrCollege(e.target.value)}
                placeholder="e.g., IIIT-B / Infosys / Reg #..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 hover:border-indigo-400">
            <span className="inline-flex items-center gap-2 font-medium">
              <UploadCloud className="h-4 w-4 text-indigo-600" />
              {file ? file.name : 'Upload ID Proof Image (optional if college/company entered)'}
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>

          {feedback.text && (
            <p
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                feedback.type === 'error'
                  ? 'bg-rose-50 text-rose-700'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {feedback.text}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-600 disabled:opacity-50"
          >
            {submitting
              ? 'Submitting...'
              : kyc.status === 'pending'
              ? 'Update KYC Submission'
              : 'Submit for KYC Verification'}
          </button>
        </form>
      )}
    </div>
  );
}
