// apps/admin-portal/src/features/circuit-breaker/circuit-breaker-controller.ts
import { InStayHttpClient } from '@instay/auction-client';
import type { AuctionStoreApi } from '@instay/auction-client';

export type CircuitBreakerScope = 'PROPERTY' | 'CITY_ZONE' | 'GLOBAL';

export interface TriggerCircuitBreakerParams {
  scope: CircuitBreakerScope;
  targetId: string; // e.g., "UP-25", "prop_bareilly_01", or "ALL"
  isHalted: boolean;
  initiatorAdminId: string;
  approverAdminId: string;
  typedConfirmationPhrase: string;
  auditReason: string;
  totpCode: string;
  cfAccessJwtAssertion: string;
}

export interface CircuitBreakerResponse {
  halt_id: string;
  scope: CircuitBreakerScope;
  target_id: string;
  is_halted: boolean;
  released_holds_count: number;
  executed_at_epoch_ms: number;
}

export class CircuitBreakerController {
  constructor(
    private readonly httpClient: InStayHttpClient,
    private readonly auctionStore: AuctionStoreApi
  ) {}

  public getExpectedConfirmationPhrase(
    scope: CircuitBreakerScope,
    targetId: string,
    isHalted: boolean
  ): string {
    const verb = isHalted ? 'HALT' : 'RESUME';
    if (scope === 'CITY_ZONE' && targetId === 'UP-25' && isHalted) {
      return 'HALT BAREILLY UP-25';
    }
    return `${verb} ${scope} ${targetId}`;
  }

  public async executeScopedCircuitBreaker(
    params: TriggerCircuitBreakerParams
  ): Promise<CircuitBreakerResponse> {
    if (!params.cfAccessJwtAssertion || params.cfAccessJwtAssertion.trim().length < 20) {
      throw new Error('MISSING_CLOUDFLARE_ACCESS_MTLS_ASSERTION');
    }
    if (
      !params.initiatorAdminId.trim() ||
      !params.approverAdminId.trim() ||
      params.initiatorAdminId.trim() === params.approverAdminId.trim()
    ) {
      throw new Error('TWO_PERSON_APPROVAL_VIOLATION:Initiator and approver must be distinct admins');
    }

    const expectedPhrase = this.getExpectedConfirmationPhrase(
      params.scope,
      params.targetId,
      params.isHalted
    );
    if (params.typedConfirmationPhrase !== expectedPhrase) {
      throw new Error(`CONFIRMATION_PHRASE_MISMATCH:Expected "${expectedPhrase}"`);
    }

    if (params.auditReason.trim().length < 10) {
      throw new Error('AUDIT_REASON_TOO_SHORT:Minimum 10 characters required');
    }

    if (!/^\d{6}$/.test(params.totpCode)) {
      throw new Error('INVALID_RFC6238_TOTP_FORMAT');
    }

    const res = await this.httpClient.request<CircuitBreakerResponse>(
      '/api/v1/admin/circuit-breaker',
      {
        method: 'POST',
        headers: {
          'Cf-Access-Jwt-Assertion': params.cfAccessJwtAssertion,
        },
        body: JSON.stringify({
          scope: params.scope,
          target_id: params.targetId,
          is_halted: params.isHalted,
          initiator_admin_id: params.initiatorAdminId,
          approver_admin_id: params.approverAdminId,
          audit_reason: params.auditReason.trim(),
          totp_code: params.totpCode,
        }),
      }
    );

    // Synchronize shared monorepo store immediately
    this.auctionStore.getState().handleWebSocketEvent({
      type: 'ZONE_STATUS_CHANGED',
      payload: {
        zone_id: params.targetId,
        scope: params.scope,
        is_halted: params.isHalted,
        reason: params.auditReason.trim(),
      },
    });

    return res;
  }
}
