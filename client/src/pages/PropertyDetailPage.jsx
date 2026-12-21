import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  BedDouble,
  Bell,
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Flag,
  Heart,
  Lock,
  MapPin,
  MessageSquare,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  User,
} from 'lucide-react';
import { api } from '../services/api.js';
import { useAuthStore } from '../store/useAuthStore.js';
import { formatCurrency, handleImageError, resolveImageUrl } from '../constants/options.js';
import NearbyEssentials from '../components/NearbyEssentials.jsx';
import ReceiptModal from '../components/ReceiptModal.jsx';

export default function PropertyDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, toggleWishlist } = useAuthStore();

  const visitSchedulerRef = useRef(null);
  const [property, setProperty] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [canReview, setCanReview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeImg, setActiveImg] = useState(0);
  const [copiedShare, setCopiedShare] = useState(false);
  const [bedAlertSubscribed, setBedAlertSubscribed] = useState(false);
  const [togglingAlert, setTogglingAlert] = useState(false);
  const [bedAlertFeedback, setBedAlertFeedback] = useState('');
  const [tokenMoveInDate, setTokenMoveInDate] = useState(
    () => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [reservingToken, setReservingToken] = useState(false);
  const [sandboxOrder, setSandboxOrder] = useState(null);
  const [tokenError, setTokenError] = useState('');
  const [paidReceipt, setPaidReceipt] = useState(null);
  const [receiptModalData, setReceiptModalData] = useState(null);

  // Visit scheduler state
  const todayStr = new Date().toISOString().slice(0, 10);
  const [visitDate, setVisitDate] = useState(todayStr);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [visitNotes, setVisitNotes] = useState('');
  const [bookingStatus, setBookingStatus] = useState({ type: '', msg: '' });
  const [submittingBooking, setSubmittingBooking] = useState(false);

  // Review form state
  const [reviewForm, setReviewForm] = useState({
    rating: 5,
    cleanlinessScore: 5,
    foodScore: 5,
    comment: '',
  });
  const [reviewMsg, setReviewMsg] = useState('');

  // Flag listing
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');

  const loadDetail = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get(`/properties/${id}`);
      setProperty(data.property);
      setReviews(data.reviews || []);
      setCanReview(Boolean(data.canReview));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadSlots = useCallback(async () => {
    try {
      const { data } = await api.get(`/visits/slots/${id}`, {
        params: { date: visitDate },
      });
      setSlots(data.slots || []);
      setSelectedSlot('');
    } catch {
      setSlots([]);
    }
  }, [id, visitDate]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (!user || user.role !== 'tenant' || !property?._id) {
      setBedAlertSubscribed(false);
      return;
    }
    let cancelled = false;
    api
      .get('/alerts')
      .then(({ data }) => {
        if (cancelled) return;
        const active = (data.alerts || []).some(
          (a) =>
            a.type === 'property' &&
            (a.propertyId?._id || a.propertyId) === property._id
        );
        setBedAlertSubscribed(active);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, property?._id]);

  const handleToggleBedAlert = async () => {
    if (!property?._id) return;
    try {
      setTogglingAlert(true);
      setBedAlertFeedback('');
      const { data } = await api.post(`/alerts/property/${property._id}`);
      setBedAlertSubscribed(Boolean(data.subscribed));
      setBedAlertFeedback(data.message || '');
    } catch (err) {
      setBedAlertFeedback(
        err.response?.data?.message || 'Could not update bed alert.'
      );
    } finally {
      setTogglingAlert(false);
    }
  };

  const loadRazorpayScript = () =>
    new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handleVerifyPaymentOrder = async (payload) => {
    const { data } = await api.post('/payments/token/verify', payload);
    setPaidReceipt(data.booking);
    setSandboxOrder(null);
    if (data.booking?.bedLocked) {
      setProperty((prev) =>
        prev ? { ...prev, availableBeds: Math.max(0, prev.availableBeds - 1) } : prev
      );
    }
  };

  const handleStartTokenBooking = async () => {
    if (!property?._id) return;
    try {
      setReservingToken(true);
      setTokenError('');
      const { data } = await api.post('/payments/token/order', {
        propertyId: property._id,
        moveInDate: tokenMoveInDate,
      });

      if (data.order?.mode === 'razorpay' && data.order?.keyId) {
        const loaded = await loadRazorpayScript();
        if (!loaded) {
          setTokenError('Unable to load Razorpay Checkout script. Please retry.');
          return;
        }
        const rzp = new window.Razorpay({
          key: data.order.keyId,
          amount: data.order.amountPaise,
          currency: 'INR',
          name: 'SmartPG Finder',
          description: `Bed Reservation Token — ${property.title}`,
          order_id: data.order.id,
          prefill: { name: user?.name || '', email: user?.email || '' },
          handler: async (response) => {
            try {
              await handleVerifyPaymentOrder({
                orderId: data.order.id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              });
            } catch (err) {
              setTokenError(
                err.response?.data?.message || 'Payment signature verification failed.'
              );
            }
          },
          theme: { color: '#4f46e5' },
        });
        rzp.open();
      } else {
        setSandboxOrder(data.order);
      }
    } catch (err) {
      setTokenError(
        err.response?.data?.message || 'Could not initiate bed reservation.'
      );
    } finally {
      setReservingToken(false);
    }
  };

  useEffect(() => {
    if (visitDate) loadSlots();
  }, [visitDate, loadSlots]);

  const handleBookVisit = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    if (!selectedSlot) {
      setBookingStatus({ type: 'error', msg: 'Please choose an available 30-minute slot.' });
      return;
    }
    try {
      setSubmittingBooking(true);
      setBookingStatus({ type: '', msg: '' });
      await api.post('/visits', {
        propertyId: id,
        visitDate,
        timeSlot: selectedSlot,
        notes: visitNotes,
      });
      setBookingStatus({
        type: 'success',
        msg: `Visit request sent for ${visitDate} (${selectedSlot}). Check My Visits for updates.`,
      });
      setVisitNotes('');
      await loadSlots();
    } catch (err) {
      setBookingStatus({
        type: 'error',
        msg: err.response?.data?.message || 'Unable to book this slot.',
      });
      await loadSlots();
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    try {
      await api.post('/reviews', {
        propertyId: id,
        ...reviewForm,
      });
      setReviewMsg('Thank you! Your verified post-visit review has been published.');
      await loadDetail();
    } catch (err) {
      setReviewMsg(err.response?.data?.message || 'Could not submit review.');
    }
  };

  const handleFlagSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/properties/${id}/flag`, { reason: flagReason });
      setFlagOpen(false);
      setFlagReason('');
      alert('Listing reported to admin moderation queue.');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to flag listing.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h2 className="font-display text-xl font-bold text-slate-900">Property not found</h2>
        <Link to="/discover" className="mt-4 inline-block text-sm font-semibold text-indigo-600">
          Back to Browse Stays
        </Link>
      </div>
    );
  }

  const handleMessageOwner = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    const { data } = await api.post('/chat/conversations', {
      propertyId: property._id,
    });
    navigate(`/messages?c=${data.conversation._id}`);
  };

  const scrollToVisitScheduler = () => {
    visitSchedulerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleShareProperty = async () => {
    const shareUrl = window.location.href;
    const shareTitle = property.title;
    const shareText = `${property.title} — ${formatCurrency(property.rentMonthly)}/mo in ${property.locality || property.city}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 2000);
      }
    } catch {
      // user cancelled share sheet
    }
  };

  const savedIds = new Set(
    (user?.savedProperties || []).map((p) => (typeof p === 'string' ? p : p._id))
  );
  const isSaved = savedIds.has(property._id);
  const [lng, lat] = property.location.coordinates;
  const canTenantAct = user?.role !== 'owner' && user?.role !== 'admin';

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6 sm:py-6 lg:pb-6">
      <div className="mb-4 flex items-center justify-between">
        <Link
          to="/discover"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Browse Stays
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShareProperty}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {copiedShare ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-700">Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </>
            )}
          </button>
          {user && (
            <button
              type="button"
              onClick={() => toggleWishlist(property._id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Heart className={`h-4 w-4 ${isSaved ? 'fill-rose-500 text-rose-500' : ''}`} />
              {isSaved ? 'Saved' : 'Save'}
            </button>
          )}
          {user && (
            <button
              type="button"
              onClick={() => setFlagOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-rose-200 hover:text-rose-600"
            >
              <Flag className="h-3.5 w-3.5" /> Report
            </button>
          )}
        </div>
      </div>

      {flagOpen && (
        <form
          onSubmit={handleFlagSubmit}
          className="mb-5 flex flex-col gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center"
        >
          <input
            type="text"
            required
            value={flagReason}
            onChange={(e) => setFlagReason(e.target.value)}
            placeholder="Describe misleading info, fake photos, or availability mismatch..."
            className="flex-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Submit Flag
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Main Content */}
        <div className="space-y-6 lg:col-span-8">
          {/* Gallery */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="relative h-72 w-full bg-slate-100 sm:h-96">
              <img
                src={resolveImageUrl(property.images?.[activeImg]?.url)}
                alt={property.title}
                onError={handleImageError}
                className="h-full w-full object-cover"
              />
              <div className="absolute left-4 top-4 flex gap-2">
                {property.isVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-emerald-700 shadow">
                    <BadgeCheck className="h-4 w-4" /> Admin Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 shadow">
                    <ShieldAlert className="h-4 w-4" /> Pending Verification
                  </span>
                )}
              </div>
            </div>
            {property.images?.length > 1 && (
              <div className="flex gap-2 overflow-x-auto p-3">
                {property.images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImg(idx)}
                    className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 ${
                      activeImg === idx ? 'border-indigo-600' : 'border-transparent opacity-70'
                    }`}
                  >
                    <img
                      src={resolveImageUrl(img.url)}
                      alt=""
                      onError={handleImageError}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Overview */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                {property.type}
              </span>
              <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                {property.genderAllowed}
              </span>
              {property.compatibilityScore !== null &&
                property.compatibilityScore !== undefined && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    {property.compatibilityScore}% Roommate Match
                  </span>
                )}
              {property.averageRating > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                  <Star className="h-3.5 w-3.5 fill-emerald-500 text-emerald-500" />
                  {property.averageRating} ({property.reviewCount} reviews)
                </span>
              )}
            </div>

            <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900">
              {property.title}
            </h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="h-4 w-4 shrink-0 text-indigo-600" />
              <span>
                {[
                  property.address,
                  property.locality,
                  property.city,
                  property.district && property.district !== property.city
                    ? `${property.district} Dist.`
                    : '',
                  property.state,
                  property.pincode ? `- ${property.pincode}` : '',
                ]
                  .filter(Boolean)
                  .join(', ')}
                {property.landmark ? ` (Near ${property.landmark})` : ''}
              </span>
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 sm:grid-cols-3 sm:p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Monthly Rent</p>
                <p className="font-display text-base font-extrabold text-slate-900 sm:text-lg">
                  {formatCurrency(property.rentMonthly)}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Security Deposit</p>
                <p className="font-display text-base font-extrabold text-slate-900 sm:text-lg">
                  {formatCurrency(property.deposit)}
                </p>
              </div>
              <div className="col-span-2 border-t border-slate-200/70 pt-2 sm:col-span-1 sm:border-t-0 sm:pt-0">
                <p className="text-xs font-medium text-slate-500">Bed Availability</p>
                <p className="flex items-center gap-1 font-display text-base font-extrabold text-emerald-700 sm:text-lg">
                  <BedDouble className="h-4 w-4" />
                  {property.availableBeds}/{property.totalBeds}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <h2 className="font-display text-base font-bold text-slate-900">About Property</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {property.description}
              </p>
            </div>

            {property.amenities?.length > 0 && (
              <div className="mt-5">
                <h3 className="font-display text-sm font-bold text-slate-900">Amenities</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {property.amenities.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {property.roommatePreferences?.length > 0 && (
              <div className="mt-5">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Roommate Lifestyle Vibe
                </h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {property.roommatePreferences.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {property.houseRules?.length > 0 && (
              <div className="mt-5">
                <h3 className="font-display text-sm font-bold text-slate-900">House Rules</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
                  {property.houseRules.map((rule, idx) => (
                    <li key={idx}>{rule}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Location Map & Nearby Essentials */}
          <NearbyEssentials
            propertyId={property._id}
            lat={lat}
            lng={lng}
            propertyTitle={property.title}
          />

          {/* Post-Visit Verified Reviews */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-slate-900">
              Verified Post-Visit Reviews ({reviews.length})
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Only tenants whose visit is marked completed by the owner can submit ratings.
            </p>

            {canReview && (
              <form
                onSubmit={handleSubmitReview}
                className="mt-4 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4"
              >
                <p className="text-sm font-bold text-indigo-900">
                  You completed a visit here! Share your verified review:
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="text-xs font-semibold text-slate-700">
                    Overall Rating (1-5)
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={reviewForm.rating}
                      onChange={(e) =>
                        setReviewForm((p) => ({ ...p, rating: Number(e.target.value) }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Cleanliness Score (1-5)
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={reviewForm.cleanlinessScore}
                      onChange={(e) =>
                        setReviewForm((p) => ({
                          ...p,
                          cleanlinessScore: Number(e.target.value),
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Food / Kitchen Score (1-5)
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={reviewForm.foodScore}
                      onChange={(e) =>
                        setReviewForm((p) => ({ ...p, foodScore: Number(e.target.value) }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </label>
                </div>
                <textarea
                  required
                  rows={3}
                  value={reviewForm.comment}
                  onChange={(e) =>
                    setReviewForm((p) => ({ ...p, comment: e.target.value }))
                  }
                  placeholder="How were the rooms, hygiene, and neighborhood?"
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Publish Verified Review
                </button>
              </form>
            )}

            {reviewMsg && (
              <p className="mt-3 text-xs font-semibold text-indigo-700">{reviewMsg}</p>
            )}

            <div className="mt-4 space-y-3">
              {reviews.length === 0 ? (
                <p className="text-sm text-slate-500">No verified reviews yet.</p>
              ) : (
                reviews.map((rev) => (
                  <div
                    key={rev._id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">
                        {rev.tenantId?.name || 'Verified Visitor'}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        {rev.rating}/5
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Cleanliness: {rev.cleanlinessScore}/5 • Food/Kitchen: {rev.foodScore}/5
                    </p>
                    <p className="mt-2 text-sm text-slate-700">{rev.comment}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Conflict-Free Visit Scheduler + Owner Card */}
        <div ref={visitSchedulerRef} className="space-y-5 scroll-mt-20 lg:col-span-4">
          <div className="sticky top-20 space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-indigo-600" />
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Schedule Property Visit
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Conflict-free 30-minute slots. Booked slots are automatically locked.
              </p>

              <form onSubmit={handleBookVisit} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Select Visit Date
                  </label>
                  <input
                    type="date"
                    min={todayStr}
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Clock className="h-3.5 w-3.5" /> Available 30-Min Slots
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {slots.map((item) => (
                      <button
                        key={item.slot}
                        type="button"
                        disabled={!item.available}
                        onClick={() => setSelectedSlot(item.slot)}
                        className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                          !item.available
                            ? 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400 line-through'
                            : selectedSlot === item.slot
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-400'
                        }`}
                      >
                        {item.slot}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Note for Owner (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={visitNotes}
                    onChange={(e) => setVisitNotes(e.target.value)}
                    placeholder="e.g. Moving in next month, checking single sharing..."
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>

                {bookingStatus.msg && (
                  <div
                    className={`rounded-xl p-3 text-xs font-medium ${
                      bookingStatus.type === 'success'
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {bookingStatus.msg}
                  </div>
                )}

                {user?.role === 'owner' || user?.role === 'admin' ? (
                  <p className="rounded-xl bg-slate-100 p-3 text-center text-xs font-medium text-slate-600">
                    Sign in as a Tenant account to book a property visit.
                  </p>
                ) : (
                  <button
                    type="submit"
                    disabled={submittingBooking || !property.isVerified}
                    className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {submittingBooking
                      ? 'Reserving Slot...'
                      : user
                      ? 'Confirm Visit Request'
                      : 'Sign In to Book Visit'}
                  </button>
                )}
              </form>

              {property.availableBeds === 0 &&
                property.isVerified &&
                user?.role !== 'owner' &&
                user?.role !== 'admin' && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                    <div className="flex items-start gap-2.5">
                      <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-amber-900">
                          All beds are currently occupied
                        </p>
                        <p className="mt-0.5 text-[11px] text-amber-800/90">
                          Get an instant email alert as soon as the owner opens a bed here.
                        </p>
                        {user ? (
                          <button
                            type="button"
                            onClick={handleToggleBedAlert}
                            disabled={togglingAlert}
                            className={`mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                              bedAlertSubscribed
                                ? 'border border-emerald-300 bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'bg-amber-600 text-white hover:bg-amber-700'
                            }`}
                          >
                            {bedAlertSubscribed ? (
                              <>
                                <BellRing className="h-3.5 w-3.5" />
                                <span>
                                  {togglingAlert ? 'Updating...' : 'Alert Active (Click to Turn Off)'}
                                </span>
                              </>
                            ) : (
                              <>
                                <Bell className="h-3.5 w-3.5" />
                                <span>
                                  {togglingAlert ? 'Saving...' : 'Notify Me When a Bed Opens'}
                                </span>
                              </>
                            )}
                          </button>
                        ) : (
                          <Link
                            to="/login"
                            className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
                          >
                            <Bell className="h-3.5 w-3.5" />
                            <span>Sign In for Bed Alerts</span>
                          </Link>
                        )}
                        {bedAlertFeedback && (
                          <p className="mt-2 text-[11px] font-medium text-amber-900">
                            {bedAlertFeedback}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
            </div>

            {/* Token Bed Reservation Checkout Card */}
            {property.isVerified && canTenantAct && (property.availableBeds > 0 || paidReceipt) && (
              <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-emerald-600" />
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Instant Bed Reservation (Token Deposit)
                  </h3>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Lock 1 bed immediately with a refundable token deposit and get an official PDF receipt.
                </p>

                {paidReceipt ? (
                  <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                    <p className="font-bold">
                      Bed Locked! Receipt #{paidReceipt.receiptNumber}
                    </p>
                    <p className="mt-0.5">
                      Token paid: {formatCurrency(paidReceipt.amountInr)} • Move-in: {paidReceipt.moveInDate}
                    </p>
                    <button
                      type="button"
                      onClick={() => setReceiptModalData(paidReceipt)}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      View / Save PDF Receipt
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Expected Move-In Date
                      </label>
                      <input
                        type="date"
                        min={new Date().toISOString().slice(0, 10)}
                        value={tokenMoveInDate}
                        onChange={(e) => setTokenMoveInDate(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      />
                    </div>
                    {tokenError && (
                      <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700">
                        {tokenError}
                      </p>
                    )}
                    {user ? (
                      <button
                        type="button"
                        onClick={handleStartTokenBooking}
                        disabled={reservingToken}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CreditCard className="h-4 w-4" />
                        {reservingToken
                          ? 'Preparing Order...'
                          : `Reserve Bed — Pay ${formatCurrency(
                              Math.min(5000, Math.max(1000, Math.round((property.rentMonthly || 4000) * 0.25)))
                            )} Token`}
                      </button>
                    ) : (
                      <Link
                        to="/login"
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CreditCard className="h-4 w-4" />
                        Sign In to Reserve Bed
                      </Link>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Owner Card — Encrypted Chat without Exposing Phone Number */}
            {property.ownerId && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Property Owner
                </p>
                <div className="mt-3 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold text-slate-900">
                        {property.ownerId.name}
                      </p>
                      {property.ownerId.kyc?.status === 'verified' && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          <ShieldCheck className="h-3 w-3" /> KYC Verified
                        </span>
                      )}
                    </div>
                    <p className="flex items-center gap-1 text-xs text-emerald-700">
                      <Lock className="h-3 w-3" />
                      Phone number kept private
                    </p>
                  </div>
                </div>

                {canTenantAct && (
                  <button
                    type="button"
                    onClick={handleMessageOwner}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 py-2.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                  >
                    <MessageSquare className="h-4 w-4" />
                    {user ? 'Message Owner' : 'Sign In to Message Owner'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Action Bar */}
      {canTenantAct && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-base font-extrabold text-slate-900">
                {formatCurrency(property.rentMonthly)}
                <span className="text-xs font-medium text-slate-500">/mo</span>
              </p>
              <p className="text-[11px] font-medium text-emerald-700">
                {property.availableBeds > 0
                  ? `${property.availableBeds} bed${property.availableBeds > 1 ? 's' : ''} left`
                  : 'Currently full'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {property.ownerId && (
                <button
                  type="button"
                  onClick={handleMessageOwner}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-semibold text-indigo-700"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span>Chat</span>
                </button>
              )}
              <button
                type="button"
                onClick={scrollToVisitScheduler}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm"
              >
                <Calendar className="h-4 w-4" />
                <span>Book Visit</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sandbox Checkout Modal (when RAZORPAY_KEY_ID is not yet configured) */}
      {sandboxOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
              Razorpay Sandbox Mode
            </span>
            <h3 className="mt-2 font-display text-lg font-extrabold text-slate-900">
              Complete Token Deposit
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Reserving 1 bed at <strong>{sandboxOrder.propertyTitle}</strong> for move-in on{' '}
              <strong>{tokenMoveInDate}</strong>.
            </p>
            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-center">
              <p className="text-xs font-semibold text-slate-500">Payable Token Amount</p>
              <p className="font-display text-3xl font-extrabold text-slate-900">
                {formatCurrency(sandboxOrder.amountInr)}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Order ID: {sandboxOrder.id}
              </p>
            </div>
            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSandboxOrder(null)}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleVerifyPaymentOrder({ orderId: sandboxOrder.id })}
                className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Simulate Payment Success
              </button>
            </div>
          </div>
        </div>
      )}

      <ReceiptModal receipt={receiptModalData} onClose={() => setReceiptModalData(null)} />
    </div>
  );
}
