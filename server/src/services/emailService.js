import nodemailer from 'nodemailer';
import { Resend } from 'resend';

let transporter = null;
let resendClient = null;
let lastTestEmail = null;

export function getLastTestEmail() {
  return lastTestEmail;
}

function getResend() {
  if (!resendClient && process.env.RESEND_API_KEY) {
    resendClient = new Resend(process.env.RESEND_API_KEY);
  }
  return resendClient;
}

function getSmtpTransporter() {
  if (!transporter && process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 10000,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

function parseSender(fromHeader) {
  const match = String(fromHeader || '').match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (match) {
    return { name: match[1] || 'Smart PG', email: match[2].trim() };
  }
  return { name: 'Smart PG', email: String(fromHeader || '').trim() };
}

/**
 * Dispatches notification emails asynchronously via Brevo HTTP API, Resend HTTP API,
 * or Nodemailer SMTP. Falls back to structured server logging in dev/test when keys are absent.
 */
export async function sendNotificationEmail({ to, subject, html, text }) {
  const defaultEmail = process.env.SMTP_USER || 'noreply@smartpg.local';
  const from = process.env.EMAIL_FROM || `Smart PG <${defaultEmail}>`;

  if (process.env.NODE_ENV === 'test') {
    lastTestEmail = { to, subject, html, text };
  }

  try {
    if (process.env.BREVO_API_KEY) {
      const sender = parseSender(from);
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': process.env.BREVO_API_KEY,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sender,
          to: [{ email: to }],
          subject,
          htmlContent: html,
          textContent: text,
        }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Brevo API error (${res.status}): ${errBody}`);
      }
      return { provider: 'brevo', delivered: true };
    }

    const resend = getResend();
    if (resend) {
      const { error } = await resend.emails.send({ from, to, subject, html, text });
      if (error) {
        throw new Error(error.message || 'Resend delivery failed');
      }
      return { provider: 'resend', delivered: true };
    }

    const smtp = getSmtpTransporter();
    if (smtp) {
      await smtp.sendMail({ from, to, subject, html, text });
      return { provider: 'nodemailer', delivered: true };
    }

    if (process.env.NODE_ENV !== 'test') {
      console.log(`[Email Preview] To: ${to} | Subject: ${subject}\n${text}`);
    }
    return { provider: 'console', delivered: true };
  } catch (err) {
    console.error('[Email Error]', err.message);
    return { provider: 'error', delivered: false };
  }
}

export async function sendBookingCreatedEmails({ booking, property, tenant, owner }) {
  await Promise.allSettled([
    sendNotificationEmail({
      to: tenant.email,
      subject: `Visit Request Received — ${property.title}`,
      text: `Hi ${tenant.name}, your visit request for ${property.title} on ${booking.visitDate} (${booking.timeSlot}) is pending owner confirmation.`,
      html: `<p>Hi <strong>${tenant.name}</strong>,</p><p>Your visit request for <strong>${property.title}</strong> on <strong>${booking.visitDate}</strong> at <strong>${booking.timeSlot}</strong> has been sent to the owner.</p>`,
    }),
    sendNotificationEmail({
      to: owner.email,
      subject: `New Visit Request — ${property.title}`,
      text: `Hi ${owner.name}, ${tenant.name} requested a property visit on ${booking.visitDate} (${booking.timeSlot}). Please approve or reschedule from your Owner Dashboard.`,
      html: `<p>Hi <strong>${owner.name}</strong>,</p><p><strong>${tenant.name}</strong> requested a visit for <strong>${property.title}</strong> on <strong>${booking.visitDate}</strong> (${booking.timeSlot}).</p>`,
    }),
  ]);
}

function buildVisitGoogleCalendarUrl({ booking, property }) {
  const datePart = String(booking?.visitDate || '').replace(/-/g, '');
  const [startRaw = '09:00', endRaw = '09:30'] = String(booking?.timeSlot || '')
    .split('-')
    .map((s) => s.trim());
  const toCompact = (hhmm) => {
    const [h = '09', m = '00'] = hhmm.split(':');
    return `${h.padStart(2, '0')}${m.padStart(2, '0')}00`;
  };
  const location = [property.address, property.locality, property.city]
    .filter(Boolean)
    .join(', ');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `SmartPG Visit: ${property.title}`,
    dates: `${datePart}T${toCompact(startRaw)}/${datePart}T${toCompact(endRaw)}`,
    ctz: 'Asia/Kolkata',
    details: `Property visit for ${property.title}.${booking.ownerMessage ? `\nOwner note: ${booking.ownerMessage}` : ''}`,
    location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export async function sendBookingStatusEmail({ booking, property, tenant }) {
  const statusLabel = booking.status.toUpperCase();
  const calendarUrl =
    booking.status === 'confirmed'
      ? buildVisitGoogleCalendarUrl({ booking, property })
      : '';
  const calendarText = calendarUrl ? `\nAdd to Google Calendar: ${calendarUrl}` : '';
  const calendarHtml = calendarUrl
    ? `<p style="margin-top:16px;"><a href="${calendarUrl}" style="display:inline-block;padding:10px 16px;background:#059669;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">Add to Google Calendar</a></p>`
    : '';

  await sendNotificationEmail({
    to: tenant.email,
    subject: `Visit ${statusLabel} — ${property.title}`,
    text: `Hi ${tenant.name}, your visit for ${property.title} on ${booking.visitDate} (${booking.timeSlot}) is now ${booking.status}.${booking.ownerMessage ? ` Note: ${booking.ownerMessage}` : ''}${calendarText}`,
    html: `<p>Hi <strong>${tenant.name}</strong>,</p><p>Your scheduled visit for <strong>${property.title}</strong> on <strong>${booking.visitDate}</strong> (${booking.timeSlot}) is now <strong>${statusLabel}</strong>.</p>${booking.ownerMessage ? `<p>Owner note: ${booking.ownerMessage}</p>` : ''}${calendarHtml}`,
  });
}

export async function sendPasswordResetOtpEmail({ to, name, otp }) {
  return sendNotificationEmail({
    to,
    subject: 'SmartPG Password Reset Code',
    text: `Hi ${name || 'there'}, your SmartPG password reset code is ${otp}. It expires in 15 minutes. If you did not request this, you can safely ignore this email.`,
    html: `<p>Hi <strong>${name || 'there'}</strong>,</p><p>Use the 6-digit code below to reset your SmartPG password:</p><p style="font-size:24px;font-weight:700;letter-spacing:4px;color:#4f46e5;">${otp}</p><p>This code expires in 15 minutes. If you did not request a password reset, please ignore this email.</p>`,
  });
}

export async function sendVerificationOtpEmail({ to, name, otp }) {
  return sendNotificationEmail({
    to,
    subject: 'Verify Your SmartPG Email Address',
    text: `Hi ${name || 'there'}, your SmartPG email verification code is ${otp}. It expires in 15 minutes.`,
    html: `<p>Hi <strong>${name || 'there'}</strong>,</p><p>Welcome to SmartPG! Enter this 6-digit code to verify your email address:</p><p style="font-size:24px;font-weight:700;letter-spacing:4px;color:#4f46e5;">${otp}</p><p>This code expires in 15 minutes.</p>`,
  });
}

export async function sendBedAvailableEmail({ to, name, property, reason = 'bed_opened' }) {
  const clientBase = (
    process.env.CLIENT_URL?.split(',')[0]?.trim() ||
    'https://smart-pg-finder-client.vercel.app'
  ).replace(/\/+$/, '');
  const propUrl = `${clientBase}/properties/${property._id}`;
  const headline =
    reason === 'new_listing'
      ? `New matching stay is now live: ${property.title}`
      : `A bed just opened at ${property.title}!`;

  return sendNotificationEmail({
    to,
    subject: `Bed Alert — ${property.title} (${property.availableBeds} available)`,
    text: `Hi ${name || 'there'}, ${headline} Location: ${property.locality || ''}${property.locality ? ', ' : ''}${property.city}. Rent: INR ${property.rentMonthly}/mo. Book a visit before slots fill up: ${propUrl}`,
    html: `<p>Hi <strong>${name || 'there'}</strong>,</p><p>${headline}</p><p><strong>Location:</strong> ${property.locality ? `${property.locality}, ` : ''}${property.city}<br/><strong>Rent:</strong> ₹${property.rentMonthly}/mo<br/><strong>Available Beds:</strong> ${property.availableBeds}</p><p style="margin-top:16px;"><a href="${propUrl}" style="display:inline-block;padding:10px 16px;background:#4f46e5;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">View & Book Visit</a></p>`,
  });
}
