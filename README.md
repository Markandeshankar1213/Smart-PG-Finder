# Smart PG, Flat & Roommate Finder

A full-stack MERN (**MongoDB, Express.js, React.js, Node.js**) geospatial accommodation discovery, roommate preference matching, and conflict-free visit scheduling platform.

## Key Features
- **Three-Tier RBAC Architecture**: Tenants, Property Owners, and Administrators secured with `httpOnly` JWT cookies, `bcryptjs`, `helmet`, and rate limiting.
- **Geospatial Split-Screen Map Discovery**: Interactive **Leaflet / OpenStreetMap** map synchronized with filterable property cards, supporting **1 km – 10 km Landmark Radius Search** powered by MongoDB `2dsphere` `$geoNear` queries.
- **Roommate Lifestyle Matching**: Lifestyle tags (`non-smoker`, `vegetarian`, `early-riser`, `quiet-study`, etc.) with automatic match percentage badges.
- **Conflict-Free 30-Minute Visit Scheduler**: Backed by a MongoDB **partial unique compound index** on `{ propertyId, visitDate, timeSlot }` to prevent double-booking of active slots.
- **Owner Multi-Step Onboarding & Console**: 4-step listing wizard with interactive map pin picker, Multer + Cloudinary (or local fallback) multi-photo upload, real-time vacant bed counter, and visit approval/rescheduling.
- **Admin Moderation & Post-Visit Verified Reviews**: Listings stay hidden until Admin verification; reviews are restricted to tenants with a `completed` visit booking.

## Quick Start (Local Development)

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Run Backend API
By default `server/.env` enables `USE_MEMORY_DB=true` so it boots immediately with auto-seeded demo data without needing external credentials. To use MongoDB Atlas, Cloudinary, or Resend/SMTP, configure `server/.env` based on `server/.env.example`.

```bash
npm run dev:server
```

### 3. Run Frontend (Vite)
```bash
npm run dev:client
```
Open `http://localhost:5173`.

## Demo Credentials (`Demo@123`)
| Role | Email | Password |
| :--- | :--- | :--- |
| **Tenant** | `tenant@smartpg.in` | `Demo@123` |
| **Property Owner** | `owner@smartpg.in` | `Demo@123` |
| **Administrator** | `admin@smartpg.in` | `Demo@123` |

## Testing & Build
```bash
npm run test:server
npm run build:client
```

## Deployment
- **Frontend**: Deploy `client/` to **Vercel** (`client/vercel.json` included). Set `VITE_API_URL=https://your-render-api.onrender.com/api`.
- **Backend**: Deploy `server/` to **Render** (`render.yaml` included). Set `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, `CLOUDINARY_*`, and `RESEND_API_KEY`.

  DEVELOPED BY UMASHANKER MARKANDE
