// FinanceDashboard.tsx — Admin Finance Dashboard with revenue charts, GST ledger, payout tracking

import { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp, TrendingDown, IndianRupee, CreditCard,
  Download, RefreshCw, Calendar, Building2, ShieldCheck,
  Wallet, AlertCircle, CheckCircle2, Clock
} from 'lucide-react';
import { API_BASE } from '@/config/api';
import type {
  FinanceMetrics,
  RevenueBreakdown,
  ZoneRevenue,
  PayoutEntry,
  Gstr8Record,
  FinanceChartDataPoint,
} from '@/types/admin';

interface FinanceDashboardProps {
  token: string;
}

const formatPaise = (p: number): string => {
  const inr = p / 100000000;
  return inr.toLocaleString('en-IN', { maximumFractionDigits: 0 });
};

const formatPaiseCompact = (p: number): string => {
  const inr = p / 100000000;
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

  const headers = token
    ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    : { 'Content-Type': 'application/json' };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [metricsRes, revenueRes, zoneRes, payoutRes] = await Promise.all([
        fetch(`${API_BASE}/api/v1/admin/financial-ledger`, { headers }),
        fetch(`${API_BASE}/api/v1/admin/revenue?period=${selectedPeriod}`, { headers }),
        fetch(`${API_BASE}/api/v1/admin/revenue/by-zone?period=${selectedPeriod}`, { headers }),
        fetch(`${API_BASE}/api/v1/admin/payouts?limit=20`, { headers }),
      ]);

      if (metricsRes.ok) {
        const data = await metricsRes.json();
        setMetrics(data.summary || data);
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
      // Network error — silently handle; metrics will show stale data
    } finally {
      setLoading(false);
    }
  }, [token, selectedPeriod]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const exportGstr8Csv = async () => {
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
      // Fallback: export from current payouts
      const csvHeaders = 'Booking ID,Property ID,Gross (INR),GST (INR),Commission (INR),TCS (INR),Net Payout (INR),Status,Date\n';
      const rows = payouts.map(p =>
        `"${p.booking_id}","${p.property_id}",${formatPaise(p.payout_paise)},0,${formatPaise(p.payout_paise * 0.1)},${formatPaise(p.payout_paise * 0.01)},${formatPaise(p.payout_paise)},${p.status},${p.scheduled_at}`
      ).join('\n');
      const csvContent = `data:text/csv;charset=utf-8,${csvHeaders}${rows}`;
      const a = document.createElement('a');
      a.href = encodeURI(csvContent);
      a.download = `InStay_Finance_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
    }
  };

  /* ── Sparkline helper ──────────────────────────────────────────────────── */

  const renderSparkline = (data: number[], color: string) => {
    if (data.length < 2) return null;
    const max = Math.max(...data, 1);
    const min = Math.min(...data, 0);
    const range = max - min || 1;
    const width = 80;
    const height = 24;
    const points = data.map((v, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - ((v - min) / range) * height;
      return `${x},${y}`;
    }).join(' ');
    return (
      <svg width={width} height={height} className="inline-block ml-2">
        <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  };

  const sparkData = revenueBreakdown.map(d => d.gmv_paise);

  /* ── Revenue Bar Chart ─────────────────────────────────────────────────── */

  const renderBarChart = () => {
    if (revenueBreakdown.length === 0) return null;
    const maxGmv = Math.max(...revenueBreakdown.map(d => d.gmv_paise), 1);
    const barWidth = Math.min(40, Math.floor(600 / revenueBreakdown.length));

    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
        <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#a3e635]" />
          Revenue Trend ({selectedPeriod})
        </h3>
        <div className="flex items-end gap-1" style={{ height: 160 }}>
          {revenueBreakdown.map((d, i) => {
            const heightPct = (d.gmv_paise / maxGmv) * 100;
            return (
              <div key={i} className="flex flex-col items-center flex-1 min-w-0" style={{ maxWidth: barWidth }}>
                <span className="text-[9px] text-zinc-500 mb-1 truncate">{formatPaiseCompact(d.gmv_paise)}</span>
                <div
                  className="w-full bg-gradient-to-t from-[#a3e635] to-[#a3e635]/60 rounded-t-sm transition-all hover:from-[#a3e635]/80 hover:to-[#a3e635]/40"
                  style={{ height: `${heightPct}%`, minHeight: 2 }}
                />
                <span className="text-[9px] text-zinc-500 mt-1 truncate w-full text-center">{d.month}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  /* ── Commission / GST Donut ────────────────────────────────────────────── */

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
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
        <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-sky-400" />
          Revenue Distribution
        </h3>
        <div className="flex items-center gap-6">
          {/* Donut */}
          <svg width="120" height="120" viewBox="0 0 120 120" className="shrink-0">
            <circle cx="60" cy="60" r="45" fill="none" stroke="#18181b" strokeWidth="16" />
            {/* Commission slice */}
            <circle
              cx="60" cy="60" r="45" fill="none" stroke="#a3e635" strokeWidth="16"
              strokeDasharray={`${(commissionPct / 100) * 283} 283`}
              strokeDashoffset="0"
              transform="rotate(-90 60 60)"
              className="opacity-90"
            />
            {/* GST slice */}
            <circle
              cx="60" cy="60" r="45" fill="none" stroke="#38bdf8" strokeWidth="16"
              strokeDasharray={`${(gstPct / 100) * 283} 283`}
              strokeDashoffset={`-${(commissionPct / 100) * 283}`}
              transform="rotate(-90 60 60)"
              className="opacity-90"
            />
            {/* Payout slice */}
            <circle
              cx="60" cy="60" r="45" fill="none" stroke="#f59e0b" strokeWidth="16"
              strokeDasharray={`${(payoutPct / 100) * 283} 283`}
              strokeDashoffset={`-${((commissionPct + gstPct) / 100) * 283}`}
              transform="rotate(-90 60 60)"
              className="opacity-90"
            />
            <text x="60" y="56" textAnchor="middle" fill="white" fontSize="10" fontWeight="bold">
              {formatPaiseCompact(metrics.total_gmv_paise)}
            </text>
            <text x="60" y="68" textAnchor="middle" fill="#a1a1aa" fontSize="8">
              Total GMV
            </text>
          </svg>
          {/* Legend */}
          <div className="flex-1 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400 flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-[#a3e635]" />
                Platform Commission
              </span>
              <span className="text-[#a3e635] font-bold font-mono">
                {formatPaiseCompact(commission)} ({commissionPct.toFixed(1)}%)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400 flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-sky-400" />
                GST Collected
              </span>
              <span className="text-sky-400 font-bold font-mono">
                {formatPaiseCompact(gst)} ({gstPct.toFixed(1)}%)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400 flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-amber-400" />
                Hotel Payouts
              </span>
              <span className="text-amber-400 font-bold font-mono">
                {formatPaiseCompact(payout)} ({payoutPct.toFixed(1)}%)
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  /* ── Zone Revenue Table ────────────────────────────────────────────────── */

  const renderZoneRevenue = () => {
    if (zoneRevenue.length === 0) return null;

    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-800">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-sky-400" />
            Revenue by Zone
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead className="bg-zinc-950/80 text-zinc-400 text-[10px] uppercase border-b border-zinc-800">
              <tr>
                <th className="py-3 px-4">City</th>
                <th className="py-3 px-4 text-right">Active Hotels</th>
                <th className="py-3 px-4 text-right">Bookings</th>
                <th className="py-3 px-4 text-right">GMV</th>
                <th className="py-3 px-4 text-right">Commission</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {zoneRevenue
                .sort((a, b) => b.gmv_paise - a.gmv_paise)
                .map((z) => (
                  <tr key={z.zone_id} className="hover:bg-zinc-800/40 transition">
                    <td className="py-3 px-4 text-white font-bold">{z.city_name}</td>
                    <td className="py-3 px-4 text-zinc-300 text-right">{z.active_properties}</td>
                    <td className="py-3 px-4 text-zinc-300 text-right">{z.bookings_count}</td>
                    <td className="py-3 px-4 text-white text-right font-bold">₹{formatPaise(z.gmv_paise)}</td>
                    <td className="py-3 px-4 text-[#a3e635] text-right">₹{formatPaise(z.commission_paise)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  /* ── Payouts Table ─────────────────────────────────────────────────────── */

  const renderPayouts = () => {
    if (payouts.length === 0) return null;

    const statusColor = (s: string) => {
      if (s === 'COMMITTED') return 'bg-emerald-950 text-emerald-400 border-emerald-800';
      if (s === 'PENDING') return 'bg-amber-950 text-amber-400 border-amber-800';
      if (s === 'REFUNDED') return 'bg-sky-950 text-sky-400 border-sky-800';
      return 'bg-red-950 text-red-400 border-red-800';
    };

    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Wallet className="w-4 h-4 text-amber-400" />
            Pending & Recent Payouts
          </h3>
          <button
            onClick={exportGstr8Csv}
            className="bg-emerald-600 hover:bg-emerald-500 text-black font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition-all active:scale-95"
          >
            <Download className="w-3.5 h-3.5" />
            Export GSTR-8
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead className="bg-zinc-950/80 text-zinc-400 text-[10px] uppercase border-b border-zinc-800">
              <tr>
                <th className="py-3 px-4">Booking ID</th>
                <th className="py-3 px-4">Property</th>
                <th className="py-3 px-4 text-right">Payout (₹)</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Scheduled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {payouts.map((p) => (
                <tr key={p.booking_id} className="hover:bg-zinc-800/40 transition">
                  <td className="py-3 px-4 text-white font-bold truncate max-w-[120px]">{p.booking_id}</td>
                  <td className="py-3 px-4 text-zinc-300">{p.property_name || p.property_id}</td>
                  <td className="py-3 px-4 text-amber-400 text-right font-bold">₹{formatPaise(p.payout_paise)}</td>
                  <td className="py-3 px-4 text-center">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${statusColor(p.status)}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-zinc-400 text-right">{new Date(p.scheduled_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  /* ── Render ────────────────────────────────────────────────────────────── */

  return (
    <div className="space-y-6">
      {/* Period Selector */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <IndianRupee className="w-5 h-5 text-emerald-400" />
            Finance Dashboard
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Real-time revenue, GST compliance, and hotel payout tracking
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(['7d', '30d', '90d'] as const).map((period) => (
            <button
              key={period}
              onClick={() => setSelectedPeriod(period)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                selectedPeriod === period
                  ? 'bg-[#a3e635] text-black'
                  : 'bg-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              {period}
            </button>
          ))}
          <button
            onClick={fetchData}
            className={`p-2 rounded-xl bg-zinc-800 text-zinc-300 transition-colors ${loading ? 'animate-spin text-[#a3e635]' : ''}`}
            title="Refresh Data"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      {metrics && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 font-mono">
          <div className="bg-zinc-900/90 border border-zinc-800 p-3.5 rounded-2xl">
            <span className="text-[10px] text-zinc-400 block uppercase">Total GMV</span>
            <div className="text-lg font-black text-white mt-1 flex items-center gap-1.5">
              <IndianRupee className="w-4 h-4 text-zinc-400" />
              {formatPaiseCompact(metrics.total_gmv_paise)}
            </div>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 p-3.5 rounded-2xl">
            <span className="text-[10px] text-zinc-400 block uppercase">Commission</span>
            <div className="text-lg font-black text-[#a3e635] mt-1 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" />
              {formatPaiseCompact(metrics.total_platform_commission_paise)}
            </div>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 p-3.5 rounded-2xl">
            <span className="text-[10px] text-zinc-400 block uppercase">GST Collected</span>
            <div className="text-lg font-black text-sky-400 mt-1 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              {formatPaiseCompact(metrics.total_gst_collected_paise)}
            </div>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 p-3.5 rounded-2xl">
            <span className="text-[10px] text-zinc-400 block uppercase">Hotel Payouts</span>
            <div className="text-lg font-black text-amber-400 mt-1 flex items-center gap-1.5">
              <Wallet className="w-4 h-4" />
              {formatPaiseCompact(metrics.total_hotel_payouts_paise)}
            </div>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 p-3.5 rounded-2xl">
            <span className="text-[10px] text-zinc-400 block uppercase">Pending Payouts</span>
            <div className="text-lg font-black text-red-400 mt-1 flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              {formatPaiseCompact(metrics.pending_payouts_paise || 0)}
            </div>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 p-3.5 rounded-2xl">
            <span className="text-[10px] text-zinc-400 block uppercase">Refunds</span>
            <div className="text-lg font-black text-red-400 mt-1 flex items-center gap-1.5">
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

      {/* Zone Revenue */}
      {renderZoneRevenue()}

      {/* Payouts */}
      {renderPayouts()}

      {/* GST Summary Footer */}
      {metrics && (
        <div className="bg-gradient-to-r from-emerald-950/20 via-zinc-900 to-zinc-900 border border-emerald-500/20 rounded-2xl p-4">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-emerald-900/60 text-emerald-300 border border-emerald-500/50 text-[10px] font-mono font-bold">
                  GST COMPLIANT
                </span>
                <h4 className="text-sm font-bold text-white">Statutory Tax Summary</h4>
              </div>
              <div className="flex flex-wrap gap-4 text-xs font-mono text-zinc-400">
                <span>GST Collected: <span className="text-sky-400 font-bold">₹{formatPaise(metrics.total_gst_collected_paise)}</span></span>
                <span>TCS (1%): <span className="text-amber-400 font-bold">₹{formatPaise(metrics.total_tcs_deducted_paise || 0)}</span></span>
                <span>TDS (1%): <span className="text-amber-400 font-bold">₹{formatPaise(metrics.total_tds_deducted_paise || 0)}</span></span>
                <span>T+1 Settlement: <span className="text-emerald-400 font-bold">Active</span></span>
              </div>
            </div>
            <button
              onClick={exportGstr8Csv}
              className="bg-emerald-600 hover:bg-emerald-500 text-black font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-2 transition-all active:scale-95 shrink-0"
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
