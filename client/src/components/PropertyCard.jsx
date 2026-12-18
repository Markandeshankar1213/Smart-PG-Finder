import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  BadgeCheck,
  BedDouble,
  Heart,
  MapPin,
  Sparkles,
  Star,
} from 'lucide-react';
import { formatCurrency, handleImageError, resolveImageUrl } from '../constants/options.js';

export default function PropertyCard({
  property,
  isSelected,
  isSaved,
  isCompared,
  onToggleCompare,
  onToggleWishlist,
  onHover,
  layout = 'grid',
}) {
  const imageUrl = resolveImageUrl(property.images?.[0]?.url);

  const genderBadgeColor =
    property.genderAllowed === 'Girls'
      ? 'bg-pink-50 text-pink-700 border-pink-200'
      : property.genderAllowed === 'Boys'
      ? 'bg-sky-50 text-sky-700 border-sky-200'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  const isRow = layout === 'row';

  return (
    <div
      onMouseEnter={() => onHover?.(property._id)}
      onMouseLeave={() => onHover?.(null)}
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-all ${
        isRow ? 'sm:flex-row' : ''
      } ${
        isSelected
          ? 'border-indigo-500 ring-2 ring-indigo-500/20 shadow-md'
          : 'border-slate-200 hover:border-slate-300 hover:shadow-md'
      }`}
    >
      <Link
        to={`/properties/${property._id}`}
        className={`relative shrink-0 overflow-hidden bg-slate-100 ${
          isRow ? 'h-48 w-full sm:h-auto sm:w-52' : 'h-48 w-full'
        }`}
      >
        <img
          src={imageUrl}
          alt={property.title}
          onError={handleImageError}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 shadow-sm">
            <BadgeCheck className="h-3.5 w-3.5" />
            Verified
          </span>
        </div>
        {typeof property.distanceKm === 'number' && (
          <span className="absolute bottom-2.5 left-2.5 rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
            {property.distanceKm} km away
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                {property.type}
              </span>
              <span
                className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${genderBadgeColor}`}
              >
                {property.genderAllowed}
              </span>
              {property.compatibilityScore !== null &&
                property.compatibilityScore !== undefined && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                    <Sparkles className="h-3 w-3" />
                    {property.compatibilityScore}% Match
                  </span>
                )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {onToggleCompare && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    onToggleCompare(property);
                  }}
                  title={isCompared ? 'Remove from comparison' : 'Compare stay'}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold transition ${
                    isCompared
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-500 hover:border-indigo-300 hover:text-indigo-600'
                  }`}
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  <span>{isCompared ? 'Added' : 'Compare'}</span>
                </button>
              )}

              {onToggleWishlist && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    onToggleWishlist(property._id);
                  }}
                  aria-label="Save property"
                  className="rounded-full p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500"
                >
                  <Heart
                    className={`h-4 w-4 ${
                      isSaved ? 'fill-rose-500 text-rose-500' : ''
                    }`}
                  />
                </button>
              )}
            </div>
          </div>

          <Link
            to={`/properties/${property._id}`}
            className="mt-2 block font-display text-base font-bold text-slate-900 transition hover:text-indigo-600"
          >
            {property.title}
          </Link>

          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">
              {property.locality ? `${property.locality}, ` : ''}
              {property.city}
              {property.landmark ? ` • Near ${property.landmark}` : ''}
            </span>
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1">
            {(property.amenities || []).slice(0, 4).map((amenity) => (
              <span
                key={amenity}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
              >
                {amenity}
              </span>
            ))}
            {(property.amenities?.length || 0) > 4 && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                +{property.amenities.length - 4}
              </span>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-end justify-between border-t border-slate-100 pt-3">
          <div>
            <p className="font-display text-lg font-extrabold text-slate-900">
              {formatCurrency(property.rentMonthly)}
              <span className="text-xs font-medium text-slate-500">/mo</span>
            </p>
            <p className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
              <BedDouble className="h-3.5 w-3.5 text-emerald-600" />
              {property.availableBeds > 0
                ? `${property.availableBeds} bed${property.availableBeds > 1 ? 's' : ''} available`
                : 'Currently full'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {property.averageRating > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {property.averageRating}
              </span>
            )}
            <Link
              to={`/properties/${property._id}`}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-600"
            >
              Book Visit
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
