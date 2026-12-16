import { useCallback, useEffect, useRef, useState } from 'react';
import type { NativeGpsPayload } from '../utils/nativeBridge';
import { distanceMeters } from '../utils/turkish';

export interface GpsTelemetryState {
  speedKmh: number;
  maxSpeedKmh: number;
  tripMeters: number;
  coords: [number, number] | null;
  headingDeg: number;
  accuracyMeters: number | null;
  gpsActive: boolean;
  gpsStatusText: string;
  resetTrip: () => void;
}

export function useGpsTelemetry(): GpsTelemetryState {
  const [speedKmh, setSpeedKmh] = useState(0);
  const [maxSpeedKmh, setMaxSpeedKmh] = useState(0);
  const [tripMeters, setTripMeters] = useState(0);
  const [coords, setCoords] = useState<[number, number] | null>(null);
  const [headingDeg, setHeadingDeg] = useState(0);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [gpsActive, setGpsActive] = useState(false);
  const [gpsStatusText, setGpsStatusText] = useState('GPS bekleniyor');

  const lastFixRef = useRef<{ lat: number; lng: number; time: number } | null>(null);

  const applySample = useCallback(
    (
      lat: number,
      lng: number,
      rawSpeedKmh: number | null,
      bearing: number | null,
      accuracy: number | null
    ) => {
      const now = Date.now();
      const prev = lastFixRef.current;
      let computedSpeed = rawSpeedKmh !== null && rawSpeedKmh >= 0 ? rawSpeedKmh : 0;

      if (prev) {
        const dtSec = (now - prev.time) / 1000;
        const movedM = distanceMeters(prev.lat, prev.lng, lat, lng);
        if (movedM >= 3 && movedM < 4500 && dtSec > 0.4) {
          setTripMeters((t) => t + movedM);
          if (rawSpeedKmh === null || rawSpeedKmh < 0) {
            computedSpeed = (movedM / dtSec) * 3.6;
          }
        }
      }

      lastFixRef.current = { lat, lng, time: now };
      const cleanSpeed = computedSpeed < 1.5 ? 0 : Math.min(280, Math.round(computedSpeed));

      setCoords([lat, lng]);
      setSpeedKmh(cleanSpeed);
      setMaxSpeedKmh((m) => (cleanSpeed > m ? cleanSpeed : m));
      if (bearing !== null && Number.isFinite(bearing) && bearing >= 0) {
        setHeadingDeg(Math.round(bearing));
      }
      if (accuracy !== null && Number.isFinite(accuracy)) {
        const acc = Math.round(accuracy);
        setAccuracyMeters(acc);
        setGpsStatusText(`GPS ±${acc} m`);
      } else {
        setGpsStatusText('GPS Aktif');
      }
      setGpsActive(true);
    },
    []
  );

  useEffect(() => {
    window.__endcarOnGpsUpdate = (payload: NativeGpsPayload) => {
      if (!payload || typeof payload.lat !== 'number' || typeof payload.lng !== 'number') return;
      applySample(
        payload.lat,
        payload.lng,
        typeof payload.speedKmh === 'number' ? payload.speedKmh : null,
        typeof payload.bearing === 'number' ? payload.bearing : null,
        typeof payload.accuracy === 'number' ? payload.accuracy : null
      );
    };

    try {
      window.EndcarBridge?.startSpeedTracking?.();
    } catch {
      // ignore if browser
    }

    let watchId: number | null = null;
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const spd =
            pos.coords.speed !== null && Number.isFinite(pos.coords.speed) && pos.coords.speed >= 0
              ? pos.coords.speed * 3.6
              : null;
          applySample(
            pos.coords.latitude,
            pos.coords.longitude,
            spd,
            pos.coords.heading ?? null,
            pos.coords.accuracy ?? null
          );
        },
        (err) => {
          if (err.code === 1) {
            setGpsStatusText('Konum izni gerekli');
          }
        },
        { enableHighAccuracy: true, maximumAge: 600, timeout: 10000 }
      );
    } else {
      setGpsStatusText('GPS desteklenmiyor');
    }

    return () => {
      if (watchId !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchId);
      }
      try {
        window.EndcarBridge?.stopSpeedTracking?.();
      } catch {
        // ignore
      }
      delete window.__endcarOnGpsUpdate;
    };
  }, [applySample]);

  const resetTrip = useCallback(() => {
    setMaxSpeedKmh(0);
    setTripMeters(0);
  }, []);

  return {
    speedKmh,
    maxSpeedKmh,
    tripMeters,
    coords,
    headingDeg,
    accuracyMeters,
    gpsActive,
    gpsStatusText,
    resetTrip,
  };
}
