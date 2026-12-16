// GuestModals.tsx — Payment (Razorpay Checkout SDK + UPI fallback), OTP, and Install modals
import React, { useState, useEffect } from 'react';
import {
  Clock,
  ShieldCheck,
  ExternalLink,
  Copy,
  Check,
  CheckCircle2,
  RefreshCw,
  UserCheck,
  Download,
  CreditCard,
  X,
} from 'lucide-react';

const RAZORPAY_SDK_URL = 'https://checkout.razorpay.com/v1/checkout.js';

function useRazorpayLoader(shouldLoad: boolean) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!shouldLoad || loaded || error) return;
    if ((window as unknown as Record<string, unknown>).Razorpay) {
      setLoaded(true);
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SDK_URL;
    script.async = true;
    script.onload = () => setLoaded(true);
    script.onerror = () => setError('Payment gateway failed to load');
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [shouldLoad, loaded, error]);

  return { loaded, error };
}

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
  razorpay_key_id?: string;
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
  const { loaded: razorpayLoaded, error: razorpayLoadError } = useRazorpayLoader(
    Boolean(paymentModalOpen && useRazorpayCheckout),
  );
  const [verifying, setVerifying] = useState(false);
  const razorpayKey =
    (typeof window !== 'undefined' &&
      ((window as unknown as Record<string, unknown>).__RAZORPAY_KEY_ID__ as string)) ||
    '';

  if (!paymentModalOpen || !paymentOrder) return null;

  const amountInr = (paymentOrder.gross_amount_paise ?? paymentOrder.amount_paise ?? 0) / 100;
  const upiHref = paymentOrder.upi_intent_uri || paymentOrder.upi_intent_url;

  const openRazorpayCheckout = () => {
    if (!(window as unknown as Record<string, unknown>).Razorpay) {
      setPaymentError('Payment gateway is loading. Please try again in a moment.');
      return;
    }
    if (!razorpayOrderId || !amountPaise) {
      setPaymentError('Payment details missing. Please go back and try again.');
      return;
    }

    const resolvedKey =
      razorpayKey ||
      (paymentOrder.razorpay_key_id as string) ||
      (paymentOrder.gateway_key_id as string);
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
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${guestToken}`,
            },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              amount_paise: amountPaise,
            }),
          });
          const data = (await res.json()) as Record<string, unknown>;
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
          const message =
            e instanceof Error ? e.message : 'Verification failed. Webhook will confirm shortly.';
          setPaymentError(message);
          setVerifying(false);
        }
      },
      prefill: { name: '', email: '', contact: '' },
      theme: { color: '#C25E3A' },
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
      className="fixed inset-0 z-50 bg-[#1C1917]/50 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto"
      onClick={() => setPaymentModalOpen(false)}
    >
      <div
        className="bg-white border border-[#E7E0D5] rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-xl text-left relative my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E7E0D5] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#1F6F54]/10 border border-[#1F6F54]/20 flex items-center justify-center text-[#1F6F54]">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-[#1C1917] text-sm">
                {useRazorpayCheckout ? 'Secure Escrow Checkout' : 'Instant UPI Escrow'}
              </h4>
              <p className="text-[11px] text-[#57534E]">
                {useRazorpayCheckout ? 'Razorpay · Cards, UPI, Netbanking' : 'Direct UPI Settlement'}
              </p>
            </div>
          </div>
          <div
            className={`px-2.5 py-1 rounded-xl border flex items-center gap-1 font-mono tabular-nums text-xs font-bold ${
              paymentTtlSeconds < 30
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-[#FAF7F2] border-[#E7E0D5] text-[#C25E3A]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>
              {Math.floor(paymentTtlSeconds / 60)}:{String(paymentTtlSeconds % 60).padStart(2, '0')}
            </span>
          </div>
        </div>

        {/* Property + Amount */}
        <div className="bg-[#FAF7F2] border border-[#E7E0D5] rounded-2xl p-3.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] uppercase font-mono text-[#57534E] block">Selected Stay</span>
            <span className="font-bold text-[#1C1917] text-sm block truncate">
              {paymentOrder?.hotelName || 'Verified Partner Hotel'}
            </span>
            <span className="text-xs text-[#1F6F54] font-semibold">
              {paymentOrder?.roomType || 'Deluxe Room'}
            </span>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[10px] uppercase font-mono text-[#57534E] block">Total Due</span>
            <span className="font-bold font-mono tabular-nums text-xl text-[#1C1917]">
              ₹{Math.round(amountInr).toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Tax Breakdown */}
        <div className="bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 space-y-1.5 text-xs font-mono tabular-nums">
          <div className="flex justify-between text-[#57534E]">
            <span>Room Tariff:</span>
            <span className="text-[#1C1917]">
              ₹{paymentOrder.taxes_and_splits?.room_tariff ?? paymentOrder.amount ?? Math.round(amountInr)}
            </span>
          </div>
          {paymentOrder.taxes_and_splits?.gst_amount !== undefined && (
            <div className="flex justify-between text-[#57534E]">
              <span>Statutory GST ({paymentOrder.taxes_and_splits?.gst_rate ?? 12}%):</span>
              <span className="text-[#1C1917]">+ ₹{paymentOrder.taxes_and_splits?.gst_amount}</span>
            </div>
          )}
          {paymentOrder.taxes_and_splits?.platform_fee !== undefined && (
            <div className="flex justify-between text-[#1F6F54] font-semibold border-t border-[#E7E0D5] pt-1.5">
              <span>Platform Fee:</span>
              <span>₹{paymentOrder.taxes_and_splits?.platform_fee}</span>
            </div>
          )}
        </div>

        {/* Razorpay Checkout Button (Primary Dual Path) */}
        {useRazorpayCheckout && razorpayOrderId && (
          <div>
            {razorpayLoadError ? (
              <div className="p-2.5 rounded-xl bg-[#B45309]/10 border border-[#B45309]/30 text-[#92400E] text-xs mb-2">
                {razorpayLoadError}
              </div>
            ) : (
              <button
                type="button"
                onClick={openRazorpayCheckout}
                disabled={isProcessingPayment || verifying || !razorpayLoaded}
                className="w-full min-h-[46px] py-3 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.99] disabled:opacity-50 cursor-pointer"
              >
                {verifying ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <CreditCard className="w-4 h-4" />
                )}
                <span className="font-mono tabular-nums">
                  Pay ₹{Math.round(amountInr).toLocaleString('en-IN')} with Razorpay
                </span>
              </button>
            )}
            <p className="text-[10px] text-[#57534E] text-center mt-1.5">
              Cards · UPI · Netbanking · Wallets
            </p>
          </div>
        )}

        {/* UPI QR Code Panel (Fallback) */}
        <div className="text-center bg-[#FAF7F2] border border-[#E7E0D5] rounded-2xl p-3.5 space-y-2">
          <div className="inline-block p-2 bg-white rounded-xl border border-[#E7E0D5]">
            {paymentQrDataUrl ? (
              <img src={paymentQrDataUrl} alt="UPI QR Code" className="w-32 h-32 mx-auto" />
            ) : (
              <div className="w-32 h-32 flex items-center justify-center text-[#57534E] text-xs">
                Generating QR...
              </div>
            )}
          </div>
          <div className="flex items-center justify-center gap-2">
            <span className="text-[11px] font-mono text-[#1C1917] bg-white px-2.5 py-1 rounded-lg border border-[#E7E0D5]">
              instay.escrow@icici
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText('instay.escrow@icici');
                setCopiedVpa(true);
                setTimeout(() => setCopiedVpa(false), 2000);
              }}
              className="p-1.5 rounded-lg bg-white border border-[#E7E0D5] text-[#57534E] hover:text-[#1C1917]"
              title="Copy VPA"
            >
              {copiedVpa ? (
                <Check className="w-3.5 h-3.5 text-[#1F6F54]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
          <p className="text-[11px] text-[#57534E]">Scan with GPay, PhonePe, Paytm, or BHIM</p>
        </div>

        {/* UPI Deep Link */}
        {upiHref && useRazorpayCheckout && (
          <a
            href={upiHref}
            className="w-full min-h-[42px] py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#E7E0D5] text-[#1C1917] font-semibold text-xs flex items-center justify-center gap-1.5 transition"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#C25E3A]" />
            <span>Open in UPI App</span>
          </a>
        )}

        {/* B2B GST Toggle */}
        <div className="bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 space-y-2 text-xs">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-[#1C1917] font-semibold">Add Business GSTIN (ITC Claim)</span>
            <input
              type="checkbox"
              checked={b2bGstEnabled}
              onChange={(e) => setB2bGstEnabled(e.target.checked)}
              className="h-4 w-4 rounded accent-[#C25E3A]"
            />
          </label>
          {b2bGstEnabled && (
            <div className="space-y-2 pt-2 border-t border-[#E7E0D5]">
              <input
                type="text"
                value={b2bCompanyName}
                onChange={(e) => setB2bCompanyName(e.target.value)}
                placeholder="Company / Business Name"
                className="w-full bg-white border border-[#E7E0D5] rounded-lg px-2.5 py-2 text-xs text-[#1C1917] outline-none focus:border-[#C25E3A]"
              />
              <input
                type="text"
                value={b2bGstin}
                onChange={(e) => setB2bGstin(e.target.value.toUpperCase())}
                placeholder="15-Digit GSTIN"
                className="w-full bg-white border border-[#E7E0D5] rounded-lg px-2.5 py-2 text-xs font-mono text-[#1C1917] uppercase outline-none focus:border-[#C25E3A]"
                maxLength={15}
              />
            </div>
          )}
        </div>

        {paymentError && (
          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {paymentError}
          </div>
        )}

        <div className="space-y-2">
          {!useRazorpayCheckout && upiHref && (
            <a
              href={upiHref}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open in UPI App</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => handleCheckPaymentStatus(paymentOrder.booking_id)}
            disabled={isProcessingPayment || verifying}
            className="w-full min-h-[42px] py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#1F6F54]/40 text-[#1F6F54] font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            {isProcessingPayment || verifying ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            <span>
              {useRazorpayCheckout ? 'Verify Payment Status' : 'Confirm & Verify Escrow Payment'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPaymentModalOpen(false);
              setIsProcessingPayment(false);
              setPaymentError(null);
            }}
            className="w-full py-1.5 text-center text-xs text-[#57534E] hover:text-[#1C1917] cursor-pointer"
          >
            Cancel &amp; return to offers
          </button>
        </div>
      </div>
    </div>
  );
}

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
  handleInstantDemoGuestLogin?: () => Promise<void>;
  otpModalError?: string | null;
  setOtpModalError?: (err: string | null) => void;
  otpModalLoading?: boolean;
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
  handleInstantDemoGuestLogin,
  otpModalError,
  setOtpModalError,
  otpModalLoading = false,
}: OtpModalProps) {
  if (!showOtpModal) return null;
  const cleanDigits = guestPhone.replace(/\D/g, '').slice(-10);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/50 backdrop-blur-xs">
      <div className="bg-white border border-[#E7E0D5] rounded-3xl p-6 max-w-xs w-full space-y-4 shadow-xl text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#C25E3A]/10 border border-[#C25E3A]/20 flex items-center justify-center text-[#C25E3A]">
              <UserCheck className="w-4 h-4" />
            </div>
            <h4 className="font-bold text-[#1C1917] text-sm">Guest Verification</h4>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowOtpModal(false);
              setOtpModalError?.(null);
            }}
            className="text-[#57534E] hover:text-[#1C1917] p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#57534E] leading-relaxed">
          Sign in with your 10-digit Indian mobile number to broadcast bids and lock rooms.
        </p>

        {otpStep === 'phone' ? (
          <form onSubmit={handleSendGuestOtp} className="space-y-3">
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E] block mb-1.5">
                Mobile Number
              </label>
              <div className="flex items-center gap-2 h-11 bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 focus-within:border-[#C25E3A]">
                <span className="text-xs font-semibold text-[#78716C] border-r border-[#E7E0D5] pr-2">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={cleanDigits}
                  onChange={(e) => {
                    setGuestPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                    setOtpModalError?.(null);
                  }}
                  placeholder="9876543210"
                  maxLength={10}
                  className="w-full bg-transparent text-sm font-mono text-[#1C1917] outline-none"
                  required
                />
              </div>
            </div>

            {otpModalError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {otpModalError}
              </div>
            )}

            <button
              type="submit"
              disabled={otpModalLoading || cleanDigits.length !== 10}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] disabled:bg-[#E7E0D5] disabled:text-[#78716C] text-white font-bold text-xs shadow-xs transition cursor-pointer flex items-center justify-center gap-2"
            >
              {otpModalLoading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Sending OTP...</span>
                </>
              ) : (
                'Send 6-Digit OTP'
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyGuestOtp} className="space-y-3">
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E] block mb-1.5">
                Enter 6-Digit OTP sent to +91 {cleanDigits}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={guestOtp}
                onChange={(e) => {
                  setGuestOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setOtpModalError?.(null);
                }}
                placeholder="6-digit OTP"
                className="w-full h-12 bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 text-center text-lg font-mono tracking-widest text-[#1C1917] outline-none focus:border-[#C25E3A]"
                maxLength={6}
                required
                autoFocus
              />
            </div>

            {otpModalError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {otpModalError}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setOtpStep('phone');
                  setOtpModalError?.(null);
                }}
                className="px-3 min-h-[44px] bg-[#FAF7F2] border border-[#E7E0D5] text-[#57534E] hover:text-[#1C1917] rounded-xl text-xs font-semibold flex-1 cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={otpModalLoading || guestOtp.replace(/\D/g, '').length !== 6}
                className="px-3 min-h-[44px] bg-[#C25E3A] hover:bg-[#A64B2A] disabled:bg-[#E7E0D5] disabled:text-[#78716C] text-white font-bold rounded-xl text-xs flex-1 cursor-pointer flex items-center justify-center gap-1.5"
              >
                {otpModalLoading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  'Verify & Enter'
                )}
              </button>
            </div>
          </form>
        )}

        {handleInstantDemoGuestLogin && (
          <div className="pt-2.5 border-t border-[#E7E0D5]">
            <button
              type="button"
              disabled={otpModalLoading}
              onClick={handleInstantDemoGuestLogin}
              className="w-full py-2.5 px-3 rounded-xl bg-[#1F6F54]/10 hover:bg-[#1F6F54]/15 border border-[#1F6F54]/25 text-[#1F6F54] font-semibold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>1-Click Demo Login (9999900001 · OTP 123456)</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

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
      className="fixed inset-0 z-50 bg-[#1C1917]/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => setShowInstallHelp(false)}
    >
      <div
        className="bg-white border border-[#E7E0D5] rounded-3xl p-6 max-w-xs w-full space-y-4 shadow-xl text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#C25E3A]/10 border border-[#C25E3A]/20 flex items-center justify-center text-[#C25E3A]">
            <Download className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-bold text-[#1C1917] text-sm">Install InStay App</h4>
            <p className="text-xs text-[#57534E]">Add to your phone home screen</p>
          </div>
        </div>

        <div className="space-y-2.5 text-xs text-[#57534E]">
          <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1">
            <span className="font-bold text-[#1C1917] block">iOS Safari</span>
            <p className="leading-relaxed">
              Tap the <strong>Share</strong> icon, scroll down, and tap{' '}
              <strong>Add to Home Screen</strong>.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-1">
            <span className="font-bold text-[#1C1917] block">Android Chrome</span>
            <p className="leading-relaxed">
              Tap the <strong>menu (⋮)</strong> and choose <strong>Install app</strong>.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowInstallHelp(false)}
          className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-bold text-xs transition cursor-pointer"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
