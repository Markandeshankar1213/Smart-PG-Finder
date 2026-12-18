import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck2,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore.js';
import { handleImageError } from '../constants/options.js';

export default function HomePage() {
  const user = useAuthStore((s) => s.user);

  const ownerCtaPath =
    user?.role === 'owner'
      ? '/owner/new'
      : user?.role === 'admin'
      ? '/admin'
      : '/register?role=owner';

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-br from-white via-indigo-50/35 to-emerald-50/40">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:py-12">
          {/* Left Copy */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-100">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Smart roommate & landmark radius matching</span>
            </div>

            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl">
              Verified PGs & flats,{' '}
              <span className="text-indigo-600">tailored for your stay.</span>
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
              Discover admin-verified paying guest accommodations, shared flats, and
              compatible roommates near your college or workplace — with zero broker
              dependency and conflict-free 30-minute visit scheduling.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to="/discover"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <span>Browse Stays</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                to={ownerCtaPath}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
              >
                {user?.role === 'owner' ? 'List New Property' : 'Become a Property Owner'}
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-5 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Admin-verified listings
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarCheck2 className="h-4 w-4 text-indigo-600" />
                Conflict-free visit slots
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-rose-500" />
                1–10 km radius search
              </span>
            </div>
          </div>

          {/* Right Hero Showcase Image */}
          <div className="lg:col-span-6">
            <div className="relative mx-auto max-w-lg overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-2 shadow-xl shadow-indigo-950/5">
              <img
                src="https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1100&q=80"
                alt="Modern furnished PG and shared apartment room"
                onError={handleImageError}
                className="aspect-[4/3] w-full rounded-2xl object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Platform Highlights */}
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <BadgeCheck className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-base font-bold text-slate-900">
              Verified Owners & Moderation
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Every submitted PG or shared flat passes through an administrator verification
              queue before appearing in search results.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-base font-bold text-slate-900">
              Lifestyle Roommate Matching
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Filter stays by daily routines like non-smoker, vegetarian, early riser, or
              quiet study environment with compatibility scores.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <CalendarCheck2 className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-base font-bold text-slate-900">
              Zero-Clash Visit Booking
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Pick open 30-minute inspection slots backed by database slot locking, and leave
              verified reviews after your visit is completed.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
