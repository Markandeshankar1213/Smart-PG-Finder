# Smart PG, Flat & Roommate Finder

A production-ready full-stack MERN (**MongoDB, Express.js, React.js, Node.js**) + **Socket.IO** platform for verified PG/flat discovery, real-time roommate matchmaking, privacy-first end-to-end encrypted chat, conflict-free visit scheduling, and token bed reservations.

## Live Deployment
- **Frontend (Vercel)**: https://smart-pg-finder-client.vercel.app
- **Backend Health (Render)**: https://smart-pg-finder.onrender.com/api/health

---

## Key Features
- **Three-Tier RBAC & Secure Auth**: Tenants, Property Owners, and Administrators protected by `httpOnly` JWT cookies, `bcryptjs`, `helmet`, rate limiting, **Email OTP Verification / Password Reset** (Brevo HTTPS API / Resend / SMTP), and **Google Sign-In** (`OAuth2Client`).
- **Geospatial Discovery, Near Me & Compare**: Interactive **Leaflet / OpenStreetMap** map synchronized with filterable cards, **GPS "Near Me"** discovery, **1 km – 10 km Landmark Radius Search** via MongoDB `2dsphere` `$geoNear`, side-by-side **PG Compare**, and **Nearby Essentials Finder** (Metro/Transit, Colleges, Hospitals, ATMs with Haversine distance & caching).
- **Privacy-First End-to-End Encrypted Chat**: Client-side **ECDH P-256 + AES-GCM** encryption (`Web Crypto API`) with Socket.IO real-time messaging, live unread badges, typing indicators, and strict server-side plaintext rejection — keeping personal phone numbers hidden.
- **Roommate Matchmaking (`/roommates`)**: Tenants publish budget/locality/lifestyle roommate cards, see **Jaccard compatibility %** scores, send intro connection requests, and unlock E2EE chat upon mutual acceptance.
- **Smart Bed Availability Alerts**: Subscribe to full (`0` vacant beds) verified listings or custom search filters (`city`, `type`, `genderAllowed`, `maxRent`) and receive automatic email notifications when beds open (`0 -> 1+`) or new matching PGs are approved.
- **Token Bed Booking & Printable PDF Receipts**: Online bed reservation deposits with **Razorpay Orders + HMAC-SHA256 / Webhook verification** (plus built-in **Demo Sandbox Mode** when live keys aren't configured), atomic bed locking (`availableBeds > 0`), and official `#SPG-YYYY-...` printable PDF receipts.
- **Trust, KYC & Moderation Controls**: Student/Work/Owner KYC verification submissions, Owner property ownership-proof uploads, safety reporting & user blocking across chat/roommates, and an Admin console for Listing Verification, KYC Approvals, and Safety Reports.
- **Conflict-Free Visit Scheduler & Verified Reviews**: 30-minute visit slots guarded by a MongoDB **partial unique compound index** with Google Calendar / `.ics` export; reviews are restricted to tenants with a `completed` visit booking.
- **Production Performance, Legal & CI**: Route-level `React.lazy` code splitting + Vite `manualChunks`, `ErrorBoundary`, structured logging + optional `SENTRY_DSN` / Upstash Redis caching, PWA service worker, `/privacy-policy` + `/terms` + `/refund-policy`, and **GitHub Actions CI** (`.github/workflows/ci.yml`).

---

## Quick Start (Local Development)

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Run Backend API
By default `server/.env` can run with `USE_MEMORY_DB=true` for instant local execution with auto-seeded demo data, or connect MongoDB Atlas (`MONGODB_URI`). Configure `server/.env` based on `server/.env.example`.

```bash
npm run dev:server
```

### 3. Run Frontend (Vite)
```bash
npm run dev:client
```
Open `http://localhost:5173`.

---

## Demo Credentials (`Demo@123`)
| Role | Email | Password |
| :--- | :--- | :--- |
| **Tenant** | `tenant@smartpg.in` | `Demo@123` |
| **Tenant 2** | `kabir@smartpg.in` | `Demo@123` |
| **Property Owner** | `owner@smartpg.in` | `Demo@123` |
| **Administrator** | `admin@smartpg.in` | `Demo@123` |

---

## Testing & Production Build
- **Backend API Integration Tests (16 test suites covering Auth, RBAC, Geo, Booking, E2EE Chat, OTP, Google Sign-In, Nearby, Bed Alerts, Roommates, Token Booking, KYC & Blocking)**:
  ```bash
  npm run test:server
  ```
- **Frontend Production Build (Code-split Vite bundle)**:
  ```bash
  npm run build:client
  ```

---

## Deployment Environment Variables
- **Frontend (`client/` on Vercel)**:
  - `VITE_API_URL` (`https://smart-pg-finder.onrender.com/api`)
  - `VITE_GOOGLE_CLIENT_ID` *(optional, enables Google Sign-In button)*
- **Backend (`server/` on Render)**:
  - **Core**: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`
  - **Email & Media**: `BREVO_API_KEY` (recommended for Render free tier) or `RESEND_API_KEY` / `SMTP_*`, `EMAIL_FROM`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
  - **Auth**: `GOOGLE_CLIENT_ID`
  - **Optional Production Add-ons**: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` *(runs in Sandbox Mode if omitted)*, `SENTRY_DSN`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

---

DEVELOPED BY UMASHANKER MARKANDE
