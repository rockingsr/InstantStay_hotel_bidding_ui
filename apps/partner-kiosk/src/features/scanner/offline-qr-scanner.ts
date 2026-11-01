// apps/partner-kiosk/src/features/scanner/offline-qr-scanner.ts
import {
  verifyAegisTokenCrypto,
  type AegisPassPayload,
} from '@instay/shared-types/ed25519-token';
import { InStayHttpClient } from '@instay/auction-client';

export interface KioskSqliteDatabaseLike {
  runAsync(
    sql: string,
    params: unknown[]
  ): Promise<{ changes: number }>;
  getAllAsync<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export type OfflineScanVerificationResult =
  | { valid: true; payload: AegisPassPayload; syncedOnline: boolean }
  | { valid: false; reason: string };

export class OfflineQrScannerController {
  constructor(
    private readonly propertyId: string,
    private readonly serverEd25519PublicKeyBase64: string,
    private readonly sqliteDb: KioskSqliteDatabaseLike,
    private readonly httpClient: InStayHttpClient
  ) {}

  public async scanAndVerifyAegisPass(
    qrRawString: string,
    overrideNowEpochMs?: number
  ): Promise<OfflineScanVerificationResult> {
    // Gates 1-6: Pure Ed25519 cryptographic & temporal check (<20ms)
    const cryptoCheck = verifyAegisTokenCrypto(
      qrRawString,
      this.propertyId,
      this.serverEd25519PublicKeyBase64,
      overrideNowEpochMs
    );

    if (!cryptoCheck.valid) {
      return { valid: false, reason: cryptoCheck.reason };
    }

    // Gate 7: Atomic SQLite INSERT OR IGNORE replay deduplication (<5ms)
    const insertResult = await this.sqliteDb.runAsync(
      'INSERT OR IGNORE INTO scanned_passes (bid, scanned_at_ms, synced) VALUES (?, ?, 0)',
      [cryptoCheck.payload.bid, cryptoCheck.verifiedAtEpochMs]
    );

    if (insertResult.changes === 0) {
      return { valid: false, reason: 'PASS_ALREADY_SCANNED' };
    }

    // Opportunistic online check-in dispatch (does not block offline check-in if Wi-Fi is down)
    let syncedOnline = false;
    try {
      await this.httpClient.request<{ checked_in: boolean }>(
        `/api/v1/bookings/${encodeURIComponent(cryptoCheck.payload.bid)}/checkin`,
        {
          method: 'POST',
          body: JSON.stringify({
            property_id: this.propertyId,
            scanned_at_epoch_ms: cryptoCheck.verifiedAtEpochMs,
          }),
        }
      );
      await this.sqliteDb.runAsync(
        'UPDATE scanned_passes SET synced = 1 WHERE bid = ?',
        [cryptoCheck.payload.bid]
      );
      syncedOnline = true;
    } catch {
      // Remain queued in SQLite with synced = 0 for background reconciliation
      syncedOnline = false;
    }

    return {
      valid: true,
      payload: cryptoCheck.payload,
      syncedOnline,
    };
  }

  public async flushUnsyncedCheckIns(): Promise<{ flushedCount: number }> {
    const unsynced = await this.sqliteDb.getAllAsync<{ bid: string; scanned_at_ms: number }>(
      'SELECT bid, scanned_at_ms FROM scanned_passes WHERE synced = 0'
    );

    let flushedCount = 0;
    for (const row of unsynced) {
      try {
        await this.httpClient.request<{ checked_in: boolean }>(
          `/api/v1/bookings/${encodeURIComponent(row.bid)}/checkin`,
          {
            method: 'POST',
            body: JSON.stringify({
              property_id: this.propertyId,
              scanned_at_epoch_ms: row.scanned_at_ms,
            }),
          }
        );
        await this.sqliteDb.runAsync(
          'UPDATE scanned_passes SET synced = 1 WHERE bid = ?',
          [row.bid]
        );
        flushedCount++;
      } catch {
        // Stop draining on network error; remaining rows stay synced = 0
        break;
      }
    }

    return { flushedCount };
  }
}
