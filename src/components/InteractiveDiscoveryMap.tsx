// InteractiveDiscoveryMap.tsx — Location-agnostic Leaflet discovery map (Warm Luxury Hospitality Theme)
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Compass } from 'lucide-react';
import type { HotelItem } from './guest/types';

export interface InteractiveDiscoveryMapProps {
  center: { lat: number; lng: number; label: string; isRealGps?: boolean };
  radiusKm: number;
  hotels: HotelItem[];
  bidPrice: number;
  selectedRoomTier: string;
  marketActive: boolean;
  activeHotelsCount: number;
  locatingGps?: boolean;
  onLocateGps: () => void;
  onSelectHotel?: (hotel: HotelItem) => void;
  onMapPickCoords?: (lat: number, lng: number) => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function InteractiveDiscoveryMap({
  center,
  radiusKm,
  hotels,
  bidPrice,
  selectedRoomTier,
  marketActive,
  activeHotelsCount,
  locatingGps = false,
  onLocateGps,
  onSelectHotel,
  onMapPickCoords,
}: InteractiveDiscoveryMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<{
    radiusCircle: L.Circle | null;
    userMarker: L.Marker | null;
    hotelMarkers: L.Marker[];
  }>({
    radiusCircle: null,
    userMarker: null,
    hotelMarkers: [],
  });

  // 1. Initialize Leaflet Map with Warm Luxury Light Cartography
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [center.lat, center.lng],
      zoom: radiusKm <= 15 ? 12 : radiusKm <= 30 ? 11 : 10,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      subdomains: 'abc',
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    if (onMapPickCoords) {
      map.on('click', (evt: L.LeafletMouseEvent) => {
        onMapPickCoords(Number(evt.latlng.lat.toFixed(5)), Number(evt.latlng.lng.toFixed(5)));
      });
    }

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // Initialize once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Sync center, discovery radius ring, and user marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const targetZoom = radiusKm <= 15 ? 12 : radiusKm <= 30 ? 11 : 10;
    map.flyTo([center.lat, center.lng], targetZoom, { duration: 0.75 });

    if (layersRef.current.radiusCircle) {
      layersRef.current.radiusCircle.remove();
    }
    if (layersRef.current.userMarker) {
      layersRef.current.userMarker.remove();
    }

    layersRef.current.radiusCircle = L.circle([center.lat, center.lng], {
      radius: radiusKm * 1000,
      color: marketActive ? '#C25E3A' : '#A8A29E',
      weight: 1.5,
      dashArray: '6, 6',
      fillColor: marketActive ? '#C25E3A' : '#D6D3D1',
      fillOpacity: marketActive ? 0.08 : 0.06,
    }).addTo(map);

    const userIcon = L.divIcon({
      className: 'custom-user-pin',
      html: `
        <div style="position:relative;display:flex;align-items:center;justify-content:center;width:16px;height:16px;">
          <div class="user-gps-pulse-ring"></div>
          <div style="width:14px;height:14px;border-radius:9999px;background:#C25E3A;border:2.5px solid #FFFFFF;box-shadow:0 2px 8px rgba(194,94,58,0.55);position:relative;z-index:2;"></div>
        </div>
      `,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    layersRef.current.userMarker = L.marker([center.lat, center.lng], {
      icon: userIcon,
      zIndexOffset: 400,
    })
      .bindPopup(
        `<div style="font-size:11px;color:#1C1917;font-weight:700;">${escapeHtml(center.label)}</div>
         <div style="font-size:10px;color:#57534E;font-family:monospace;margin-top:2px;">${center.lat.toFixed(4)}, ${center.lng.toFixed(4)} • ${radiusKm} km</div>`,
      )
      .addTo(map);
  }, [center.lat, center.lng, center.label, radiusKm, marketActive]);

  // 3. Render dynamic hotel pins from GET /api/v1/discovery/nearby
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    layersRef.current.hotelMarkers.forEach((m) => m.remove());
    layersRef.current.hotelMarkers = [];

    hotels.forEach((hotel) => {
      const lat = Number(hotel.latitude);
      const lng = Number(hotel.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return;

      const displayPrice = hotel.basePrice || 2200;
      const isStrongMatch = bidPrice >= displayPrice;
      const borderColor = isStrongMatch ? '#1F6F54' : '#C25E3A';
      const dotColor = isStrongMatch ? '#1F6F54' : '#C25E3A';

      const pinIcon = L.divIcon({
        className: 'custom-hotel-marker',
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;transform:translateY(-6px);">
            <div class="hotel-pin-pill" style="
              display:inline-flex;
              align-items:center;
              gap:5px;
              padding:4px 9px;
              border-radius:10px;
              background:#FFFFFF;
              border:1.5px solid ${borderColor};
              box-shadow:0 4px 12px rgba(28,25,23,0.18);
              font-family:'JetBrains Mono',monospace;
              font-size:11px;
              font-weight:700;
              color:#1C1917;
              white-space:nowrap;
              font-variant-numeric:tabular-nums;
            ">
              <span style="width:7px;height:7px;border-radius:9999px;background:${dotColor};flex-shrink:0;"></span>
              <span>₹${displayPrice.toLocaleString('en-IN')}</span>
            </div>
            <div style="width:2px;height:8px;background:${borderColor};"></div>
          </div>
        `,
        iconSize: [80, 38],
        iconAnchor: [40, 38],
      });

      const tiersText = hotel.availableTiers?.length
        ? hotel.availableTiers.join(' · ')
        : hotel.roomType || selectedRoomTier;
      const distText =
        typeof hotel.distance_km === 'number' ? `${hotel.distance_km.toFixed(1)} km` : hotel.distance;

      const popupHtml = `
        <div style="min-width:190px;font-family:'Plus Jakarta Sans',sans-serif;">
          <div style="font-size:12px;font-weight:700;color:#1C1917;line-height:1.3;">${escapeHtml(hotel.name)}</div>
          <div style="font-size:10px;color:#57534E;margin-top:2px;">${escapeHtml(hotel.address || hotel.city || 'Verified Partner Property')}</div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px;padding-top:6px;border-top:1px solid #E7E0D5;font-family:'JetBrains Mono',monospace;font-size:11px;">
            <span style="color:#1F6F54;font-weight:700;">★ ${hotel.rating.toFixed(1)}</span>
            <span style="color:#57534E;">${escapeHtml(distText)}</span>
            <span style="color:#C25E3A;font-weight:700;">₹${displayPrice.toLocaleString('en-IN')}</span>
          </div>
          <div style="font-size:10px;color:#57534E;margin-top:4px;">Tiers: ${escapeHtml(tiersText)}</div>
        </div>
      `;

      const marker = L.marker([lat, lng], {
        icon: pinIcon,
        zIndexOffset: 1000,
      })
        .bindPopup(popupHtml)
        .on('click', () => {
          onSelectHotel?.(hotel);
        })
        .addTo(map);

      layersRef.current.hotelMarkers.push(marker);
    });
  }, [hotels, bidPrice, selectedRoomTier, onSelectHotel]);

  const handleRecenter = () => {
    if (!mapRef.current) return;
    mapRef.current.flyTo([center.lat, center.lng], radiusKm <= 15 ? 12 : 11, { duration: 0.6 });
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#F3EDE2]">
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Top-Left Live Location Indicator */}
      <div className="absolute top-2.5 left-2.5 z-[400] bg-white/95 backdrop-blur-sm border border-[#E7E0D5] rounded-xl px-2.5 py-1.5 shadow-sm max-w-[70%]">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1C1917] truncate">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              marketActive ? 'bg-[#1F6F54]' : 'bg-[#B45309]'
            }`}
          />
          <span className="truncate">{center.label}</span>
        </div>
        <div className="text-[10px] font-mono tabular-nums text-[#57534E] mt-0.5">
          {activeHotelsCount > 0
            ? `${activeHotelsCount} live ${activeHotelsCount === 1 ? 'hotel' : 'hotels'} · ${radiusKm} km`
            : `Radius ${radiusKm} km · Searching`}
        </div>
      </div>

      {/* Top-Right Map Controls */}
      <div className="absolute top-2.5 right-2.5 z-[400] flex flex-col gap-1.5">
        <button
          type="button"
          onClick={onLocateGps}
          disabled={locatingGps}
          title="Use my GPS location"
          className="w-10 h-10 rounded-xl bg-white/95 hover:bg-[#FAF7F2] border border-[#E7E0D5] text-[#C25E3A] shadow-sm flex items-center justify-center active:scale-95 transition cursor-pointer disabled:opacity-60"
        >
          <Crosshair className={`w-4 h-4 ${locatingGps ? 'animate-spin' : ''}`} />
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          title="Recenter map"
          className="w-10 h-10 rounded-xl bg-white/95 hover:bg-[#FAF7F2] border border-[#E7E0D5] text-[#1C1917] shadow-sm flex items-center justify-center active:scale-95 transition cursor-pointer"
        >
          <Compass className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
