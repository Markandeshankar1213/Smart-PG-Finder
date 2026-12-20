import { CalendarPlus, Download } from 'lucide-react';
import { downloadVisitIcs, getGoogleCalendarUrl } from '../utils/calendar.js';

export default function VisitCalendarButtons({ booking, viewerRole = 'tenant' }) {
  if (!booking || booking.status !== 'confirmed') return null;

  return (
    <>
      <a
        href={getGoogleCalendarUrl(booking, viewerRole)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
      >
        <CalendarPlus className="h-3.5 w-3.5" />
        <span>Google Calendar</span>
      </a>
      <button
        type="button"
        onClick={() => downloadVisitIcs(booking, viewerRole)}
        title="Download .ics calendar invite with 30-min reminder"
        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
      >
        <Download className="h-3.5 w-3.5" />
        <span>.ics</span>
      </button>
    </>
  );
}
