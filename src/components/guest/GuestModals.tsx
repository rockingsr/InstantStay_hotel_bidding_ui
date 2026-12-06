// GuestModals.tsx — Payment, OTP, and Install modals
import React, { useState, useEffect } from 'react';
import {
  Clock, ShieldCheck, ExternalLink, Copy, Check,
  CheckCircle2, RefreshCw, UserCheck, Download, CreditCard,
} from 'lucide-react';

const RAZORPAY_SDK_URL = 'https://checkout.razorpay.com/v1/checkout.js';

// ==============================================================================
// Razorpay SDK Dynamic Loader Hook
// ==============================================================================

function useRazorpayLoader() {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loaded || error) return;
    if ((window as unknown as Record<string, unknown>).Razorpay) { setLoaded(true); return; }

    const script = document.createElement('script');
    script.src = RAZORPAY_SDK_URL;
    script.async = true;
    script.onload = () => setLoaded(true);
    script.onerror = () => setError('Payment gateway failed to load');
    document.head.appendChild(script);
    return () => { script.remove(); };
  }, [loaded, error]);

  return { loaded, error };
}

// ==============================================================================
// Payment Modal Props
// ==============================================================================

interface PaymentOrder {
  booking_id?: string;
  payment_order_id?: string;
  order_id?: string;
  amount_paise?: number;
  gross_amount_paise?: number;
  hotelName?: string;
  roomType?: string;
  upi_intent_url?: string;
  upi_intent_uri?: string;
  payment_ttl_seconds?: number;
  taxes_and_splits?: {
    room_tariff?: string | number;
    gst_rate?: string | number;
    gst_amount?: string | number;
    platform_fee?: string | number;
  };
  amount?: string | number;
  hold_id?: string;
  gateway_key_id?: string;
  use_razorpay_checkout?: boolean;
  [key: string]: unknown;
}

interface PaymentModalProps {
  paymentOrder: PaymentOrder | null;
  paymentTtlSeconds: number;
  paymentModalOpen: boolean;
  setPaymentModalOpen: (open: boolean) => void;
  paymentQrDataUrl: string;
  b2bGstEnabled: boolean;
  setB2bGstEnabled: (enabled: boolean) => void;
  b2bCompanyName: string;
  setB2bCompanyName: (name: string) => void;
  b2bGstin: string;
  setB2bGstin: (gstin: string) => void;
  paymentError: string | null;
  isProcessingPayment: boolean;
  setIsProcessingPayment: (v: boolean) => void;
  handleCheckPaymentStatus: (bookingId?: string) => Promise<void>;
  copiedVpa: boolean;
  setCopiedVpa: (v: boolean) => void;
  setPaymentError: (e: string | null) => void;
  razorpayOrderId: string | null;
  amountPaise: number | null;
  bookingId?: string;
  useRazorpayCheckout?: boolean;
  onPaymentComplete: (data: Record<string, unknown>) => Promise<void>;
  guestToken: string | null;
  API_BASE: string;
}

export function PaymentModal({
  paymentOrder,
  paymentTtlSeconds,
  paymentModalOpen,
  setPaymentModalOpen,
  paymentQrDataUrl,
  b2bGstEnabled,
  setB2bGstEnabled,
  b2bCompanyName,
  setB2bCompanyName,
  b2bGstin,
  setB2bGstin,
  paymentError,
  isProcessingPayment,
  setIsProcessingPayment,
  handleCheckPaymentStatus,
  copiedVpa,
  setCopiedVpa,
  setPaymentError,
  razorpayOrderId,
  amountPaise,
  bookingId,
  useRazorpayCheckout = false,
  onPaymentComplete,
  guestToken,
  API_BASE,
}: PaymentModalProps) {
  const { loaded: razorpayLoaded, error: razorpayLoadError } = useRazorpayLoader();
  const [verifying, setVerifying] = useState(false);
  const razorpayKey = (typeof window !== 'undefined' && (window as unknown as Record<string, unknown>).__RAZORPAY_KEY_ID__ as string) || '';

  if (!paymentModalOpen || !paymentOrder) return null;

  const amountInr = (paymentOrder.gross_amount_paise ?? paymentOrder.amount_paise ?? 0) / 100;

  // Build Razorpay Checkout options
  const openRazorpayCheckout = () => {
    if (!(window as unknown as Record<string, unknown>).Razorpay) {
      setPaymentError('Payment gateway is loading. Please try again in a moment.');
      return;
    }
    if (!razorpayOrderId || !amountPaise) {
      setPaymentError('Payment details missing. Please go back and try again.');
      return;
    }

    const resolvedKey = razorpayKey || (paymentOrder.gateway_key_id as string);
    if (!resolvedKey) {
      setPaymentError('Payment gateway key is not configured.');
      return;
    }

    setVerifying(true);
    setPaymentError(null);

    const options: Record<string, unknown> = {
      key: resolvedKey,
      amount: amountPaise,
      currency: 'INR',
      name: 'InStay Escrow',
      description: `Booking ${bookingId || paymentOrder.booking_id || ''}`,
      order_id: razorpayOrderId,
      handler: async function (response: Record<string, string>) {
        try {
          const res = await fetch(`${API_BASE}/api/v1/payments/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${guestToken}` },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              amount_paise: amountPaise,
            }),
          });
          const data = await res.json() as Record<string, unknown>;
          if (!res.ok) throw new Error((data.detail as string) || 'Payment verification failed');

          if (data.status === 'CONFIRMED') {
            await onPaymentComplete(data);
          } else if (data.status === 'AMOUNT_MISMATCH') {
            const expected = data.expected_paise as number;
            const received = data.received_paise as number;
            setPaymentError(`Amount mismatch: expected ₹${expected / 100}, charged ₹${received / 100}`);
            setVerifying(false);
          } else if (data.status === 'ALREADY_CONFIRMED') {
            await handleCheckPaymentStatus(bookingId);
          } else {
            setPaymentError('Payment pending verification via bank webhook...');
            setVerifying(false);
          }
        } catch (e) {
          const message = e instanceof Error ? e.message : 'Verification failed. Webhook will confirm shortly.';
          setPaymentError(message);
          setVerifying(false);
        }
      },
      prefill: { name: '', email: '', contact: '' },
      theme: { color: '#10b981' },
      modal: {
        ondismiss: function () {
          setVerifying(false);
          setIsProcessingPayment(false);
          setPaymentError('Payment cancelled. Your room hold expires in ' + paymentTtlSeconds + 's.');
        },
      },
    };

    try {
      // @ts-expect-error — Razorpay SDK global
      const rzp = new window.Razorpay(options);
      rzp.open();
      rzp.on('payment.failed', function (response: Record<string, unknown>) {
        setVerifying(false);
        const desc = (response.error as Record<string, unknown>)?.description as string;
        setPaymentError('Payment failed: ' + (desc || 'Unknown error'));
      });
    } catch {
      setVerifying(false);
      setPaymentError('Failed to initialize payment gateway.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 animate-in fade-in"
      onClick={() => setPaymentModalOpen(false)}
    >
      <div
        className="bg-[#0b0e14] border border-emerald-500/40 rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-[0_0_50px_rgba(16,185,129,0.2)] text-left relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-black text-white text-sm">
                {useRazorpayCheckout ? 'Secure Payment' : 'YouPI-PG Escrow'}
              </h4>
              <p className="text-[10px] text-zinc-400">
                {useRazorpayCheckout ? 'Razorpay · Cards, UPI, Wallets' : 'Instant Peer-to-Peer UPI Settlement'}
              </p>
            </div>
          </div>
          <div className={`px-2.5 py-1 rounded-xl border flex items-center gap-1.5 font-mono text-xs font-bold ${
            paymentTtlSeconds < 30
              ? 'bg-rose-950/80 border-rose-600 text-rose-300 animate-pulse'
              : 'bg-zinc-900 border-zinc-700 text-emerald-400'
          }`}>
            <Clock className="w-3.5 h-3.5" />
            <span>{Math.floor(paymentTtlSeconds / 60)}:{String(paymentTtlSeconds % 60).padStart(2, '0')}</span>
          </div>
        </div>

        {/* Property + Amount */}
        <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3 flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-mono text-zinc-400 block">Selected Property</span>
            <span className="font-bold text-white text-xs block">{paymentOrder?.hotelName || 'Bareilly Partner Hotel'}</span>
            <span className="text-[11px] text-emerald-400 font-semibold">{paymentOrder?.roomType || 'Deluxe Room'}</span>
          </div>
          <div className="text-right">
            <span className="text-[10px] uppercase font-mono text-zinc-400 block">Total Due</span>
            <span className="font-black font-mono text-lg text-[#a3e635]">
              ₹{amountInr.toFixed(0)}
            </span>
          </div>
        </div>

        {/* Tax Breakdown */}
        <div className="bg-zinc-950/80 border border-zinc-800 rounded-xl p-2.5 space-y-1 text-[11px] font-mono">
          <div className="flex justify-between text-zinc-400">
            <span>Room Tariff (Net Bid):</span>
            <span>₹{paymentOrder.taxes_and_splits?.room_tariff ?? paymentOrder.amount}</span>
          </div>
          <div className="flex justify-between text-zinc-400">
            <span>Statutory GST ({paymentOrder.taxes_and_splits?.gst_rate}% slab):</span>
            <span>+ ₹{paymentOrder.taxes_and_splits?.gst_amount}</span>
          </div>
          <div className="flex justify-between text-emerald-400 font-bold border-t border-zinc-800 pt-1">
            <span>Platform Fee:</span>
            <span>₹{paymentOrder.taxes_and_splits?.platform_fee ?? paymentOrder.amount}</span>
          </div>
        </div>

        {/* Razorpay Checkout Button (Primary) */}
        {useRazorpayCheckout && razorpayOrderId && (
          <div>
            {razorpayLoadError ? (
              <div className="p-2 rounded-xl bg-amber-950/80 border border-amber-700 text-amber-200 text-[11px] font-mono mb-2">
                {razorpayLoadError}
              </div>
            ) : (
              <button
                onClick={openRazorpayCheckout}
                disabled={isProcessingPayment || verifying || !razorpayLoaded}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:opacity-95 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {verifying ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <CreditCard className="w-4 h-4" />
                )}
                <span>Pay ₹{amountInr.toFixed(0)} with Razorpay</span>
              </button>
            )}
            <p className="text-[9px] text-zinc-500 text-center mt-1.5">
              Cards · UPI · Netbanking · Wallets · EMIs
            </p>
          </div>
        )}

        {/* UPI QR Code Panel (Fallback) */}
        <div className="text-center bg-black/40 border border-zinc-800/80 rounded-2xl p-3.5 space-y-2.5">
          <div className="inline-block p-2 bg-white rounded-xl shadow-lg">
            {paymentQrDataUrl ? (
              <img src={paymentQrDataUrl} alt="UPI QR Code" className="w-36 h-36 mx-auto" />
            ) : (
              <div className="w-36 h-36 flex items-center justify-center text-zinc-400 text-xs">Generating QR...</div>
            )}
          </div>
          <div className="flex items-center justify-center gap-2">
            <span className="text-[11px] font-mono text-zinc-300 bg-zinc-900 px-2 py-1 rounded-lg border border-zinc-800">
              instay.escrow@icici
            </span>
            <button
              onClick={() => {
                navigator.clipboard?.writeText('instay.escrow@icici');
                setCopiedVpa(true);
                setTimeout(() => setCopiedVpa(false), 2000);
              }}
              className="p-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
              title="Copy VPA"
            >
              {copiedVpa ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          <p className="text-[10px] text-zinc-400">Or scan using any UPI App (GPay, PhonePe, Paytm, CRED)</p>
        </div>

        {/* UPI Deep Link */}
        {paymentOrder.upi_intent_uri && useRazorpayCheckout && (
          <a
            href={paymentOrder.upi_intent_uri as string}
            className="w-full py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 font-mono text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Open in UPI App (Direct)</span>
          </a>
        )}

        {/* B2B GST Toggle */}
        <div className="bg-zinc-950/80 border border-zinc-800 rounded-xl p-3 space-y-2 text-left font-mono text-xs">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-zinc-300 font-bold">Add Business GSTIN (ITC Claim)</span>
            <input
              type="checkbox"
              checked={b2bGstEnabled}
              onChange={(e) => setB2bGstEnabled(e.target.checked)}
              className="h-4 w-4 rounded bg-black border-zinc-700 text-[#a3e635]"
            />
          </label>
          {b2bGstEnabled && (
            <div className="space-y-2 pt-2 border-t border-zinc-800 animate-in fade-in">
              <input
                type="text"
                value={b2bCompanyName}
                onChange={(e) => setB2bCompanyName(e.target.value)}
                placeholder="Company / Business Name"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#a3e635]"
              />
              <input
                type="text"
                value={b2bGstin}
                onChange={(e) => setB2bGstin(e.target.value.toUpperCase())}
                placeholder="15-Digit GSTIN (e.g. 09AAACB1234Z1Z5)"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white uppercase outline-none focus:border-[#a3e635]"
                maxLength={15}
              />
            </div>
          )}
        </div>

        {paymentError && (
          <div className="p-2 rounded-xl bg-red-950/80 border border-red-700 text-red-200 text-[11px] font-mono">
            {paymentError}
          </div>
        )}

        <div className="space-y-2">
          {!useRazorpayCheckout && (
            <a
              href={paymentOrder.upi_intent_uri}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-[#a3e635] hover:opacity-95 text-black font-black text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer transition active:scale-95"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open in UPI App (GPay / PhonePe / Paytm)</span>
            </a>
          )}

          <button
            onClick={() => handleCheckPaymentStatus(paymentOrder.booking_id)}
            disabled={isProcessingPayment || verifying}
            className="w-full py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-emerald-500/40 text-emerald-300 font-mono text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
          >
            {isProcessingPayment || verifying ? (
              <RefreshCw className="w-3 h-3 animate-spin" />
            ) : (
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
            )}
            <span>Verify Payment Status</span>
          </button>

          <button
            onClick={() => {
              setPaymentModalOpen(false);
              setIsProcessingPayment(false);
              setPaymentError(null);
            }}
            className="w-full py-1 text-center text-[11px] font-mono text-zinc-500 hover:text-zinc-300 cursor-pointer"
          >
            Cancel & return to bids
          </button>
        </div>
      </div>
    </div>
  );
}

// OTP Login Modal Props
interface OtpModalProps {
  showOtpModal: boolean;
  setShowOtpModal: (v: boolean) => void;
  otpStep: 'phone' | 'otp';
  setOtpStep: (step: 'phone' | 'otp') => void;
  guestPhone: string;
  setGuestPhone: (phone: string) => void;
  guestOtp: string;
  setGuestOtp: (otp: string) => void;
  handleSendGuestOtp: (e?: React.FormEvent) => Promise<void>;
  handleVerifyGuestOtp: (e?: React.FormEvent) => Promise<void>;
}

export function OtpModal({
  showOtpModal,
  setShowOtpModal,
  otpStep,
  setOtpStep,
  guestPhone,
  setGuestPhone,
  guestOtp,
  setGuestOtp,
  handleSendGuestOtp,
  handleVerifyGuestOtp,
}: OtpModalProps) {
  if (!showOtpModal) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-[#111722] border border-zinc-700 rounded-3xl p-6 max-w-xs w-full space-y-4 shadow-2xl text-left font-sans">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#a3e635]/20 border border-[#a3e635]/40 flex items-center justify-center text-[#a3e635]">
              <UserCheck className="w-4 h-4" />
            </div>
            <h4 className="font-bold text-white text-sm">Guest Verification</h4>
          </div>
          <button onClick={() => setShowOtpModal(false)} className="text-zinc-500 hover:text-white">✕</button>
        </div>

        <p className="text-xs text-zinc-400">
          Zero-friction phone sign-in. Required for locking bids and claiming your room keycard.
        </p>

        {otpStep === 'phone' ? (
          <form onSubmit={handleSendGuestOtp} className="space-y-3 font-mono">
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1 font-bold">Indian Mobile (+91):</label>
              <input
                type="tel"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                placeholder="+919876543210"
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-[#a3e635]"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#a3e635] text-black font-bold text-xs shadow hover:bg-[#bef264] active:scale-95 transition"
            >
              Send 6-Digit OTP
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyGuestOtp} className="space-y-3 font-mono">
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1 font-bold">Enter 6-Digit OTP:</label>
              <input
                type="text"
                value={guestOtp}
                onChange={(e) => setGuestOtp(e.target.value)}
                placeholder="6-digit OTP"
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-center text-lg text-white font-mono tracking-widest outline-none focus:border-[#a3e635]"
                maxLength={6}
                required
                autoFocus
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOtpStep('phone')}
                className="px-3 py-2 bg-zinc-800 text-zinc-400 hover:text-white rounded-xl text-xs flex-1"
              >
                Back
              </button>
              <button
                type="submit"
                className="px-3 py-2 bg-[#a3e635] text-black font-bold rounded-xl text-xs flex-1 active:scale-95 transition"
              >
                Verify & Enter
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// Install Help Modal Props
interface InstallHelpModalProps {
  showInstallHelp: boolean;
  setShowInstallHelp: (v: boolean) => void;
}

export function InstallHelpModal({
  showInstallHelp,
  setShowInstallHelp,
}: InstallHelpModalProps) {
  if (!showInstallHelp) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
      onClick={() => setShowInstallHelp(false)}
    >
      <div
        className="bg-[#111722] border border-zinc-700 rounded-3xl p-6 max-w-xs w-full space-y-4 shadow-2xl text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-[#a3e635]/20 border border-[#a3e635]/40 flex items-center justify-center text-[#a3e635]">
            <Download className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-bold text-white text-sm">Install InStay App</h4>
            <p className="text-[11px] text-zinc-400">Add to your Phone Home Screen</p>
          </div>
        </div>

        <div className="space-y-3 text-xs text-zinc-300">
          <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1">
            <span className="font-bold text-[#a3e635] text-[11px] block">For Apple iPhone (iOS Safari):</span>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              1. Tap the <strong>Share</strong> icon (square with arrow) at the bottom.<br />
              2. Scroll down and tap <strong>"Add to Home Screen"</strong>.<br />
              3. Tap <strong>Add</strong> in the top right.
            </p>
          </div>

          <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1">
            <span className="font-bold text-[#a3e635] text-[11px] block">For Android (Chrome):</span>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              1. Tap the <strong>three dots (⋮)</strong> menu in Chrome.<br />
              2. Tap <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowInstallHelp(false)}
          className="w-full py-2.5 rounded-xl bg-[#a3e635] text-black font-bold text-xs shadow hover:bg-[#bef264] active:scale-95 transition"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
