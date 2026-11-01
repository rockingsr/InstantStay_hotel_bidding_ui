// apps/partner-kiosk/src/features/hardware/kiosk-watchdog-controller.ts
import { playDualToneDeskChime, type AudioContextLike } from '@instay/ui-kit/audio-chime';
import type { InStaySocketManager } from '@instay/auction-client';

export interface NativeKioskMdmBridge {
  enterLockTaskMode(): Promise<boolean>;
  acquireScreenWakeLock(): Promise<boolean>;
  startForegroundWatchdogService(propertyId: string): Promise<boolean>;
}

export class KioskWatchdogController {
  private isLockedInKioskMode = false;
  private isWakeLockActive = false;

  constructor(
    private readonly propertyId: string,
    private readonly mdmBridge: NativeKioskMdmBridge,
    private readonly audioContext: AudioContextLike,
    private readonly socketManager: InStaySocketManager
  ) {}

  public async initialize24x7KioskHardware(): Promise<{
    lockTaskActive: boolean;
    wakeLockActive: boolean;
    foregroundServiceRunning: boolean;
  }> {
    this.isLockedInKioskMode = await this.mdmBridge.enterLockTaskMode();
    this.isWakeLockActive = await this.mdmBridge.acquireScreenWakeLock();
    const foregroundServiceRunning = await this.mdmBridge.startForegroundWatchdogService(
      this.propertyId
    );

    this.socketManager.subscribe(`hotel:${this.propertyId}`);

    return {
      lockTaskActive: this.isLockedInKioskMode,
      wakeLockActive: this.isWakeLockActive,
      foregroundServiceRunning,
    };
  }

  /**
   * Invoked on incoming WebSocket BID_RECEIVED or high-priority FCM wake payload.
   * Synthesizes the 880Hz -> 1320Hz dual-tone desk alert and ensures socket is connected.
   */
  public async handleIncomingBidWakeAlert(source: 'WEBSOCKET' | 'FCM_HIGH_PRIORITY'): Promise<void> {
    playDualToneDeskChime(this.audioContext);
    if (source === 'FCM_HIGH_PRIORITY') {
      await this.socketManager.connect(false);
    }
  }
}
