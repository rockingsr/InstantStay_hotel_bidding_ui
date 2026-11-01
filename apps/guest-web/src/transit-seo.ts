// apps/guest-web/src/transit-seo.ts
import { formatPaiseToINR, MIN_BID_PAISE, MAX_BID_PAISE } from '@instay/shared-types/financials';
import type { GeoPoint } from '@instay/ui-kit/geo';

export interface BareillyTransitCorridorNode {
  slug: 'railway-junction' | 'civil-lines' | 'satellite-bus-stand';
  routePath: `/bareilly/${string}`;
  hubName: string;
  stationCode?: string;
  h3ZoneId: 'UP-25';
  coordinates: GeoPoint;
  defaultSearchRadiusKm: number;
  floorTariffPaise: number;
  ceilingTariffPaise: number;
}

export const BAREILLY_TRANSIT_CORRIDORS: readonly BareillyTransitCorridorNode[] = [
  {
    slug: 'railway-junction',
    routePath: '/bareilly/railway-junction',
    hubName: 'Bareilly Junction Railway Station (NR / NER)',
    stationCode: 'BE',
    h3ZoneId: 'UP-25',
    coordinates: { lat: 28.3372, lng: 79.4126 },
    defaultSearchRadiusKm: 3,
    floorTariffPaise: MIN_BID_PAISE,
    ceilingTariffPaise: MAX_BID_PAISE,
  },
  {
    slug: 'civil-lines',
    routePath: '/bareilly/civil-lines',
    hubName: 'Civil Lines Commercial & Transit Hub',
    h3ZoneId: 'UP-25',
    coordinates: { lat: 28.3568, lng: 79.4194 },
    defaultSearchRadiusKm: 4,
    floorTariffPaise: 150_000,
    ceilingTariffPaise: MAX_BID_PAISE,
  },
  {
    slug: 'satellite-bus-stand',
    routePath: '/bareilly/satellite-bus-stand',
    hubName: 'Satellite ISBT Bus Terminal (NH-24 / NH-30 Corridor)',
    h3ZoneId: 'UP-25',
    coordinates: { lat: 28.3639, lng: 79.4531 },
    defaultSearchRadiusKm: 5,
    floorTariffPaise: MIN_BID_PAISE,
    ceilingTariffPaise: MAX_BID_PAISE,
  },
] as const;

export function generateCorridorSeoMetadata(slug: BareillyTransitCorridorNode['slug']) {
  const node = BAREILLY_TRANSIT_CORRIDORS.find((c) => c.slug === slug);
  if (!node) {
    throw new Error(`UNKNOWN_CORRIDOR_SLUG:${slug}`);
  }

  const minFormatted = formatPaiseToINR(node.floorTariffPaise);
  const maxFormatted = formatPaiseToINR(node.ceilingTariffPaise);

  return {
    title: `InStay ${node.hubName} — Live 60s Reverse-Auction Hotels (${minFormatted} – ${maxFormatted})`,
    description: `Bid your all-inclusive tonight tariff (${minFormatted} to ${maxFormatted}, 5% GST included) near ${node.hubName} in Bareilly (${node.h3ZoneId}). Instant 180s UPI escrow & zero-wait Ed25519 check-in.`,
    canonicalUrl: `https://instay.in${node.routePath}`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'LodgingReservation',
      provider: {
        '@type': 'Organization',
        name: 'InStay Hospitality Technologies Private Limited',
        url: 'https://instay.in',
      },
      areaServed: {
        '@type': 'Place',
        name: node.hubName,
        geo: {
          '@type': 'GeoCoordinates',
          latitude: node.coordinates.lat,
          longitude: node.coordinates.lng,
        },
      },
      priceRange: `${minFormatted} - ${maxFormatted}`,
    },
  };
}
