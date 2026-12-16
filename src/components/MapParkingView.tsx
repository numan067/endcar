import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Compass,
  ExternalLink,
  Fuel,
  LocateFixed,
  MapPin,
  Navigation,
  ParkingSquare,
  Trash2,
  Zap,
} from 'lucide-react';
import type { ParkingSpot } from '../types/endcar';
import { launchPhonePackageOrUrl } from '../utils/nativeBridge';
import { distanceMeters, formatDistanceLabel } from '../utils/turkish';

interface MapParkingViewProps {
  theme: 'dark' | 'light';
  parkingSpot: ParkingSpot | null;
  onSaveParkingSpot: (spot: ParkingSpot) => void;
  onClearParkingSpot: () => void;
}

const DEFAULT_COORDS: [number, number] = [41.0082, 28.9784]; // İstanbul fallback before GPS lock

export const MapParkingView: React.FC<MapParkingViewProps> = ({
  theme,
  parkingSpot,
  onSaveParkingSpot,
  onClearParkingSpot,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);
  const parkingMarkerRef = useRef<L.Marker | null>(null);

  const [currentCoords, setCurrentCoords] = useState<[number, number] | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [speedKmh, setSpeedKmh] = useState<number | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string>('Konum alınıyor...');
  const [floorInput, setFloorInput] = useState(parkingSpot?.floor || '');
  const [noteInput, setNoteInput] = useState(parkingSpot?.note || '');

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = parkingSpot
      ? [parkingSpot.lat, parkingSpot.lng]
      : DEFAULT_COORDS;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 15,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      const { lat, lng } = ev.latlng;
      const nowLabel = new Date().toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      onSaveParkingSpot({
        lat,
        lng,
        savedAt: nowLabel,
        floor: floorInput.trim() || undefined,
        note: noteInput.trim() || 'Haritadan işaretlenen park noktası',
      });
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      userMarkerRef.current = null;
      parkingMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync Dark / Light map tiles with Cockpit theme
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const tileUrl =
      theme === 'dark'
        ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
        : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

    const layer = L.tileLayer(tileUrl, {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    });
    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [theme]);

  // Live GPS Tracking
  const requestGpsFix = () => {
    if (!('geolocation' in navigator)) {
      setGpsStatus('Cihaz konum servisi desteklemiyor. Haritaya dokunarak park yeri seçebilirsiniz.');
      return;
    }
    setGpsStatus('GPS uydularına bağlanılıyor...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        setCurrentCoords(coords);
        setAccuracy(Math.round(pos.coords.accuracy));
        setSpeedKmh(
          pos.coords.speed !== null && pos.coords.speed >= 0
            ? Math.round(pos.coords.speed * 3.6)
            : 0
        );
        setGpsStatus(`GPS Aktif · ±${Math.round(pos.coords.accuracy)} m`);
        if (mapRef.current) {
          mapRef.current.setView(coords, 16, { animate: true });
        }
      },
      () => {
        setGpsStatus('Konum izni bekleniyor. Harita üzerinde herhangi bir yere dokunarak da işaretleyebilirsiniz.');
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 15000 }
    );
  };

  useEffect(() => {
    requestGpsFix();
    if (!('geolocation' in navigator)) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setCurrentCoords([pos.coords.latitude, pos.coords.longitude]);
        setAccuracy(Math.round(pos.coords.accuracy));
        setSpeedKmh(
          pos.coords.speed !== null && pos.coords.speed >= 0
            ? Math.round(pos.coords.speed * 3.6)
            : 0
        );
        setGpsStatus(`GPS Aktif · ±${Math.round(pos.coords.accuracy)} m`);
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // Update User Blue Dot Marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !currentCoords) return;

    if (!userMarkerRef.current) {
      userMarkerRef.current = L.circleMarker(currentCoords, {
        radius: 9,
        fillColor: '#2563EB',
        color: '#FFFFFF',
        weight: 3,
        opacity: 1,
        fillOpacity: 1,
      }).addTo(map);
      userMarkerRef.current.bindTooltip('Mevcut Konumunuz', { direction: 'top' });
    } else {
      userMarkerRef.current.setLatLng(currentCoords);
    }
  }, [currentCoords]);

  // Update Parking Pin Marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (parkingMarkerRef.current) {
      map.removeLayer(parkingMarkerRef.current);
      parkingMarkerRef.current = null;
    }

    if (parkingSpot) {
      const icon = L.divIcon({
        className: 'endcar-park-pin',
        html: `<div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:12px;background:#2563EB;color:#fff;font-weight:800;font-size:16px;border:3px solid #fff;box-shadow:0 6px 16px rgba(0,0,0,0.45);">P</div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 36],
      });
      parkingMarkerRef.current = L.marker([parkingSpot.lat, parkingSpot.lng], { icon }).addTo(map);
      parkingMarkerRef.current.bindTooltip(
        `Park Yeri (${parkingSpot.savedAt})${parkingSpot.floor ? ' · ' + parkingSpot.floor : ''}`,
        { direction: 'top' }
      );
    }
  }, [parkingSpot]);

  const handleMarkCurrentSpot = () => {
    const target = currentCoords || mapRef.current?.getCenter();
    const lat = Array.isArray(target) ? target[0] : target?.lat ?? DEFAULT_COORDS[0];
    const lng = Array.isArray(target) ? target[1] : target?.lng ?? DEFAULT_COORDS[1];
    const nowLabel = new Date().toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    onSaveParkingSpot({
      lat,
      lng,
      savedAt: nowLabel,
      floor: floorInput.trim() || undefined,
      note: noteInput.trim() || 'Aracım buraya park edildi',
      accuracy: accuracy ?? undefined,
    });
    if (mapRef.current) {
      mapRef.current.setView([lat, lng], 17, { animate: true });
    }
  };

  const distanceToCar =
    parkingSpot && currentCoords
      ? distanceMeters(currentCoords[0], currentCoords[1], parkingSpot.lat, parkingSpot.lng)
      : null;

  const openWalkingDirections = () => {
    if (!parkingSpot) return;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${parkingSpot.lat},${parkingSpot.lng}&travelmode=walking`;
    launchPhonePackageOrUrl('com.google.android.apps.maps', url);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Interactive Full Map Canvas */}
      <div className="lg:col-span-8">
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-[#090C12] dark:border-white/10">
          <div ref={mapContainerRef} className="h-[420px] w-full sm:h-[520px]" />

          {/* Floating Map Controls */}
          <div className="pointer-events-none absolute inset-x-4 top-4 z-[400] flex items-start justify-between gap-3">
            <div className="pointer-events-auto rounded-xl border border-white/15 bg-[#090C12]/85 px-3.5 py-2 text-xs text-white backdrop-blur-md">
              <p className="font-semibold">ENDCAR Harita &amp; Konum</p>
              <p className="mt-0.5 text-slate-300">
                {gpsStatus}
                {speedKmh !== null ? ` · ${speedKmh} km/s` : ''}
              </p>
            </div>

            <button
              type="button"
              onClick={requestGpsFix}
              aria-label="Konumuma odaklan"
              className="pointer-events-auto flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#090C12]/90 px-3.5 text-xs font-semibold text-white backdrop-blur-md hover:bg-blue-600"
            >
              <LocateFixed className="h-4 w-4 text-blue-400" />
              <span>Konumum</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#101520] px-4 py-3 text-xs text-slate-300">
            <span>Haritaya dokunarak da istediğiniz noktayı park yeri olarak işaretleyebilirsiniz.</span>
            {parkingSpot && (
              <button
                type="button"
                onClick={() => mapRef.current?.setView([parkingSpot.lat, parkingSpot.lng], 17, { animate: true })}
                className="font-semibold text-blue-400 hover:text-blue-300"
              >
                Aracıma Odaklan
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Parking Marker + Quick Navigation Apps */}
      <div className="space-y-6 lg:col-span-4">
        {/* Park Yeri İşaretleme Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              <ParkingSquare className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Park Yeri İşaretleme
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Aracınızın GPS konumunu ve otopark bilgisini kaydedin
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <input
              type="text"
              value={floorInput}
              onChange={(e) => setFloorInput(e.target.value)}
              placeholder="Kat / Kolon (Örn: -2. Kat, B-14)"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
            />
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Park notu (Örn: Kuzey çıkışı yanı)"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
            />

            <button
              type="button"
              onClick={handleMarkCurrentSpot}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-700 active:scale-[0.98]"
            >
              <MapPin className="h-4 w-4" />
              <span>{parkingSpot ? 'Park Konumunu Güncelle' : 'Park Yerini İşaretle'}</span>
            </button>
          </div>

          {parkingSpot && (
            <div className="mt-4 rounded-xl border border-blue-500/25 bg-blue-500/8 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Kayıtlı Park Konumu · {parkingSpot.savedAt}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {parkingSpot.floor ? `${parkingSpot.floor} · ` : ''}
                    {parkingSpot.note}
                  </p>
                  <p className="mt-1 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                    {parkingSpot.lat.toFixed(5)}, {parkingSpot.lng.toFixed(5)}
                    {distanceToCar !== null ? ` · Mesafe: ${formatDistanceLabel(distanceToCar)}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClearParkingSpot}
                  aria-label="Park işaretini sil"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={openWalkingDirections}
                className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white/12 dark:hover:bg-white/20"
              >
                <Navigation className="h-4 w-4 text-blue-400" />
                <span>Aracıma Yol Tarifi Al</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </section>

        {/* Quick Navigation Launchers */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620]">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Hızlı Navigasyon &amp; Yol Noktaları
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => launchPhonePackageOrUrl('com.google.android.apps.maps', 'https://www.google.com/maps')}
              className="flex min-h-[54px] items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-left text-xs font-semibold text-slate-800 hover:border-blue-500/40 dark:border-white/8 dark:bg-[#090C12] dark:text-slate-100"
            >
              <Navigation className="h-4 w-4 shrink-0 text-blue-500" />
              <span>Google Haritalar</span>
            </button>
            <button
              type="button"
              onClick={() => launchPhonePackageOrUrl('ru.yandex.yandexnavi', 'https://yandex.com.tr/harita/')}
              className="flex min-h-[54px] items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-left text-xs font-semibold text-slate-800 hover:border-blue-500/40 dark:border-white/8 dark:bg-[#090C12] dark:text-slate-100"
            >
              <Compass className="h-4 w-4 shrink-0 text-red-500" />
              <span>Yandex Navi</span>
            </button>
            <button
              type="button"
              onClick={() =>
                launchPhonePackageOrUrl(
                  'com.google.android.apps.maps',
                  'https://www.google.com/maps/search/akaryakit+istasyonu/'
                )
              }
              className="flex min-h-[54px] items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-left text-xs font-semibold text-slate-800 hover:border-blue-500/40 dark:border-white/8 dark:bg-[#090C12] dark:text-slate-100"
            >
              <Fuel className="h-4 w-4 shrink-0 text-amber-500" />
              <span>Yakın Akaryakıt</span>
            </button>
            <button
              type="button"
              onClick={() =>
                launchPhonePackageOrUrl(
                  'com.google.android.apps.maps',
                  'https://www.google.com/maps/search/elektrikli+arac+sarj/'
                )
              }
              className="flex min-h-[54px] items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-left text-xs font-semibold text-slate-800 hover:border-blue-500/40 dark:border-white/8 dark:bg-[#090C12] dark:text-slate-100"
            >
              <Zap className="h-4 w-4 shrink-0 text-emerald-500" />
              <span>Şarj İstasyonu</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
