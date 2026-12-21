import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  Calendar,
  Check,
  Clock,
  CreditCard,
  FileText,
  Lock,
  MessageSquare,
  Minus,
  Pencil,
  Plus,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import { api } from '../services/api.js';
import { useAuthStore } from '../store/useAuthStore.js';
import { formatCurrency, handleImageError, resolveImageUrl } from '../constants/options.js';
import EmailVerificationBanner from '../components/EmailVerificationBanner.jsx';
import VisitCalendarButtons from '../components/VisitCalendarButtons.jsx';
import ReceiptModal from '../components/ReceiptModal.jsx';
import KycCard from '../components/KycCard.jsx';

const VISIT_SLOTS = [
  '09:00 - 09:30',
  '09:30 - 10:00',
  '10:00 - 10:30',
  '10:30 - 11:00',
  '11:00 - 11:30',
  '11:30 - 12:00',
  '14:00 - 14:30',
  '14:30 - 15:00',
  '15:00 - 15:30',
  '15:30 - 16:00',
  '16:00 - 16:30',
  '16:30 - 17:00',
  '17:00 - 17:30',
  '17:30 - 18:00',
];

export default function OwnerDashboard() {
  const navigate = useNavigate();
  const { user, updatePreferences } = useAuthStore();
  const [properties, setProperties] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [tokenBookings, setTokenBookings] = useState([]);
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rescheduleId, setRescheduleId] = useState(null);
  const [rescheduleData, setRescheduleData] = useState({
    visitDate: '',
    timeSlot: VISIT_SLOTS[0],
    ownerMessage: '',
  });
  const [actionError, setActionError] = useState('');

  // Owner profile edit state
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        phone: user.phone || '',
      });
    }
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      setProfileMsg('');
      await updatePreferences(profileForm);
      setProfileMsg('Profile information updated successfully.');
      setEditingProfile(false);
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [propRes, visitRes, payRes] = await Promise.all([
        api.get('/properties/owner/mine'),
        api.get('/visits/mine'),
        api.get('/payments/mine'),
      ]);
      setProperties(propRes.data.properties || []);
      setBookings(visitRes.data.bookings || []);
      setTokenBookings(payRes.data.bookings || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAdjustBeds = async (prop, delta) => {
    const nextBeds = Math.min(prop.totalBeds, Math.max(0, prop.availableBeds + delta));
    if (nextBeds === prop.availableBeds) return;
    const { data } = await api.patch(`/properties/${prop._id}/beds`, {
      availableBeds: nextBeds,
    });
    setProperties((prev) =>
      prev.map((p) => (p._id === prop._id ? data.property : p))
    );
  };

  const handleDeleteProperty = async (id) => {
    if (!confirm('Remove this property listing?')) return;
    await api.delete(`/properties/${id}`);
    setProperties((prev) => prev.filter((p) => p._id !== id));
  };

  const handleBookingUpdate = async (bookingId, payload) => {
    try {
      setActionError('');
      await api.patch(`/visits/${bookingId}`, payload);
      setRescheduleId(null);
      await loadAll();
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to update visit.');
    }
  };

  const totalBedsAvailable = properties.reduce((acc, p) => acc + p.availableBeds, 0);
  const pendingVisits = bookings.filter((b) => b.status === 'pending').length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Property Owner Console
          </h1>
          <p className="text-sm text-slate-500">
            Update vacant beds in real time and manage incoming tenant visit requests
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingProfile((v) => !v);
              setProfileMsg('');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <UserCog className="h-4 w-4 text-indigo-600" />
            {editingProfile ? 'Close Profile' : 'Edit Profile'}
          </button>
          <Link
            to="/owner/new"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <PlusCircle className="h-4 w-4" /> Add New Property
          </Link>
        </div>
      </div>

      {profileMsg && (
        <div className="mb-4 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
          {profileMsg}
        </div>
      )}

      <EmailVerificationBanner />

      {editingProfile && (
        <form
          onSubmit={handleSaveProfile}
          className="mb-6 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm"
        >
          <h2 className="font-display text-base font-bold text-slate-900">
            Update Owner Information
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Update your display name and contact phone number shown on your property listings.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Full Name
              </label>
              <input
                type="text"
                required
                value={profileForm.name}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, name: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Contact Phone
              </label>
              <input
                type="tel"
                value={profileForm.phone}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, phone: e.target.value }))
                }
                placeholder="+91 98765 43210"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {savingProfile ? 'Saving...' : 'Save Info'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* KPI Strip */}
      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">My Listings</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">
            {properties.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Admin Verified</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-emerald-600">
            {properties.filter((p) => p.isVerified).length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Vacant Beds</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-indigo-600">
            {totalBedsAvailable}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Pending Visits</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-amber-600">
            {pendingVisits}
          </p>
        </div>
      </div>

      {actionError && (
        <div className="mb-4 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700">
          {actionError}
        </div>
      )}

      {/* Properties Inventory */}
      <section className="mb-8">
        <h2 className="mb-3 font-display text-lg font-bold text-slate-900">
          My Properties & Real-Time Bed Availability
        </h2>

        {loading ? (
          <div className="h-32 animate-pulse rounded-2xl bg-slate-200" />
        ) : properties.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm text-slate-600">You haven’t listed any properties yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {properties.map((prop) => (
              <div
                key={prop._id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:gap-4">
                  <img
                    src={resolveImageUrl(prop.images?.[0]?.url)}
                    alt={prop.title}
                    onError={handleImageError}
                    className="h-40 w-full shrink-0 rounded-xl object-cover sm:h-24 sm:w-28"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {prop.isVerified ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          <BadgeCheck className="h-3 w-3" /> Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                          <ShieldAlert className="h-3 w-3" /> Pending Approval
                        </span>
                      )}
                      {prop.isFlagged && (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                          Flagged
                        </span>
                      )}
                    </div>
                    <Link
                      to={`/properties/${prop._id}`}
                      className="mt-1 block font-display text-base font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {prop.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {prop.locality}, {prop.city} • {formatCurrency(prop.rentMonthly)}/mo
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-600">Vacant Beds:</span>
                    <div className="inline-flex items-center rounded-lg border border-slate-200">
                      <button
                        type="button"
                        onClick={() => handleAdjustBeds(prop, -1)}
                        className="p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-3 text-xs font-bold text-slate-900">
                        {prop.availableBeds} / {prop.totalBeds}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAdjustBeds(prop, 1)}
                        className="p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Link
                      to={`/owner/edit/${prop._id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteProperty(prop._id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Visit Requests Management */}
      <section>
        <h2 className="mb-3 font-display text-lg font-bold text-slate-900">
          Incoming Tenant Visit Requests
        </h2>

        {bookings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm text-slate-500">No visit inquiries received yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {bookings.map((b) => (
              <div
                key={b._id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                        {b.status}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">
                        <Calendar className="h-3.5 w-3.5" /> {b.visitDate}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">
                        <Clock className="h-3.5 w-3.5" /> {b.timeSlot}
                      </span>
                    </div>

                    <p className="mt-1.5 flex items-center gap-1.5 font-display text-base font-bold text-slate-900">
                      <span>{b.tenantId?.name}</span>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <Lock className="h-2.5 w-2.5" /> Phone Private
                      </span>
                    </p>
                    <p className="text-xs font-medium text-slate-600">
                      Property: {b.propertyId?.title}
                    </p>
                    {b.notes && (
                      <p className="mt-1 text-xs text-slate-500">Tenant note: “{b.notes}”</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <VisitCalendarButtons booking={b} viewerRole="owner" />
                    <button
                      type="button"
                      onClick={async () => {
                        const { data } = await api.post('/chat/conversations', {
                          propertyId: b.propertyId?._id,
                          tenantId: b.tenantId?._id,
                        });
                        navigate(`/messages?c=${data.conversation._id}`);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Chat
                    </button>
                    {b.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() =>
                          handleBookingUpdate(b._id, {
                            status: 'confirmed',
                            ownerMessage: 'Visit confirmed! Looking forward to hosting you.',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Check className="h-3.5 w-3.5" /> Approve
                      </button>
                    )}

                    {['pending', 'confirmed'].includes(b.status) && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setRescheduleId(b._id);
                            setRescheduleData({
                              visitDate: b.visitDate,
                              timeSlot: b.timeSlot,
                              ownerMessage: 'Rescheduled to an available slot.',
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Reschedule
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleBookingUpdate(b._id, {
                              status: 'completed',
                              ownerMessage: 'Visit completed.',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                        >
                          Mark Completed
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleBookingUpdate(b._id, {
                              status: 'cancelled',
                              ownerMessage: 'Slot unavailable.',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <X className="h-3.5 w-3.5" /> Decline
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {rescheduleId === b._id && (
                  <div className="mt-4 grid grid-cols-1 gap-2 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 sm:grid-cols-4">
                    <input
                      type="date"
                      value={rescheduleData.visitDate}
                      onChange={(e) =>
                        setRescheduleData((p) => ({ ...p, visitDate: e.target.value }))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={rescheduleData.timeSlot}
                      onChange={(e) =>
                        setRescheduleData((p) => ({ ...p, timeSlot: e.target.value }))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      {VISIT_SLOTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={rescheduleData.ownerMessage}
                      onChange={(e) =>
                        setRescheduleData((p) => ({
                          ...p,
                          ownerMessage: e.target.value,
                        }))
                      }
                      placeholder="Optional note..."
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleBookingUpdate(b._id, {
                          ...rescheduleData,
                          status: 'confirmed',
                        })
                      }
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Save Reschedule
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {tokenBookings.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-slate-900">
            <CreditCard className="h-5 w-5 text-emerald-600" />
            Paid Bed Token Reservations ({tokenBookings.length})
          </h2>
          <div className="space-y-3">
            {tokenBookings.map((tb) => (
              <div
                key={tb._id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <p className="font-display text-sm font-bold text-slate-900">
                    {tb.propertyId?.title} — {tb.tenantId?.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Receipt #{tb.receiptNumber} • {formatCurrency(tb.amountInr)} paid • Move-in: {tb.moveInDate}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveReceipt(tb)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <FileText className="h-3.5 w-3.5" />
                  View Receipt
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />

      <section className="mt-8">
        <KycCard title="Owner Identity & Host KYC Verification" />
      </section>
    </div>
  );
}
