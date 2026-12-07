// LaunchHub.tsx — Launch hub for all InStay v7.1 portal apps (guest, partner, admin)
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Smartphone, Tablet, Building2, ArrowUpRight,
  Compass, QrCode, Copy, Check, ShieldCheck,
} from 'lucide-react';
import QRCode from 'qrcode';

export type HubRoute = 'guest' | 'partner' | 'admin' | 'partner/onboard';

interface LaunchHubProps {
  onNavigate?: (route: HubRoute) => void;
}

export default function LaunchHub({ onNavigate }: LaunchHubProps) {
  const routerNavigate = useNavigate();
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

  const origin = window.location.origin;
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
      .catch((err: unknown) => console.error('Failed to generate QR code:', err));
  }, [lanMobileUrl]);

  const copyUrl = (text: string, setFn: (v: boolean) => void): void => {
    navigator.clipboard.writeText(text);
    setFn(true);
    setTimeout(() => setFn(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] flex flex-col font-sans p-4 sm:p-8">
      <div className="max-w-6xl w-full mx-auto space-y-8 my-auto">
        {/* Editorial Brand Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#C25E3A]/10 border border-[#C25E3A]/25 text-[#C25E3A] text-xs font-semibold tracking-wide uppercase">
            <Compass className="w-3.5 h-3.5" /> InStay Hospitality Exchange v7.1
          </div>
          <h1 className="text-3xl sm:text-5xl font-serif font-bold text-[#1C1917] tracking-tight">
            Production 3-Sided Bidding Exchange
          </h1>
          <p className="text-sm sm:text-base text-[#57534E] max-w-2xl mx-auto leading-relaxed">
            Location-agnostic real-time hospitality reverse-auction platform. Launch the Guest Mobile App, Hotel Desk Dispatch Console, or Global Admin Control Plane anywhere in the world.
          </p>
        </div>

        {/* 3 Primary Portal Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Card 1: Guest Mobile App */}
          <div className="p-6 rounded-3xl bg-white border border-[#E7E0D5] hover:border-[#C25E3A]/60 transition-all group flex flex-col justify-between shadow-sm hover:shadow-md">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-[#C25E3A]/10 border border-[#C25E3A]/25 flex items-center justify-center text-[#C25E3A]">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-[#E7E0D5] text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
                  <QrCode className="w-3 h-3 text-[#C25E3A]" />
                  <span>PWA &amp; Native</span>
                </div>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C25E3A]">
                  Guest Experience • Mobile-First
                </span>
                <h2 className="text-xl font-serif font-bold text-[#1C1917] mt-1">
                  Guest Mobile App
                </h2>
                <p className="text-xs text-[#57534E] mt-2 leading-relaxed">
                  Worldwide GPS-powered hotel discovery with expandable search radius, 60-second reverse auctions across canonical room tiers, complimentary auto-upgrades, and Razorpay checkout.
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
                      <img src={qrCodeUrl} alt="Scan to open on phone" className="w-14 h-14 rounded-lg" />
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
                        onClick={() => copyUrl(lanMobileUrl, setCopiedLan)}
                        className="text-[10px] text-[#57534E] hover:text-[#1C1917] px-2 py-0.5 rounded-lg bg-white border border-[#E7E0D5] flex items-center gap-1"
                      >
                        {copiedLan ? <Check className="w-2.5 h-2.5 text-[#1F6F54]" /> : <Copy className="w-2.5 h-2.5" />}
                        <span>{copiedLan ? 'Copied' : 'Copy'}</span>
                      </button>
                      <button
                        onClick={() => setShowQrModal(true)}
                        className="text-[10px] text-[#C25E3A] hover:underline font-semibold flex items-center gap-1"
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
                className="py-2.5 px-3 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#E7E0D5] text-[#1C1917] font-semibold text-xs transition"
              >
                Preview Mobile UI
              </button>
              <button
                onClick={() => handleNavigate('guest')}
                className="py-2.5 px-4 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition"
              >
                <span>Launch App</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Card 2: Hotel Front-Desk Platform */}
          <div className="p-6 rounded-3xl bg-white border border-[#E7E0D5] hover:border-[#1F6F54]/60 transition-all group flex flex-col justify-between shadow-sm hover:shadow-md">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-[#1F6F54]/10 border border-[#1F6F54]/25 flex items-center justify-center text-[#1F6F54]">
                  <Tablet className="w-6 h-6" />
                </div>
                <div className="px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-[#E7E0D5] text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
                  Desk &amp; Tablet
                </div>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1F6F54]">
                  Partner Supply • Front Desk
                </span>
                <h2 className="text-xl font-serif font-bold text-[#1C1917] mt-1">
                  Hotel Desk Dispatch Console
                </h2>
                <p className="text-xs text-[#57534E] mt-2 leading-relaxed">
                  Real-time trading desk for hotel receptionists and managers. Live incoming bid stream, instant counter offers with perks, Auto-Pilot floor rules with auto-upgrade, and check-in verification.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[#57534E] text-[10px] font-semibold uppercase tracking-wider">
                  <span>Desk Console URL</span>
                  <button
                    onClick={() => copyUrl(partnerUrl, setCopiedPartner)}
                    className="text-[#1F6F54] hover:underline flex items-center gap-1 normal-case text-[10px] font-semibold"
                  >
                    {copiedPartner ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
                    <span>{copiedPartner ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="text-[#1C1917] font-mono font-semibold break-all select-all text-[11px]">
                  {partnerUrl}
                </div>
                <div className="text-[10px] text-[#57534E]">
                  Live sync with daily room allotments &amp; WebSocket status alerts.
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[#E7E0D5] flex items-center justify-between">
              <span className="text-xs text-[#57534E] font-mono">Route: /partner</span>
              <button
                onClick={() => handleNavigate('partner')}
                className="py-2.5 px-4 rounded-xl bg-[#1F6F54] hover:bg-[#185943] text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition"
              >
                <span>Launch Console</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Card 3: Global Admin Control Plane */}
          <div className="p-6 rounded-3xl bg-white border border-[#E7E0D5] hover:border-[#B45309]/60 transition-all group flex flex-col justify-between shadow-sm hover:shadow-md">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-[#B45309]/10 border border-[#B45309]/25 flex items-center justify-center text-[#B45309]">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div className="px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-[#E7E0D5] text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
                  Super Admin
                </div>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B45309]">
                  Governance • Global Operations
                </span>
                <h2 className="text-xl font-serif font-bold text-[#1C1917] mt-1">
                  Global Admin Control Plane
                </h2>
                <p className="text-xs text-[#57534E] mt-2 leading-relaxed">
                  Discover hotels worldwide via Google Places, onboard properties in one click with front-desk PIN provisioning, activate any city zone, manage KYC &amp; finance, and operate circuit breakers.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[#57534E] text-[10px] font-semibold uppercase tracking-wider">
                  <span>Admin Control URL</span>
                  <button
                    onClick={() => copyUrl(adminUrl, setCopiedAdmin)}
                    className="text-[#B45309] hover:underline flex items-center gap-1 normal-case text-[10px] font-semibold"
                  >
                    {copiedAdmin ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
                    <span>{copiedAdmin ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="text-[#1C1917] font-mono font-semibold break-all select-all text-[11px]">
                  {adminUrl}
                </div>
                <div className="text-[10px] text-[#57534E]">
                  Activates live markets as soon as one verified partner hotel is online.
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[#E7E0D5] flex items-center justify-between">
              <span className="text-xs text-[#57534E] font-mono">Route: /admin</span>
              <button
                onClick={() => handleNavigate('admin')}
                className="py-2.5 px-4 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition"
              >
                <span>Launch Admin Plane</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Secondary Option: Self-Serve Partner Onboarding */}
        <div>
          <button
            onClick={() => handleNavigate('partner/onboard')}
            className="w-full p-4 rounded-2xl bg-white hover:bg-[#FAF7F2] border border-[#E7E0D5] hover:border-[#C25E3A]/40 text-left flex items-center justify-between transition shadow-xs group"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-center justify-center text-[#57534E] group-hover:text-[#C25E3A] transition">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#1C1917]">Hotel Partner Onboarding</h3>
                <p className="text-xs text-[#57534E]">
                  Register a hotel property, submit KYC &amp; bank details, and enroll front-desk staff
                </p>
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-[#57534E] group-hover:text-[#C25E3A] transition" />
          </button>
        </div>
      </div>

      {/* QR Code Modal */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1917]/50 backdrop-blur-sm flex items-center justify-center p-4"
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
              onClick={() => setShowQrModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-xs transition"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
