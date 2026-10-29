# InStay v3.0 — Enterprise UI & 3-Portal Platform

Production frontend for the InStay Peer-to-Peer Hospitality Reverse-Auction Platform. Built with React 19, Vite, Tailwind CSS, Lucide icons, and Capacitor Native Plugins for mobile and desktop execution.

---

## 1. The Three Primary Production Portals

```
┌────────────────────────────────────────────────────────────────────────┐
│                        LAUNCHPAD HUB (Route: /)                        │
│                   Production 3-Sided Bidding Exchange                  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
          ┌─────────────────────────┼─────────────────────────┐
          ▼                         ▼                         ▼
  [ GUEST MOBILE APP ]     [ HOTEL DESK CONSOLE ]     [ ADMIN CONTROL PLANE ]
  Route: /guest            Route: /partner            Route: /admin
  • Mobile Viewport        • Desktop Trading Desk     • Governance Console
  • H3 Map & Lookahead     • Live Bid Radar           • Geofence Toggles
  • Reverse Auction Stack  • Auto-Pilot Sliders       • Circuit Breakers
  • Edge-KYC Pass          • Channel Manager Sync     • Partner KYC Queue
```

### 1. Guest Mobile App (`/guest`)
- **Component:** `src/components/GuestApp.jsx`
- **Purpose:** Full-screen mobile web / native app experience for travelers.
- **Key Features:**
  - Interactive Uber H3 hexagonal map of Bareilly and highway corridors.
  - Highway lookahead slider (0 to 60+ mins ahead).
  - Bid confidence meter (Low Match, Negotiation Zone, Instant Lock).
  - Streaming 60-second reverse-auction countdown stack.
  - **Live Geofence Integration:** Listens to `/ws/guest/{guest_id}`. When Admin disables Bareilly or fires a circuit breaker, immediately displays a live red alert banner and disables the broadcast button (`BIDDING PAUSED BY ADMIN`).
  - Biometric Edge-KYC pass generation and keycard QR code generation.

### 2. Hotel Desk Dispatch Console (`/partner`)
- **Component:** `src/components/PartnerConsole.jsx`
- **Purpose:** Front-desk trading desk for receptionists and night revenue managers.
- **Key Features:**
  - Real-time bid radar with animated radar sweeps and TTL countdown bars.
  - 1-click **Accept ₹...**, **Counter (+₹200)**, **+ Free Breakfast Perk**, and **Pass** with idempotent soft-hold reuse (`allow_update_existing=True`) to prevent room lock collisions.
  - Property selector to switch between verified properties in Bareilly.
  - **Live Auto-Pilot Slider Drawer:** Base Accept Floor, Base Counter Floor, and Automatic Room-Tier Upgrades persisted via `PUT /api/v3/partner/{property_id}/autopilot-rules`.
  - **Inbound OTA Conflict Resolver:** Real-time log of external channel manager collisions (STAAH/MakeMyTrip) and automatic tier-upgrade resolutions.

### 3. Global Admin Control Plane (`/admin`)
- **Component:** `src/components/AdminDashboard.jsx`
- **Purpose:** Centralized operational governance, risk compliance, and market control.
- **Key Features:**
  - **City Geofence Zones Tab:** Real-time management of active operating markets (e.g., Bareilly, Lucknow). Click *Enable Zone* or *Disable Zone* to trigger live modal dialogs that persist to SQLite WAL and broadcast live across all sockets.
  - **Emergency Circuit Breaker Modal:** Immediate kill-switch to halt auctions, purge all active soft-holds, and release room inventory platform-wide with mandatory compliance justification.
  - **Partner KYC Verification Tab:** Review queue for newly discovered or registered hotels (from Google Places API). Inspect GSTIN, ratings, and address, then 1-click *Approve & Activate* or *Reject*.
  - **Immutable Compliance Audit Ledger:** Real-time stream of all admin mutations with actor email, timestamp, and justification reason.

---

## 2. Multi-Portal Routing & Testing Modes

The frontend includes an adaptive router in `src/App.jsx`:

| Route | Viewport | Target Device | Description |
|---|---|---|---|
| `/` | Responsive Hub | Desktop / Tablet | Launchpad Hub with phone camera QR code for instant mobile testing. |
| `/split` | Tri-Portal / Split | Desktop | **All 3 live screens side-by-side** for end-to-end real-time testing. Includes tab switcher for *Tri-Portal Live*, *Guest + Desk*, and *Admin Control*. |
| `/guest` | Mobile Phone Frame | Smartphone / PWA | Isolated consumer mobile app. |
| `/partner` | Trading Console | Laptop / iPad | Isolated front-desk dispatch console. |
| `/admin` | Operations Dashboard | Desktop | Isolated operational control plane. |
| `/atoms` | Component Spec | Desktop | Spec sheet for `oymyakon_atoms` atomic UI kit. |

---

## 3. Directory Structure

```
instay_ui/
├── src/
│   ├── components/
│   │   ├── AdminDashboard.jsx          # Portal 3: Global Admin Control Plane
│   │   ├── PartnerConsole.jsx          # Portal 2: Hotel Desk Dispatch Console
│   │   ├── GuestApp.jsx                # Portal 1: Guest Mobile App
│   │   ├── LaunchHub.jsx               # Multi-Portal Enterprise Launchpad
│   │   └── BareillyInteractiveMap.jsx  # Interactive SVG Uber H3 map of Bareilly
│   ├── utils/
│   │   └── haptics.js                  # Haptic feedback integration (@capacitor/haptics)
│   ├── App.jsx                         # Main router & Tri-Portal live split simulator
│   ├── main.jsx                        # React root mount
│   └── index.css                       # Design tokens, gradients, animations, glassmorphism
├── public/                             # PWA manifests, icons, service workers
├── android/                            # Capacitor Android native project (Android Studio)
├── ios/                                # Capacitor iOS native project (Xcode)
├── capacitor.config.json               # Native Capacitor configuration
├── package.json                        # Scripts and dependencies
└── vite.config.js                      # Vite bundler configuration
```

---

## 4. Development & Production Build

### Install Dependencies
```bash
npm install
```

### Start Local Development Server
```bash
npm run dev -- --host 0.0.0.0 --port 5173
```
- Open `http://localhost:5173/` for the Launchpad.
- Open `http://localhost:5173/split` for the Tri-Portal Live Simulator.

### Compile Production Bundle
```bash
npm run build
```

### Sync Native Capacitor Mobile Apps (Android & iOS)
```bash
npx cap sync
```

To open in Android Studio:
```bash
npx cap open android
```

To open in Xcode (macOS):
```bash
npx cap open ios
```
