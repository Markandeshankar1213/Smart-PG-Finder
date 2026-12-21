import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  Building2,
  Calendar,
  Flag,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api.js';
import { formatCurrency, handleImageError, resolveImageUrl } from '../constants/options.js';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [filter, setFilter] = useState('pending');
  const [properties, setProperties] = useState([]);
  const [users, setUsers] = useState([]);
  const [kycUsers, setKycUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [tab, setTab] = useState('queue');
  const [notesMap, setNotesMap] = useState({});

  const loadStatsAndQueue = useCallback(async () => {
    const [statsRes, propsRes] = await Promise.all([
      api.get('/admin/stats'),
      api.get('/admin/properties', { params: { filter } }),
    ]);
    setStats(statsRes.data.stats);
    setProperties(propsRes.data.properties || []);
  }, [filter]);

  const loadUsers = useCallback(async () => {
    const { data } = await api.get('/admin/users');
    setUsers(data.users || []);
  }, []);

  const loadTrustQueues = useCallback(async () => {
    const [kycRes, reportsRes] = await Promise.all([
      api.get('/admin/kyc', { params: { status: 'all' } }),
      api.get('/admin/reports'),
    ]);
    setKycUsers(kycRes.data.users || []);
    setReports(reportsRes.data.reports || []);
  }, []);

  useEffect(() => {
    loadStatsAndQueue();
  }, [loadStatsAndQueue]);

  useEffect(() => {
    if (tab === 'users') loadUsers();
    if (tab === 'kyc' || tab === 'reports') loadTrustQueues();
  }, [tab, loadUsers, loadTrustQueues]);

  const handleKycDecision = async (userId, status) => {
    await api.patch(`/admin/users/${userId}/kyc`, { status });
    await loadTrustQueues();
  };

  const handleReportDecision = async (reportId, status) => {
    await api.patch(`/admin/reports/${reportId}`, { status });
    await loadTrustQueues();
  };

  const handleVerifyAction = async (propertyId, payload) => {
    await api.patch(`/admin/properties/${propertyId}/verify`, {
      ...payload,
      verificationNotes: notesMap[propertyId] || payload.verificationNotes || '',
    });
    await loadStatsAndQueue();
  };

  const handleToggleUser = async (userId) => {
    await api.patch(`/admin/users/${userId}/toggle-active`);
    await loadUsers();
  };

  const handleDeleteUser = async (userObj) => {
    if (
      !confirm(
        `Permanently delete user "${userObj.name}" and all their listings/bookings?`
      )
    ) {
      return;
    }
    await api.delete(`/admin/users/${userObj._id}`);
    await Promise.all([loadUsers(), loadStatsAndQueue()]);
  };

  const handleDeleteProperty = async (prop) => {
    if (!confirm(`Permanently delete listing "${prop.title}"?`)) return;
    await api.delete(`/properties/${prop._id}`);
    await loadStatsAndQueue();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-slate-900">
            <ShieldCheck className="h-6 w-6 text-indigo-600" />
            Administrator Moderation Console
          </h1>
          <p className="text-sm text-slate-500">
            Verify newly submitted listings, inspect flagged properties, and manage platform accounts
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 sm:inline-flex">
          <button
            type="button"
            onClick={() => setTab('queue')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === 'queue' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Listing Verification
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === 'users' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            User Accounts
          </button>
          <button
            type="button"
            onClick={() => setTab('kyc')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === 'kyc' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            KYC Approvals
          </button>
          <button
            type="button"
            onClick={() => setTab('reports')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === 'reports' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Safety Reports
          </button>
        </div>
      </div>

      {/* Platform Metrics */}
      {stats && (
        <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Users className="h-4 w-4 text-indigo-600" /> Total Users
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">
              {stats.users.total}
            </p>
            <p className="text-[11px] text-slate-400">
              {stats.users.tenants} Tenants • {stats.users.owners} Owners
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Building2 className="h-4 w-4 text-emerald-600" /> Verified Listings
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-emerald-600">
              {stats.properties.verified}
            </p>
            <p className="text-[11px] text-slate-400">
              {stats.properties.availableBeds} vacant beds live
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Flag className="h-4 w-4 text-amber-600" /> Moderation Queue
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-amber-600">
              {stats.properties.pending}
            </p>
            <p className="text-[11px] text-slate-400">
              {stats.properties.flagged} flagged for review
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Calendar className="h-4 w-4 text-indigo-600" /> Visit Bookings
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">
              {stats.bookings.total}
            </p>
            <p className="text-[11px] text-slate-400">
              {stats.bookings.completed} completed visits
            </p>
          </div>
        </div>
      )}

      {tab === 'queue' && (
        <div>
          <div className="mb-4 flex flex-wrap gap-2">
            {[
              { id: 'pending', label: 'Pending Verification' },
              { id: 'flagged', label: 'Flagged Listings' },
              { id: 'verified', label: 'Verified Live' },
              { id: 'all', label: 'All Properties' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold ${
                  filter === f.id
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {properties.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No properties in this queue.
              </div>
            ) : (
              properties.map((prop) => (
                <div
                  key={prop._id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:gap-4">
                    <img
                      src={resolveImageUrl(prop.images?.[0]?.url)}
                      alt={prop.title}
                      onError={handleImageError}
                      className="h-40 w-full shrink-0 rounded-xl object-cover sm:h-24 sm:w-32"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            prop.isVerified
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {prop.isVerified ? 'Verified' : 'Pending Verification'}
                        </span>
                        {prop.isFlagged && (
                          <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                            Flagged: {prop.flagReason}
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
                        {prop.type} • {prop.genderAllowed} • {prop.locality}, {prop.city} •{' '}
                        {formatCurrency(prop.rentMonthly)}/mo
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        Owner: {prop.ownerId?.name} ({prop.ownerId?.email})
                      </p>
                      {prop.verificationDoc?.url && (
                        <a
                          href={resolveImageUrl(prop.verificationDoc.url)}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-block text-xs font-semibold text-indigo-600 hover:underline"
                        >
                          View Ownership Proof Document →
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={notesMap[prop._id] ?? prop.verificationNotes ?? ''}
                      onChange={(e) =>
                        setNotesMap((m) => ({ ...m, [prop._id]: e.target.value }))
                      }
                      placeholder="Moderation note..."
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    />
                    {!prop.isVerified ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleVerifyAction(prop._id, {
                            isVerified: true,
                            clearFlag: true,
                          })
                        }
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <BadgeCheck className="h-4 w-4" /> Approve & Publish
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          handleVerifyAction(prop._id, { isVerified: false })
                        }
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <XCircle className="h-4 w-4" /> Unverify
                      </button>
                    )}
                    {prop.isFlagged && (
                      <button
                        type="button"
                        onClick={() =>
                          handleVerifyAction(prop._id, { clearFlag: true })
                        }
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Clear Flag
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteProperty(prop)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{u.name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold uppercase text-indigo-700">
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        u.isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.role !== 'admin' && (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleUser(u._id)}
                          className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          {u.isActive ? 'Suspend' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'kyc' && (
        <div className="space-y-3">
          {kycUsers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No KYC submissions yet.
            </div>
          ) : (
            kycUsers.map((u) => (
              <div
                key={u._id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-display text-sm font-bold text-slate-900">{u.name}</p>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                      {u.role}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        u.kyc?.status === 'verified'
                          ? 'bg-emerald-50 text-emerald-700'
                          : u.kyc?.status === 'rejected'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {u.kyc?.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {u.kyc?.docType}
                    {u.kyc?.organizationOrCollege ? ` • ${u.kyc.organizationOrCollege}` : ''}
                    {' • '}
                    {u.email}
                  </p>
                  {u.kyc?.documentUrl && (
                    <a
                      href={resolveImageUrl(u.kyc.documentUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      Inspect Uploaded ID Proof →
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleKycDecision(u._id, 'verified')}
                    className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Approve KYC
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKycDecision(u._id, 'rejected')}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No safety reports submitted.
            </div>
          ) : (
            reports.map((r) => (
              <div
                key={r._id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-rose-700">
                      {r.targetType}
                    </span>
                    <span className="text-xs font-bold text-slate-900">{r.reason}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                      {r.status}
                    </span>
                  </div>
                  {r.details && <p className="mt-1 text-xs text-slate-600">{r.details}</p>}
                  <p className="mt-1 text-[11px] text-slate-400">
                    Reported by: {r.reporterId?.name} ({r.reporterId?.email})
                    {r.targetUserId ? ` • Target User: ${r.targetUserId.name}` : ''}
                    {r.targetPropertyId ? ` • Property: ${r.targetPropertyId.title}` : ''}
                  </p>
                </div>
                {r.status === 'open' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleReportDecision(r._id, 'resolved')}
                      className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportDecision(r._id, 'dismissed')}
                      className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
