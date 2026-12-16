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
import type { MapProvider, ParkingSpot } from '../types/endcar';
import { openMapHomeOrSearch, openMapNavigation } from '../utils/nativeBridge';
import { distanceMeters, formatDistanceLabel } from '../utils/turkish';

interface MapParkingViewProps {
  theme: 'dark' | 'light';
  parkingSpot: ParkingSpot | null;
  preferredMapApp: MapProvider;
  onChangeMapProvider: (provider: MapProvider) => void;
  onSaveParkingSpot: (spot: ParkingSpot) => void;
  onClearParkingSpot: () => void;
}

const DEFAULT_COORDS: [number, number] = [41.0082, 28.9784];

export const MapParkingView: React.FC<MapParkingViewProps> = ({
  theme,
  parkingSpot,
  preferredMapApp,
  onChangeMapProvider,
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
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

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
      setStatusFeedback('Park konumu haritadan güncellendi.');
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

  const requestGpsFix = () => {
    if (!('geolocation' in navigator)) {
      setGpsStatus('Konum servisi desteklenmiyor. Haritaya dokunarak seçebilirsiniz.');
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
        setGpsStatus('Konum izni bekleniyor. Harita üzerinden dokunarak da seçebilirsiniz.');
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
        `Arabam (${parkingSpot.savedAt})${parkingSpot.floor ? ' · ' + parkingSpot.floor : ''}`,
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
    setStatusFeedback(`Park konumunuz saat ${nowLabel} itibarıyla kaydedildi.`);
    if (mapRef.current) {
      mapRef.current.setView([lat, lng], 17, { animate: true });
    }
  };

  const handleWhereIsMyCar = () => {
    if (!parkingSpot) {
      setStatusFeedback('Henüz park konumu kayıtlı değil. Önce "Park Ettim" butonuna dokunun.');
      return;
    }
    mapRef.current?.setView([parkingSpot.lat, parkingSpot.lng], 17, { animate: true });
    openMapNavigation(preferredMapApp, parkingSpot.lat, parkingSpot.lng, 'walking');
  };

  const distanceToCar =
    parkingSpot && currentCoords
      ? distanceMeters(currentCoords[0], currentCoords[1], parkingSpot.lat, parkingSpot.lng)
      : null;

  return (
    <div className="flex w-full max-w-full flex-col gap-4 overflow-x-hidden">
      {/* Top Bar: Map Provider Selector + Instant Park Ettim / Arabam Nerede Actions */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620] lg:grid-cols-12">
        <div className="flex flex-col gap-1 lg:col-span-5">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Varsayılan Harita Uygulaması
          </span>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-[#090C12]">
            <button
              type="button"
              onClick={() => onChangeMapProvider('google')}
              className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors ${
                preferredMapApp === 'google'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Navigation className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Google Haritalar</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeMapProvider('yandex')}
              className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors ${
                preferredMapApp === 'yandex'
                  ? 'bg-red-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Compass className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Yandex Haritalar</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 lg:col-span-7 lg:items-end">
          <button
            type="button"
            onClick={handleMarkCurrentSpot}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 text-xs font-bold text-white transition-colors hover:bg-blue-700 active:scale-[0.98] sm:text-sm"
          >
            <ParkingSquare className="h-4 w-4 shrink-0" />
            <span className="truncate">Park Ettim</span>
          </button>

          <button
            type="button"
            onClick={handleWhereIsMyCar}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98] sm:text-sm"
          >
            <MapPin className="h-4 w-4 shrink-0" />
            <span className="truncate">Arabam Nerede</span>
          </button>
        </div>
      </div>

      {statusFeedback && (
        <p className="rounded-xl border border-blue-500/25 bg-blue-500/10 px-3.5 py-2 text-xs font-medium text-blue-500">
          {statusFeedback}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Map Canvas */}
        <div className="min-w-0 lg:col-span-8">
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-[#090C12] dark:border-white/10">
            <div ref={mapContainerRef} className="h-[340px] w-full sm:h-[460px]" />

            <div className="pointer-events-none absolute inset-x-3 top-3 z-[400] flex items-start justify-between gap-2">
              <div className="pointer-events-auto min-w-0 max-w-[68%] rounded-xl border border-white/15 bg-[#090C12]/85 px-3 py-2 text-xs text-white backdrop-blur-md">
                <p className="truncate font-semibold">ENDCAR Harita &amp; Konum</p>
                <p className="mt-0.5 truncate text-[11px] text-slate-300">
                  {gpsStatus}
                  {speedKmh !== null ? ` · ${speedKmh} km/s` : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={requestGpsFix}
                aria-label="Konumuma odaklan"
                className="pointer-events-auto flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-[#090C12]/90 px-3 text-xs font-semibold text-white backdrop-blur-md hover:bg-blue-600"
              >
                <LocateFixed className="h-4 w-4 text-blue-400" />
                <span>Konumum</span>
              </button>
            </div>
          </div>
        </div>

        {/* Parking Notes & Quick Nav */}
        <div className="min-w-0 space-y-4 lg:col-span-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620]">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Park Detayları
            </h2>

            <div className="mt-3 space-y-2.5">
              <input
                type="text"
                value={floorInput}
                onChange={(e) => setFloorInput(e.target.value)}
                placeholder="Kat / Kolon (Örn: -2. Kat, B-14)"
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
              />
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Park notu (Örn: Kuzey çıkışı yanı)"
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
              />
            </div>

            {parkingSpot ? (
              <div className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-emerald-500">
                      Kayıtlı Park · {parkingSpot.savedAt}
                    </p>
                    <p className="mt-1 truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {parkingSpot.floor ? `${parkingSpot.floor} · ` : ''}
                      {parkingSpot.note}
                    </p>
                    <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                      {parkingSpot.lat.toFixed(5)}, {parkingSpot.lng.toFixed(5)}
                      {distanceToCar !== null ? ` · ${formatDistanceLabel(distanceToCar)}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onClearParkingSpot}
                    aria-label="Park kaydını sil"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openMapNavigation('google', parkingSpot.lat, parkingSpot.lng, 'walking')
                    }
                    className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-2 text-[11px] font-semibold text-white"
                  >
                    <span>Google’da Aç</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openMapNavigation('yandex', parkingSpot.lat, parkingSpot.lng, 'walking')
                    }
                    className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-red-600 px-2 text-[11px] font-semibold text-white"
                  >
                    <span>Yandex’te Aç</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Aracınızı park ettiğinizde yukarıdan &ldquo;Park Ettim&rdquo; butonuna basın.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620]">
            <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Seçili Haritada Hızlı Aç ({preferredMapApp === 'yandex' ? 'Yandex' : 'Google'})
            </h3>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => openMapHomeOrSearch(preferredMapApp)}
                className="flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 dark:border-white/8 dark:bg-[#090C12] dark:text-slate-100"
              >
                <Navigation className="h-4 w-4 shrink-0 text-blue-500" />
                <span className="truncate">Haritayı Aç</span>
              </button>
              <button
                type="button"
                onClick={() => openMapHomeOrSearch(preferredMapApp, 'akaryakıt istasyonu')}
                className="flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 dark:border-white/8 dark:bg-[#090C12] dark:text-slate-100"
              >
                <Fuel className="h-4 w-4 shrink-0 text-amber-500" />
                <span className="truncate">Yakıt</span>
              </button>
              <button
                type="button"
                onClick={() => openMapHomeOrSearch(preferredMapApp, 'elektrikli araç şarj')}
                className="flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 dark:border-white/8 dark:bg-[#090C12] dark:text-slate-100"
              >
                <Zap className="h-4 w-4 shrink-0 text-emerald-500" />
                <span className="truncate">Şarj</span>
              </button>
              <button
                type="button"
                onClick={() => openMapHomeOrSearch(preferredMapApp, 'otopark')}
                className="flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 dark:border-white/8 dark:bg-[#090C12] dark:text-slate-100"
              >
                <ParkingSquare className="h-4 w-4 shrink-0 text-indigo-500" />
                <span className="truncate">Otopark</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
