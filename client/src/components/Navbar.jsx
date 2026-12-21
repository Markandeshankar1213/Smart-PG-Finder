import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  Compass,
  Heart,
  Home,
  Lock,
  LogOut,
  Menu,
  PlusCircle,
  ShieldCheck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../services/api.js';
import { connectSocket } from '../services/socket.js';
import { useAuthStore } from '../store/useAuthStore.js';

export default function Navbar() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!user || !['tenant', 'owner'].includes(user.role)) {
      setUnreadCount(0);
      return;
    }

    const fetchUnread = () => {
      api
        .get('/chat/unread-count')
        .then(({ data }) => setUnreadCount(data.unreadCount || 0))
        .catch(() => {});
    };

    const handleUnreadUpdate = (payload) => {
      if (typeof payload?.unreadCount === 'number') {
        setUnreadCount(payload.unreadCount);
      } else {
        fetchUnread();
      }
    };

    const handleWindowRefresh = (event) => {
      handleUnreadUpdate(event?.detail);
    };

    fetchUnread();
    window.addEventListener('smartpg:unread-refresh', handleWindowRefresh);

    const sock = connectSocket();
    const handleSocketMessageNotification = () => {
      fetchUnread();
      if (
        typeof document !== 'undefined' &&
        document.hidden &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        new Notification('SmartPG New Encrypted Message', {
          body: 'You received a new message on SmartPG Finder.',
          icon: '/app-icon.svg',
        });
      }
    };
    if (sock) {
      sock.on('chat:notification', handleSocketMessageNotification);
      sock.on('chat:read', handleUnreadUpdate);
    }

    return () => {
      window.removeEventListener('smartpg:unread-refresh', handleWindowRefresh);
      if (sock) {
        sock.off('chat:notification', handleSocketMessageNotification);
        sock.off('chat:read', handleUnreadUpdate);
      }
    };
  }, [user]);

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  const navClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  const mobileNavClass = ({ isActive }) =>
    `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-700 hover:bg-slate-100'
    }`;

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-4 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              Smart<span className="text-indigo-600">PG</span>
            </span>
            <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
              Verified PGs, Flats & Roommates
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex lg:gap-2">
          <NavLink to="/" end className={navClass}>
            <Home className="h-4 w-4" />
            <span>Home</span>
          </NavLink>

          <NavLink to="/discover" className={navClass}>
            <Compass className="h-4 w-4" />
            <span>Browse Stays</span>
          </NavLink>

          <NavLink to="/roommates" className={navClass}>
            <Users className="h-4 w-4" />
            <span>Roommates</span>
          </NavLink>

          {user?.role === 'tenant' && (
            <NavLink to="/tenant" className={navClass}>
              <Heart className="h-4 w-4" />
              <span>My Visits & Saved</span>
            </NavLink>
          )}

          {user?.role === 'owner' && (
            <>
              <NavLink to="/owner" className={navClass}>
                <Building2 className="h-4 w-4" />
                <span>Owner Console</span>
              </NavLink>
              <NavLink to="/owner/new" className={navClass}>
                <PlusCircle className="h-4 w-4" />
                <span>Add Listing</span>
              </NavLink>
            </>
          )}

          {user?.role === 'admin' && (
            <NavLink to="/admin" className={navClass}>
              <ShieldCheck className="h-4 w-4" />
              <span>Admin Moderation</span>
            </NavLink>
          )}

          {user && ['tenant', 'owner'].includes(user.role) && (
            <NavLink to="/messages" className={navClass}>
              <Lock className="h-4 w-4 text-emerald-600" />
              <span>Messages</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          )}
        </nav>

        {/* Desktop Auth Actions */}
        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <div className="flex items-center gap-2 lg:gap-3">
              <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 lg:flex">
                <UserCircle2 className="h-4 w-4 text-indigo-600" />
                <span className="text-xs font-semibold text-slate-800">{user.name}</span>
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Quick Controls */}
        <div className="flex items-center gap-2 md:hidden">
          {user && ['tenant', 'owner'].includes(user.role) && (
            <Link
              to="/messages"
              aria-label="Messages"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              <Lock className="h-4 w-4 text-emerald-600" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-indigo-600 px-1.5 py-0.2 text-[10px] font-bold leading-4 text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-slate-200 bg-white px-4 py-3 shadow-lg md:hidden">
          {user && (
            <div className="mb-3 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <UserCircle2 className="h-4 w-4 shrink-0 text-indigo-600" />
                <span className="truncate text-xs font-semibold text-slate-800">
                  {user.name}
                </span>
              </div>
              <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                {user.role}
              </span>
            </div>
          )}

          <nav className="space-y-1">
            <NavLink to="/" end className={mobileNavClass}>
              <span className="inline-flex items-center gap-2.5">
                <Home className="h-4 w-4" /> Home
              </span>
            </NavLink>
            <NavLink to="/discover" className={mobileNavClass}>
              <span className="inline-flex items-center gap-2.5">
                <Compass className="h-4 w-4" /> Browse Stays
              </span>
            </NavLink>
            <NavLink to="/roommates" className={mobileNavClass}>
              <span className="inline-flex items-center gap-2.5">
                <Users className="h-4 w-4" /> Roommates
              </span>
            </NavLink>

            {user?.role === 'tenant' && (
              <NavLink to="/tenant" className={mobileNavClass}>
                <span className="inline-flex items-center gap-2.5">
                  <Heart className="h-4 w-4" /> My Visits & Saved
                </span>
              </NavLink>
            )}

            {user?.role === 'owner' && (
              <>
                <NavLink to="/owner" className={mobileNavClass}>
                  <span className="inline-flex items-center gap-2.5">
                    <Building2 className="h-4 w-4" /> Owner Console
                  </span>
                </NavLink>
                <NavLink to="/owner/new" className={mobileNavClass}>
                  <span className="inline-flex items-center gap-2.5">
                    <PlusCircle className="h-4 w-4" /> Add Listing
                  </span>
                </NavLink>
              </>
            )}

            {user?.role === 'admin' && (
              <NavLink to="/admin" className={mobileNavClass}>
                <span className="inline-flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4" /> Admin Moderation
                </span>
              </NavLink>
            )}

            {user && ['tenant', 'owner'].includes(user.role) && (
              <NavLink to="/messages" className={mobileNavClass}>
                <span className="inline-flex items-center gap-2.5">
                  <Lock className="h-4 w-4 text-emerald-600" /> Messages
                </span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            )}
          </nav>

          <div className="mt-3 border-t border-slate-100 pt-3">
            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-indigo-600 px-3 py-2.5 text-center text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
