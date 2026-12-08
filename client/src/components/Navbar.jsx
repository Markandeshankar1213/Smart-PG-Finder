import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Building2,
  Compass,
  Heart,
  Home,
  LogOut,
  PlusCircle,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore.js';

export default function Navbar() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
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

        <nav className="flex items-center gap-1 sm:gap-2">
          <NavLink to="/" end className={navClass}>
            <Home className="h-4 w-4" />
            <span>Home</span>
          </NavLink>

          <NavLink to="/discover" className={navClass}>
            <Compass className="h-4 w-4" />
            <span>Browse Stays</span>
          </NavLink>

          {user?.role === 'tenant' && (
            <NavLink to="/tenant" className={navClass}>
              <Heart className="h-4 w-4" />
              <span className="hidden sm:inline">My Visits & Saved</span>
              <span className="sm:hidden">Dashboard</span>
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
                <span className="hidden sm:inline">Add Listing</span>
              </NavLink>
            </>
          )}

          {user?.role === 'admin' && (
            <NavLink to="/admin" className={navClass}>
              <ShieldCheck className="h-4 w-4" />
              <span>Admin Moderation</span>
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 md:flex">
                <UserCircle2 className="h-4 w-4 text-indigo-600" />
                <span className="text-xs font-semibold text-slate-800">{user.name}</span>
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                  {user.role}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Logout</span>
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
      </div>
    </header>
  );
}
