function parseSlotTimes(visitDate, timeSlot) {
  const datePart = String(visitDate || '').replace(/-/g, '');
  const [startRaw = '09:00', endRaw = '09:30'] = String(timeSlot || '')
    .split('-')
    .map((s) => s.trim());

  const toCompactTime = (hhmm) => {
    const [h = '09', m = '00'] = hhmm.split(':');
    return `${h.padStart(2, '0')}${m.padStart(2, '0')}00`;
  };

  const toUtcIsoCompact = (dateStr, hhmm) => {
    const iso = `${dateStr}T${hhmm.padStart(5, '0')}:00+05:30`;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return `${datePart}T${toCompactTime(hhmm)}`;
    return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  };

  return {
    localStart: `${datePart}T${toCompactTime(startRaw)}`,
    localEnd: `${datePart}T${toCompactTime(endRaw)}`,
    utcStart: toUtcIsoCompact(visitDate, startRaw),
    utcEnd: toUtcIsoCompact(visitDate, endRaw),
  };
}

function escapeIcsText(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildVisitEventDetails(booking, viewerRole = 'tenant') {
  const property = booking?.propertyId || {};
  const title = property.title || 'PG / Flat Property Visit';
  const locationParts = [property.address, property.locality, property.city].filter(Boolean);
  const location = locationParts.join(', ');
  const counterparty =
    viewerRole === 'owner'
      ? `Tenant: ${booking?.tenantId?.name || 'Prospective Tenant'}`
      : `Owner: ${booking?.ownerId?.name || 'Property Owner'}`;

  const descLines = [
    `SmartPG Property Visit — ${title}`,
    counterparty,
    booking?.ownerMessage ? `Owner note: ${booking.ownerMessage}` : '',
    booking?.notes ? `Visit note: ${booking.notes}` : '',
  ].filter(Boolean);

  return {
    summary: `SmartPG Visit: ${title}`,
    location,
    description: descLines.join('\n'),
  };
}

export function getGoogleCalendarUrl(booking, viewerRole = 'tenant') {
  const { localStart, localEnd } = parseSlotTimes(booking?.visitDate, booking?.timeSlot);
  const { summary, location, description } = buildVisitEventDetails(booking, viewerRole);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: summary,
    dates: `${localStart}/${localEnd}`,
    ctz: 'Asia/Kolkata',
    details: description,
    location,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadVisitIcs(booking, viewerRole = 'tenant') {
  const { utcStart, utcEnd } = parseSlotTimes(booking?.visitDate, booking?.timeSlot);
  const { summary, location, description } = buildVisitEventDetails(booking, viewerRole);
  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const uid = `smartpg-visit-${booking?._id || Date.now()}@smartpg`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SmartPG//Visit Scheduler//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${utcStart}`,
    `DTEND:${utcEnd}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Upcoming SmartPG Property Visit',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `smartpg-visit-${booking?.visitDate || 'booking'}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
