import React, { useState, useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import * as h3 from 'h3-js';
import {
  Navigation, MapPin, RefreshCw, Crosshair, Sparkles, Radio,
  Building2, CheckCircle2, Car, Compass, Zap
} from 'lucide-react';

const BAREILLY_CENTER = [28.3668, 79.4317]; // Bareilly, UP (Civil Lines)

// Distance calculation using Haversine formula
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 1.5;
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

export default function BareillyInteractiveMap({
  selectedHexId = '883da815e3fffff',
  onSelectHex = () => {},
  hotelsList = [],
  stayMode = 'flash',
  corridorMinutes = 30,
  onCorridorChange = () => {},
  onSyncGooglePlaces = () => {},
  isSyncingPlaces = false,
  onSelectHotelForBid = () => {},
  h3Zones = []
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const hexLayerGroupRef = useRef(null);
  const hotelsLayerGroupRef = useRef(null);
  const userMarkerRef = useRef(null);
  const accuracyCircleRef = useRef(null);
  const corridorLineRef = useRef(null);

  const [userCoords, setUserCoords] = useState({
    lat: 28.3668,
    lng: 79.4317,
    accuracy: 35,
    isRealGps: false,
    located: false,
  });
  const [gpsError, setGpsError] = useState(null);
  const [activeHotelPopup, setActiveHotelPopup] = useState(null);

  // 1. Geolocation Tracker
  useEffect(() => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setUserCoords({
        lat: 28.3668,
        lng: 79.4317,
        accuracy: 30,
        isRealGps: false,
        located: true
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
          isRealGps: true,
          located: true
        });
        setGpsError(null);
      },
      (err) => {
        // Fallback to Civil Lines Bareilly baseline
        setUserCoords({
          lat: 28.3668,
          lng: 79.4317,
          accuracy: 45,
          isRealGps: false,
          located: true
        });
        setGpsError(err.message);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setUserCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
          isRealGps: true,
          located: true
        });
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 10000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  // 2. Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapRef.current) return; // Prevent multiple initializations

    const map = L.map(mapContainerRef.current, {
      center: BAREILLY_CENTER,
      zoom: 13.5,
      zoomControl: false,
      attributionControl: true,
      fadeAnimation: true,
      zoomAnimation: true,
    });

    // High-resolution Esri Dark Canvas (Clean, free, watermark-free cyberpunk contrast)
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution: '&copy; <a href="https://www.esri.com/">Esri</a>',
      maxZoom: 16,
      className: 'dark-tiles',
    }).addTo(map);

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 16,
      className: 'dark-tiles',
    }).addTo(map);


    // Zoom controls positioned at top-right
    L.control.zoom({ position: 'topright' }).addTo(map);

    // Layer Groups
    hexLayerGroupRef.current = L.layerGroup().addTo(map);
    hotelsLayerGroupRef.current = L.layerGroup().addTo(map);

    mapRef.current = map;

    // Invalidate size once rendered
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // 3. Render / Update User GPS Pin & Accuracy Halo
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    const userLatLng = [userCoords.lat, userCoords.lng];

    if (!userMarkerRef.current) {
      const userIcon = L.divIcon({
        className: 'user-gps-container',
        html: `
          <div class="relative flex items-center justify-center" style="width: 24px; height: 24px;">
            <div class="user-gps-pulse-ring"></div>
            <div class="w-3.5 h-3.5 rounded-full bg-sky-400 border-2 border-white shadow-lg shadow-sky-500/70 flex items-center justify-center">
              <div class="w-1.5 h-1.5 rounded-full bg-white"></div>
            </div>
            <div class="absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.2 bg-black/85 border border-sky-400/50 rounded text-[9px] font-mono text-sky-300 font-bold pointer-events-none">
              ${userCoords.isRealGps ? 'YOU' : 'YOU (Civil Lines)'}
            </div>
          </div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      userMarkerRef.current = L.marker(userLatLng, { icon: userIcon, zIndexOffset: 1000 }).addTo(map);
      accuracyCircleRef.current = L.circle(userLatLng, {
        radius: Math.max(35, userCoords.accuracy || 35),
        color: '#38bdf8',
        fillColor: '#38bdf8',
        fillOpacity: 0.08,
        weight: 1,
        dashArray: '2, 4'
      }).addTo(map);
    } else {
      userMarkerRef.current.setLatLng(userLatLng);
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.setLatLng(userLatLng);
        accuracyCircleRef.current.setRadius(Math.max(35, userCoords.accuracy || 35));
      }
    }
  }, [userCoords]);

  // 4. Render H3 Hexagons and Zone Centroid Badges
  useEffect(() => {
    if (!mapRef.current || !hexLayerGroupRef.current) return;
    const layerGroup = hexLayerGroupRef.current;
    layerGroup.clearLayers();

    if (!h3Zones || h3Zones.length === 0) return;

    h3Zones.forEach((zone) => {
      const isSelected = zone.id === selectedHexId;

      try {
        // Calculate H3 hexagon boundary coordinates
        const boundary = h3.cellToBoundary(zone.id);

        const polygon = L.polygon(boundary, {
          color: isSelected ? '#a3e635' : '#475569',
          weight: isSelected ? 2.5 : 1.2,
          fillColor: isSelected ? '#a3e635' : '#1e293b',
          fillOpacity: isSelected ? 0.25 : 0.40,
          dashArray: isSelected ? null : '3, 4',
        });

        polygon.on('click', () => {
          onSelectHex(zone.id);
        });

        polygon.on('mouseover', () => {
          if (!isSelected) {
            polygon.setStyle({
              color: '#38bdf8',
              fillColor: '#0284c7',
              fillOpacity: 0.35
            });
          }
        });

        polygon.on('mouseout', () => {
          if (!isSelected) {
            polygon.setStyle({
              color: '#475569',
              fillColor: '#1e293b',
              fillOpacity: 0.40
            });
          }
        });

        layerGroup.addLayer(polygon);

        // Centroid marker badge
        const centroid = h3.cellToLatLng(zone.id);
        const badgeIcon = L.divIcon({
          className: 'h3-centroid-badge',
          html: `
            <div class="cursor-pointer px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border backdrop-blur-md transition-transform hover:scale-110 flex items-center gap-1 shadow-lg ${
              isSelected
                ? 'bg-lime-400 text-black border-white shadow-lime-500/50 ring-2 ring-lime-400/40'
                : 'bg-zinc-900/90 text-zinc-200 border-zinc-700/80 shadow-black'
            }">
              <span>${zone.hotelsCount} 🏨</span>
              <span class="${isSelected ? 'text-black' : 'text-lime-400'}">~₹${zone.recBid}</span>
            </div>
          `,
          iconSize: [84, 24],
          iconAnchor: [42, 12]
        });

        const badgeMarker = L.marker(centroid, { icon: badgeIcon });
        badgeMarker.on('click', () => {
          onSelectHex(zone.id);
        });

        layerGroup.addLayer(badgeMarker);
      } catch (e) {
        console.warn(`H3 cell calculation failed for ${zone.id}:`, e);
      }
    });
  }, [h3Zones, selectedHexId, onSelectHex]);

  // 5. Render Hotel Markers with Dynamic Pricing & Tap Popup
  useEffect(() => {
    if (!mapRef.current || !hotelsLayerGroupRef.current) return;
    const layerGroup = hotelsLayerGroupRef.current;
    layerGroup.clearLayers();

    if (!hotelsList || hotelsList.length === 0) return;

    hotelsList.forEach((hotel) => {
      // Resolve latitude and longitude
      let lat = hotel.latitude || hotel.lat;
      let lng = hotel.longitude || hotel.lng;

      // Fallback: If coordinates missing, derive from h3Index
      if (!lat || !lng) {
        const hex = hotel.h3Index || hotel.h3_res8;
        if (hex) {
          try {
            const centroid = h3.cellToLatLng(hex);
            lat = centroid[0] + (Math.random() - 0.5) * 0.003;
            lng = centroid[1] + (Math.random() - 0.5) * 0.003;
          } catch (e) {
            lat = BAREILLY_CENTER[0];
            lng = BAREILLY_CENTER[1];
          }
        } else {
          lat = BAREILLY_CENTER[0];
          lng = BAREILLY_CENTER[1];
        }
      }

      const price = hotel.basePrice || hotel.base_floor_prices?.deluxe || 2800;
      const rating = hotel.rating || hotel.star_rating || 4.2;
      const isSelected = hotel.h3Index === selectedHexId || hotel.h3_res8 === selectedHexId;

      // Calculate dynamic distance and ETA from user position
      const distKm = calculateDistanceKm(userCoords.lat, userCoords.lng, lat, lng);
      const etaMins = Math.max(3, Math.round(distKm * 2.5 + 2));

      const hotelIcon = L.divIcon({
        className: 'hotel-pin-pill',
        html: `
          <div class="cursor-pointer select-none px-2 py-0.5 rounded-xl font-mono text-[11px] font-bold border shadow-lg flex items-center gap-1 transition-all ${
            isSelected
              ? 'bg-lime-400 text-black border-white shadow-lime-500/50 scale-105 ring-2 ring-lime-400/50'
              : 'bg-[#11151f]/95 text-zinc-100 border-zinc-700 hover:border-lime-400'
          }">
            <span class="text-amber-400 text-[10px]">★${rating}</span>
            <span>₹${price}</span>
          </div>
        `,
        iconSize: [78, 26],
        iconAnchor: [39, 13]
      });

      const marker = L.marker([lat, lng], { icon: hotelIcon });

      // Custom Dark Glassmorphism Popup
      const popupHtml = `
        <div class="p-2 space-y-2 min-w-[210px] text-zinc-200">
          <div class="flex items-start justify-between gap-1.5">
            <div>
              <h4 class="font-bold text-white text-xs leading-snug">${hotel.name}</h4>
              <p class="text-[10px] text-zinc-400 truncate max-w-[160px]">${hotel.address || 'Bareilly, Uttar Pradesh'}</p>
            </div>
            <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-amber-300 font-bold shrink-0">
              ★ ${rating}
            </span>
          </div>
          <div class="flex items-center justify-between text-[10px] font-mono bg-zinc-900/90 px-2 py-1 rounded-lg border border-zinc-800">
            <span class="text-zinc-400">Dist: <strong class="text-sky-400">${distKm} km (${etaMins}m)</strong></span>
            <span class="text-lime-400 font-bold">₹${price}/nt</span>
          </div>
          <button id="target-hotel-${hotel.id}" class="w-full py-1.5 px-2 bg-lime-400 hover:bg-lime-300 text-black text-[11px] font-mono font-bold rounded-lg transition-colors flex items-center justify-center gap-1 shadow-sm">
            ⚡ Target This Hotel (₹${price})
          </button>
        </div>
      `;

      marker.bindPopup(popupHtml, {
        maxWidth: 260,
        className: 'custom-hotel-popup'
      });

      marker.on('popupopen', () => {
        const btn = document.getElementById(`target-hotel-${hotel.id}`);
        if (btn) {
          btn.onclick = () => {
            if (onSelectHotelForBid) {
              onSelectHotelForBid({
                ...hotel,
                distance: `${distKm} km`,
                eta: `${etaMins} mins`,
                basePrice: price
              });
            }
            if (hotel.h3Index) onSelectHex(hotel.h3Index);
            else if (hotel.h3_res8) onSelectHex(hotel.h3_res8);
            marker.closePopup();
          };
        }
      });

      layerGroup.addLayer(marker);
    });
  }, [hotelsList, selectedHexId, userCoords, onSelectHex, onSelectHotelForBid]);

  // 6. Corridor Trajectory Overlay
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    if (stayMode === 'corridor') {
      const corridorPoints = [
        [28.3855, 79.3982], // NH-24 Rampur Bypass
        [28.3668, 79.4317], // Civil Lines Central
        [28.4112, 79.4589]  // Airport / Pilibhit Corridor
      ];

      if (!corridorLineRef.current) {
        corridorLineRef.current = L.polyline(corridorPoints, {
          color: '#a3e635',
          weight: 4,
          opacity: 0.85,
          dashArray: '8, 8',
          lineCap: 'round'
        }).addTo(map);
      } else {
        corridorLineRef.current.setLatLngs(corridorPoints);
        corridorLineRef.current.setStyle({ opacity: 0.85 });
      }
    } else {
      if (corridorLineRef.current) {
        corridorLineRef.current.remove();
        corridorLineRef.current = null;
      }
    }
  }, [stayMode]);

  // Map Control Actions
  const handleLocateMe = () => {
    if (!mapRef.current) return;
    mapRef.current.flyTo([userCoords.lat, userCoords.lng], 15, {
      duration: 1.2,
      easeLinearity: 0.25
    });
  };

  const handleRecenterBareilly = () => {
    if (!mapRef.current) return;
    mapRef.current.flyTo(BAREILLY_CENTER, 13.5, {
      duration: 1.0,
      easeLinearity: 0.25
    });
  };

  const selectedZone = h3Zones.find(z => z.id === selectedHexId) || h3Zones[0] || {};

  return (
    <div className="relative w-full h-72 bg-[#0a0d14] overflow-hidden select-none border-b border-zinc-800">
      {/* Leaflet Map DOM Root */}
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Top HUD Overlay */}
      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none z-10">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <div className="bg-black/85 backdrop-blur-md border border-zinc-700/80 px-2.5 py-1 rounded-lg text-[10px] font-mono text-zinc-300 shadow-md flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#a3e635] animate-ping" />
            <span>Cell:</span>
            <span className="text-[#a3e635] font-bold">{selectedHexId.slice(0, 10)}…</span>
          </div>

          <div className="bg-black/85 backdrop-blur-md border border-zinc-700/80 px-2 py-1 rounded-lg text-[10px] font-mono text-sky-400 shadow-md">
            ETA: {selectedZone.etaMins || 6}m
          </div>
        </div>

        {/* Scan Google Places Live FAB */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            onClick={onSyncGooglePlaces}
            disabled={isSyncingPlaces}
            title="Scan Google Places API for real-time Bareilly hotels"
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700/80 text-[10px] font-mono text-lime-400 font-semibold shadow-lg backdrop-blur-md active:scale-95 transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${isSyncingPlaces ? 'animate-spin text-lime-400' : 'text-lime-400'}`} />
            <span>{isSyncingPlaces ? 'Scanning…' : 'Scan Places'}</span>
          </button>
        </div>
      </div>

      {/* Floating Map Action Buttons (Bottom Right) */}
      <div className="absolute bottom-3 right-3 flex flex-col gap-1.5 z-10">
        <button
          onClick={handleLocateMe}
          title="Locate my position"
          className="w-8 h-8 rounded-lg bg-zinc-900/90 border border-zinc-700/80 hover:border-sky-400 text-sky-400 flex items-center justify-center shadow-lg backdrop-blur-md active:scale-90 transition-all"
        >
          <Crosshair className="w-4 h-4" />
        </button>
        <button
          onClick={handleRecenterBareilly}
          title="Recenter Bareilly Center"
          className="w-8 h-8 rounded-lg bg-zinc-900/90 border border-zinc-700/80 hover:border-lime-400 text-lime-400 flex items-center justify-center shadow-lg backdrop-blur-md active:scale-90 transition-all font-mono text-[10px] font-bold"
        >
          BLY
        </button>
      </div>

      {/* GPS Status Indicator (Bottom Left) */}
      <div className="absolute bottom-3 left-3 z-10 pointer-events-none">
        <div className="bg-black/85 backdrop-blur-md border border-zinc-700/80 px-2 py-0.5 rounded-full text-[9px] font-mono text-zinc-300 shadow-md flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full ${userCoords.isRealGps ? 'bg-emerald-400' : 'bg-sky-400'}`} />
          <span>{userCoords.isRealGps ? 'GPS Active (Bareilly)' : 'Civil Lines Hub (Default)'}</span>
        </div>
      </div>

      {/* Corridor Lookahead Slider Overlay */}
      {stayMode === 'corridor' && (
        <div className="absolute bottom-11 left-3 right-14 bg-zinc-950/95 border border-[#a3e635]/40 rounded-xl p-2 shadow-xl z-10">
          <div className="flex items-center justify-between text-[10px] mb-1">
            <span className="font-semibold text-[#a3e635] flex items-center gap-1">
              <Navigation className="w-3 h-3" /> NH-24 Trajectory Lookahead
            </span>
            <span className="font-mono text-white">+{corridorMinutes} mins</span>
          </div>
          <input
            type="range"
            min="0"
            max="120"
            step="30"
            value={corridorMinutes}
            onChange={(e) => onCorridorChange(Number(e.target.value))}
            className="w-full accent-[#a3e635] cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
          />
        </div>
      )}
    </div>
  );
}
