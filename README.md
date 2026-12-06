# InStay UI (v6.1 Production Frontend)

Live 3-portal hospitality reverse-auction web & mobile frontend built with React 19, Vite, Tailwind CSS, Leaflet/H3 maps, and Capacitor, deployed on **Cloudflare Pages** and connected to **`instay_core_engine`** on Oracle Cloud.

- **Live Production URL:** https://instay-ui.pages.dev/
- **Backend API:** `https://api.129.225.102.1.sslip.io` (configured via `VITE_API_BASE_URL` & `VITE_WS_BASE_URL`)

---

## 1. Three Production Portals

| Route | Component | Purpose |
| :--- | :--- | :--- |
| **`/`** | `LaunchHub.jsx` | Quick-launch portal selector and mobile QR hub |
| **`/guest`** | `GuestApp.jsx` | H3 spatial hotel discovery (`GET /api/v1/properties`), OTP sign-in, 60s reverse-auction broadcast, Razorpay/UPI QR checkout + status polling, `<100m` arrival proof, Edge KYC, and Ed25519 QR keycard |
| **`/partner`** | `PartnerConsole.jsx` | Staff PIN auth (`POST /api/v1/auth/staff/login-pin`), authenticated `/ws` bid radar (`hotel:<id>`), 1-click accept/counter, walk-in inventory stepper, Auto-Pilot floor persistence |
| **`/admin`** | `AdminDashboard.jsx` | Super Admin Argon2id + RFC 6238 TOTP login, zone toggles, emergency circuit breakers, partner KYC verification, audit logs, and GSTR-8 financial ledger |

---

## 2. Directory Structure

```
instay_ui/
├── src/
│   ├── config/
│   │   └── api.js                  # Shared API_BASE, WS_BASE, createAuthenticatedSocket (/ws instay-v61), JWT & Haversine helpers
│   ├── components/
│   │   ├── GuestApp.jsx            # Portal 1: Guest App
│   │   ├── PartnerConsole.jsx      # Portal 2: Front-Desk Partner Console
│   │   ├── AdminDashboard.jsx      # Portal 3: Admin Control Plane
│   │   ├── CounterOfferModal.jsx   # Custom hotel tariff + perks counter modal
│   │   ├── LaunchHub.jsx           # Root launchpad
│   │   └── BareillyInteractiveMap.jsx # Interactive Leaflet + H3 spatial map
│   ├── utils/
│   │   └── haptics.js              # Capacitor haptics bridge
│   └── App.jsx                     # Multi-portal router
├── public/
│   └── _redirects                  # Cloudflare Pages SPA rewrite (/* /index.html 200)
├── .env.example                    # Environment variable template
├── android/                        # Capacitor Android project
└── ios/                            # Capacitor iOS project
```

---

## 3. Build, Preview & Deploy

### Configure Environment
Copy `.env.example` to `.env` (or `.env.production`):
```bash
VITE_API_BASE_URL=https://api.129.225.102.1.sslip.io
VITE_WS_BASE_URL=wss://api.129.225.102.1.sslip.io
```

### Build & Local Preview
```bash
npm install
npm run build
npm run preview -- --port 5173
```

### Deploy to Cloudflare Pages
Upload `dist/` to the Cloudflare Pages project `instay-ui`:
```bash
npx wrangler pages deploy dist --project-name instay-ui
```

### Capacitor Mobile Sync (Optional)
```bash
npx cap sync
npx cap open android
```
