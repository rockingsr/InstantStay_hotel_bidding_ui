// LaunchHub.tsx — Flagship Marketing Website, Interactive Margin Simulator & 1-Click Live Portal Launchpad
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Smartphone,
  Tablet,
  Building2,
  ArrowUpRight,
  QrCode,
  Copy,
  Check,
  ShieldCheck,
  Star,
  IndianRupee,
  CheckCircle2,
  Loader2,
  FileText,
  Sparkles,
  Scale,
  Layers,
} from 'lucide-react';
import QRCode from 'qrcode';
import { API_BASE, buildApiHeaders } from '@/config/api';
import { useAuth } from '@/hooks/useAuth';

export type HubRoute = 'guest' | 'partner' | 'admin' | 'partner/onboard';

interface LaunchHubProps {
  onNavigate?: (route: HubRoute) => void;
}

const VERIFIED_CATEGORIES = [
  {
    id: '3star',
    label: '3★Verified Comfort',
    auditScore: '91/100 Physical Audit',
    rackRate: 2800,
    recBid: 1850,
    minFloor: 1500,
  },
  {
    id: '4star',
    label: '4★Verified Business',
    auditScore: '96/100 Physical Audit',
    rackRate: 4200,
    recBid: 2600,
    minFloor: 2100,
  },
  {
    id: '5star',
    label: '5★Verified Heritage & Luxury',
    auditScore: '99/100 Physical Audit',
    rackRate: 7200,
    recBid: 4600,
    minFloor: 3800,
  },
] as const;

const ROOM_TIERS = [
  { id: 'Standard', multiplier: 0.85 },
  { id: 'Deluxe', multiplier: 1.0 },
  { id: 'Executive', multiplier: 1.25 },
  { id: 'Suite', multiplier: 1.55 },
] as const;

export default function LaunchHub({ onNavigate }: LaunchHubProps) {
  const routerNavigate = useNavigate();
  const { loginGuest, loginPartner, loginAdmin } = useAuth();

  const handleNavigate = (route: HubRoute) => {
    if (onNavigate) {
      onNavigate(route);
    } else {
      routerNavigate(`/${route}`);
    }
  };

  const [copiedPartner, setCopiedPartner] = useState(false);
  const [copiedLan, setCopiedLan] = useState(false);
  const [copiedAdmin, setCopiedAdmin] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [showQrModal, setShowQrModal] = useState(false);
  const [showBlueprintModal, setShowBlueprintModal] = useState(false);

  // 1-Click Instant Demo Auth Loading States
  const [demoLoading, setDemoLoading] = useState<string | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);

  // Interactive Category, Rating & Margin Simulator State
  const [simCategoryId, setSimCategoryId] = useState<'3star' | '4star' | '5star'>('4star');
  const [simTierId, setSimTierId] = useState<'Standard' | 'Deluxe' | 'Executive' | 'Suite'>('Deluxe');
  const [simBidPrice, setSimBidPrice] = useState<number>(2600);
  const [simEmptyRoomsPerNight, setSimEmptyRoomsPerNight] = useState<number>(5);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://instay.in';
  const lanOrigin = import.meta.env.VITE_LAN_ORIGIN || origin;

  const lanMobileUrl = `${lanOrigin}/guest`;
  const partnerUrl = `${origin}/partner`;
  const adminUrl = `${origin}/admin`;

  useEffect(() => {
    QRCode.toDataURL(lanMobileUrl, {
      margin: 1,
      width: 220,
      color: {
        dark: '#1C1917',
        light: '#FFFFFF',
      },
    })
      .then((url: string) => setQrCodeUrl(url))
      .catch(() => {
        /* ignore QR error in headless test environments */
      });
  }, [lanMobileUrl]);

  const copyUrl = (text: string, setFn: (v: boolean) => void): void => {
    navigator.clipboard?.writeText(text);
    setFn(true);
    setTimeout(() => setFn(false), 2000);
  };

  // Simulator Calculations
  const activeCat =
    VERIFIED_CATEGORIES.find((c) => c.id === simCategoryId) || VERIFIED_CATEGORIES[1];
  const activeTier = ROOM_TIERS.find((t) => t.id === simTierId) || ROOM_TIERS[1];
  const publicOtaRackRate = Math.round((activeCat.rackRate * activeTier.multiplier) / 50) * 50;
  const nominalFloorRate = Math.round((activeCat.minFloor * activeTier.multiplier) / 50) * 50;

  // Traditional OTA takes ~24% commission + payment gateway charge
  const otaCommissionPct = 0.24;
  const otaCommissionCut = Math.round(simBidPrice * otaCommissionPct);
  const otaHotelNet = simBidPrice - otaCommissionCut;

  // InStay 0% Hotel Commission Model
  const instayHotelNet = simBidPrice; // 100% of room tariff goes to hotel
  const instayGuestConvenienceFee = Math.min(199, Math.max(79, Math.round(simBidPrice * 0.045)));
  const guestSavingsVsOta = Math.max(0, publicOtaRackRate - (simBidPrice + instayGuestConvenienceFee));
  const hotelMonthlyIncrementalRevenue = instayHotelNet * simEmptyRoomsPerNight * 30;
  const hotelMonthlyCommissionSaved = otaCommissionCut * simEmptyRoomsPerNight * 30;

  // 1-Click Instant Demo Launchers (Zero Friction)
  const handleInstantGuestDemo = async () => {
    setDemoLoading('guest');
    setDemoError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/guest/verify-otp`, {
        method: 'POST',
        headers: buildApiHeaders(),
        body: JSON.stringify({ phone: '9999900001', otp: '123456' }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.access_token) {
          if (data.guest_id) {
            sessionStorage.setItem('instay_guest_id', String(data.guest_id));
          }
          sessionStorage.setItem('instay_guest_phone', '9999900001');
          loginGuest(data.access_token);
          handleNavigate('guest');
          return;
        }
      }
      sessionStorage.setItem('instay_guest_browse', '1');
      handleNavigate('guest');
    } catch {
      sessionStorage.setItem('instay_guest_browse', '1');
      handleNavigate('guest');
    } finally {
      setDemoLoading(null);
    }
  };

  const handleInstantPartnerDemo = async (propertyId: 'prop_bly_01' | 'prop_jpr_01') => {
    setDemoLoading(`partner_${propertyId}`);
    setDemoError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/staff/login-pin`, {
        method: 'POST',
        headers: buildApiHeaders(),
        body: JSON.stringify({
          device_id: 'web_kiosk_01',
          property_id: propertyId,
          phone: '9999900001',
          pin: '8421',
          staff_name: 'Front Desk',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const token = data.access_token || data.token;
        if (token) {
          loginPartner(token, '9999900001', data.property_id || propertyId);
          handleNavigate('partner');
          return;
        }
      }
      handleNavigate('partner');
    } catch {
      handleNavigate('partner');
    } finally {
      setDemoLoading(null);
    }
  };

  const handleInstantAdminDemo = async () => {
    setDemoLoading('admin');
    setDemoError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/admin/login`, {
        method: 'POST',
        headers: buildApiHeaders(),
        body: JSON.stringify({
          email: 'demo.admin@instay.in',
          password: 'InStayDemo@2026',
          totp_code: '123456',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.access_token) {
          loginAdmin(data.access_token, 'demo.admin@instay.in');
          handleNavigate('admin');
          return;
        }
      }
      handleNavigate('admin');
    } catch {
      handleNavigate('admin');
    } finally {
      setDemoLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] flex flex-col font-sans">
      {/* 1-Row, 3-Zone Editorial Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-xs border-b border-[#E7E0D5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="font-serif text-2xl font-bold tracking-tight text-[#1C1917] shrink-0">
            InStay
          </a>

          <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-[#57534E]">
            <a href="#pillars" className="hover:text-[#1C1917] transition whitespace-nowrap">
              Physical Rating Audit
            </a>
            <a href="#simulator" className="hover:text-[#1C1917] transition whitespace-nowrap">
              0% Commission &amp; Bid Simulator
            </a>
            <a href="#economics" className="hover:text-[#1C1917] transition whitespace-nowrap">
              Industry Gap &amp; Margin Model
            </a>
            <a href="#portals" className="hover:text-[#1C1917] transition whitespace-nowrap">
              Live Portals
            </a>
            <button
              type="button"
              onClick={() => setShowBlueprintModal(true)}
              className="text-[#C25E3A] hover:text-[#A64B2A] transition whitespace-nowrap cursor-pointer"
            >
              Strategy Blueprint
            </button>
          </nav>

          <button
            type="button"
            onClick={handleInstantGuestDemo}
            disabled={demoLoading === 'guest'}
            className="px-4 py-2.5 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-xs inline-flex items-center gap-1.5 shadow-xs transition shrink-0 cursor-pointer"
          >
            {demoLoading === 'guest' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>1-Click Live Guest Demo</span>
          </button>
        </div>
      </header>

      <main id="top" className="max-w-7xl w-full mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-16">
        {/* HERO SECTION: Value Proposition + Live Exchange Launchers */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="text-xs font-semibold uppercase tracking-widest text-[#C25E3A]">
              Physical Verification Rating · 0% Hotel Commission · Live 60s Bid Negotiation
            </div>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[54px] font-bold text-[#1C1917] tracking-tight leading-[1.08]">
              Select Physically Audited Hotels by Rating. Negotiate Your Room Live in 60 Seconds.
            </h1>

            <p className="text-base text-[#57534E] leading-relaxed max-w-2xl">
              Traditional OTAs charge hotels <strong className="text-[#1C1917]">22%–30% commission</strong> and list unverified rooms with misleading photos. InStay physically audits every property before assigning our proprietary rating, charges <strong className="text-[#1F6F54]">0% commission to hotel partners</strong>, and lets guests bid directly on empty perishable inventory at nominal rates.
            </p>

            {/* Unboxed Editorial Proof Metrics (Zero-Pill Static Metadata Discipline) */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#E7E0D5]">
              <div>
                <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#1F6F54]">
                  0% Commission
                </div>
                <p className="text-xs text-[#57534E] mt-1">
                  100% of room tariff retained by hotel partners vs. 24% lost to OTAs
                </p>
              </div>
              <div>
                <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#1C1917]">
                  42-Point Audit
                </div>
                <p className="text-xs text-[#57534E] mt-1">
                  Post-physical-verification rating system before any hotel goes live
                </p>
              </div>
              <div>
                <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#C25E3A]">
                  60s Live Bid
                </div>
                <p className="text-xs text-[#57534E] mt-1">
                  Hotels monetize empty rooms tonight without lowering public rack rates
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleInstantGuestDemo}
                disabled={demoLoading === 'guest'}
                className="px-5 py-3.5 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-sm inline-flex items-center gap-2 shadow-sm transition cursor-pointer"
              >
                <span>Start Live Guest Bidding (1-Click Demo)</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowBlueprintModal(true)}
                className="px-5 py-3.5 rounded-xl bg-white hover:bg-[#F3EDE2] border border-[#E7E0D5] text-[#1C1917] font-semibold text-sm inline-flex items-center gap-2 transition cursor-pointer"
              >
                <FileText className="w-4 h-4 text-[#C25E3A]" />
                <span>Read Industry Gap &amp; Monetization Blueprint</span>
              </button>
            </div>
          </div>

          {/* Right Column: Zero-Friction 1-Click Evaluator Credentials & Instant Launch Box */}
          <div className="lg:col-span-5 bg-white border border-[#E7E0D5] rounded-3xl p-6 shadow-xs space-y-5">
            <div className="border-b border-[#E7E0D5] pb-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F6F54]">
                Zero-Friction Live Pilot Sandbox
              </div>
              <h2 className="font-serif text-xl font-bold text-[#1C1917] mt-1">
                1-Click Instant Portal Launchers
              </h2>
              <p className="text-xs text-[#57534E] mt-1">
                Pre-wired demo credentials skip SMS gateways and rate limits so you can test all 3 sides of the live exchange immediately.
              </p>
            </div>

            {demoError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {demoError}
              </div>
            )}

            <div className="space-y-3">
              {/* 1. Guest Instant Demo */}
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-[#1C1917]">1. Guest Portal (/guest)</div>
                    <div className="text-[11px] font-mono text-[#57534E]">
                      Phone: 9999900001 · Default OTP: 123456
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleInstantGuestDemo}
                    disabled={demoLoading === 'guest'}
                    className="px-3.5 py-2 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    {demoLoading === 'guest' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>1-Click Guest Login</span>
                  </button>
                </div>
              </div>

              {/* 2. Partner Desk Instant Demo */}
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-2.5">
                <div>
                  <div className="text-xs font-bold text-[#1C1917]">2. Hotel Partner Desk (/partner)</div>
                  <div className="text-[11px] font-mono text-[#57534E]">
                    Front-Desk PIN: 8421 · Registration Default OTP: 123456
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleInstantPartnerDemo('prop_bly_01')}
                    disabled={demoLoading === 'partner_prop_bly_01'}
                    className="p-2.5 rounded-xl bg-white hover:border-[#1F6F54] border border-[#E7E0D5] text-left transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-[#1F6F54] flex items-center justify-between">
                      <span>Hotel Diplomat</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </div>
                    <div className="text-[10px] font-mono text-[#57534E]">
                      Bareilly · prop_bly_01 · PIN 8421
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleInstantPartnerDemo('prop_jpr_01')}
                    disabled={demoLoading === 'partner_prop_jpr_01'}
                    className="p-2.5 rounded-xl bg-white hover:border-[#1F6F54] border border-[#E7E0D5] text-left transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-[#1F6F54] flex items-center justify-between">
                      <span>Pink City Heritage</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </div>
                    <div className="text-[10px] font-mono text-[#57534E]">
                      Jaipur · prop_jpr_01 · PIN 8421
                    </div>
                  </button>
                </div>
              </div>

              {/* 3. Super Admin Instant Demo */}
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1C1917]">
                      3. Super Admin Control Plane (/admin)
                    </div>
                    <div className="text-[11px] font-mono text-[#57534E] truncate">
                      demo.admin@instay.in · Pass: InStayDemo@2026 · 2FA: 123456
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleInstantAdminDemo}
                    disabled={demoLoading === 'admin'}
                    className="px-3.5 py-2 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-white font-semibold text-xs inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer"
                  >
                    {demoLoading === 'admin' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    )}
                    <span>1-Click Admin</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: THE 3 CORE PILLARS (Asymmetric Bento Grid) */}
        <section id="pillars" className="space-y-6">
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-widest text-[#C25E3A]">
              Why Traditional OTAs Are Broken — And How InStay Replaces Them
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1C1917] tracking-tight">
              Three Structural Pillars Built for Guests and Hoteliers
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Pillar 1 */}
            <div className="bg-white border border-[#E7E0D5] rounded-3xl p-6 space-y-4">
              <div className="text-xs font-mono font-bold text-[#C25E3A]">
                01. POST-PHYSICAL-VERIFICATION RATING SYSTEM
              </div>
              <h3 className="font-serif text-2xl font-bold text-[#1C1917]">
                No Fake Photos. Audited On-Ground Before Listing.
              </h3>
              <p className="text-xs text-[#57534E] leading-relaxed">
                On legacy OTAs, unverified budget chains upload wide-angle stock photos and bought 5-star reviews, leading to check-in shock, dirty linen, or denied check-ins. On InStay, our field auditors physically inspect 42 parameters before assigning an official InStay Verified Rating.
              </p>
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1.5 text-xs">
                <div className="font-semibold text-[#1C1917]">42-Point Physical Audit Protocol</div>
                <div className="text-[#57534E]">
                  Linen &amp; mattress hygiene · Bathroom water pressure · True room sq.ft. · Fire &amp; women safety · Verified GST &amp; front-desk shift readiness
                </div>
              </div>
            </div>

            {/* Pillar 2 */}
            <div className="bg-white border border-[#E7E0D5] rounded-3xl p-6 space-y-4">
              <div className="text-xs font-mono font-bold text-[#1F6F54]">
                02. ZERO-COMMISSION PARTNER MODEL (0% TAKE RATE)
              </div>
              <h3 className="font-serif text-2xl font-bold text-[#1C1917]">
                Hotels Keep 100% of Their Room Tariff.
              </h3>
              <p className="text-xs text-[#57534E] leading-relaxed">
                MakeMyTrip, Goibibo, Booking.com, and OYO extract 18%–30% commissions plus forced coupon discounting, forcing hotels to inflate prices or cut housekeeping quality. InStay charges 0% commission on the room tariff—settling 100% of the agreed bid directly to the hotel's UPI VPA.
              </p>
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1.5 text-xs">
                <div className="font-semibold text-[#1F6F54]">Direct UPI Escrow Settlement</div>
                <div className="text-[#57534E]">
                  Instant payout release upon geofenced check-in · Zero working-capital lockup · Full B2B GST Input Tax Credit (ITC) pass-through
                </div>
              </div>
            </div>

            {/* Pillar 3 */}
            <div className="bg-white border border-[#E7E0D5] rounded-3xl p-6 space-y-4">
              <div className="text-xs font-mono font-bold text-[#B45309]">
                03. CATEGORY &amp; RATING-BASED LIVE BIDDING
              </div>
              <h3 className="font-serif text-2xl font-bold text-[#1C1917]">
                Monetize Empty Inventory at Nominal Rates Privately.
              </h3>
              <p className="text-xs text-[#57534E] leading-relaxed">
                A hotel room unbooked at 9:00 PM yields ₹0 forever, yet hotels cannot slash public prices on OTAs without violating rate parity or damaging brand value. InStay lets guests select a verified rating &amp; room category, create a live bid, and negotiate privately in 60 seconds.
              </p>
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1.5 text-xs">
                <div className="font-semibold text-[#1C1917]">Private Yield Floor Auto-Pilot</div>
                <div className="text-[#57534E]">
                  Front desks accept, counter-offer with perks (breakfast/late checkout), or auto-upgrade unsold rooms above their marginal housekeeping cost (~₹450).
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: INTERACTIVE LIVE BID & ZERO-COMMISSION MARGIN SIMULATOR */}
        <section
          id="simulator"
          className="bg-white border border-[#E7E0D5] rounded-3xl p-6 sm:p-8 shadow-xs space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E7E0D5] pb-5">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-[#1F6F54]">
                Interactive Category &amp; Rating Economics Simulator
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1C1917] mt-1">
                See How Guests Save &amp; Hotels Earn More on Empty Inventory
              </h2>
            </div>
            <p className="text-xs text-[#57534E] max-w-md">
              Select a physically verified hotel rating, room category, and live bid to compare Traditional OTA commissions (24%) against InStay's 0% Commission Exchange.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Simulator Controls */}
            <div className="lg:col-span-6 space-y-5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-2">
                  1. Select InStay Physically Verified Rating Category
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {VERIFIED_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSimCategoryId(cat.id);
                        setSimBidPrice(cat.recBid);
                      }}
                      className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                        simCategoryId === cat.id
                          ? 'bg-[#1C1917] text-white border-[#1C1917]'
                          : 'bg-[#FAF7F2] text-[#1C1917] border-[#E7E0D5] hover:border-[#C25E3A]'
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 text-[#B45309] fill-[#B45309]" />
                        <span>{cat.label}</span>
                      </div>
                      <div
                        className={`text-[10px] font-mono mt-0.5 ${
                          simCategoryId === cat.id ? 'text-[#E7E0D5]' : 'text-[#57534E]'
                        }`}
                      >
                        {cat.auditScore}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-2">
                  2. Select Canonical Room Category
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {ROOM_TIERS.map((tier) => (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => {
                        setSimTierId(tier.id);
                        setSimBidPrice(
                          Math.round((activeCat.recBid * tier.multiplier) / 50) * 50
                        );
                      }}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                        simTierId === tier.id
                          ? 'bg-[#C25E3A] text-white border-[#C25E3A]'
                          : 'bg-[#FAF7F2] text-[#1C1917] border-[#E7E0D5] hover:border-[#C25E3A]'
                      }`}
                    >
                      {tier.id}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#57534E]">
                    3. Guest Live Bid Offer (Nominal Empty-Inventory Rate)
                  </span>
                  <span className="text-2xl font-mono font-bold tabular-nums text-[#1C1917]">
                    ₹{simBidPrice.toLocaleString('en-IN')}
                  </span>
                </div>
                <input
                  type="range"
                  min={1200}
                  max={7800}
                  step={100}
                  value={simBidPrice}
                  onChange={(e) => setSimBidPrice(Number(e.target.value))}
                  aria-label="Simulated Guest Bid Price"
                  className="w-full accent-[#C25E3A] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-[#57534E]">
                  <span>Nominal Floor: ₹{nominalFloorRate.toLocaleString('en-IN')}</span>
                  <span>Public OTA Rack Rate: ₹{publicOtaRackRate.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#57534E]">
                    4. Unsold Empty Rooms Filled Per Night via InStay
                  </span>
                  <span className="text-base font-mono font-bold tabular-nums text-[#1F6F54]">
                    {simEmptyRoomsPerNight} empty rooms / night
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={15}
                  step={1}
                  value={simEmptyRoomsPerNight}
                  onChange={(e) => setSimEmptyRoomsPerNight(Number(e.target.value))}
                  aria-label="Empty rooms filled per night"
                  className="w-full accent-[#1F6F54] cursor-pointer"
                />
              </div>
            </div>

            {/* Simulator Live Output Cards */}
            <div className="lg:col-span-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Traditional OTA Card */}
                <div className="p-5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                    Legacy OTA (24% Commission)
                  </div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-[#78716C]">
                    ₹{otaHotelNet.toLocaleString('en-IN')}
                  </div>
                  <div className="text-xs text-red-700 font-medium">
                    -₹{otaCommissionCut.toLocaleString('en-IN')} lost per booking to OTA commission
                  </div>
                  <p className="text-[11px] text-[#57534E] pt-1">
                    Plus 15–30 day settlement delay and public rate-parity penalty if discounted.
                  </p>
                </div>

                {/* InStay 0% Commission Card */}
                <div className="p-5 rounded-2xl bg-[#1F6F54]/8 border border-[#1F6F54]/30 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#1F6F54]">
                    InStay Partner Net (0% Commission)
                  </div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-[#1F6F54]">
                    ₹{instayHotelNet.toLocaleString('en-IN')}
                  </div>
                  <div className="text-xs text-[#1F6F54] font-semibold">
                    100% of room bid retained by hotel partner
                  </div>
                  <p className="text-[11px] text-[#57534E] pt-1">
                    Guest pays ₹{simBidPrice.toLocaleString('en-IN')} + ₹{instayGuestConvenienceFee} flat escrow fee (saves ₹{guestSavingsVsOta.toLocaleString('en-IN')} vs. OTA rack rate).
                  </p>
                </div>
              </div>

              {/* Monthly Hotelier Impact & InStay Margin Card */}
              <div className="p-5 rounded-2xl bg-[#1C1917] text-white space-y-3">
                <div className="flex items-center justify-between border-b border-white/15 pb-3">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#E7E0D5]">
                      Hotel Monthly Empty-Inventory Revenue Unlocked
                    </div>
                    <div className="text-2xl sm:text-3xl font-mono font-bold tabular-nums text-white mt-0.5">
                      +₹{hotelMonthlyIncrementalRevenue.toLocaleString('en-IN')} / month
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] uppercase tracking-wider text-[#E7E0D5]">
                      OTA Commission Saved
                    </div>
                    <div className="text-lg font-mono font-bold tabular-nums text-[#6EE7B7]">
                      +₹{hotelMonthlyCommissionSaved.toLocaleString('en-IN')} / mo
                    </div>
                  </div>
                </div>
                <div className="text-xs text-[#E7E0D5] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    InStay Platform Margin on this booking:{' '}
                    <strong className="font-mono text-white">
                      ₹{instayGuestConvenienceFee} flat guest fee
                    </strong>{' '}
                    + SaaS desk subscription
                  </span>
                  <button
                    type="button"
                    onClick={handleInstantGuestDemo}
                    className="text-xs font-semibold text-[#FDBA74] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Test this bid live</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: INDUSTRY PAIN POINTS & WHERE INSTAY EARNS MONEY (MARGIN ARCHITECTURE) */}
        <section id="economics" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Industry Pain Points Filled by InStay */}
          <div className="lg:col-span-6 bg-white border border-[#E7E0D5] rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C25E3A]">
              <Scale className="w-4 h-4" />
              <span>Industry Pain Points &amp; Market Gap</span>
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#1C1917]">
              Why 65% of Independent Indian Hotel Rooms Go Unsold
            </h3>
            <div className="space-y-3 text-xs text-[#57534E]">
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1">
                <div className="font-bold text-[#1C1917]">
                  1. Perishable Inventory &amp; Rate-Parity Trap (Hotel Pain)
                </div>
                <p className="leading-relaxed">
                  Independent 3★–4★ hotels run at 52%–62% average occupancy. At 8 PM, 10 empty rooms cost only ~₹450/room in variable housekeeping/electricity to service—so any bid above ₹1,400 is pure profit. Yet OTAs penalize hotels in search rankings if they publicly drop rates. InStay's private 60-second reverse auction fills empty rooms at nominal rates without public rate dilution.
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1">
                <div className="font-bold text-[#1C1917]">
                  2. Predatory 22%–30% Commissions + 30-Day Payout Delays (Hotel Pain)
                </div>
                <p className="leading-relaxed">
                  Hotels lose nearly a third of gross room revenue to OTA take-rates, Sponsored Listing fees, and forced coupon campaigns. InStay's 0% commission + instant UPI escrow payout increases hotel net margin by +28% per room night.
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1">
                <div className="font-bold text-[#1C1917]">
                  3. Fake OTA Photos, Checkout Shock &amp; Denied Check-ins (Guest Pain)
                </div>
                <p className="leading-relaxed">
                  Guests distrust online ratings and suffer surprise 25% checkout markups or hoteliers denying low-tariff OTA bookings at the front desk. Because InStay physically verifies every property and hotels explicitly accept or counter each bid live, check-in denial drops to 0%.
                </p>
              </div>
            </div>
          </div>

          {/* Right: Where InStay Earns Money & Gets Margin */}
          <div className="lg:col-span-6 bg-white border border-[#E7E0D5] rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1F6F54]">
              <IndianRupee className="w-4 h-4" />
              <span>Where InStay Earns Money (5-Stream Margin Model)</span>
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#1C1917]">
              High-Margin Monetization With 0% Hotel Commission
            </h3>
            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-start justify-between gap-3">
                <div>
                  <div className="font-bold text-[#1C1917]">
                    1. Flat Guest Bidding &amp; Escrow Convenience Fee
                  </div>
                  <p className="text-[#57534E] mt-0.5">
                    Transparent flat fee per locked auction (₹99–₹199 or 4.5% buyer premium). Guests still save 20%–35% vs. public OTA rates.
                  </p>
                </div>
                <span className="font-mono font-bold text-[#1F6F54] shrink-0">₹99–₹199/stay</span>
              </div>

              <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-start justify-between gap-3">
                <div>
                  <div className="font-bold text-[#1C1917]">
                    2. Hotel Trading Desk &amp; Auto-Pilot SaaS Subscription
                  </div>
                  <p className="text-[#57534E] mt-0.5">
                    Flat monthly SaaS fee for the Front-Desk Order Book, AI Yield Auto-Pilot, OTA Conflict Guard &amp; multi-clerk PIN management (equivalent to just 1.5 room nights/month).
                  </p>
                </div>
                <span className="font-mono font-bold text-[#1F6F54] shrink-0">₹2,999/mo</span>
              </div>

              <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-start justify-between gap-3">
                <div>
                  <div className="font-bold text-[#1C1917]">
                    3. Annual Physical Verification &amp; Rating Seal Audit Fee
                  </div>
                  <p className="text-[#57534E] mt-0.5">
                    One-time onboarding &amp; annual recertification fee covering the 42-point on-ground audit, verified photography, and InStay Rating plaque.
                  </p>
                </div>
                <span className="font-mono font-bold text-[#1F6F54] shrink-0">₹4,999/yr</span>
              </div>

              <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-start justify-between gap-3">
                <div>
                  <div className="font-bold text-[#1C1917]">
                    4. B2B Corporate GST Invoice &amp; Instant Payout Express Fee
                  </div>
                  <p className="text-[#57534E] mt-0.5">
                    ₹49 automated B2B GSTIN Input Tax Credit (ITC) compliance fee for business travelers + 0.5% instant T+0 escrow settlement option.
                  </p>
                </div>
                <span className="font-mono font-bold text-[#1F6F54] shrink-0">₹49 + Float</span>
              </div>

              <div className="p-3 rounded-2xl bg-[#1F6F54]/8 border border-[#1F6F54]/25 flex items-center justify-between">
                <span className="font-bold text-[#1F6F54]">
                  Net Platform Contribution Margin per 30-Hotel City Zone
                </span>
                <span className="font-mono font-bold text-[#1F6F54] text-sm">~78% Gross Margin</span>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: PRODUCTION 3-SIDED BIDDING EXCHANGE PORTAL CARDS */}
        <section id="portals" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-[#C25E3A]">
                InStay Hospitality Exchange v7.1
              </div>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#1C1917] tracking-tight mt-1">
                Production 3-Sided Bidding Exchange
              </h2>
            </div>
            <p className="text-xs text-[#57534E] max-w-md">
              Launch the Guest Mobile App, Hotel Desk Dispatch Console, or Global Admin Control Plane anywhere in the world.
            </p>
          </div>

          {/* 3 Primary Portal Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Card 1: Guest Mobile App */}
            <div className="p-6 rounded-3xl bg-white border border-[#E7E0D5] hover:border-[#C25E3A]/60 transition-all group flex flex-col justify-between shadow-xs hover:shadow-md">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-[#C25E3A]/10 border border-[#C25E3A]/25 flex items-center justify-center text-[#C25E3A]">
                    <Smartphone className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-mono text-[#57534E]">
                    Demo: 9999900001 · OTP 123456
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C25E3A]">
                    Guest Experience · Mobile-First
                  </span>
                  <h3 className="text-xl font-serif font-bold text-[#1C1917] mt-1">
                    Guest Mobile App
                  </h3>
                  <p className="text-xs text-[#57534E] mt-2 leading-relaxed">
                    Select hotels by Physically Verified Rating (3★/4★/5★) and Room Category, broadcast a 60-second live bid, negotiate counter-offers with perks, and lock rooms via UPI/Razorpay Escrow.
                  </p>
                </div>

                {/* QR Code & Phone URL Box */}
                <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-2.5 text-xs">
                  <div className="flex items-center gap-3">
                    {qrCodeUrl ? (
                      <div
                        onClick={() => setShowQrModal(true)}
                        className="cursor-pointer bg-white p-1.5 rounded-xl border border-[#E7E0D5] shrink-0 hover:scale-105 transition shadow-xs"
                        title="Click to enlarge QR code"
                      >
                        <img
                          src={qrCodeUrl}
                          alt="Scan to open on phone"
                          className="w-14 h-14 rounded-lg"
                        />
                      </div>
                    ) : (
                      <div className="w-14 h-14 bg-white border border-[#E7E0D5] rounded-xl flex items-center justify-center shrink-0">
                        <QrCode className="w-6 h-6 text-[#57534E]" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="text-[10px] text-[#57534E] font-semibold uppercase tracking-wider">
                        Mobile Scan URL
                      </div>
                      <div className="text-[11px] font-mono text-[#1C1917] font-semibold truncate">
                        {lanMobileUrl}
                      </div>
                      <div className="flex items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => copyUrl(lanMobileUrl, setCopiedLan)}
                          className="text-[10px] text-[#57534E] hover:text-[#1C1917] px-2 py-0.5 rounded-lg bg-white border border-[#E7E0D5] flex items-center gap-1 cursor-pointer"
                        >
                          {copiedLan ? (
                            <Check className="w-2.5 h-2.5 text-[#1F6F54]" />
                          ) : (
                            <Copy className="w-2.5 h-2.5" />
                          )}
                          <span>{copiedLan ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowQrModal(true)}
                          className="text-[10px] text-[#C25E3A] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <QrCode className="w-2.5 h-2.5" />
                          <span>Enlarge</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#E7E0D5] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sessionStorage.setItem('instay_guest_browse', '1');
                    handleNavigate('guest');
                  }}
                  className="py-2.5 px-3 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#E7E0D5] text-[#1C1917] font-semibold text-xs transition cursor-pointer"
                >
                  Preview Mobile UI
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('guest')}
                  className="py-2.5 px-4 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition cursor-pointer"
                >
                  <span>Launch App</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Card 2: Hotel Front-Desk Platform */}
            <div className="p-6 rounded-3xl bg-white border border-[#E7E0D5] hover:border-[#1F6F54]/60 transition-all group flex flex-col justify-between shadow-xs hover:shadow-md">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-[#1F6F54]/10 border border-[#1F6F54]/25 flex items-center justify-center text-[#1F6F54]">
                    <Tablet className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-mono text-[#57534E]">
                    prop_bly_01 / prop_jpr_01 · PIN 8421
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1F6F54]">
                    Partner Supply · 0% Commission Desk
                  </span>
                  <h3 className="text-xl font-serif font-bold text-[#1C1917] mt-1">
                    Hotel Desk Dispatch Console
                  </h3>
                  <p className="text-xs text-[#57534E] mt-2 leading-relaxed">
                    Real-time trading desk for hotel receptionists and managers. Live incoming bid stream, instant counter-offers with perks, Auto-Pilot floor rules to fill empty rooms, and check-in release.
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[#57534E] text-[10px] font-semibold uppercase tracking-wider">
                    <span>Desk Console URL</span>
                    <button
                      type="button"
                      onClick={() => copyUrl(partnerUrl, setCopiedPartner)}
                      className="text-[#1F6F54] hover:underline flex items-center gap-1 normal-case text-[10px] font-semibold cursor-pointer"
                    >
                      {copiedPartner ? (
                        <Check className="w-2.5 h-2.5" />
                      ) : (
                        <Copy className="w-2.5 h-2.5" />
                      )}
                      <span>{copiedPartner ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="text-[#1C1917] font-mono font-semibold break-all select-all text-[11px]">
                    {partnerUrl}
                  </div>
                  <div className="text-[10px] text-[#57534E]">
                    Demo properties: Hotel Diplomat (prop_bly_01) &amp; Pink City Heritage Inn (prop_jpr_01)
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#E7E0D5] flex items-center justify-between">
                <span className="text-xs text-[#57534E] font-mono">Route: /partner</span>
                <button
                  type="button"
                  onClick={() => handleNavigate('partner')}
                  className="py-2.5 px-4 rounded-xl bg-[#1F6F54] hover:bg-[#185943] text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition cursor-pointer"
                >
                  <span>Launch Console</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Card 3: Global Admin Control Plane */}
            <div className="p-6 rounded-3xl bg-white border border-[#E7E0D5] hover:border-[#B45309]/60 transition-all group flex flex-col justify-between shadow-xs hover:shadow-md">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-[#B45309]/10 border border-[#B45309]/25 flex items-center justify-center text-[#B45309]">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-mono text-[#57534E]">
                    demo.admin@instay.in · 2FA 123456
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B45309]">
                    Governance · Physical Verification &amp; Zones
                  </span>
                  <h3 className="text-xl font-serif font-bold text-[#1C1917] mt-1">
                    Global Admin Control Plane
                  </h3>
                  <p className="text-xs text-[#57534E] mt-2 leading-relaxed">
                    Discover hotels via Google Places, verify physical-audit KYC &amp; assign InStay ratings, provision front-desk PINs (8421), activate city zones, and monitor escrow finance ledgers.
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[#57534E] text-[10px] font-semibold uppercase tracking-wider">
                    <span>Admin Control URL</span>
                    <button
                      type="button"
                      onClick={() => copyUrl(adminUrl, setCopiedAdmin)}
                      className="text-[#B45309] hover:underline flex items-center gap-1 normal-case text-[10px] font-semibold cursor-pointer"
                    >
                      {copiedAdmin ? (
                        <Check className="w-2.5 h-2.5" />
                      ) : (
                        <Copy className="w-2.5 h-2.5" />
                      )}
                      <span>{copiedAdmin ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="text-[#1C1917] font-mono font-semibold break-all select-all text-[11px]">
                    {adminUrl}
                  </div>
                  <div className="text-[10px] text-[#57534E]">
                    Activates live markets as soon as one physically verified partner hotel is online.
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#E7E0D5] flex items-center justify-between">
                <span className="text-xs text-[#57534E] font-mono">Route: /admin</span>
                <button
                  type="button"
                  onClick={() => handleNavigate('admin')}
                  className="py-2.5 px-4 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition cursor-pointer"
                >
                  <span>Launch Admin Plane</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Secondary Row: Self-Serve Partner Onboarding + Strategy Blueprint */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => handleNavigate('partner/onboard')}
              className="w-full p-4 rounded-2xl bg-white hover:bg-[#FAF7F2] border border-[#E7E0D5] hover:border-[#C25E3A]/40 text-left flex items-center justify-between transition shadow-xs group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-center justify-center text-[#57534E] group-hover:text-[#C25E3A] transition">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1C1917]">
                    Self-Serve 0% Commission Hotel Onboarding (/partner/onboard)
                  </h3>
                  <p className="text-xs text-[#57534E]">
                    Register a property with 1-Click Demo Fill (Default OTP 123456 &amp; PIN 8421)
                  </p>
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-[#57534E] group-hover:text-[#C25E3A] transition shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setShowBlueprintModal(true)}
              className="w-full p-4 rounded-2xl bg-white hover:bg-[#FAF7F2] border border-[#E7E0D5] hover:border-[#1F6F54]/40 text-left flex items-center justify-between transition shadow-xs group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-center justify-center text-[#1F6F54] transition">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1C1917]">
                    Industry Research, Margin Model &amp; UX Simplification Audit
                  </h3>
                  <p className="text-xs text-[#57534E]">
                    View complete monetization unit economics, physical audit protocol &amp; button-by-button audit
                  </p>
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-[#57534E] group-hover:text-[#1F6F54] transition shrink-0" />
            </button>
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="mt-auto border-t border-[#E7E0D5] bg-white py-6 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#57534E]">
          <div className="font-serif font-bold text-sm text-[#1C1917]">
            InStay Hospitality Exchange · Physical Verification · 0% Hotel Commission
          </div>
          <div>
            Live Pilot Cities: Bareilly (prop_bly_01) · Jaipur (prop_jpr_01) · Hyderabad · Global GPS
          </div>
        </div>
      </footer>

      {/* QR Code Modal */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1917]/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="bg-white border border-[#E7E0D5] rounded-3xl p-6 max-w-sm w-full space-y-4 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-serif font-bold text-[#1C1917]">Scan with Mobile Phone</h3>
            <p className="text-xs text-[#57534E]">
              Open your phone camera to launch the mobile Guest App directly:
            </p>
            <div className="bg-[#FAF7F2] border border-[#E7E0D5] p-4 rounded-2xl inline-block">
              <img src={qrCodeUrl} alt="QR Code" className="w-56 h-56 mx-auto rounded-lg" />
            </div>
            <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] font-mono text-xs text-[#1C1917] break-all">
              {lanMobileUrl}
            </div>
            <button
              type="button"
              onClick={() => setShowQrModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-xs transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Strategy, Industry Gap, Monetization & Product Audit Modal */}
      {showBlueprintModal && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1917]/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowBlueprintModal(false)}
        >
          <div
            className="bg-white border border-[#E7E0D5] rounded-3xl p-6 sm:p-8 max-w-4xl w-full max-h-[88vh] overflow-y-auto space-y-6 shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#E7E0D5] pb-4 gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-widest text-[#C25E3A]">
                  InStay Master Strategy &amp; Product Audit Blueprint
                </div>
                <h3 className="font-serif text-2xl font-bold text-[#1C1917] mt-1">
                  Industry Pain Points, Zero-Commission Margin Economics &amp; Friction Audit
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBlueprintModal(false)}
                className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] text-xs font-semibold text-[#57534E] hover:text-[#1C1917] cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#57534E]">
              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-2">
                <div className="font-bold text-[#1C1917] text-sm">
                  1. Post-Physical-Verification Rating System
                </div>
                <p className="leading-relaxed">
                  Unlike OTAs where anyone can upload edited photos and buy fake reviews, every InStay property undergoes a mandatory 42-point physical inspection (linen quality, bathroom hygiene, AC/Wi-Fi speed, CCTV safety, GST compliance) before receiving an InStay 3★, 4★, or 5★ Verified seal.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-2">
                <div className="font-bold text-[#1C1917] text-sm">
                  2. Zero-Commission Hotel Model &amp; Empty Inventory Monetization
                </div>
                <p className="leading-relaxed">
                  Hotel rooms are 100% perishable at night. A room with a ₹3,200 rack rate has a marginal servicing cost of ~₹450. InStay lets hotels accept private guest bids at ₹1,800–₹2,400 with 0% commission deduction—generating ₹1,350+ net profit per empty room without lowering public OTA prices.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-serif text-lg font-bold text-[#1C1917]">
                3. Unit Economics: How InStay Earns Money at 0% Hotel Commission
              </h4>
              <div className="overflow-x-auto border border-[#E7E0D5] rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F2] border-b border-[#E7E0D5] text-[#57534E]">
                    <tr>
                      <th className="p-3 font-semibold">Revenue Stream</th>
                      <th className="p-3 font-semibold">Who Pays</th>
                      <th className="p-3 font-semibold">Pricing</th>
                      <th className="p-3 font-semibold">Per-Booking / Monthly Yield</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D5]">
                    <tr>
                      <td className="p-3 font-semibold text-[#1C1917]">
                        Flat Bidding &amp; Escrow Convenience Fee
                      </td>
                      <td className="p-3">Guest</td>
                      <td className="p-3 font-mono">₹99 – ₹199 / booking</td>
                      <td className="p-3 font-mono text-[#1F6F54] font-semibold">
                        ₹135 avg net margin / booking
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold text-[#1C1917]">
                        Partner Desk &amp; Yield Auto-Pilot SaaS
                      </td>
                      <td className="p-3">Hotel Partner</td>
                      <td className="p-3 font-mono">₹2,999 / month</td>
                      <td className="p-3 font-mono text-[#1F6F54] font-semibold">
                        ₹35,988 ARR / hotel (92% gross margin)
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold text-[#1C1917]">
                        42-Point Physical Audit &amp; Rating Seal
                      </td>
                      <td className="p-3">Hotel Partner</td>
                      <td className="p-3 font-mono">₹4,999 / year</td>
                      <td className="p-3 font-mono text-[#1F6F54] font-semibold">
                        ₹3,200 net margin after field auditor payout
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold text-[#1C1917]">
                        B2B Corporate GST ITC Invoice + Instant Payout
                      </td>
                      <td className="p-3">Corporate Guest / Hotel</td>
                      <td className="p-3 font-mono">₹49 / invoice + 0.5% T+0</td>
                      <td className="p-3 font-mono text-[#1F6F54] font-semibold">
                        +₹22 blended contribution / booking
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-serif text-lg font-bold text-[#1C1917]">
                4. UX Friction Reduction &amp; Button-by-Button Simplification Audit
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[#57534E]">
                <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1">
                  <div className="font-bold text-[#1C1917]">Guest Portal Simplifications</div>
                  <p>
                    Added 1-Click Demo Login (9999900001 / 123456), Physical Rating Category selector (3★/4★/5★), direct hotel selection from the map drawer, and 1-tap Deluxe fallback when a tier has 0 rooms.
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1">
                  <div className="font-bold text-[#1C1917]">Partner Desk Simplifications</div>
                  <p>
                    Pre-loaded Hotel Diplomat (prop_bly_01) &amp; Pink City Heritage Inn (prop_jpr_01) with 1-Click PIN 8421 login, plus 1-Click Demo Fill on Self-Serve Onboarding with default OTP 123456.
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1">
                  <div className="font-bold text-[#1C1917]">Super Admin Simplifications</div>
                  <p>
                    Added 1-Click Super Admin Login (demo.admin@instay.in / TOTP 123456), deduplicated city zone counters, and persisted real-time audit logs across refreshes.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#E7E0D5]">
              <button
                type="button"
                onClick={() => setShowBlueprintModal(false)}
                className="px-5 py-2.5 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white text-xs font-semibold cursor-pointer"
              >
                Done Reading
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
