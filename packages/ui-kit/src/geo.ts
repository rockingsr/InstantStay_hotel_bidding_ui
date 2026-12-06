// packages/ui-kit/src/geo.ts
const EARTH_RADIUS_METERS = 6_371_000;
const ARRIVAL_PROXIMITY_THRESHOLD_METERS = 100;

export interface GeoPoint {
  lat: number;
  lng: number;
}

/**
 * Calculates great-circle Haversine distance in integer meters between two WGS84 coordinates.
 */
export function calculateHaversineDistanceMeters(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number): number => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return Math.round(EARTH_RADIUS_METERS * c);
}

/**
 * Verifies the v6.1 Boolean Arrival Signal (<100m from hotel front desk).
 */
export function verifyGuestArrivalProximity(
  guestLocation: GeoPoint,
  propertyLocation: GeoPoint
): { within100m: boolean; distanceMeters: number } {
  const distanceMeters = calculateHaversineDistanceMeters(guestLocation, propertyLocation);
  return {
    within100m: distanceMeters < ARRIVAL_PROXIMITY_THRESHOLD_METERS,
    distanceMeters,
  };
}

/**
 * Estimates road transit ETA in minutes for urban hotel corridors
 * using a 1.35x road-winding factor and 24 km/h average city transit speed (400 m/min).
 */
export function estimateUrbanTransitMinutes(straightLineMeters: number): number {
  if (straightLineMeters <= 0) return 1;
  const estimatedRoadMeters = Math.round((straightLineMeters * 135) / 100);
  return Math.max(1, Math.ceil(estimatedRoadMeters / 400));
}

/** @deprecated Use estimateUrbanTransitMinutes for location-agnostic v7.0.0 transit calculations. */
export const estimateBareillyTransitMinutes = estimateUrbanTransitMinutes;
