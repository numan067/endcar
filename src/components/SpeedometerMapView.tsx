import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowLeft,
  Compass,
  LocateFixed,
  Maximize2,
  Minimize2,
  Navigation,
  ParkingSquare,
  RotateCcw,
} from 'lucide-react';
import type { GpsTelemetryState } from '../hooks/useGpsTelemetry';
import type { MapProvider, ParkingSpot } from '../types/endcar';
import { openMapHomeOrSearch } from '../utils/nativeBridge';

interface SpeedometerMapViewProps {
  theme: 'dark' | 'light';
  telemetry: GpsTelemetryState;
  preferredMapApp: MapProvider;
  parkingSpot: ParkingSpot | null;
  onParkHereQuick: () => void;
  onReturnCockpit: () => void;
}

const DEFAULT_COORDS: [number, number] = [41.0082, 28.9784];
const MAX_DIAL_SPEED = 240;

export const SpeedometerMapView: React.FC<SpeedometerMapViewProps> = ({
  theme,
  telemetry,
  preferredMapApp,
  parkingSpot,
  onParkHereQuick,
  onReturnCockpit,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const vehicleMarkerRef = useRef<L.Marker | null>(null);
  const parkingMarkerRef = useRef<L.Marker | null>(null);

  const [followVehicle, setFollowVehicle] = useState(true);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);

  const {
    speedKmh,
    maxSpeedKmh,
    tripMeters,
    coords,
    headingDeg,
    accuracyMeters,
    gpsActive,
    gpsStatusText,
    resetTrip,
  } = telemetry;

  useEffect(() => {
    const onFs = () => setIsBrowserFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = coords || (parkingSpot ? [parkingSpot.lat, parkingSpot.lng] : DEFAULT_COORDS);
    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 16,
      zoomControl: false,
      attributionControl: false,
    });

    map.on('dragstart', () => {
      setFollowVehicle(false);
    });

    mapRef.current = map;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      vehicleMarkerRef.current = null;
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

    const layer = L.tileLayer(tileUrl, { maxZoom: 19 });
    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [theme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !coords) return;

    const vehicleIcon = L.divIcon({
      className: 'endcar-vehicle-arrow',
      html: `<div style="transform:rotate(${headingDeg}deg);width:32px;height:32px;display:flex;align-items:center;justify-content:center;border-radius:9999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 4px 16px rgba(37,99,235,0.65);"><svg width="16" height="16" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M12 2L4.5 20.3l.7.7L12 18l6.8 3 .7-.7z"/></svg></div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });

    if (!vehicleMarkerRef.current) {
      vehicleMarkerRef.current = L.marker(coords, { icon: vehicleIcon }).addTo(map);
    } else {
      vehicleMarkerRef.current.setLatLng(coords);
      vehicleMarkerRef.current.setIcon(vehicleIcon);
    }

    if (followVehicle) {
      map.setView(coords, Math.max(map.getZoom(), 16), { animate: true });
    }
  }, [coords, followVehicle, headingDeg]);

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
        html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9px;background:#10B981;color:#fff;font-weight:800;font-size:13px;border:2px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.4);">P</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 28],
      });
      parkingMarkerRef.current = L.marker([parkingSpot.lat, parkingSpot.lng], { icon }).addTo(map);
    }
  }, [parkingSpot]);

  const toggleBrowserFullscreen = () => {
    const el = rootRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  };

  // Radial gauge calculations (240-degree sweep from -210deg to +30deg)
  const clampedSpeed = Math.min(MAX_DIAL_SPEED, Math.max(0, speedKmh));
  const ratio = clampedSpeed / MAX_DIAL_SPEED;
  const startAngle = -210;
  const sweepAngle = 240;
  const needleAngle = startAngle + ratio * sweepAngle;
  const radius = 94;
  const circumference = 2 * Math.PI * radius;
  const arcLength = (sweepAngle / 360) * circumference;
  const activeArcLength = arcLength * ratio;
  const isHighSpeed = speedKmh >= 120;
  const tripKm = (tripMeters / 1000).toFixed(1);

  const tickValues = [0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240];

  return (
    <div
      ref={rootRef}
      className="flex min-h-[calc(100vh-1.5rem)] w-full max-w-full flex-col gap-2.5 overflow-hidden rounded-2xl bg-[#070A10] p-2.5 text-white sm:p-3.5"
    >
      {/* Minimal Top HUD Strip */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onReturnCockpit}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/12 bg-white/8 px-3 text-xs font-bold text-white transition-colors hover:bg-white/15"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kokpit</span>
        </button>

        <div className="flex min-w-0 items-center gap-2 text-xs text-slate-300">
          <span className="truncate font-semibold">{gpsStatusText}</span>
          {accuracyMeters !== null && (
            <span className="hidden text-slate-500 sm:inline">· Gerçek GPS hızı</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={resetTrip}
            aria-label="Yolculuk sayacını sıfırla"
            title="Sayacı Sıfırla"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/6 text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleBrowserFullscreen}
            aria-label={isBrowserFullscreen ? 'Tam ekrandan çık' : 'Tam ekran'}
            title="Tam Ekran"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/6 text-slate-300 hover:text-white"
          >
            {isBrowserFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Main Split Dashboard: Giant Speedometer Gauge + Live Map Side-by-Side on Car Display */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-12">
        {/* Left: Giant Automotive Speedometer Cluster */}
        <div className="flex flex-col items-center justify-between rounded-2xl border border-white/10 bg-gradient-to-b from-[#121926] to-[#0B0F17] p-3 md:col-span-5 md:p-4">
          <div className="relative flex w-full max-w-[280px] flex-1 items-center justify-center">
            <svg viewBox="0 0 240 220" className="h-full max-h-[250px] w-full overflow-visible">
              <defs>
                <linearGradient id="endcarSpeedArc" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#3B82F6" />
                  <stop offset="65%" stopColor="#06B6D4" />
                  <stop offset="100%" stopColor={isHighSpeed ? '#EF4444' : '#F59E0B'} />
                </linearGradient>
              </defs>

              {/* Background Track Arc */}
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.09)"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={`${arcLength} ${circumference}`}
                transform="rotate(150 120 120)"
              />

              {/* Active Speed Arc */}
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                stroke="url(#endcarSpeedArc)"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={`${activeArcLength} ${circumference}`}
                transform="rotate(150 120 120)"
                style={{ transition: 'stroke-dasharray 180ms ease-out' }}
              />

              {/* Speed Dial Tick Marks & Labels */}
              {tickValues.map((val) => {
                const tickDeg = startAngle + (val / MAX_DIAL_SPEED) * sweepAngle;
                const rad = (tickDeg * Math.PI) / 180;
                const x1 = 120 + Math.cos(rad) * 78;
                const y1 = 120 + Math.sin(rad) * 78;
                const x2 = 120 + Math.cos(rad) * 85;
                const y2 = 120 + Math.sin(rad) * 85;
                const tx = 120 + Math.cos(rad) * 65;
                const ty = 120 + Math.sin(rad) * 65;
                const isMajor = val % 40 === 0;
                return (
                  <g key={val}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={val >= 140 ? 'rgba(248,113,113,0.75)' : 'rgba(255,255,255,0.35)'}
                      strokeWidth={isMajor ? 2 : 1}
                    />
                    {isMajor && (
                      <text
                        x={tx}
                        y={ty + 3}
                        textAnchor="middle"
                        fill="rgba(203,213,225,0.72)"
                        fontSize="9.5"
                        fontWeight="600"
                      >
                        {val}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Precision Needle */}
              <g
                transform={`rotate(${needleAngle + 90} 120 120)`}
                style={{ transition: 'transform 180ms ease-out' }}
              >
                <polygon points="118,120 120,40 122,120" fill="#F59E0B" opacity="0.92" />
                <circle cx="120" cy="120" r="6" fill="#F59E0B" />
              </g>
            </svg>

            {/* Giant Center Digital Readout */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-6">
              <span
                className={`font-mono-tabular text-5xl font-extrabold leading-none tracking-tight sm:text-6xl ${
                  isHighSpeed ? 'text-red-400' : 'text-white'
                }`}
              >
                {speedKmh}
              </span>
              <span className="mt-1 text-xs font-semibold tracking-wide text-slate-400">
                km/s
              </span>
            </div>
          </div>

          {/* Unboxed Tabular Trip Metrics */}
          <div className="mt-1 grid w-full grid-cols-3 gap-2 border-t border-white/10 pt-2.5 text-center">
            <div>
              <p className="text-[10px] text-slate-400">Maksimum</p>
              <p className="font-mono-tabular text-sm font-bold text-white sm:text-base">
                {maxSpeedKmh} km/s
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400">Mesafe</p>
              <p className="font-mono-tabular text-sm font-bold text-white sm:text-base">
                {tripKm} km
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400">Durum</p>
              <p className="truncate text-sm font-bold text-emerald-400 sm:text-base">
                {gpsActive ? 'Aktif' : 'Aranıyor'}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Full-Height Live Vehicle Map */}
        <div className="relative min-h-[280px] overflow-hidden rounded-2xl border border-white/10 bg-[#0B0F17] md:col-span-7 md:min-h-0">
          <div ref={mapContainerRef} className="h-full min-h-[280px] w-full" />

          {/* Floating Speed HUD Badge on Map */}
          <div className="pointer-events-none absolute left-3 top-3 z-[400] flex items-center gap-2 rounded-xl border border-white/15 bg-[#090C12]/85 px-3 py-2 backdrop-blur-md">
            <span className="font-mono-tabular text-2xl font-extrabold leading-none text-white">
              {speedKmh}
            </span>
            <span className="text-[11px] font-semibold text-slate-300">km/s</span>
          </div>

          {/* Right Map Quick Actions */}
          <div className="absolute right-3 top-3 z-[400] flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setFollowVehicle(true);
                if (coords && mapRef.current) {
                  mapRef.current.setView(coords, 16, { animate: true });
                }
              }}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold backdrop-blur-md ${
                followVehicle
                  ? 'border-blue-400/50 bg-blue-600/90 text-white'
                  : 'border-white/15 bg-[#090C12]/85 text-slate-200'
              }`}
            >
              <LocateFixed className="h-4 w-4" />
              <span>Takip</span>
            </button>
          </div>

          {/* Bottom Map Controls */}
          <div className="absolute bottom-3 left-3 right-3 z-[400] flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onParkHereQuick}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-600/90 px-3.5 text-xs font-bold text-white shadow-lg backdrop-blur-md hover:bg-emerald-500"
            >
              <ParkingSquare className="h-4 w-4" />
              <span>Park Ettim</span>
            </button>

            <button
              type="button"
              onClick={() => openMapHomeOrSearch(preferredMapApp)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#090C12]/90 px-3.5 text-xs font-semibold text-white shadow-lg backdrop-blur-md hover:bg-blue-600"
            >
              {preferredMapApp === 'yandex' ? (
                <Compass className="h-4 w-4 text-red-400" />
              ) : (
                <Navigation className="h-4 w-4 text-blue-400" />
              )}
              <span>{preferredMapApp === 'yandex' ? 'Yandex Harita Aç' : 'Google Harita Aç'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
