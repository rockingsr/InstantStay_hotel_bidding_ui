// BookingHistoryScreen.tsx — Guest booking history & trip manager (Warm Luxury Hospitality Light Theme)
import { useState, useEffect, useCallback } from 'react';
import {
  Calendar,
  Clock,
  CreditCard,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { API_BASE, buildApiHeaders, parseApiError } from '@/config/api';
import type { Booking, BookingListResult } from '@/types/api';

async function listBookings(page = 1, limit = 20): Promise<BookingListResult> {
  const token = sessionStorage.getItem('instay_guest_token') || '';
  const res = await fetch(`${API_BASE}/api/v1/guest/bookings?page=${page}&limit=${limit}`, {
    headers: buildApiHeaders(token),
  });
  if (!res.ok) throw new Error(await parseApiError(res, `Failed to load bookings (${res.status})`));
  return res.json();
}

async function cancelBooking(bookingId: string): Promise<{ success: boolean; message: string }> {
  const token = sessionStorage.getItem('instay_guest_token') || '';
  const res = await fetch(`${API_BASE}/api/v1/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'POST',
    headers: buildApiHeaders(token),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Cancellation failed'));
  }
  return res.json();
}

async function refundBooking(bookingId: string): Promise<{ success: boolean; message: string }> {
  const token = sessionStorage.getItem('instay_guest_token') || '';
  const res = await fetch(`${API_BASE}/api/v1/bookings/${encodeURIComponent(bookingId)}/refund`, {
    method: 'POST',
    headers: buildApiHeaders(token),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Refund request failed'));
  }
  return res.json();
}

function formatPaise(paise: number): string {
  return `₹${Math.round((paise || 0) / 100).toLocaleString('en-IN')}`;
}

function formatDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { bg: string; text: string; border: string; label: string }> = {
    PAYMENT_PENDING: {
      bg: 'bg-amber-50',
      text: 'text-[#B45309]',
      border: 'border-amber-200',
      label: 'Payment Pending',
    },
    PAYMENT_CONFIRMED: {
      bg: 'bg-[#1F6F54]/10',
      text: 'text-[#1F6F54]',
      border: 'border-[#1F6F54]/20',
      label: 'Confirmed',
    },
    CHECKED_IN: {
      bg: 'bg-sky-50',
      text: 'text-sky-700',
      border: 'border-sky-200',
      label: 'Checked In',
    },
    COMPLETED: {
      bg: 'bg-[#1F6F54]/10',
      text: 'text-[#1F6F54]',
      border: 'border-[#1F6F54]/20',
      label: 'Completed',
    },
    CANCELLED: {
      bg: 'bg-[#F3EDE3]',
      text: 'text-[#57534E]',
      border: 'border-[#E7E0D5]',
      label: 'Cancelled',
    },
    REFUNDED: {
      bg: 'bg-[#1F6F54]/10',
      text: 'text-[#1F6F54]',
      border: 'border-[#1F6F54]/20',
      label: 'Refunded',
    },
    REFUND_PENDING: {
      bg: 'bg-amber-50',
      text: 'text-[#B45309]',
      border: 'border-amber-200',
      label: 'Refund Pending',
    },
    WALKOUT: {
      bg: 'bg-red-50',
      text: 'text-red-700',
      border: 'border-red-200',
      label: 'Walkout',
    },
    EXPIRED: {
      bg: 'bg-red-50',
      text: 'text-red-700',
      border: 'border-red-200',
      label: 'Expired',
    },
  };

  const c = config[status] ?? {
    bg: 'bg-[#F3EDE3]',
    text: 'text-[#57534E]',
    border: 'border-[#E7E0D5]',
    label: status,
  };

  return (
    <span className={`px-2.5 py-0.5 rounded-md border text-[10px] font-semibold ${c.bg} ${c.text} ${c.border}`}>
      {c.label}
    </span>
  );
}

function BookingCard({
  booking,
  busy,
  onCancel,
  onRefund,
}: {
  booking: Booking;
  busy: boolean;
  onCancel?: (id: string) => void;
  onRefund?: (id: string) => void;
}) {
  const canCancel =
    booking.status === 'PAYMENT_PENDING' || booking.status === 'PAYMENT_CONFIRMED';
  const canRefund =
    booking.status === 'CANCELLED' && booking.refund_status === 'REFUND_PENDING';

  return (
    <div className="bg-white border border-[#E7E0D5] rounded-2xl overflow-hidden shadow-xs">
      <div className="px-4 py-3 flex items-center justify-between border-b border-[#F3EDE3]">
        <div className="flex items-center gap-2 min-w-0">
          <CreditCard className="w-4 h-4 text-[#C25E3A] shrink-0" />
          <span className="text-[#57534E] text-[11px] font-mono truncate max-w-[160px]">
            {booking.booking_id}
          </span>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      <div className="p-4 space-y-3">
        <div className="flex justify-between items-center">
          <span className="text-[#57534E] text-xs font-medium">Total All-Inclusive</span>
          <span className="text-[#1C1917] font-bold text-lg tabular-nums">
            {formatPaise(booking.gross_bid_paise)}
          </span>
        </div>

        <div className="space-y-1 text-xs bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 tabular-nums">
          <div className="flex justify-between text-[#57534E]">
            <span>Room Tariff</span>
            <span className="text-[#1C1917] font-medium">{formatPaise(booking.base_tariff_paise)}</span>
          </div>
          <div className="flex justify-between text-[#57534E]">
            <span>GST</span>
            <span className="text-[#1C1917] font-medium">{formatPaise(booking.room_gst_paise)}</span>
          </div>
          <div className="flex justify-between text-[#57534E]">
            <span>Platform Fee</span>
            <span className="text-[#1C1917] font-medium">{formatPaise(booking.platform_fee_paise)}</span>
          </div>
          {booking.nights && (
            <div className="flex justify-between text-[#57534E]">
              <span>Nights</span>
              <span className="text-[#1C1917] font-medium">{booking.nights}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-[#57534E]">
          <Calendar className="w-3.5 h-3.5 text-[#C25E3A]" />
          <span>{formatDate(booking.checkin_date)}</span>
          <span className="text-[#D6CEC2]">·</span>
          <Clock className="w-3.5 h-3.5 text-[#78716C]" />
          <span>Booked {formatDateTime(booking.created_at)}</span>
        </div>

        {booking.arrival_verified_by_geo && (
          <div className="flex items-center gap-1.5 text-[#1F6F54] text-xs font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Arrival verified by GPS</span>
          </div>
        )}

        {booking.refund_status && booking.refund_status !== 'NOT_APPLICABLE' && (
          <div
            className={`flex items-center gap-1.5 text-xs font-medium ${
              booking.refund_status === 'REFUNDED' ? 'text-[#1F6F54]' : 'text-[#B45309]'
            }`}
          >
            <AlertCircle className="w-3.5 h-3.5" />
            <span>{booking.refund_status}</span>
            {booking.penalty_paise > 0 && (
              <span className="text-[#78716C] tabular-nums">
                (Penalty: {formatPaise(booking.penalty_paise)})
              </span>
            )}
          </div>
        )}

        {(canCancel || canRefund) && (
          <div className="flex gap-2 pt-1">
            {canCancel && onCancel && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onCancel(booking.booking_id)}
                className="flex-1 min-h-[42px] py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 transition disabled:opacity-50"
              >
                {busy ? 'Processing...' : 'Cancel Booking'}
              </button>
            )}
            {canRefund && onRefund && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onRefund(booking.booking_id)}
                className="flex-1 min-h-[42px] py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] text-[#1C1917] text-xs font-semibold hover:border-[#C25E3A] transition disabled:opacity-50"
              >
                Check Refund
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

type TabKey = 'upcoming' | 'past' | 'cancelled';

const TABS: { key: TabKey; label: string; filter: (b: Booking) => boolean }[] = [
  {
    key: 'upcoming',
    label: 'Upcoming',
    filter: (b) => ['PAYMENT_PENDING', 'PAYMENT_CONFIRMED', 'CHECKED_IN'].includes(b.status),
  },
  {
    key: 'past',
    label: 'Past Stays',
    filter: (b) => ['COMPLETED', 'REFUNDED'].includes(b.status),
  },
  {
    key: 'cancelled',
    label: 'Cancelled',
    filter: (b) => ['CANCELLED', 'EXPIRED', 'REFUND_PENDING'].includes(b.status),
  },
];

interface BookingHistoryScreenProps {
  onBack?: () => void;
}

export default function BookingHistoryScreen({ onBack }: BookingHistoryScreenProps) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('upcoming');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listBookings(page);
      setBookings(data.bookings ?? []);
      setTotal(data.total ?? 0);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId: string) => {
    setBusyId(bookingId);
    setNotice(null);
    try {
      const result = await cancelBooking(bookingId);
      setNotice(result.message || 'Booking cancelled');
      loadBookings();
    } catch (e: unknown) {
      setNotice(e instanceof Error ? e.message : 'Cancel failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleRefund = async (bookingId: string) => {
    setBusyId(bookingId);
    setNotice(null);
    try {
      const result = await refundBooking(bookingId);
      setNotice(result.message || 'Refund status refreshed');
      loadBookings();
    } catch (e: unknown) {
      setNotice(e instanceof Error ? e.message : 'Refund check failed');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = bookings.filter(
    (b) => TABS.find((t) => t.key === activeTab)?.filter(b) ?? false
  );

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] max-w-md mx-auto">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur border-b border-[#E7E0D5] flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="w-10 h-10 rounded-xl bg-white border border-[#E7E0D5] flex items-center justify-center text-[#1C1917]"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <h1 className="font-serif text-xl font-semibold text-[#1C1917]">My Bookings</h1>
        </div>
        <button
          type="button"
          onClick={loadBookings}
          aria-label="Refresh bookings"
          className="w-10 h-10 rounded-xl bg-white border border-[#E7E0D5] flex items-center justify-center text-[#57534E] hover:text-[#1C1917]"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#C25E3A]' : ''}`} />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex bg-white border-b border-[#E7E0D5]">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 py-3 text-xs font-semibold transition border-b-2 ${
              activeTab === tab.key
                ? 'border-[#C25E3A] text-[#C25E3A]'
                : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="p-4 space-y-4">
        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="w-7 h-7 border-2 border-[#C25E3A] border-t-transparent rounded-full animate-spin" />
            <span className="ml-3 text-[#57534E] text-sm">Loading your stays...</span>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-center">
            <p className="text-red-700 text-sm">{error}</p>
            <button
              type="button"
              onClick={loadBookings}
              className="mt-2 text-[#C25E3A] underline text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="text-center py-16 bg-white border border-[#E7E0D5] rounded-2xl p-6">
            <Calendar className="w-10 h-10 text-[#A8A29E] mx-auto mb-3" />
            <p className="text-[#57534E] text-sm">
              {activeTab === 'upcoming'
                ? 'No upcoming stays yet. Start a live bid to lock a room.'
                : activeTab === 'past'
                ? 'No completed stays yet.'
                : 'No cancelled bookings.'}
            </p>
          </div>
        )}

        {!loading &&
          !error &&
          filtered.map((booking) => (
            <BookingCard
              key={booking.booking_id}
              booking={booking}
              busy={busyId === booking.booking_id}
              onCancel={handleCancel}
              onRefund={handleRefund}
            />
          ))}

        {!loading && total > 20 && (
          <div className="flex justify-center items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-4 py-2 rounded-xl bg-white border border-[#E7E0D5] text-[#1C1917] text-xs font-semibold disabled:opacity-40"
            >
              Previous
            </button>
            <span className="px-3 py-2 text-[#57534E] text-xs tabular-nums">Page {page}</span>
            <button
              type="button"
              onClick={() => setPage((p) => p + 1)}
              disabled={page * 20 >= total}
              className="px-4 py-2 rounded-xl bg-white border border-[#E7E0D5] text-[#1C1917] text-xs font-semibold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div className="fixed bottom-4 left-4 right-4 max-w-md mx-auto bg-white border border-[#E7E0D5] rounded-2xl p-4 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#1C1917] text-sm">{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-[#78716C] hover:text-[#1C1917]"
            >
              <XCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
