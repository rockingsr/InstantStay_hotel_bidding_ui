// Admin finance types — dashboard metrics, revenue breakdown, payout ledger

/* ── Finance Dashboard Metrics ─────────────────────────────────────────────── */

export interface FinanceMetrics {
  total_gmv_paise: number;
  total_platform_commission_paise: number;
  total_gst_collected_paise: number;
  total_tcs_deducted_paise: number;
  total_tds_deducted_paise: number;
  total_hotel_payouts_paise: number;
  total_refunds_paise: number;
  pending_payouts_paise: number;
  committed_payouts_paise: number;
  gateway: string;
  fee_rate: string;
}

export interface RevenueBreakdown {
  month: string;
  gmv_paise: number;
  commission_paise: number;
  gst_paise: number;
  payout_paise: number;
}

export interface ZoneRevenue {
  zone_id: string;
  city_name: string;
  gmv_paise: number;
  bookings_count: number;
  commission_paise: number;
  active_properties: number;
}

export interface PayoutEntry {
  booking_id: string;
  property_id: string;
  property_name: string;
  payout_paise: number;
  status: 'PENDING' | 'COMMITTED' | 'REFUNDED' | 'WITHHELD';
  scheduled_at: string;
  actual_at?: string;
  gateway_txid?: string;
}

export interface Gstr8Record {
  booking_id: string;
  property_id: string;
  gross_amount_paise: number;
  taxable_value_paise: number;
  gst_rate_pct: number;
  gst_amount_paise: number;
  platform_commission_paise: number;
  tcs_deduction_paise: number;
  net_hotel_payout_paise: number;
  settlement_status: string;
  transaction_ref: string;
  business_date: string;
}

export interface AuditLogEntry {
  audit_id: string;
  action_type: string;
  target_id: string;
  actor_email: string;
  reason: string;
  created_at: number;
}

export interface FinanceChartDataPoint {
  label: string;
  value: number;
}
