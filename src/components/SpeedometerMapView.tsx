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
  const [isSweeping, setIsSweeping] = useState(false);
  const [animatedSpeed, setAnimatedSpeed] = useState(0);
  const sweepRafRef = useRef<number | null>(null);
  const latestSpeedRef = useRef(0);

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

  latestSpeedRef.current = speedKmh;

  const runGaugeSweep = () => {
    if (sweepRafRef.current) {
      window.cancelAnimationFrame(sweepRafRef.current);
      sweepRafRef.current = null;
    }
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setIsSweeping(false);
      setAnimatedSpeed(latestSpeedRef.current);
      return;
    }

    setIsSweeping(true);
    const start = performance.now();
    const upDur = 620;
    const holdDur = 110;
    const downDur = 640;
    const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    const step = (now: number) => {
      const elapsed = now - start;
      const target = Math.min(MAX_DIAL_SPEED, Math.max(0, latestSpeedRef.current));
      if (elapsed < upDur) {
        setAnimatedSpeed(Math.round(easeInOut(elapsed / upDur) * MAX_DIAL_SPEED));
        sweepRafRef.current = window.requestAnimationFrame(step);
      } else if (elapsed < upDur + holdDur) {
        setAnimatedSpeed(MAX_DIAL_SPEED);
        sweepRafRef.current = window.requestAnimationFrame(step);
      } else if (elapsed < upDur + holdDur + downDur) {
        const p = (elapsed - (upDur + holdDur)) / downDur;
        const val = MAX_DIAL_SPEED - easeInOut(p) * (MAX_DIAL_SPEED - target);
        setAnimatedSpeed(Math.round(val));
        sweepRafRef.current = window.requestAnimationFrame(step);
      } else {
        setAnimatedSpeed(target);
        setIsSweeping(false);
        sweepRafRef.current = null;
      }
    };
    sweepRafRef.current = window.requestAnimationFrame(step);
  };

  useEffect(() => {
    runGaugeSweep();
    return () => {
      if (sweepRafRef.current) {
        window.cancelAnimationFrame(sweepRafRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isSweeping) {
      setAnimatedSpeed(speedKmh);
    }
  }, [speedKmh, isSweeping]);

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

    const layer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    });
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
  const displaySpeed = Math.min(MAX_DIAL_SPEED, Math.max(0, animatedSpeed));
  const clampedSpeed = displaySpeed;
  const ratio = clampedSpeed / MAX_DIAL_SPEED;
  const startAngle = -210;
  const sweepAngle = 240;
  const needleAngle = startAngle + ratio * sweepAngle;
  const radius = 94;
  const circumference = 2 * Math.PI * radius;
  const arcLength = (sweepAngle / 360) * circumference;
  const activeArcLength = arcLength * ratio;
  const isHighSpeed = displaySpeed >= 120;
  const isMidSpeed = displaySpeed >= 80 && displaySpeed < 120;
  const tripKm = (tripMeters / 1000).toFixed(1);

  const tickValues = [0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240];

  return (
    <div
      ref={rootRef}
      className="flex min-h-[calc(100vh-1.5rem)] w-full max-w-full flex-col gap-3 overflow-hidden rounded-[26px] border border-white/[0.08] bg-[#04060A] p-3 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)] sm:p-4"
    >
      {/* Minimal Top HUD Strip */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onReturnCockpit}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-3.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:border-sky-400/40 hover:bg-white/[0.1]"
        >
          <ArrowLeft className="h-4 w-4 text-sky-400" />
          <span>Kokpit</span>
        </button>

        <div className="flex min-w-0 items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs text-slate-300">
          <span className="relative flex h-2 w-2 shrink-0 items-center justify-center">
            {gpsActive && (
              <span className="endcar-gps-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
            )}
            <span
              className={`relative h-2 w-2 rounded-full ${
                gpsActive ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-amber-400'
              }`}
            />
          </span>
          <span className="truncate font-semibold">{gpsStatusText}</span>
          {accuracyMeters !== null && (
            <span className="hidden text-slate-500 sm:inline">· ±{Math.round(accuracyMeters)}m GPS</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={resetTrip}
            aria-label="Yolculuk sayacını sıfırla"
            title="Sayacı Sıfırla"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/[0.05] text-slate-300 transition-colors hover:border-sky-400/40 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleBrowserFullscreen}
            aria-label={isBrowserFullscreen ? 'Tam ekrandan çık' : 'Tam ekran'}
            title="Tam Ekran"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/[0.05] text-slate-300 transition-colors hover:border-sky-400/40 hover:text-white"
          >
            {isBrowserFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Main Split Dashboard: Precision Speedometer Cluster + Live Map Side-by-Side */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-12">
        {/* Left: Luxury Obsidian Animated Speedometer Cluster */}
        <div className="relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border border-white/[0.09] bg-[radial-gradient(ellipse_at_50%_35%,#101929_0%,#070A11_70%,#04060A_100%)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] md:col-span-5 md:p-5">
          {/* Speed-reactive breathing ambient halo */}
          <div
            aria-hidden="true"
            className="endcar-dial-breathe pointer-events-none absolute left-1/2 top-[43%] h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors duration-500"
            style={{
              background: isHighSpeed
                ? 'radial-gradient(circle, rgba(239,68,68,0.22) 0%, rgba(239,68,68,0) 70%)'
                : isMidSpeed
                  ? 'radial-gradient(circle, rgba(245,158,11,0.2) 0%, rgba(245,158,11,0) 70%)'
                  : 'radial-gradient(circle, rgba(56,189,248,0.18) 0%, rgba(56,189,248,0) 70%)',
            }}
          />

          <button
            type="button"
            onClick={runGaugeSweep}
            title="Kadran test animasyonunu oynatmak için dokunun"
            aria-label="Hız göstergesi — test taraması için dokunun"
            className="group relative flex w-full flex-1 cursor-pointer items-center justify-center focus:outline-none"
          >
            <div className="relative w-full max-w-[310px]">
              <svg viewBox="0 0 240 225" className="block w-full overflow-visible">
                <defs>
                  <linearGradient id="endcarSpeedArc" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#0EA5E9" />
                    <stop offset="55%" stopColor="#38BDF8" />
                    <stop offset="100%" stopColor={isHighSpeed ? '#EF4444' : '#F59E0B'} />
                  </linearGradient>
                  <filter id="endcarNeedleGlow" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="2.8" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Outer Slowly Orbiting Telemetry Ring */}
                <circle
                  cx="120"
                  cy="120"
                  r="112"
                  fill="none"
                  stroke="rgba(56,189,248,0.18)"
                  strokeWidth="1"
                  strokeDasharray="2 9"
                  className="endcar-dial-orbit"
                />

                {/* Outer Machined Bezel Ring */}
                <circle
                  cx="120"
                  cy="120"
                  r="106"
                  fill="none"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="1"
                />

                {/* Background Track Arc */}
                <circle
                  cx="120"
                  cy="120"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="11"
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
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray={`${activeArcLength} ${circumference}`}
                  strokeOpacity={clampedSpeed > 0 ? 1 : 0}
                  transform="rotate(150 120 120)"
                  filter="url(#endcarNeedleGlow)"
                  style={{ transition: isSweeping ? 'none' : 'stroke-dasharray 180ms ease-out, stroke-opacity 180ms ease-out' }}
                />

                {/* Speed Dial Tick Marks & Dynamically Illuminated Labels */}
                {tickValues.map((val) => {
                  const tickDeg = startAngle + (val / MAX_DIAL_SPEED) * sweepAngle;
                  const rad = (tickDeg * Math.PI) / 180;
                  const x1 = 120 + Math.cos(rad) * 77;
                  const y1 = 120 + Math.sin(rad) * 77;
                  const x2 = 120 + Math.cos(rad) * 85;
                  const y2 = 120 + Math.sin(rad) * 85;
                  const tx = 120 + Math.cos(rad) * 64;
                  const ty = 120 + Math.sin(rad) * 64;
                  const isMajor = val % 40 === 0;
                  const isLit = val <= displaySpeed && displaySpeed > 0;
                  return (
                    <g key={val}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={
                          isLit
                            ? val >= 160
                              ? '#F87171'
                              : val >= 100
                                ? '#F59E0B'
                                : '#38BDF8'
                            : val >= 160
                              ? 'rgba(248,113,113,0.45)'
                              : isMajor
                                ? 'rgba(255,255,255,0.45)'
                                : 'rgba(255,255,255,0.18)'
                        }
                        strokeWidth={isLit ? (isMajor ? 2.6 : 1.7) : isMajor ? 2 : 1}
                      />
                      {isMajor && (
                        <text
                          x={tx}
                          y={ty + 3}
                          textAnchor="middle"
                          fill={
                            isLit
                              ? val >= 160
                                ? '#FCA5A5'
                                : '#FFFFFF'
                              : 'rgba(226,232,240,0.64)'
                          }
                          fontSize="9"
                          fontWeight={isLit ? '700' : '600'}
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {val}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Precision Illuminated Needle */}
                <g
                  transform={`rotate(${needleAngle + 90} 120 120)`}
                  style={{ transition: isSweeping ? 'none' : 'transform 180ms ease-out' }}
                  filter="url(#endcarNeedleGlow)"
                >
                  <polygon
                    points="118.4,120 120,38 121.6,120"
                    fill={isHighSpeed ? '#EF4444' : '#F59E0B'}
                  />
                  <circle
                    cx="120"
                    cy="120"
                    r="5.5"
                    fill="#0B0F17"
                    stroke={isHighSpeed ? '#EF4444' : '#F59E0B'}
                    strokeWidth="2.2"
                  />
                  <circle cx="120" cy="120" r="1.8" fill="#F8FAFC" />
                </g>
              </svg>

              {/* Giant Center Digital Readout — Anchored cleanly below needle pivot */}
              <div className="pointer-events-none absolute left-1/2 top-[61%] flex -translate-x-1/2 flex-col items-center">
                <span
                  className={`font-display tabular-nums text-[50px] font-bold leading-none tracking-[-0.04em] transition-colors sm:text-[56px] ${
                    isHighSpeed ? 'text-red-400' : isMidSpeed ? 'text-amber-300' : 'text-white'
                  }`}
                >
                  {displaySpeed}
                </span>
                <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-sky-300/80">
                  km/s
                </span>
                <span className="mt-2 whitespace-nowrap rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-400 transition-colors group-hover:border-sky-400/35 group-hover:text-sky-300">
                  {isSweeping ? 'Kadran Testi' : 'Test · Dokun'}
                </span>
              </div>
            </div>
          </button>

          {/* Refined Telemetry Readout Strip */}
          <div className="relative mt-2 grid w-full grid-cols-3 gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3 text-center">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-slate-400">
                Maksimum
              </p>
              <p className="font-mono-tabular mt-0.5 text-sm font-bold text-white sm:text-base">
                {maxSpeedKmh}
                <span className="ml-0.5 text-[10px] font-normal text-slate-400">km/s</span>
              </p>
            </div>
            <div className="border-x border-white/[0.08]">
              <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-slate-400">
                Mesafe
              </p>
              <p className="font-mono-tabular mt-0.5 text-sm font-bold text-white sm:text-base">
                {tripKm}
                <span className="ml-0.5 text-[10px] font-normal text-slate-400">km</span>
              </p>
            </div>
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-slate-400">
                Sinyal
              </p>
              <p
                className={`mt-0.5 truncate text-sm font-bold sm:text-base ${
                  gpsActive ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {gpsActive ? 'Aktif' : 'Aranıyor'}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Full-Height Live Vehicle Map */}
        <div className="isolate relative min-h-[300px] overflow-hidden rounded-2xl border border-white/[0.09] bg-[#070A10] md:col-span-7 md:min-h-0">
          <div ref={mapContainerRef} className="h-full min-h-[300px] w-full" />

          {/* Floating Speed HUD Badge on Map */}
          <div className="pointer-events-none absolute left-3 top-3 z-[400] flex items-baseline gap-1.5 rounded-xl border border-white/15 bg-[#05080F]/82 px-3.5 py-2 backdrop-blur-xl">
            <span className="font-display tabular-nums text-2xl font-bold leading-none text-white">
              {displaySpeed}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">
              km/s
            </span>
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
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold backdrop-blur-xl transition-all ${
                followVehicle
                  ? 'border-sky-400/50 bg-sky-600/90 text-white shadow-[0_4px_14px_rgba(14,165,233,0.45)]'
                  : 'border-white/15 bg-[#05080F]/82 text-slate-200 hover:border-sky-400/40'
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
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-600/90 px-4 text-xs font-bold text-white shadow-lg backdrop-blur-xl transition-colors hover:bg-emerald-500"
            >
              <ParkingSquare className="h-4 w-4" />
              <span>Park Ettim</span>
            </button>

            <button
              type="button"
              onClick={() => openMapHomeOrSearch(preferredMapApp)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#05080F]/88 px-4 text-xs font-semibold text-white shadow-lg backdrop-blur-xl transition-colors hover:border-sky-400/45 hover:bg-sky-600/90"
            >
              {preferredMapApp === 'yandex' ? (
                <Compass className="h-4 w-4 text-rose-400" />
              ) : (
                <Navigation className="h-4 w-4 text-sky-400" />
              )}
              <span>{preferredMapApp === 'yandex' ? 'Yandex Harita Aç' : 'Google Harita Aç'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
