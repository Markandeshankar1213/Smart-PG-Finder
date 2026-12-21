import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  Ban,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Filter,
  Flag,
  Inbox,
  Lock,
  MapPin,
  MessageSquare,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { api } from '../services/api.js';
import { useAuthStore } from '../store/useAuthStore.js';
import {
  CITIES,
  GENDER_CATEGORIES,
  LIFESTYLE_TAGS,
  formatCurrency,
} from '../constants/options.js';

const TAG_LABELS = Object.fromEntries(LIFESTYLE_TAGS.map((t) => [t.value, t.label]));

const DEFAULT_FILTERS = {
  search: '',
  city: '',
  genderPreference: 'Any',
  maxBudget: '',
  tag: '',
};

export default function RoommatesPage() {
  const { user } = useAuthStore();
  const isTenant = user?.role === 'tenant';

  const [activeTab, setActiveTab] = useState('browse');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);

  const [workspace, setWorkspace] = useState({
    myPost: null,
    incomingRequests: [],
    outgoingRequests: [],
  });
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  // Request composer state (per card)
  const [composingPostId, setComposingPostId] = useState(null);
  const [introMessage, setIntroMessage] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);
  const [respondingId, setRespondingId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // My Roommate Card form state
  const [form, setForm] = useState({
    city: user?.preferences?.preferredCity || '',
    locality: '',
    budgetMax: user?.preferences?.maxBudget || 15000,
    genderPreference: user?.preferences?.genderPreference || 'Any',
    moveInDate: 'Immediate',
    occupation: '',
    lifestyleTags: user?.preferences?.lifestyleTags || [],
    bio: '',
    preferredPropertyId: '',
    isActive: true,
  });
  const [savingPost, setSavingPost] = useState(false);

  const loadPosts = useCallback(async () => {
    try {
      setLoadingPosts(true);
      const params = {};
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.city) params.city = filters.city;
      if (filters.genderPreference && filters.genderPreference !== 'Any') {
        params.genderPreference = filters.genderPreference;
      }
      if (filters.maxBudget) params.maxBudget = filters.maxBudget;
      if (filters.tag) params.tag = filters.tag;
      const { data } = await api.get('/roommates', { params });
      setPosts(data.posts || []);
    } finally {
      setLoadingPosts(false);
    }
  }, [filters]);

  const loadWorkspace = useCallback(async () => {
    if (!isTenant) return;
    try {
      setLoadingWorkspace(true);
      const { data } = await api.get('/roommates/mine');
      setWorkspace({
        myPost: data.myPost || null,
        incomingRequests: data.incomingRequests || [],
        outgoingRequests: data.outgoingRequests || [],
      });
      if (data.myPost) {
        setForm({
          city: data.myPost.city || 'Bengaluru',
          locality: data.myPost.locality || '',
          budgetMax: data.myPost.budgetMax || 15000,
          genderPreference: data.myPost.genderPreference || 'Any',
          moveInDate: data.myPost.moveInDate || 'Flexible',
          occupation: data.myPost.occupation || '',
          lifestyleTags: data.myPost.lifestyleTags || [],
          bio: data.myPost.bio || '',
          preferredPropertyId: data.myPost.preferredPropertyId?._id || '',
          isActive: Boolean(data.myPost.isActive),
        });
      }
    } finally {
      setLoadingWorkspace(false);
    }
  }, [isTenant]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPosts();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadPosts]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleSendRequest = async (postId) => {
    try {
      setSendingRequest(true);
      setFeedback({ type: '', text: '' });
      const { data } = await api.post(`/roommates/${postId}/request`, {
        message: introMessage.trim(),
      });
      setComposingPostId(null);
      setIntroMessage('');
      setFeedback({ type: 'success', text: data.message || 'Roommate request sent!' });
      await Promise.all([loadPosts(), loadWorkspace()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Could not send roommate request.',
      });
    } finally {
      setSendingRequest(false);
    }
  };

  const handleRespond = async (requestId, status) => {
    try {
      setRespondingId(requestId);
      setFeedback({ type: '', text: '' });
      const { data } = await api.patch(`/roommates/requests/${requestId}`, { status });
      setFeedback({ type: 'success', text: data.message || 'Updated request.' });
      await Promise.all([loadPosts(), loadWorkspace()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Could not update request.',
      });
    } finally {
      setRespondingId(null);
    }
  };

  const handleCancelRequest = async (requestId) => {
    try {
      setRespondingId(requestId);
      await api.delete(`/roommates/requests/${requestId}`);
      setFeedback({ type: 'success', text: 'Pending request cancelled.' });
      await Promise.all([loadPosts(), loadWorkspace()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Could not cancel request.',
      });
    } finally {
      setRespondingId(null);
    }
  };

  const handleReportPost = async (post) => {
    const reason = prompt('Reason for reporting this roommate card:');
    if (!reason?.trim()) return;
    try {
      const { data } = await api.post('/trust/report', {
        targetType: 'roommate_post',
        targetId: post._id,
        reason: reason.trim(),
      });
      setFeedback({ type: 'success', text: data.message || 'Report submitted.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Could not submit report.',
      });
    }
  };

  const handleBlockRoommate = async (post) => {
    if (!post.userId?._id) return;
    if (!confirm(`Block ${post.userId.name}? They will be hidden from your matches and chats.`)) {
      return;
    }
    try {
      const { data } = await api.post(`/trust/block/${post.userId._id}`);
      setFeedback({ type: 'success', text: data.message || 'User blocked.' });
      await loadPosts();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Could not block user.',
      });
    }
  };

  const toggleFormTag = (tagVal) => {
    setForm((prev) => ({
      ...prev,
      lifestyleTags: prev.lifestyleTags.includes(tagVal)
        ? prev.lifestyleTags.filter((t) => t !== tagVal)
        : [...prev.lifestyleTags, tagVal],
    }));
  };

  const handleSaveMyPost = async (e) => {
    e.preventDefault();
    try {
      setSavingPost(true);
      setFeedback({ type: '', text: '' });
      const { data } = await api.put('/roommates/mine', {
        ...form,
        preferredPropertyId: form.preferredPropertyId || null,
      });
      setFeedback({ type: 'success', text: data.message || 'Roommate card published!' });
      await Promise.all([loadPosts(), loadWorkspace()]);
      setActiveTab('browse');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Could not save your roommate card.',
      });
    } finally {
      setSavingPost(false);
    }
  };

  const pendingIncomingCount = workspace.incomingRequests.filter(
    (r) => r.status === 'pending'
  ).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
            <Users className="h-3.5 w-3.5" />
            Verified Roommate Matchmaking
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Find Compatible Flatmates &amp; PG Roommates
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Match on budget, locality, and daily lifestyle — and unlock private E2EE chat only after both of you accept.
          </p>
        </div>

        {isTenant ? (
          <button
            type="button"
            onClick={() => setActiveTab('my-card')}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <UserPlus className="h-4 w-4" />
            <span>{workspace.myPost ? 'Edit My Card' : 'Post Roommate Card'}</span>
          </button>
        ) : !user ? (
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <UserPlus className="h-4 w-4" />
            <span>Sign In to Connect</span>
          </Link>
        ) : null}
      </div>

      {/* Tabs (for logged-in tenants) */}
      {isTenant && (
        <div className="mt-5 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 sm:inline-flex">
          <button
            type="button"
            onClick={() => setActiveTab('browse')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'browse'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Browse Roommates ({posts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('requests')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'requests'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Inbox className="h-3.5 w-3.5" />
            <span>Requests Inbox</span>
            {pendingIncomingCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  activeTab === 'requests'
                    ? 'bg-white text-indigo-700'
                    : 'bg-amber-500 text-white'
                }`}
              >
                {pendingIncomingCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('my-card')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'my-card'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {workspace.myPost ? 'My Roommate Card' : 'Create My Card'}
          </button>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback.text && (
        <div
          className={`mt-4 flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback({ type: '', text: '' })}
            aria-label="Dismiss message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Shared City Datalist for Browse & My Card */}
      <datalist id="roommate-city-suggestions">
        {Array.from(
          new Set([...CITIES, ...posts.map((p) => p.city).filter(Boolean)])
        ).map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      {/* TAB 1: BROWSE ROOMMATES */}
      {activeTab === 'browse' && (
        <div className="mt-5 space-y-5">
          {/* Filter Panel */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
                  placeholder="Search area, occupation, or bio..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <input
                  type="text"
                  list="roommate-city-suggestions"
                  value={filters.city}
                  onChange={(e) => setFilters((p) => ({ ...p, city: e.target.value }))}
                  placeholder="All Cities (type any city)..."
                  aria-label="Filter roommates by city"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-500 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>

              <select
                value={filters.genderPreference}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, genderPreference: e.target.value }))
                }
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700"
              >
                <option value="Any">Any Gender</option>
                {GENDER_CATEGORIES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>

              <select
                value={filters.maxBudget}
                onChange={(e) => setFilters((p) => ({ ...p, maxBudget: e.target.value }))}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700"
              >
                <option value="">Any Budget</option>
                <option value="8000">Up to ₹8,000/mo</option>
                <option value="12000">Up to ₹12,000/mo</option>
                <option value="18000">Up to ₹18,000/mo</option>
                <option value="25000">Up to ₹25,000/mo</option>
              </select>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <Filter className="h-3 w-3" /> Routine:
                </span>
                {LIFESTYLE_TAGS.map((t) => {
                  const active = filters.tag === t.value;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() =>
                        setFilters((p) => ({ ...p, tag: active ? '' : t.value }))
                      }
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                        active
                          ? 'border-amber-500 bg-amber-500 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {(filters.search ||
                filters.city ||
                filters.genderPreference !== 'Any' ||
                filters.maxBudget ||
                filters.tag) && (
                <button
                  type="button"
                  onClick={() => setFilters(DEFAULT_FILTERS)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Roommate Cards Grid */}
          {loadingPosts ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-60 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 font-display text-base font-bold text-slate-800">
                No matching roommate cards found
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Try broadening your city or budget filters, or post your own card so others can reach out.
              </p>
              {isTenant && (
                <button
                  type="button"
                  onClick={() => setActiveTab('my-card')}
                  className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Post My Roommate Card
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {posts.map((post) => {
                const name = post.userId?.name || 'SmartPG Tenant';
                const sharedSet = new Set(post.sharedTags || []);
                const isComposing = composingPostId === post._id;

                return (
                  <article
                    key={post._id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-200"
                  >
                    <div>
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-display text-base font-extrabold text-indigo-700">
                            {name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h2 className="font-display text-base font-bold text-slate-900">
                                {name}
                              </h2>
                              {post.userId?.kycVerified && (
                                <span
                                  title="KYC Verified"
                                  className="inline-flex items-center gap-0.5 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700"
                                >
                                  <BadgeCheck className="h-3 w-3" /> Verified
                                </span>
                              )}
                            </div>
                            {post.occupation && (
                              <p className="flex items-center gap-1 text-xs text-slate-500">
                                <Briefcase className="h-3 w-3" />
                                {post.occupation}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {post.matchScore !== null && !post.isOwnPost && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                              <Sparkles className="h-3 w-3" />
                              {post.matchScore}% Match
                            </span>
                          )}
                          {user && !post.isOwnPost && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleReportPost(post)}
                                title="Report card"
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-amber-600"
                              >
                                <Flag className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleBlockRoommate(post)}
                                title="Block user"
                                className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Key Specs */}
                      <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-600">
                        <span className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                          <span className="truncate">
                            {post.locality ? `${post.locality}, ${post.city}` : post.city}
                          </span>
                        </span>
                        <span className="flex items-center gap-1.5 font-semibold text-slate-800">
                          <Wallet className="h-3.5 w-3.5 text-emerald-600" />
                          Up to {formatCurrency(post.budgetMax)}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-slate-400" />
                          {post.genderPreference}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {post.moveInDate || 'Flexible'}
                        </span>
                      </div>

                      <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-slate-600">
                        {post.bio}
                      </p>

                      {post.lifestyleTags?.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {post.lifestyleTags.map((tag) => {
                            const isShared = sharedSet.has(tag);
                            return (
                              <span
                                key={tag}
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                  isShared
                                    ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-300'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {TAG_LABELS[tag] || tag}
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {post.preferredPropertyId && (
                        <Link
                          to={`/properties/${post.preferredPropertyId._id}`}
                          className="mt-3 flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-3 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                        >
                          <Building2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            Targeting: {post.preferredPropertyId.title}
                          </span>
                        </Link>
                      )}
                    </div>

                    {/* Connection CTA */}
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      {post.isOwnPost ? (
                        <button
                          type="button"
                          onClick={() => setActiveTab('my-card')}
                          className="w-full rounded-xl border border-indigo-200 bg-indigo-50 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          Your Roommate Card (Edit)
                        </button>
                      ) : !user ? (
                        <Link
                          to="/login"
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Sign In to Send Request
                        </Link>
                      ) : !isTenant ? (
                        <p className="rounded-xl bg-slate-100 py-2 text-center text-[11px] font-medium text-slate-500">
                          Tenant account required to connect
                        </p>
                      ) : post.connectionStatus === 'accepted' ? (
                        <Link
                          to={`/messages?c=${post.conversationId}`}
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          Connected — Open E2EE Chat
                        </Link>
                      ) : post.connectionStatus === 'sent_pending' ? (
                        <div className="flex items-center gap-2">
                          <span className="flex-1 rounded-xl bg-amber-50 py-2 text-center text-xs font-semibold text-amber-800">
                            Request Pending
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCancelRequest(post.requestId)}
                            disabled={respondingId === post.requestId}
                            className="rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : post.connectionStatus === 'received_pending' ? (
                        <button
                          type="button"
                          onClick={() => setActiveTab('requests')}
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                        >
                          <Inbox className="h-3.5 w-3.5" />
                          Sent You a Request (Respond)
                        </button>
                      ) : post.connectionStatus === 'declined' ? (
                        <p className="rounded-xl bg-slate-100 py-2 text-center text-xs font-medium text-slate-500">
                          Request Closed
                        </p>
                      ) : isComposing ? (
                        <div className="space-y-2">
                          <textarea
                            rows={2}
                            maxLength={300}
                            value={introMessage}
                            onChange={(e) => setIntroMessage(e.target.value)}
                            placeholder="Write a quick intro (work/college, move-in plan)..."
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleSendRequest(post._id)}
                              disabled={sendingRequest}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                              <Send className="h-3.5 w-3.5" />
                              {sendingRequest ? 'Sending...' : 'Confirm Request'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setComposingPostId(null);
                                setIntroMessage('');
                              }}
                              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setComposingPostId(post._id);
                            setIntroMessage('');
                          }}
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Send Roommate Request
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REQUESTS INBOX */}
      {activeTab === 'requests' && isTenant && (
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Incoming */}
          <div className="space-y-3">
            <h2 className="font-display text-base font-bold text-slate-900">
              Incoming Requests ({workspace.incomingRequests.length})
            </h2>
            {loadingWorkspace ? (
              <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ) : workspace.incomingRequests.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                No incoming requests yet. Publish your roommate card so tenants in your city can reach out.
              </div>
            ) : (
              workspace.incomingRequests.map((reqItem) => (
                <div
                  key={reqItem._id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-sm font-bold text-slate-900">
                        {reqItem.fromUserId?.name || 'Tenant'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {reqItem.fromUserId?.preferences?.preferredCity
                          ? `Looking in ${reqItem.fromUserId.preferences.preferredCity}`
                          : 'Interested in sharing a stay'}
                      </p>
                    </div>
                    {reqItem.matchScore !== null && (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        {reqItem.matchScore}% Match
                      </span>
                    )}
                  </div>

                  {reqItem.message && (
                    <p className="mt-2.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                      “{reqItem.message}”
                    </p>
                  )}

                  {reqItem.fromUserId?.preferences?.lifestyleTags?.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {reqItem.fromUserId.preferences.lifestyleTags.map((t) => (
                        <span
                          key={t}
                          className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                        >
                          {TAG_LABELS[t] || t}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    {reqItem.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRespond(reqItem._id, 'accepted')}
                          disabled={respondingId === reqItem._id}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Accept &amp; Unlock Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespond(reqItem._id, 'declined')}
                          disabled={respondingId === reqItem._id}
                          className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </>
                    ) : reqItem.status === 'accepted' ? (
                      <Link
                        to={`/messages?c=${reqItem.conversationId}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Open E2EE Chat
                      </Link>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                        Declined
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Outgoing */}
          <div className="space-y-3">
            <h2 className="font-display text-base font-bold text-slate-900">
              Sent Requests ({workspace.outgoingRequests.length})
            </h2>
            {loadingWorkspace ? (
              <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ) : workspace.outgoingRequests.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                You haven’t sent any roommate requests yet.
              </div>
            ) : (
              workspace.outgoingRequests.map((reqItem) => (
                <div
                  key={reqItem._id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-sm font-bold text-slate-900">
                        {reqItem.toUserId?.name || 'Roommate'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {reqItem.postId?.city} • Up to {formatCurrency(reqItem.postId?.budgetMax)}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        reqItem.status === 'accepted'
                          ? 'bg-emerald-50 text-emerald-700'
                          : reqItem.status === 'declined'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {reqItem.status}
                    </span>
                  </div>

                  {reqItem.message && (
                    <p className="mt-2 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600">
                      “{reqItem.message}”
                    </p>
                  )}

                  <div className="mt-3 flex items-center gap-2">
                    {reqItem.status === 'accepted' && (
                      <Link
                        to={`/messages?c=${reqItem.conversationId}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        Open E2EE Chat
                      </Link>
                    )}
                    {reqItem.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleCancelRequest(reqItem._id)}
                        disabled={respondingId === reqItem._id}
                        className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      >
                        Cancel Request
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: MY ROOMMATE CARD */}
      {activeTab === 'my-card' && isTenant && (
        <form
          onSubmit={handleSaveMyPost}
          className="mt-5 max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-indigo-600" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              My Roommate Card
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Share your city, budget, and lifestyle preferences cleanly without exposing your personal phone or email.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Preferred City *
              </label>
              <input
                type="text"
                required
                list="roommate-city-suggestions"
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                placeholder="e.g. Bilaspur, Bengaluru, Pune"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Preferred Area / Locality
              </label>
              <input
                type="text"
                value={form.locality}
                onChange={(e) => setForm((p) => ({ ...p, locality: e.target.value }))}
                placeholder="e.g., Koramangala / Hinjewadi"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Max Budget (₹/month) *
              </label>
              <input
                type="number"
                required
                min={2000}
                step={500}
                value={form.budgetMax}
                onChange={(e) =>
                  setForm((p) => ({ ...p, budgetMax: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Roommate Preference
              </label>
              <select
                value={form.genderPreference}
                onChange={(e) =>
                  setForm((p) => ({ ...p, genderPreference: e.target.value }))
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

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Move-In Timeline
              </label>
              <input
                type="text"
                maxLength={40}
                value={form.moveInDate}
                onChange={(e) => setForm((p) => ({ ...p, moveInDate: e.target.value }))}
                placeholder="e.g., Immediate / Next Month"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Occupation / Course
              </label>
              <input
                type="text"
                maxLength={60}
                value={form.occupation}
                onChange={(e) => setForm((p) => ({ ...p, occupation: e.target.value }))}
                placeholder="e.g., Software Developer / MBA Student"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-xs font-semibold text-slate-700">
              Lifestyle Tags
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {LIFESTYLE_TAGS.map((tag) => {
                const active = form.lifestyleTags.includes(tag.value);
                return (
                  <button
                    key={tag.value}
                    type="button"
                    onClick={() => toggleFormTag(tag.value)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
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

          <div className="mt-4">
            <label className="block text-xs font-semibold text-slate-700">
              Short Intro Bio *
            </label>
            <textarea
              required
              rows={3}
              maxLength={500}
              value={form.bio}
              onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
              placeholder="Describe your daily schedule, cleanliness habits, and what kind of PG or shared flat you want to split..."
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>

          <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            List my card publicly in Roommates discovery
          </label>

          <div className="mt-5 flex items-center gap-3">
            <button
              type="submit"
              disabled={savingPost}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{savingPost ? 'Saving...' : 'Publish Roommate Card'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
