// apps/guest-mobile/src/features/checkout/escrow-checkout-controller.ts
import { InStayHttpClient } from '@instay/auction-client';
import type { AuctionStoreApi } from '@instay/auction-client';
import { nowServerMs } from '@instay/shared-types/business-date';

export interface AcceptOfferResponse {
  booking_id: string;
  auction_id: string;
  payment_order_id: string;
  gateway: 'RAZORPAY_ROUTE' | 'CASHFREE_EASY_SPLIT';
  gross_amount_paise: number;
  hold_expires_at_epoch_ms: number;
}

export interface BookingStatusPollResponse {
  booking_id: string;
  auction_id?: string;
  status: 'PAYMENT_PENDING' | 'CONFIRMED' | 'EXPIRED' | 'REFUND_PENDING';
  ed25519_keycard_token?: string;
  refund_reason?: string;
  refund_amount_paise?: number;
}

export interface NativeUpiPaymentGatewaySdk {
  openUpiCheckout(order: {
    orderId: string;
    amountPaise: number;
    gateway: 'RAZORPAY_ROUTE' | 'CASHFREE_EASY_SPLIT';
  }): Promise<{ sdkSubmitted: boolean }>;
}

export class EscrowCheckoutController {
  constructor(
    private readonly httpClient: InStayHttpClient,
    private readonly auctionStore: AuctionStoreApi,
    private readonly paymentSdk: NativeUpiPaymentGatewaySdk,
    private readonly secureStorage: {
      setItem(key: string, value: string): Promise<void>;
    }
  ) {}

  public async lockOfferAndStartEscrowCheckout(
    auctionId: string,
    offerId: string
  ): Promise<BookingStatusPollResponse> {
    // Step 1: Acquire atomic 180-second PAYMENT_PENDING lock on PostgreSQL
    const order = await this.httpClient.request<AcceptOfferResponse>(
      `/api/v1/auctions/${encodeURIComponent(auctionId)}/offers/${encodeURIComponent(offerId)}/accept`,
      { method: 'POST' }
    );

    const holdExpiryMs =
      order.hold_expires_at_epoch_ms < 1e11
        ? order.hold_expires_at_epoch_ms * 1000
        : order.hold_expires_at_epoch_ms;

    this.auctionStore.getState().acceptOffer(auctionId, offerId, holdExpiryMs);

    if (nowServerMs() >= holdExpiryMs) {
      throw new Error('ESCROW_HOLD_ALREADY_EXPIRED');
    }

    // Step 2: Launch native UPI Intent via Razorpay Route / Cashfree SDK
    await this.paymentSdk.openUpiCheckout({
      orderId: order.payment_order_id,
      amountPaise: order.gross_amount_paise,
      gateway: order.gateway,
    });

    // Step 3: Foreground resume reconciliation (handles WebSocket vs Webhook race)
    return this.reconcileBookingStatusOnForegroundResume(order.booking_id);
  }

  public async reconcileBookingStatusOnForegroundResume(
    bookingId: string
  ): Promise<BookingStatusPollResponse> {
    const statusRes = await this.httpClient.request<BookingStatusPollResponse>(
      `/api/v1/bookings/${encodeURIComponent(bookingId)}/status`,
      { method: 'GET' }
    );

    if (statusRes.status === 'CONFIRMED' && statusRes.ed25519_keycard_token) {
      await this.secureStorage.setItem(
        'instay_aegis_pass_token',
        statusRes.ed25519_keycard_token
      );
      this.auctionStore.getState().confirmPayment(
        statusRes.booking_id,
        statusRes.ed25519_keycard_token
      );
    } else if (statusRes.status === 'REFUND_PENDING') {
      const activeAuction = this.auctionStore.getState().activeAuction;
      this.auctionStore.getState().markRefundPending(
        statusRes.booking_id,
        statusRes.refund_reason ?? 'PAYMENT_HOLD_EXPIRED',
        statusRes.refund_amount_paise ?? (activeAuction?.gross_bid_paise as number)
      );
    }

    return statusRes;
  }
}
