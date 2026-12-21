import { Printer, ShieldCheck, X } from 'lucide-react';
import { formatCurrency } from '../constants/options.js';

export default function ReceiptModal({ receipt, onClose }) {
  if (!receipt) return null;

  const paidDate = receipt.paidAt
    ? new Date(receipt.paidAt).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : new Date(receipt.createdAt).toLocaleString('en-IN', { dateStyle: 'medium' });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl print:border-0 print:shadow-none">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600">
              <ShieldCheck className="h-4 w-4" />
              SmartPG Verified Receipt
            </p>
            <h2 className="mt-1 font-display text-xl font-extrabold text-slate-900">
              Bed Reservation Token Receipt
            </h2>
            <p className="text-xs text-slate-500">Receipt #{receipt.receiptNumber}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 print:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-4 py-3 text-emerald-900">
            <div>
              <p className="font-semibold uppercase tracking-wide text-emerald-700">
                Token Amount Paid
              </p>
              <p className="font-display text-2xl font-extrabold">
                {formatCurrency(receipt.amountInr)}
              </p>
            </div>
            <span className="rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold uppercase text-white">
              {receipt.status}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3.5">
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-400">Property</p>
              <p className="mt-0.5 font-bold text-slate-900">
                {receipt.propertyId?.title}
              </p>
              <p className="text-slate-600">
                {receipt.propertyId?.locality
                  ? `${receipt.propertyId.locality}, ${receipt.propertyId.city}`
                  : receipt.propertyId?.city}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-400">Move-In Date</p>
              <p className="mt-0.5 font-bold text-slate-900">{receipt.moveInDate}</p>
              <p className="text-slate-600">
                Bed Lock: {receipt.bedLocked ? 'Confirmed (1 Bed Held)' : 'Pending Confirmation'}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-400">Tenant</p>
              <p className="mt-0.5 font-semibold text-slate-900">{receipt.tenantId?.name}</p>
              <p className="truncate text-slate-500">{receipt.tenantId?.email}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-400">Owner / Host</p>
              <p className="mt-0.5 font-semibold text-slate-900">{receipt.ownerId?.name}</p>
              <p className="truncate text-slate-500">{receipt.ownerId?.email}</p>
            </div>
          </div>

          <div className="space-y-1 rounded-xl border border-slate-100 p-3 text-[11px] text-slate-600">
            <p className="flex justify-between">
              <span>Order Reference:</span>
              <span className="font-mono font-semibold text-slate-800">{receipt.orderId}</span>
            </p>
            <p className="flex justify-between">
              <span>Payment ID:</span>
              <span className="font-mono font-semibold text-slate-800">
                {receipt.paymentId || '—'}
              </span>
            </p>
            <p className="flex justify-between">
              <span>Paid On:</span>
              <span className="font-semibold text-slate-800">{paidDate}</span>
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Printer className="h-4 w-4" />
            Print / Save as PDF
          </button>
        </div>
      </div>
    </div>
  );
}
