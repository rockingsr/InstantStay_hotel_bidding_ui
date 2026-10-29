import React, { useState, useEffect } from 'react';
import {
  Smartphone, Tablet, SplitSquareVertical, Layers, ArrowUpRight,
  Zap, Radio, ShieldCheck, QrCode, Copy, Check, ExternalLink, Download,
  Sparkles, CheckCircle2, ChevronRight, ShieldAlert
} from 'lucide-react';
import QRCode from 'qrcode';

export default function LaunchHub({ onNavigate }) {
  const [copiedMobile, setCopiedMobile] = useState(false);
  const [copiedLan, setCopiedLan] = useState(false);
  const [copiedAdmin, setCopiedAdmin] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [showQrModal, setShowQrModal] = useState(false);

  const host = window.location.hostname || 'localhost';
  const port = window.location.port || '5173';
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  const lanHost = isLocal ? '192.168.1.7' : host;

  const localMobileUrl = `http://${host}:${port}/guest`;
  const lanMobileUrl = `http://${lanHost}:${port}/guest`;
  const partnerUrl = `http://${host}:${port}/partner`;
  const adminUrl = `http://${host}:${port}/admin`;

  useEffect(() => {
    QRCode.toDataURL(lanMobileUrl, {
      margin: 1,
      width: 220,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    })
      .then((url) => setQrCodeUrl(url))
      .catch((err) => console.error('Failed to generate QR code:', err));
  }, [lanMobileUrl]);

  const copyUrl = (text, setFn) => {
    navigator.clipboard.writeText(text);
    setFn(true);
    setTimeout(() => setFn(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#07090e] text-zinc-100 flex flex-col font-sans p-4 sm:p-8">
      <div className="max-w-6xl w-full mx-auto space-y-8 my-auto">
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#a3e635]/15 border border-[#a3e635]/30 text-[#a3e635] text-xs font-mono font-bold">
            <Zap className="w-3.5 h-3.5" /> IN-STAY ARCHITECTURAL RUNTIME v3.0
          </div>
          <h1 className="text-4xl sm:text-5xl font-black text-white tracking-tight">
            Production 3-Sided Bidding Exchange
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto">
            High-frequency hospitality reverse-auction platform. Launch and test the Guest Mobile App, Hotel Desk Dispatch Console, and Global Admin Control Plane.
          </p>
        </div>

        {/* 3 Primary Enterprise App Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Card 1: Guest Mobile App */}
          <div className="p-6 rounded-3xl bg-gradient-to-b from-[#111722] to-[#0d1017] border-2 border-zinc-800 hover:border-[#a3e635] transition-all group flex flex-col justify-between shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 transform translate-x-3 -translate-y-3">
              <div className="w-24 h-24 bg-[#a3e635]/5 rounded-full blur-2xl pointer-events-none" />
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/40 flex items-center justify-center text-[#a3e635]">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-800/80 border border-zinc-700 text-[10px] font-mono text-zinc-300">
                  <Download className="w-3 h-3 text-[#a3e635]" />
                  <span>PWA & Native</span>
                </div>
              </div>

              <div>
                <span className="text-[11px] font-mono uppercase text-[#a3e635] font-bold">
                  Demand Node • Moving Traveler
                </span>
                <h2 className="text-xl font-bold text-white mt-1">
                  Guest Mobile App
                </h2>
                <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                  Full-screen mobile web experience designed for smartphones. Features interactive Uber H3 hex map, Highway Corridor lookahead, live 60s reverse-auction offer stack, and Edge-KYC check-in pass.
                </p>
              </div>

              {/* QR Code & Phone URL Box */}
              <div className="p-3 rounded-2xl bg-black/60 border border-zinc-800 space-y-2.5 font-mono text-xs">
                <div className="flex items-center gap-2.5">
                  {qrCodeUrl ? (
                    <div
                      onClick={() => setShowQrModal(true)}
                      className="cursor-pointer bg-white p-1 rounded-xl shrink-0 hover:scale-105 transition shadow-md"
                      title="Click to enlarge QR code"
                    >
                      <img src={qrCodeUrl} alt="Scan to open on phone" className="w-14 h-14 rounded-lg" />
                    </div>
                  ) : (
                    <div className="w-14 h-14 bg-zinc-800 rounded-xl flex items-center justify-center shrink-0">
                      <QrCode className="w-6 h-6 text-zinc-500" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="text-[9px] text-zinc-400 font-sans font-semibold">
                      PHONE CAMERA SCAN:
                    </div>
                    <div className="text-[11px] text-[#a3e635] font-bold truncate">
                      {lanMobileUrl}
                    </div>
                    <div className="flex items-center gap-2 pt-0.5 font-sans">
                      <button
                        onClick={() => copyUrl(lanMobileUrl, setCopiedLan)}
                        className="text-[9px] text-zinc-300 hover:text-white px-2 py-0.5 rounded bg-zinc-800 flex items-center gap-1"
                      >
                        {copiedLan ? <Check className="w-2.5 h-2.5 text-[#a3e635]" /> : <Copy className="w-2.5 h-2.5" />}
                        <span>{copiedLan ? 'Copied' : 'Copy'}</span>
                      </button>
                      <button
                        onClick={() => setShowQrModal(true)}
                        className="text-[9px] text-[#a3e635] hover:underline flex items-center gap-1"
                      >
                        <QrCode className="w-2.5 h-2.5" />
                        <span>Enlarge</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-zinc-800/80 flex items-center justify-between">
              <span className="text-xs text-zinc-400 font-mono">Route: /guest</span>
              <button
                onClick={() => onNavigate('guest')}
                className="py-2 px-4 rounded-xl bg-[#a3e635] text-black font-black text-xs flex items-center gap-1.5 shadow active:scale-95 transition"
              >
                <span>Launch App</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Card 2: Hotel Counter Platform */}
          <div className="p-6 rounded-3xl bg-gradient-to-b from-[#111722] to-[#0d1017] border-2 border-zinc-800 hover:border-sky-400 transition-all group flex flex-col justify-between shadow-xl">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-sky-500/10 border border-sky-400/40 flex items-center justify-center text-sky-400">
                <Tablet className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[11px] font-mono uppercase text-sky-400 font-bold">
                  Supply Node • Fixed Hotel Property
                </span>
                <h2 className="text-xl font-bold text-white mt-1">
                  Hotel Desk Dispatch Console
                </h2>
                <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                  Desktop & tablet trading desk for receptionists and night managers. Real-time incoming bid order book with audio-visual radar, 1-click counter perks, and live Auto-Pilot sliders.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-black/60 border border-zinc-800 space-y-1.5 font-mono text-xs">
                <div className="flex items-center justify-between text-zinc-400 text-[10px] font-sans">
                  <span>DESK CONSOLE URL:</span>
                  <button
                    onClick={() => copyUrl(partnerUrl, setCopiedMobile)}
                    className="text-sky-400 hover:underline flex items-center gap-1 font-sans text-[10px]"
                  >
                    {copiedMobile ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
                    <span>{copiedMobile ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="text-sky-400 font-bold break-all select-all text-[11px]">
                  {partnerUrl}
                </div>
                <div className="text-[9px] text-zinc-500 font-sans">
                  Live sync with PMS & STAAH Channel Switch.
                </div>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-zinc-800/80 flex items-center justify-between">
              <span className="text-xs text-zinc-400 font-mono">Route: /partner</span>
              <button
                onClick={() => onNavigate('partner')}
                className="py-2 px-4 rounded-xl bg-sky-400 text-black font-black text-xs flex items-center gap-1.5 shadow active:scale-95 transition"
              >
                <span>Launch Console</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Card 3: Global Admin Control Plane */}
          <div className="p-6 rounded-3xl bg-gradient-to-b from-[#111722] to-[#0d1017] border-2 border-zinc-800 hover:border-amber-400 transition-all group flex flex-col justify-between shadow-xl">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-400/40 flex items-center justify-center text-amber-400">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[11px] font-mono uppercase text-amber-400 font-bold">
                  Governance Node • Platform Ops
                </span>
                <h2 className="text-xl font-bold text-white mt-1">
                  Global Admin Control Plane
                </h2>
                <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                  Real-time operations console to dynamically toggle city geofences (Bareilly, Lucknow), trigger emergency circuit breakers with soft-hold purge, and verify partner hotel KYC queues.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-black/60 border border-zinc-800 space-y-1.5 font-mono text-xs">
                <div className="flex items-center justify-between text-zinc-400 text-[10px] font-sans">
                  <span>ADMIN CONTROL PLANE URL:</span>
                  <button
                    onClick={() => copyUrl(adminUrl, setCopiedAdmin)}
                    className="text-amber-400 hover:underline flex items-center gap-1 font-sans text-[10px]"
                  >
                    {copiedAdmin ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
                    <span>{copiedAdmin ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="text-amber-400 font-bold break-all select-all text-[11px]">
                  {adminUrl}
                </div>
                <div className="text-[9px] text-zinc-500 font-sans">
                  Enforces geofence gatekeeping on all mobile bids.
                </div>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-zinc-800/80 flex items-center justify-between">
              <span className="text-xs text-zinc-400 font-mono">Route: /admin</span>
              <button
                onClick={() => onNavigate('admin')}
                className="py-2 px-4 rounded-xl bg-amber-400 text-black font-black text-xs flex items-center gap-1.5 shadow active:scale-95 transition"
              >
                <span>Launch Admin Plane</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Secondary Options: Split View & Atomic UI Kit */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            onClick={() => onNavigate('split')}
            className="p-4 rounded-2xl bg-zinc-900/80 hover:bg-zinc-800/90 border border-zinc-800 text-left flex items-center justify-between transition group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-300 group-hover:text-[#a3e635]">
                <SplitSquareVertical className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Split Simulator (1-Screen Demo)</h3>
                <p className="text-xs text-zinc-400">Side-by-side view to test both guest & hotel on one desktop</p>
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-zinc-500 group-hover:text-white" />
          </button>

          <button
            onClick={() => onNavigate('atoms')}
            className="p-4 rounded-2xl bg-zinc-900/80 hover:bg-zinc-800/90 border border-zinc-800 text-left flex items-center justify-between transition group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-300 group-hover:text-[#a3e635]">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Atomic UI Kit (oymyakon_atoms)</h3>
                <p className="text-xs text-zinc-400">Atoms, Molecules, and Native C++ JNI bridge specs</p>
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-zinc-500 group-hover:text-white" />
          </button>
        </div>
      </div>

      {/* QR Code Modal */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="bg-[#111722] border border-zinc-700 rounded-3xl p-6 max-w-sm w-full space-y-4 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-white">Scan with Mobile Phone</h3>
            <p className="text-xs text-zinc-400">
              Make sure your phone is connected to the same Wi-Fi network:
            </p>
            <div className="bg-white p-4 rounded-2xl inline-block shadow-inner">
              <img src={qrCodeUrl} alt="QR Code" className="w-56 h-56 mx-auto" />
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 font-mono text-xs text-[#a3e635] break-all">
              {lanMobileUrl}
            </div>
            <button
              onClick={() => setShowQrModal(false)}
              className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
