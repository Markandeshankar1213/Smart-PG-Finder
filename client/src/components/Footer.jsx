import { Link, useLocation } from 'react-router-dom';
import { Building2, Lock } from 'lucide-react';

export default function Footer() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/messages')) return null;

  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-6 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-slate-900">
              SmartPG Finder
            </p>
            <p className="flex items-center gap-1 text-[11px] text-slate-500">
              <Lock className="h-3 w-3 text-emerald-600" />
              Verified PGs, Shared Flats &amp; E2EE Roommate Discovery
            </p>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-4 font-medium text-slate-600">
          <Link to="/discover" className="hover:text-indigo-600">
            Browse Stays
          </Link>
          <Link to="/roommates" className="hover:text-indigo-600">
            Roommates
          </Link>
          <Link to="/privacy-policy" className="hover:text-indigo-600">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-indigo-600">
            Terms of Service
          </Link>
          <Link to="/refund-policy" className="hover:text-indigo-600">
            Refund Policy
          </Link>
        </nav>

        <p className="text-[11px] text-slate-400">
          © {new Date().getFullYear()} SmartPG Finder
        </p>
      </div>
    </footer>
  );
}
