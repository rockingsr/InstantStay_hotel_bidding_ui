// packages/ui-kit/src/__tests__/geo.test.ts
import { describe, it, expect } from 'vitest';
import {
  calculateHaversineDistanceMeters,
  verifyGuestArrivalProximity,
  estimateBareillyTransitMinutes,
} from '../geo';

describe('geo utilities', () => {
  // Bareilly Landmark Coordinates
  const BAREILLY_JUNCTION = { lat: 28.3372, lng: 79.4126 };
  const CIVIL_LINES_CENTRE = { lat: 28.3568, lng: 79.4194 };

  it('calculates great-circle Haversine distance between Bareilly Junction and Civil Lines', () => {
    const distanceMeters = calculateHaversineDistanceMeters(
      BAREILLY_JUNCTION,
      CIVIL_LINES_CENTRE
    );
    // Great circle distance is ~2,279 meters (within 2,250m - 2,300m)
    expect(distanceMeters).toBeGreaterThanOrEqual(2250);
    expect(distanceMeters).toBeLessThanOrEqual(2300);
  });

  it('returns zero meters when coordinates are identical', () => {
    const distance = calculateHaversineDistanceMeters(BAREILLY_JUNCTION, BAREILLY_JUNCTION);
    expect(distance).toBe(0);
  });

  it('verifies v6.1 arrival proximity (<100m boolean arrival signal)', () => {
    // Hotel front desk at Civil Lines
    const hotelFrontDesk = { lat: 28.3568, lng: 79.4194 };

    // Guest standing ~50m away
    const guestInside50m = { lat: 28.3571, lng: 79.4196 };
    const nearResult = verifyGuestArrivalProximity(guestInside50m, hotelFrontDesk);
    expect(nearResult.within100m).toBe(true);
    expect(nearResult.distanceMeters).toBeLessThan(100);

    // Guest standing ~150m away
    const guestAt150m = { lat: 28.3581, lng: 79.4194 };
    const farResult = verifyGuestArrivalProximity(guestAt150m, hotelFrontDesk);
    expect(farResult.within100m).toBe(false);
    expect(farResult.distanceMeters).toBeGreaterThanOrEqual(100);
  });

  it('estimates Bareilly corridor road transit ETA correctly', () => {
    // 2,279 straight line meters * 1.35 road winding = ~3,077m road distance
    // 3,077m / 400 m/min = 7.69 min -> ceil = 8 minutes
    const etaMinutes = estimateBareillyTransitMinutes(2279);
    expect(etaMinutes).toBe(8);

    // Minimum transit time clamp is 1 minute
    expect(estimateBareillyTransitMinutes(50)).toBe(1);
    expect(estimateBareillyTransitMinutes(0)).toBe(1);
    expect(estimateBareillyTransitMinutes(-100)).toBe(1);
  });
});
