import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Heart,
  Lock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api.js';
import { useAuthStore } from '../store/useAuthStore.js';
import EmailVerificationBanner from '../components/EmailVerificationBanner.jsx';
import VisitCalendarButtons from '../components/VisitCalendarButtons.jsx';
import ReceiptModal from '../components/ReceiptModal.jsx';
import KycCard from '../components/KycCard.jsx';
import {
  CITIES,
  GENDER_CATEGORIES,
  LIFESTYLE_TAGS,
  formatCurrency,
  handleImageError,
  resolveImageUrl,
} from '../constants/options.js';

const STATUS_BADGE = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  cancelled: 'bg-slate-100 text-slate-500 border-slate-200',
};

export default function TenantDashboard() {
  const navigate = useNavigate();
  const { user, updatePreferences, toggleWishlist } = useAuthStore();
  const [tab, setTab] = useState('visits');
  const [bookings, setBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [alerts, setAlerts] = useState([]);
  const [loadingAlerts, setLoadingAlerts] = useState(true);
  const [removingAlertId, setRemovingAlertId] = useState(null);
  const [tokenBookings, setTokenBookings] = useState([]);
  const [activeReceipt, setActiveReceipt] = useState(null);

  const [prefs, setPrefs] = useState({
    lifestyleTags: user?.preferences?.lifestyleTags || [],
    preferredCity: user?.preferences?.preferredCity || '',
    maxBudget: user?.preferences?.maxBudget || 18000,
    genderPreference: user?.preferences?.genderPreference || 'Any',
  });
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsMsg, setPrefsMsg] = useState('');

  const loadBookings = useCallback(async () => {
    try {
      setLoadingBookings(true);
      const { data } = await api.get('/visits/mine');
      setBookings(data.bookings || []);
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const loadAlerts = useCallback(async () => {
    try {
      setLoadingAlerts(true);
      const [alertsRes, paymentsRes] = await Promise.all([
        api.get('/alerts'),
        api.get('/payments/mine'),
      ]);
      setAlerts(alertsRes.data.alerts || []);
      setTokenBookings(paymentsRes.data.bookings || []);
    } finally {
      setLoadingAlerts(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const handleRemoveAlert = async (alertId) => {
    try {
      setRemovingAlertId(alertId);
      await api.delete(`/alerts/${alertId}`);
      setAlerts((prev) => prev.filter((a) => a._id !== alertId));
    } finally {
      setRemovingAlertId(null);
    }
  };

  useEffect(() => {
    if (user?.preferences) {
      setPrefs({
        lifestyleTags: user.preferences.lifestyleTags || [],
        preferredCity: user.preferences.preferredCity || '',
        maxBudget: user.preferences.maxBudget || 18000,
        genderPreference: user.preferences.genderPreference || 'Any',
      });
    }
  }, [user]);

  const handleCancelVisit = async (bookingId) => {
    await api.patch(`/visits/${bookingId}`, { status: 'cancelled' });
    await loadBookings();
  };

  const toggleTag = (tag) => {
    setPrefs((prev) => {
      const exists = prev.lifestyleTags.includes(tag);
      return {
        ...prev,
        lifestyleTags: exists
          ? prev.lifestyleTags.filter((t) => t !== tag)
          : [...prev.lifestyleTags, tag],
      };
    });
  };

  const handleSavePrefs = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefsMsg('');
    try {
      await updatePreferences(prefs);
      setPrefsMsg('Lifestyle preferences saved! Compatibility scores are now updated.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const savedProperties = (user?.savedProperties || []).filter(
    (p) => typeof p === 'object' && p !== null
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Tenant Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Manage scheduled property visits, saved wishlist, and roommate lifestyle tags
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 sm:inline-flex">
          {[
            { id: 'visits', label: `Visit Bookings (${bookings.length})` },
            { id: 'reservations', label: `Token Bookings (${tokenBookings.length})` },
            { id: 'wishlist', label: `Saved (${savedProperties.length})` },
            { id: 'alerts', label: `Bed Alerts (${alerts.length})` },
            { id: 'preferences', label: 'Roommate Profile & KYC' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                tab === item.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Visits Tab */}
      <EmailVerificationBanner />
      {tab === 'visits' && (
        <div className="space-y-3">
          {loadingBookings ? (
            <div className="h-32 animate-pulse rounded-2xl bg-slate-200" />
          ) : bookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Calendar className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 font-display text-base font-bold text-slate-800">
                No scheduled property visits yet
              </p>
              <Link
                to="/discover"
                className="mt-4 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Explore Verified Stays
              </Link>
            </div>
          ) : (
            bookings.map((b) => (
              <div
                key={b._id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                  <img
                    src={resolveImageUrl(b.propertyId?.images?.[0]?.url)}
                    alt=""
                    onError={handleImageError}
                    className="h-36 w-full shrink-0 rounded-xl object-cover sm:h-20 sm:w-24"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          STATUS_BADGE[b.status]
                        }`}
                      >
                        {b.status}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                        <Calendar className="h-3.5 w-3.5 text-indigo-600" />
                        {b.visitDate}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                        <Clock className="h-3.5 w-3.5 text-indigo-600" />
                        {b.timeSlot}
                      </span>
                    </div>
                    <Link
                      to={`/properties/${b.propertyId?._id}`}
                      className="mt-1 block font-display text-base font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {b.propertyId?.title}
                    </Link>
                    <p className="flex items-center gap-1 text-xs text-slate-500">
                      <span>Owner: {b.ownerId?.name}</span>
                      <span className="inline-flex items-center gap-0.5 text-emerald-700">
                        • <Lock className="h-3 w-3" /> Private Chat
                      </span>
                    </p>
                    {b.ownerMessage && (
                      <p className="mt-1 text-xs font-medium text-indigo-700">
                        Owner note: “{b.ownerMessage}”
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <VisitCalendarButtons booking={b} viewerRole="tenant" />
                  <button
                    type="button"
                    onClick={async () => {
                      const { data } = await api.post('/chat/conversations', {
                        propertyId: b.propertyId?._id,
                      });
                      navigate(`/messages?c=${data.conversation._id}`);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> Encrypted Chat
                  </button>
                  {['pending', 'confirmed'].includes(b.status) && (
                    <button
                      type="button"
                      onClick={() => handleCancelVisit(b._id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Cancel
                    </button>
                  )}
                  {b.status === 'completed' && (
                    <Link
                      to={`/properties/${b.propertyId?._id}`}
                      className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Rate & Review
                    </Link>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Wishlist Tab */}
      {tab === 'wishlist' && (
        <div>
          {savedProperties.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Heart className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 font-display text-base font-bold text-slate-800">
                Your wishlist is empty
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {savedProperties.map((prop) => (
                <div
                  key={prop._id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >
                  <img
                    src={resolveImageUrl(prop.images?.[0]?.url)}
                    alt={prop.title}
                    onError={handleImageError}
                    className="h-40 w-full object-cover"
                  />
                  <div className="p-4">
                    <Link
                      to={`/properties/${prop._id}`}
                      className="font-display text-base font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {prop.title}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      {prop.locality}, {prop.city} • {prop.type}
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="font-display text-base font-extrabold text-indigo-600">
                        {formatCurrency(prop.rentMonthly)}/mo
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(prop._id)}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Roommate Lifestyle Preferences & KYC Tab */}
      {tab === 'preferences' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleSavePrefs}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-500" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              Roommate Compatibility Profile
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Select your daily routine and lifestyle tags to compute match percentages on shared flats and PGs.
          </p>

          <div className="mt-5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Lifestyle Tags
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {LIFESTYLE_TAGS.map((tag) => {
                const active = prefs.lifestyleTags.includes(tag.value);
                return (
                  <button
                    key={tag.value}
                    type="button"
                    onClick={() => toggleTag(tag.value)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-amber-500 bg-amber-500 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Preferred City
              </label>
              <input
                type="text"
                list="tenant-city-suggestions"
                value={prefs.preferredCity}
                onChange={(e) =>
                  setPrefs((p) => ({ ...p, preferredCity: e.target.value }))
                }
                placeholder="Any City (e.g. Bilaspur, Pune)"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
              <datalist id="tenant-city-suggestions">
                {CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Max Budget (₹/mo)
              </label>
              <input
                type="number"
                min={3000}
                step={500}
                value={prefs.maxBudget}
                onChange={(e) =>
                  setPrefs((p) => ({ ...p, maxBudget: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Gender Category
              </label>
              <select
                value={prefs.genderPreference}
                onChange={(e) =>
                  setPrefs((p) => ({ ...p, genderPreference: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <option value="Any">Any</option>
                {GENDER_CATEGORIES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {prefsMsg && (
            <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
              {prefsMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={savingPrefs}
            className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>
        <KycCard title="Tenant / Student / Work KYC Verification" />
        </div>
      )}

      {tab === 'alerts' && (
        <div className="space-y-3">
          {loadingAlerts ? (
            <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ) : alerts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Bell className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                No active bed alerts yet.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Click "Notify Me When a Bed Opens" on any occupied PG, or "Get Bed Alerts" after filtering on Discover.
              </p>
              <Link
                to="/discover"
                className="mt-4 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Explore PGs &amp; Flats
              </Link>
            </div>
          ) : (
            alerts.map((alert) => (
              <div
                key={alert._id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-xl bg-amber-50 p-2 text-amber-600">
                    <BellRing className="h-4 w-4" />
                  </div>
                  <div>
                    {alert.type === 'property' && alert.propertyId ? (
                      <>
                        <Link
                          to={`/properties/${alert.propertyId._id}`}
                          className="font-display text-sm font-bold text-slate-900 hover:text-indigo-600"
                        >
                          {alert.propertyId.title}
                        </Link>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {alert.propertyId.locality}, {alert.propertyId.city} •{' '}
                          {alert.propertyId.availableBeds} / {alert.propertyId.totalBeds} beds open
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-display text-sm font-bold text-slate-900">
                          Search Filter Alert
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {[
                            alert.filters?.city && `City: ${alert.filters.city}`,
                            alert.filters?.type && `Type: ${alert.filters.type}`,
                            alert.filters?.genderAllowed && `For: ${alert.filters.genderAllowed}`,
                            alert.filters?.maxRent && `Max ₹${alert.filters.maxRent}/mo`,
                          ]
                            .filter(Boolean)
                            .join(' • ') || 'Any matching new bed'}
                        </p>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveAlert(alert._id)}
                  disabled={removingAlertId === alert._id}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{removingAlertId === alert._id ? 'Removing...' : 'Remove'}</span>
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'reservations' && (
        <div className="space-y-3">
          {tokenBookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <CreditCard className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                No token bed reservations yet.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Open any verified stay with vacant beds to reserve your bed online and download your receipt.
              </p>
              <Link
                to="/discover"
                className="mt-4 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Explore Verified Stays
              </Link>
            </div>
          ) : (
            tokenBookings.map((tb) => (
              <div
                key={tb._id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/properties/${tb.propertyId?._id}`}
                      className="font-display text-sm font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {tb.propertyId?.title}
                    </Link>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-700">
                      {tb.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Receipt #{tb.receiptNumber} • Token: {formatCurrency(tb.amountInr)} • Move-in: {tb.moveInDate}
                  </p>
                </div>
                {tb.status === 'paid' && (
                  <button
                    type="button"
                    onClick={() => setActiveReceipt(tb)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    View / Save PDF Receipt
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}
