// apps/guest-mobile/src/features/radar/zone-radar-controller.ts
import { InStayHttpClient } from '@instay/auction-client';
import type { AuctionStoreApi, InStaySocketManager } from '@instay/auction-client';
import type { GeoPoint } from '@instay/ui-kit/geo';

export interface ZoneCheckResponse {
  zone_id: string;        // e.g. "UP-25"
  h3_index_res6: string;  // e.g. "863da11afffffff"
  is_active: boolean;
  is_halted: boolean;
  halt_reason?: string;
  active_properties_count: number;
  city_floor_paise: number;
}

export class ZoneRadarController {
  constructor(
    private readonly httpClient: InStayHttpClient,
    private readonly socketManager: InStaySocketManager,
    private readonly auctionStore: AuctionStoreApi
  ) {}

  public async checkOperationalZone(coords: GeoPoint): Promise<ZoneCheckResponse> {
    if (
      coords.lat < -90 ||
      coords.lat > 90 ||
      coords.lng < -180 ||
      coords.lng > 180
    ) {
      throw new RangeError('INVALID_WGS84_COORDINATES');
    }

    const query = `?lat=${encodeURIComponent(coords.lat)}&lng=${encodeURIComponent(coords.lng)}`;
    const zone = await this.httpClient.request<ZoneCheckResponse>(
      `/api/v1/zones/check${query}`,
      { method: 'GET' }
    );

    // Subscribe to real-time ZONE_STATUS_CHANGED broadcasts for this zone
    this.socketManager.subscribe(`zone:${zone.zone_id}`);

    // Synchronize halt status into the shared Zustand store
    this.auctionStore.getState().handleWebSocketEvent({
      type: 'ZONE_STATUS_CHANGED',
      payload: {
        zone_id: zone.zone_id,
        scope: 'CITY_ZONE',
        is_halted: zone.is_halted,
        reason: zone.halt_reason,
      },
    });

    return zone;
  }
}
