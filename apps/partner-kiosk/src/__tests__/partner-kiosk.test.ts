// apps/partner-kiosk/src/__tests__/partner-kiosk.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import nacl from 'tweetnacl';
import { decodeUTF8, encodeBase64 } from 'tweetnacl-util';
import { InStayHttpClient } from '@instay/auction-client';
import type { AegisPassPayload } from '@instay/shared-types/ed25519-token';
import {
  KioskWatchdogController,
  type NativeKioskMdmBridge,
} from '../features/hardware/kiosk-watchdog-controller';
import { DeskTradingController } from '../features/trading/desk-trading-controller';
import {
  OfflineQrScannerController,
  type KioskSqliteDatabaseLike,
} from '../features/scanner/offline-qr-scanner';

describe('apps/partner-kiosk Unit Test Suite', () => {
  let mockHttpClient: InStayHttpClient;

  beforeEach(() => {
    mockHttpClient = new InStayHttpClient({
      baseUrl: 'https://api.instay.in',
      getAccessToken: vi.fn(async () => 'kiosk_jwt_token'),
    });
  });

  describe('KioskWatchdogController (fe-8)', () => {
    it('initializes 24/7 hardware: enters LockTaskMode, acquires WakeLock, and starts watchdog service', async () => {
      const mockMdm: NativeKioskMdmBridge = {
        enterLockTaskMode: vi.fn().mockResolvedValue(true),
        acquireScreenWakeLock: vi.fn().mockResolvedValue(true),
        startForegroundWatchdogService: vi.fn().mockResolvedValue(true),
      };
      const mockAudioCtx = {
        currentTime: 0,
        sampleRate: 44100,
        destination: {},
        createOscillator: vi.fn().mockReturnValue({
          type: 'sine',
          frequency: { setValueAtTime: vi.fn() },
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        }),
        createGain: vi.fn().mockReturnValue({
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
            linearRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
        }),
      } as any;
      const mockSocket = {
        subscribe: vi.fn(),
        connect: vi.fn(),
      } as any;

      const watchdog = new KioskWatchdogController(
        'prop_bareilly_01',
        mockMdm,
        mockAudioCtx,
        mockSocket
      );

      const status = await watchdog.initialize24x7KioskHardware();

      expect(status.lockTaskActive).toBe(true);
      expect(status.wakeLockActive).toBe(true);
      expect(status.foregroundServiceRunning).toBe(true);
      expect(mockMdm.enterLockTaskMode).toHaveBeenCalled();
      expect(mockMdm.acquireScreenWakeLock).toHaveBeenCalled();
      expect(mockMdm.startForegroundWatchdogService).toHaveBeenCalledWith('prop_bareilly_01');
      expect(mockSocket.subscribe).toHaveBeenCalledWith('hotel:prop_bareilly_01');
    });

    it('plays dual-tone desk chime on WebSocket BID_RECEIVED frame', async () => {
      const mockMdm = { enterLockTaskMode: vi.fn(), acquireScreenWakeLock: vi.fn(), startForegroundWatchdogService: vi.fn() } as any;
      const mockAudioCtx = {
        currentTime: 0,
        sampleRate: 44100,
        destination: {},
        createOscillator: vi.fn().mockReturnValue({
          type: 'sine',
          frequency: { setValueAtTime: vi.fn() },
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        }),
        createGain: vi.fn().mockReturnValue({
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
            linearRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
        }),
      } as any;
      const mockSocket = { subscribe: vi.fn(), connect: vi.fn() } as any;

      const watchdog = new KioskWatchdogController(
        'prop_bareilly_01',
        mockMdm,
        mockAudioCtx,
        mockSocket
      );

      await watchdog.handleIncomingBidWakeAlert('WEBSOCKET');
      expect(mockAudioCtx.createOscillator).toHaveBeenCalledTimes(1);
      expect(mockSocket.connect).not.toHaveBeenCalled();
    });

    it('plays chime and reconnects socket on high-priority FCM wake payload', async () => {
      const mockMdm = { enterLockTaskMode: vi.fn(), acquireScreenWakeLock: vi.fn(), startForegroundWatchdogService: vi.fn() } as any;
      const mockAudioCtx = {
        currentTime: 0,
        sampleRate: 44100,
        destination: {},
        createOscillator: vi.fn().mockReturnValue({
          type: 'sine',
          frequency: { setValueAtTime: vi.fn() },
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        }),
        createGain: vi.fn().mockReturnValue({
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
            linearRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
        }),
      } as any;
      const mockSocket = { subscribe: vi.fn(), connect: vi.fn().mockResolvedValue(undefined) } as any;

      const watchdog = new KioskWatchdogController(
        'prop_bareilly_01',
        mockMdm,
        mockAudioCtx,
        mockSocket
      );

      await watchdog.handleIncomingBidWakeAlert('FCM_HIGH_PRIORITY');
      expect(mockAudioCtx.createOscillator).toHaveBeenCalledTimes(1);
      expect(mockSocket.connect).toHaveBeenCalledWith(false);
    });
  });

  describe('DeskTradingController (fe-8)', () => {
    it('previews net hotel payout using calculateV61Breakdown', () => {
      const trading = new DeskTradingController('prop_bareilly_01', mockHttpClient);
      const breakdown = trading.previewNetHotelPayout(200_000); // ₹2,000.00

      expect(breakdown.grossBidPaise).toBe(200_000);
      expect(breakdown.roomGstPaise).toBe(9524);
      expect(breakdown.baseTariffPaise).toBe(190_476);
      expect(breakdown.platformFeePaise).toBe(19_048);
      expect(breakdown.tcsSec52Paise).toBe(952); // 0.5%
      expect(breakdown.tdsSec194OPaise).toBe(200); // 0.1%
    });

    it('rejects 1-click bid accept when shift clerk PIN is not 4 digits', async () => {
      const trading = new DeskTradingController('prop_bareilly_01', mockHttpClient);

      await expect(
        trading.acceptGuestBidOneClick({
          auctionId: 'auc_001',
          roomTier: 'DELUXE',
          guestBidPaise: 180_000,
          shiftClerkPin: '482', // Only 3 digits
        })
      ).rejects.toThrow('INVALID_SHIFT_CLERK_PIN_FORMAT');
    });

    it('dispatches 1-click bid accept with valid 4-digit clerk PIN', async () => {
      const trading = new DeskTradingController('prop_bareilly_01', mockHttpClient);
      vi.spyOn(mockHttpClient, 'request').mockResolvedValueOnce({
        offer_id: 'off_kiosk_001',
        status: 'OFFER_DISPATCHED',
      });

      const res = await trading.acceptGuestBidOneClick({
        auctionId: 'auc_001',
        roomTier: 'DELUXE',
        guestBidPaise: 180_000,
        shiftClerkPin: '4829',
      });

      expect(res.offer_id).toBe('off_kiosk_001');
      expect(res.status).toBe('OFFER_DISPATCHED');
    });

    it('enforces 6-digit GM master PIN when counter-offer is below configured rate floor', async () => {
      const trading = new DeskTradingController('prop_bareilly_01', mockHttpClient);

      // Floor is 200_000, counter is 160_000 (below floor) -> Requires 6-digit GM Master PIN
      await expect(
        trading.submitCustomCounterOffer({
          auctionId: 'auc_001',
          roomTier: 'DELUXE',
          counterGrossPaise: 160_000,
          configuredFloorPaise: 200_000,
          perks: ['BUFFET_BREAKFAST'],
          shiftClerkPin: '4829',
          gmMasterPin: undefined,
        })
      ).rejects.toThrow('GM_MASTER_PIN_REQUIRED_BELOW_RATE_FLOOR');

      // Rejects invalid GM PIN format (e.g. 4 digits)
      await expect(
        trading.submitCustomCounterOffer({
          auctionId: 'auc_001',
          roomTier: 'DELUXE',
          counterGrossPaise: 160_000,
          configuredFloorPaise: 200_000,
          perks: ['BUFFET_BREAKFAST'],
          shiftClerkPin: '4829',
          gmMasterPin: '9847', // 4 digits instead of 6
        })
      ).rejects.toThrow('GM_MASTER_PIN_REQUIRED_BELOW_RATE_FLOOR');

      // Accepts with valid 6-digit GM Master PIN
      vi.spyOn(mockHttpClient, 'request').mockResolvedValueOnce({
        offer_id: 'off_counter_override_001',
        status: 'OFFER_DISPATCHED',
      });

      const res = await trading.submitCustomCounterOffer({
        auctionId: 'auc_001',
        roomTier: 'DELUXE',
        counterGrossPaise: 160_000,
        configuredFloorPaise: 200_000,
        perks: ['BUFFET_BREAKFAST'],
        shiftClerkPin: '4829',
        gmMasterPin: '984721',
      });

      expect(res.offer_id).toBe('off_counter_override_001');
      expect(res.floorOverrideUsed).toBe(true);
    });
  });

  describe('OfflineQrScannerController (fe-9)', () => {
    const keyPair = nacl.sign.keyPair();
    const serverPublicKeyB64 = encodeBase64(keyPair.publicKey);
    const simulatedNowMs = Date.parse('2026-11-02T01:30:00+05:30'); // Operational business date: 2026-11-01

    const testPayload: AegisPassPayload = {
      v: 1,
      bid: 'bk_kiosk_test_001',
      pid: 'prop_bareilly_01',
      tier: 'DELUXE',
      bdate: '2026-11-01',
      gross_paise: 220_000,
      exp: Math.floor(Date.parse('2026-11-02T11:00:00+05:30') / 1000),
    };

    function createValidToken(payload = testPayload, secretKey = keyPair.secretKey): string {
      const jsonBytes = decodeUTF8(JSON.stringify(payload));
      const payloadB64 = encodeBase64(jsonBytes);
      const sigBytes = nacl.sign.detached(decodeUTF8(payloadB64), secretKey);
      return `${payloadB64}.${encodeBase64(sigBytes)}`;
    }

    it('verifies valid 7-gate token, inserts into SQLite, and syncs check-in online', async () => {
      const mockSqlite: KioskSqliteDatabaseLike = {
        runAsync: vi.fn().mockResolvedValue({ changes: 1 }),
        getAllAsync: vi.fn().mockResolvedValue([]),
      };
      vi.spyOn(mockHttpClient, 'request').mockResolvedValueOnce({ checked_in: true });

      const scanner = new OfflineQrScannerController(
        'prop_bareilly_01',
        serverPublicKeyB64,
        mockSqlite,
        mockHttpClient
      );

      const token = createValidToken();
      const result = await scanner.scanAndVerifyAegisPass(token, simulatedNowMs);

      expect(result.valid).toBe(true);
      if (result.valid) {
        expect(result.payload.bid).toBe('bk_kiosk_test_001');
        expect(result.syncedOnline).toBe(true);
      }

      // Verify Gate 7 atomic SQLite INSERT OR IGNORE
      expect(mockSqlite.runAsync).toHaveBeenCalledWith(
        'INSERT OR IGNORE INTO scanned_passes (bid, scanned_at_ms, synced) VALUES (?, ?, 0)',
        ['bk_kiosk_test_001', simulatedNowMs]
      );
      // Verify online checkin mark synced = 1
      expect(mockSqlite.runAsync).toHaveBeenCalledWith(
        'UPDATE scanned_passes SET synced = 1 WHERE bid = ?',
        ['bk_kiosk_test_001']
      );
    });

    it('rejects duplicate token at Gate 7 when SQLite reports changes === 0 (replay lock)', async () => {
      const mockSqlite: KioskSqliteDatabaseLike = {
        runAsync: vi.fn().mockResolvedValue({ changes: 0 }), // Replay detected
        getAllAsync: vi.fn().mockResolvedValue([]),
      };

      const scanner = new OfflineQrScannerController(
        'prop_bareilly_01',
        serverPublicKeyB64,
        mockSqlite,
        mockHttpClient
      );

      const token = createValidToken();
      const result = await scanner.scanAndVerifyAegisPass(token, simulatedNowMs);

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.reason).toBe('PASS_ALREADY_SCANNED');
      }
    });

    it('allows offline check-in when HTTP network call throws, keeping synced = 0 in SQLite', async () => {
      const mockSqlite: KioskSqliteDatabaseLike = {
        runAsync: vi.fn().mockResolvedValue({ changes: 1 }),
        getAllAsync: vi.fn().mockResolvedValue([]),
      };
      vi.spyOn(mockHttpClient, 'request').mockRejectedValueOnce(new Error('NETWORK_TIMEOUT'));

      const scanner = new OfflineQrScannerController(
        'prop_bareilly_01',
        serverPublicKeyB64,
        mockSqlite,
        mockHttpClient
      );

      const token = createValidToken();
      const result = await scanner.scanAndVerifyAegisPass(token, simulatedNowMs);

      // Offline check-in succeeds for the guest even without internet!
      expect(result.valid).toBe(true);
      if (result.valid) {
        expect(result.syncedOnline).toBe(false);
      }
      // Never marked synced = 1
      expect(mockSqlite.runAsync).not.toHaveBeenCalledWith(
        'UPDATE scanned_passes SET synced = 1 WHERE bid = ?',
        expect.anything()
      );
    });

    it('drains unsynced check-ins from SQLite via flushUnsyncedCheckIns', async () => {
      const mockSqlite: KioskSqliteDatabaseLike = {
        runAsync: vi.fn().mockResolvedValue({ changes: 1 }),
        getAllAsync: vi.fn().mockResolvedValue([
          { bid: 'bk_unsynced_01', scanned_at_ms: simulatedNowMs },
          { bid: 'bk_unsynced_02', scanned_at_ms: simulatedNowMs + 1000 },
        ]),
      };
      vi.spyOn(mockHttpClient, 'request').mockResolvedValue({ checked_in: true });

      const scanner = new OfflineQrScannerController(
        'prop_bareilly_01',
        serverPublicKeyB64,
        mockSqlite,
        mockHttpClient
      );

      const drainResult = await scanner.flushUnsyncedCheckIns();

      expect(drainResult.flushedCount).toBe(2);
      expect(mockSqlite.runAsync).toHaveBeenCalledWith(
        'UPDATE scanned_passes SET synced = 1 WHERE bid = ?',
        ['bk_unsynced_01']
      );
      expect(mockSqlite.runAsync).toHaveBeenCalledWith(
        'UPDATE scanned_passes SET synced = 1 WHERE bid = ?',
        ['bk_unsynced_02']
      );
    });
  });
});
