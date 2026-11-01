// apps/guest-mobile/src/features/auth/otp-auth-controller.ts
import { InStayHttpClient } from '@instay/auction-client';
import { nowServerMs } from '@instay/shared-types/business-date';

export interface OtpRequestResponse {
  request_id: string;
  cooldown_seconds: number;
  channel: 'WHATSAPP' | 'SMS';
}

export interface AuthSessionResponse {
  access_token: string;
  refresh_token: string;
  user_id: string;
  sandbox_zone?: string; // Set by backend to "BAREILLY_REVIEW_24_7" only for Apple Reviewer credential
}

export interface SecureStorageDriver {
  setItem(key: string, value: string): Promise<void>;
  getItem(key: string): Promise<string | null>;
  deleteItem(key: string): Promise<void>;
}

export class GuestAuthController {
  private cooldownExpiresAtMs = 0;

  constructor(
    private readonly httpClient: InStayHttpClient,
    private readonly secureStorage: SecureStorageDriver
  ) {}

  public getRemainingCooldownSeconds(): number {
    const remainingMs = this.cooldownExpiresAtMs - nowServerMs();
    return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
  }

  public async requestOtp(phoneE164: string): Promise<OtpRequestResponse> {
    if (!/^\+91[6-9]\d{9}$/.test(phoneE164)) {
      throw new Error('INVALID_INDIAN_MOBILE_NUMBER');
    }
    if (this.getRemainingCooldownSeconds() > 0) {
      throw new Error('OTP_COOLDOWN_ACTIVE');
    }

    const res = await this.httpClient.request<OtpRequestResponse>(
      '/api/v1/auth/otp/request',
      {
        method: 'POST',
        requireIntegrity: true, // Attaches Play Integrity / App Attest X-Device-Integrity-Token
        body: JSON.stringify({ phone: phoneE164 }),
      }
    );

    this.cooldownExpiresAtMs = nowServerMs() + res.cooldown_seconds * 1000;
    return res;
  }

  public async verifyOtp(
    requestId: string,
    otpCode: string
  ): Promise<AuthSessionResponse> {
    if (!/^\d{6}$/.test(otpCode)) {
      throw new Error('INVALID_OTP_FORMAT');
    }

    const session = await this.httpClient.request<AuthSessionResponse>(
      '/api/v1/auth/otp/verify',
      {
        method: 'POST',
        requireIntegrity: true,
        body: JSON.stringify({ request_id: requestId, otp_code: otpCode }),
      }
    );

    await this.secureStorage.setItem('instay_access_token', session.access_token);
    await this.secureStorage.setItem('instay_refresh_token', session.refresh_token);
    return session;
  }

  /**
   * Apple Guideline 5.1.1(v) & Google Play Data Safety mandatory in-app account deletion.
   * Scrubs PII while backend retains anonymized 8-year statutory GST tax invoices.
   */
  public async deleteMyAccountPermanently(confirmationPhrase: string): Promise<void> {
    if (confirmationPhrase !== 'DELETE MY ACCOUNT') {
      throw new Error('CONFIRMATION_PHRASE_MISMATCH');
    }
    await this.httpClient.request<{ deleted: boolean }>('/api/v1/users/me', {
      method: 'DELETE',
    });
    await this.secureStorage.deleteItem('instay_access_token');
    await this.secureStorage.deleteItem('instay_refresh_token');
    await this.secureStorage.deleteItem('instay_aegis_pass_token');
  }
}
