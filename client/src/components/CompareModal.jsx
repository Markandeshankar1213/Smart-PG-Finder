import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  BedDouble,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { formatCurrency, handleImageError, resolveImageUrl } from '../constants/options.js';

export default function CompareModal({ items = [], onRemove, onClear, onClose }) {
  if (!items.length) return null;

  const lowestRent = Math.min(...items.map((p) => Number(p.rentMonthly) || Infinity));

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Compare Stays ({items.length})
            </h2>
            <p className="text-xs text-slate-500">
              Side-by-side breakdown of rent, deposit, beds, and amenities
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClear}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Clear All
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 sm:p-5">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="w-36 py-3 pr-3 align-top text-xs font-bold uppercase tracking-wider text-slate-400">
                  Property
                </th>
                {items.map((prop) => (
                  <th key={prop._id} className="min-w-[180px] px-3 pb-4 align-top">
                    <div className="relative overflow-hidden rounded-xl border border-slate-200">
                      <img
                        src={resolveImageUrl(prop.images?.[0]?.url)}
                        alt={prop.title}
                        onError={handleImageError}
                        className="h-28 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => onRemove(prop._id)}
                        aria-label={`Remove ${prop.title} from comparison`}
                        className="absolute right-1.5 top-1.5 rounded-full bg-slate-900/75 p-1 text-white hover:bg-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <Link
                      to={`/properties/${prop._id}`}
                      onClick={onClose}
                      className="mt-2 block font-display text-sm font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {prop.title}
                    </Link>
                    <p className="text-[11px] font-normal text-slate-500">
                      {prop.locality ? `${prop.locality}, ` : ''}
                      {prop.city}
                    </p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-3 pr-3 font-semibold text-slate-500">Monthly Rent</td>
                {items.map((prop) => {
                  const isBest = prop.rentMonthly === lowestRent && items.length > 1;
                  return (
                    <td key={prop._id} className="px-3 py-3 font-display font-extrabold text-slate-900">
                      <span className={isBest ? 'text-emerald-600' : ''}>
                        {formatCurrency(prop.rentMonthly)}/mo
                      </span>
                      {isBest && (
                        <span className="ml-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Best Price
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-slate-500">Deposit</td>
                {items.map((prop) => (
                  <td key={prop._id} className="px-3 py-3 font-semibold text-slate-800">
                    {formatCurrency(prop.deposit)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-slate-500">Type & Gender</td>
                {items.map((prop) => (
                  <td key={prop._id} className="px-3 py-3 text-slate-700">
                    {prop.type} • {prop.genderAllowed}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-slate-500">Vacant Beds</td>
                {items.map((prop) => (
                  <td key={prop._id} className="px-3 py-3">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <BedDouble className="h-3.5 w-3.5" />
                      {prop.availableBeds}/{prop.totalBeds}
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-slate-500">Rating</td>
                {items.map((prop) => (
                  <td key={prop._id} className="px-3 py-3">
                    {prop.averageRating > 0 ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {prop.averageRating} ({prop.reviewCount || 0})
                      </span>
                    ) : (
                      <span className="text-slate-400">No reviews yet</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-slate-500">Roommate Match</td>
                {items.map((prop) => (
                  <td key={prop._id} className="px-3 py-3">
                    {prop.compatibilityScore !== null && prop.compatibilityScore !== undefined ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                        <Sparkles className="h-3.5 w-3.5" />
                        {prop.compatibilityScore}% Match
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-3 align-top font-semibold text-slate-500">Amenities</td>
                {items.map((prop) => (
                  <td key={prop._id} className="px-3 py-3 align-top">
                    <div className="flex flex-wrap gap-1">
                      {(prop.amenities || []).map((a) => (
                        <span
                          key={a}
                          className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          <BadgeCheck className="h-3 w-3 text-emerald-600" />
                          {a}
                        </span>
                      ))}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-3" />
                {items.map((prop) => (
                  <td key={prop._id} className="px-3 pt-3">
                    <Link
                      to={`/properties/${prop._id}`}
                      onClick={onClose}
                      className="inline-block w-full rounded-xl bg-indigo-600 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      View & Book Visit
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
