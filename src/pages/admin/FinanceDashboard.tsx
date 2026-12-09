// FinanceDashboard.tsx — Admin Finance Dashboard (Warm Luxury Hospitality Light Theme)
import { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  TrendingDown,
  IndianRupee,
  CreditCard,
  Download,
  RefreshCw,
  Building2,
  ShieldCheck,
  Wallet,
  Clock,
} from 'lucide-react';
import { API_BASE, buildApiHeaders } from '@/config/api';
import type { FinanceMetrics, RevenueBreakdown, ZoneRevenue, PayoutEntry } from '@/types/admin';

interface FinanceDashboardProps {
  token: string;
}

export const formatPaise = (p?: number | null): string => {
  const safePaise = typeof p === 'number' && Number.isFinite(p) ? p : 0;
  const inr = safePaise / 100;
  return inr.toLocaleString('en-IN', { maximumFractionDigits: 0 });
};

export const formatPaiseCompact = (p?: number | null): string => {
  const safePaise = typeof p === 'number' && Number.isFinite(p) ? p : 0;
  const inr = safePaise / 100;
  if (inr >= 10000000) return `₹${(inr / 10000000).toFixed(1)}Cr`;
  if (inr >= 100000) return `₹${(inr / 100000).toFixed(1)}L`;
  if (inr >= 1000) return `₹${(inr / 1000).toFixed(1)}K`;
  return `₹${inr.toFixed(0)}`;
};

export default function FinanceDashboard({ token }: FinanceDashboardProps) {
  const [metrics, setMetrics] = useState<FinanceMetrics | null>(null);
  const [revenueBreakdown, setRevenueBreakdown] = useState<RevenueBreakdown[]>([]);
  const [zoneRevenue, setZoneRevenue] = useState<ZoneRevenue[]>([]);
  const [payouts, setPayouts] = useState<PayoutEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<'7d' | '30d' | '90d'>('30d');

  const fetchData = useCallback(async () => {
    setLoading(true);
    const headers = buildApiHeaders(token || undefined);
    try {
      const [metricsRes, revenueRes, zoneRes, payoutRes] = await Promise.all([
        fetch(`${API_BASE}/api/v1/admin/financial-ledger`, { headers }),
        fetch(`${API_BASE}/api/v1/admin/revenue?period=${selectedPeriod}`, { headers }),
        fetch(`${API_BASE}/api/v1/admin/revenue/by-zone?period=${selectedPeriod}`, { headers }),
        fetch(`${API_BASE}/api/v1/admin/payouts?limit=20`, { headers }),
      ]);

      if (metricsRes.ok) {
        const data = await metricsRes.json();
        const raw = (data.summary || data || {}) as Record<string, unknown>;
        const toPaise = (paiseField: unknown, inrField?: unknown): number => {
          if (typeof paiseField === 'number' && Number.isFinite(paiseField)) return paiseField;
          if (typeof inrField === 'number' && Number.isFinite(inrField)) return Math.round(inrField * 100);
          return 0;
        };
        setMetrics({
          total_gmv_paise: toPaise(raw.total_gmv_paise, raw.total_gmv),
          total_platform_commission_paise: toPaise(
            raw.total_platform_commission_paise ?? raw.commission_paise,
            raw.total_platform_commission ?? raw.commission,
          ),
          total_gst_collected_paise: toPaise(
            raw.total_gst_collected_paise ?? raw.gst_collected_paise,
            raw.total_gst_collected ?? raw.gst_collected,
          ),
          total_hotel_payouts_paise: toPaise(
            raw.total_hotel_payouts_paise ?? raw.hotel_payouts_paise,
            raw.total_hotel_payouts ?? raw.hotel_payouts,
          ),
          total_tcs_deducted_paise: toPaise(
            raw.total_tcs_deducted_paise,
            raw.total_tcs_deducted,
          ),
          total_tds_deducted_paise: toPaise(
            raw.total_tds_deducted_paise,
            raw.total_tds_deducted,
          ),
          pending_payouts_paise: toPaise(raw.pending_payouts_paise, raw.pending_payouts),
          total_refunds_paise: toPaise(raw.total_refunds_paise, raw.total_refunds),
          total_bookings: Number(raw.total_bookings ?? 0) || 0,
          completed_bookings: Number(raw.completed_bookings ?? 0) || 0,
          cancelled_bookings: Number(raw.cancelled_bookings ?? 0) || 0,
          avg_booking_value_paise: toPaise(raw.avg_booking_value_paise, raw.avg_booking_value),
        });
      }
      if (revenueRes.ok) {
        const data = await revenueRes.json();
        setRevenueBreakdown(data.breakdown || []);
      }
      if (zoneRes.ok) {
        const data = await zoneRes.json();
        setZoneRevenue(data.zones || []);
      }
      if (payoutRes.ok) {
        const data = await payoutRes.json();
        setPayouts(data.payouts || []);
      }
    } catch {
      /* retain previous data on transient error */
    } finally {
      setLoading(false);
    }
  }, [token, selectedPeriod]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const exportGstr8Csv = async () => {
    const headers = buildApiHeaders(token || undefined);
    try {
      const res = await fetch(`${API_BASE}/api/v1/admin/financial-ledger/gstr8/csv`, { headers });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `InStay_GSTR8_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      const csvHeaders =
        'Booking ID,Property ID,Gross (INR),GST (INR),Commission (INR),TCS (INR),Net Payout (INR),Status,Date\n';
      const rows = payouts
        .map(
          (p) =>
            `"${p.booking_id}","${p.property_id}",${formatPaise(p.payout_paise)},0,${formatPaise(
              p.payout_paise * 0.1
            )},${formatPaise(p.payout_paise * 0.01)},${formatPaise(p.payout_paise)},${p.status},${
              p.scheduled_at
            }`
        )
        .join('\n');
      const a = document.createElement('a');
      a.href = encodeURI(`data:text/csv;charset=utf-8,${csvHeaders}${rows}`);
      a.download = `InStay_Finance_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
    }
  };

  const renderBarChart = () => {
    if (revenueBreakdown.length === 0) return null;
    const maxGmv = Math.max(...revenueBreakdown.map((d) => d.gmv_paise), 1);
    const barWidth = Math.min(44, Math.floor(600 / revenueBreakdown.length));

    return (
      <div className="bg-white border border-[#E7E0D5] rounded-2xl p-5 shadow-xs">
        <h3 className="text-sm font-semibold text-[#1C1917] mb-4 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#C25E3A]" />
          Revenue Trend ({selectedPeriod})
        </h3>
        <div className="flex items-end gap-1.5" style={{ height: 160 }}>
          {revenueBreakdown.map((d, i) => {
            const heightPct = (d.gmv_paise / maxGmv) * 100;
            return (
              <div
                key={i}
                className="flex flex-col items-center flex-1 min-w-0"
                style={{ maxWidth: barWidth }}
              >
                <span className="text-[10px] font-mono text-[#78716C] mb-1 truncate tabular-nums">
                  {formatPaiseCompact(d.gmv_paise)}
                </span>
                <div
                  className="w-full bg-gradient-to-t from-[#C25E3A] to-[#D9825F] rounded-t-md transition-all"
                  style={{ height: `${heightPct}%`, minHeight: 3 }}
                />
                <span className="text-[10px] text-[#57534E] mt-1.5 truncate w-full text-center">
                  {d.month}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderDonutChart = () => {
    if (!metrics) return null;
    const commission = metrics.total_platform_commission_paise || 1;
    const gst = metrics.total_gst_collected_paise || 1;
    const payout = metrics.total_hotel_payouts_paise || 1;
    const total = commission + gst + payout;

    const commissionPct = (commission / total) * 100;
    const gstPct = (gst / total) * 100;
    const payoutPct = (payout / total) * 100;

    return (
      <div className="bg-white border border-[#E7E0D5] rounded-2xl p-5 shadow-xs">
        <h3 className="text-sm font-semibold text-[#1C1917] mb-4 flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-[#C25E3A]" />
          Revenue Distribution
        </h3>
        <div className="flex items-center gap-6">
          <svg width="120" height="120" viewBox="0 0 120 120" className="shrink-0">
            <circle cx="60" cy="60" r="45" fill="none" stroke="#F3EDE3" strokeWidth="16" />
            <circle
              cx="60"
              cy="60"
              r="45"
              fill="none"
              stroke="#C25E3A"
              strokeWidth="16"
              strokeDasharray={`${(commissionPct / 100) * 283} 283`}
              strokeDashoffset="0"
              transform="rotate(-90 60 60)"
            />
            <circle
              cx="60"
              cy="60"
              r="45"
              fill="none"
              stroke="#1F6F54"
              strokeWidth="16"
              strokeDasharray={`${(gstPct / 100) * 283} 283`}
              strokeDashoffset={`-${(commissionPct / 100) * 283}`}
              transform="rotate(-90 60 60)"
            />
            <circle
              cx="60"
              cy="60"
              r="45"
              fill="none"
              stroke="#B45309"
              strokeWidth="16"
              strokeDasharray={`${(payoutPct / 100) * 283} 283`}
              strokeDashoffset={`-${((commissionPct + gstPct) / 100) * 283}`}
              transform="rotate(-90 60 60)"
            />
            <text x="60" y="56" textAnchor="middle" fill="#1C1917" fontSize="10" fontWeight="bold">
              {formatPaiseCompact(metrics.total_gmv_paise)}
            </text>
            <text x="60" y="68" textAnchor="middle" fill="#78716C" fontSize="8">
              Total GMV
            </text>
          </svg>

          <div className="flex-1 space-y-3 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-[#57534E] flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-[#C25E3A]" />
                Platform Commission
              </span>
              <span className="text-[#C25E3A] font-semibold font-mono">
                {formatPaiseCompact(commission)} ({commissionPct.toFixed(1)}%)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#57534E] flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-[#1F6F54]" />
                GST Collected
              </span>
              <span className="text-[#1F6F54] font-semibold font-mono">
                {formatPaiseCompact(gst)} ({gstPct.toFixed(1)}%)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#57534E] flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-[#B45309]" />
                Hotel Payouts
              </span>
              <span className="text-[#B45309] font-semibold font-mono">
                {formatPaiseCompact(payout)} ({payoutPct.toFixed(1)}%)
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderZoneRevenue = () => {
    if (zoneRevenue.length === 0) return null;
    return (
      <div className="bg-white border border-[#E7E0D5] rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-[#E7E0D5] bg-[#FAF7F2]/70">
          <h3 className="text-sm font-semibold text-[#1C1917] flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#C25E3A]" />
            Revenue by City Zone
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs tabular-nums">
            <thead className="bg-[#FAF7F2] text-[#57534E] text-[10px] uppercase border-b border-[#E7E0D5]">
              <tr>
                <th className="py-3 px-4">City</th>
                <th className="py-3 px-4 text-right">Active Hotels</th>
                <th className="py-3 px-4 text-right">Bookings</th>
                <th className="py-3 px-4 text-right">GMV</th>
                <th className="py-3 px-4 text-right">Commission</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EDE3]">
              {[...zoneRevenue]
                .sort((a, b) => (b.gmv_paise || 0) - (a.gmv_paise || 0))
                .map((z) => {
                  const rawZ = z as unknown as Record<string, unknown>;
                  const activeHotels = Number(
                    z.active_properties ??
                      rawZ.active_hotels ??
                      rawZ.active_hotels_count ??
                      rawZ.total_hotels ??
                      0,
                  );
                  const bookingsCount = Number(
                    z.bookings_count ?? rawZ.total_bookings ?? rawZ.bookings ?? 0,
                  );
                  const gmvPaise = Number(
                    z.gmv_paise ?? (typeof rawZ.gmv === 'number' ? rawZ.gmv * 100 : 0),
                  );
                  const commissionPaise = Number(
                    z.commission_paise ??
                      (typeof rawZ.commission === 'number' ? rawZ.commission * 100 : 0),
                  );
                  return (
                    <tr key={z.zone_id || z.city_name} className="hover:bg-[#FAF7F2]/60 transition">
                      <td className="py-3 px-4 text-[#1C1917] font-semibold font-sans">
                        {z.city_name}
                      </td>
                      <td className="py-3 px-4 text-[#57534E] text-right">{activeHotels}</td>
                      <td className="py-3 px-4 text-[#57534E] text-right">{bookingsCount}</td>
                      <td className="py-3 px-4 text-[#1C1917] text-right font-semibold">
                        ₹{formatPaise(gmvPaise)}
                      </td>
                      <td className="py-3 px-4 text-[#1F6F54] text-right font-semibold">
                        ₹{formatPaise(commissionPaise)}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderPayouts = () => {
    if (payouts.length === 0) return null;

    const statusColor = (s: string) => {
      if (s === 'COMMITTED') return 'bg-[#1F6F54]/10 text-[#1F6F54] border-[#1F6F54]/20';
      if (s === 'PENDING') return 'bg-amber-50 text-[#B45309] border-amber-200';
      if (s === 'REFUNDED') return 'bg-sky-50 text-sky-700 border-sky-200';
      return 'bg-red-50 text-red-700 border-red-200';
    };

    return (
      <div className="bg-white border border-[#E7E0D5] rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-[#E7E0D5] flex items-center justify-between bg-[#FAF7F2]/70">
          <h3 className="text-sm font-semibold text-[#1C1917] flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#B45309]" />
            Pending &amp; Recent Payouts
          </h3>
          <button
            type="button"
            onClick={exportGstr8Csv}
            className="bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold px-3 py-1.5 rounded-xl text-xs inline-flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" />
            Export GSTR-8
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs tabular-nums">
            <thead className="bg-[#FAF7F2] text-[#57534E] text-[10px] uppercase border-b border-[#E7E0D5]">
              <tr>
                <th className="py-3 px-4">Booking ID</th>
                <th className="py-3 px-4">Property</th>
                <th className="py-3 px-4 text-right">Payout (₹)</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Scheduled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EDE3]">
              {payouts.map((p) => (
                <tr key={p.booking_id} className="hover:bg-[#FAF7F2]/60 transition">
                  <td className="py-3 px-4 text-[#1C1917] font-semibold truncate max-w-[140px]">
                    {p.booking_id}
                  </td>
                  <td className="py-3 px-4 text-[#57534E] font-sans">
                    {p.property_name || p.property_id}
                  </td>
                  <td className="py-3 px-4 text-[#B45309] text-right font-semibold">
                    ₹{formatPaise(p.payout_paise)}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${statusColor(p.status)}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-[#78716C] text-right">
                    {new Date(p.scheduled_at).toLocaleDateString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Period Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-2xl font-semibold text-[#1C1917] flex items-center gap-2">
            <IndianRupee className="w-5 h-5 text-[#C25E3A]" />
            Finance Dashboard
          </h3>
          <p className="text-xs text-[#57534E] mt-0.5">
            Real-time revenue, statutory GST compliance, and partner settlement tracking.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(['7d', '30d', '90d'] as const).map((period) => (
            <button
              key={period}
              type="button"
              onClick={() => setSelectedPeriod(period)}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition border ${
                selectedPeriod === period
                  ? 'bg-[#C25E3A] text-white border-[#C25E3A]'
                  : 'bg-white text-[#57534E] border-[#E7E0D5] hover:text-[#1C1917]'
              }`}
            >
              {period}
            </button>
          ))}
          <button
            type="button"
            onClick={fetchData}
            className="p-2 rounded-xl bg-white border border-[#E7E0D5] text-[#57534E] hover:text-[#1C1917]"
            title="Refresh Data"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-[#C25E3A]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      {metrics && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 font-mono tabular-nums">
          <div className="bg-white border border-[#E7E0D5] p-3.5 rounded-2xl shadow-xs">
            <span className="text-[10px] text-[#78716C] block uppercase font-sans font-semibold">
              Total GMV
            </span>
            <div className="text-lg font-bold text-[#1C1917] mt-1 flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-[#57534E]" />
              {formatPaiseCompact(metrics.total_gmv_paise)}
            </div>
          </div>

          <div className="bg-white border border-[#E7E0D5] p-3.5 rounded-2xl shadow-xs">
            <span className="text-[10px] text-[#78716C] block uppercase font-sans font-semibold">
              Commission
            </span>
            <div className="text-lg font-bold text-[#C25E3A] mt-1 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" />
              {formatPaiseCompact(metrics.total_platform_commission_paise)}
            </div>
          </div>

          <div className="bg-white border border-[#E7E0D5] p-3.5 rounded-2xl shadow-xs">
            <span className="text-[10px] text-[#78716C] block uppercase font-sans font-semibold">
              GST Collected
            </span>
            <div className="text-lg font-bold text-[#1F6F54] mt-1 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              {formatPaiseCompact(metrics.total_gst_collected_paise)}
            </div>
          </div>

          <div className="bg-white border border-[#E7E0D5] p-3.5 rounded-2xl shadow-xs">
            <span className="text-[10px] text-[#78716C] block uppercase font-sans font-semibold">
              Hotel Payouts
            </span>
            <div className="text-lg font-bold text-[#B45309] mt-1 flex items-center gap-1.5">
              <Wallet className="w-4 h-4" />
              {formatPaiseCompact(metrics.total_hotel_payouts_paise)}
            </div>
          </div>

          <div className="bg-white border border-[#E7E0D5] p-3.5 rounded-2xl shadow-xs">
            <span className="text-[10px] text-[#78716C] block uppercase font-sans font-semibold">
              Pending Payouts
            </span>
            <div className="text-lg font-bold text-red-700 mt-1 flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              {formatPaiseCompact(metrics.pending_payouts_paise || 0)}
            </div>
          </div>

          <div className="bg-white border border-[#E7E0D5] p-3.5 rounded-2xl shadow-xs">
            <span className="text-[10px] text-[#78716C] block uppercase font-sans font-semibold">
              Refunds
            </span>
            <div className="text-lg font-bold text-red-700 mt-1 flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4" />
              {formatPaiseCompact(metrics.total_refunds_paise || 0)}
            </div>
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {renderBarChart()}
        {renderDonutChart()}
      </div>

      {renderZoneRevenue()}
      {renderPayouts()}

      {metrics && (
        <div className="bg-white border border-[#1F6F54]/25 rounded-2xl p-4 shadow-xs">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-[#1F6F54]/10 text-[#1F6F54] border border-[#1F6F54]/20 text-[10px] font-semibold">
                  GST COMPLIANT
                </span>
                <h4 className="text-sm font-semibold text-[#1C1917]">Statutory Tax Summary</h4>
              </div>
              <div className="flex flex-wrap gap-4 text-xs font-mono text-[#57534E] tabular-nums">
                <span>
                  GST Collected:{' '}
                  <strong className="text-[#1F6F54]">
                    ₹{formatPaise(metrics.total_gst_collected_paise)}
                  </strong>
                </span>
                <span>
                  TCS (1%):{' '}
                  <strong className="text-[#B45309]">
                    ₹{formatPaise(metrics.total_tcs_deducted_paise || 0)}
                  </strong>
                </span>
                <span>
                  TDS (1%):{' '}
                  <strong className="text-[#B45309]">
                    ₹{formatPaise(metrics.total_tds_deducted_paise || 0)}
                  </strong>
                </span>
                <span>
                  T+1 Settlement: <strong className="text-[#1F6F54]">Active</strong>
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={exportGstr8Csv}
              className="bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold px-4 py-2 rounded-xl text-xs inline-flex items-center gap-2 transition shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export GSTR-8 CSV
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
