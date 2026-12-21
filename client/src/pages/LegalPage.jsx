import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

const SECTIONS = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'December 2026',
    items: [
      {
        heading: '1. Data We Collect',
        body: 'SmartPG Finder collects account details (name, email, role), optional student/work KYC verification details, property listing information, and visit or token booking records strictly to operate the platform.',
      },
      {
        heading: '2. Privacy-First Messaging & Phone Protection',
        body: 'Personal phone numbers and email addresses are never displayed on roommate cards or pre-visit listings. Direct messaging uses client-side ECDH P-256 + AES-GCM end-to-end encryption so chat plaintext cannot be read by the server.',
      },
      {
        heading: '3. Third-Party Services',
        body: 'Authentication may use Google Sign-In, transactional emails are delivered via Brevo/SMTP, media is hosted on Cloudinary, and online token deposits are processed through Razorpay.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated: 'December 2026',
    items: [
      {
        heading: '1. Verified Listings & Conduct',
        body: 'Property owners must submit accurate rent, deposit, bed count, and address details. Listings undergo admin verification before going live. Fraudulent listings, harassment, or spam result in permanent account suspension.',
      },
      {
        heading: '2. Roommate Matchmaking',
        body: 'Roommate connections are mutually opt-in. Users may block or report abusive profiles at any time using the built-in safety controls.',
      },
      {
        heading: '3. Platform Role',
        body: 'SmartPG Finder provides discovery, scheduling, encrypted messaging, and token reservation tooling between tenants and property owners.',
      },
    ],
  },
  refund: {
    title: 'Token Booking & Refund Policy',
    updated: 'December 2026',
    items: [
      {
        heading: '1. Bed Reservation Token Deposits',
        body: 'Paying a token deposit locks 1 vacant bed at the selected verified property for your chosen move-in date and issues an official receipt number.',
      },
      {
        heading: '2. Cancellations & Refunds',
        body: 'If a property fails physical inspection due to mismatched amenities, unverified bed availability, or owner cancellation before move-in, tenants are eligible for a 100% token refund within 5–7 business days to the original payment method.',
      },
      {
        heading: '3. Disputes & Support',
        body: 'Keep your SmartPG Receipt ID (#SPG-...) and contact moderation support with booking details for rapid resolution.',
      },
    ],
  },
};

export default function LegalPage({ section = 'privacy' }) {
  const doc = SECTIONS[section] || SECTIONS.privacy;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
          <ShieldCheck className="h-4 w-4" />
          SmartPG Compliance &amp; Legal
        </div>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-900">
          {doc.title}
        </h1>
        <p className="mt-1 text-xs text-slate-400">Last updated: {doc.updated}</p>

        <div className="mt-6 space-y-5">
          {doc.items.map((item) => (
            <section key={item.heading}>
              <h2 className="font-display text-sm font-bold text-slate-900">
                {item.heading}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {item.body}
              </p>
            </section>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-100 pt-4 text-xs font-semibold text-indigo-600">
          <Link to="/privacy-policy" className="hover:underline">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:underline">
            Terms of Service
          </Link>
          <Link to="/refund-policy" className="hover:underline">
            Refund Policy
          </Link>
        </div>
      </div>
    </div>
  );
}
