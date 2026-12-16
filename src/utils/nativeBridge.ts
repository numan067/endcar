import type { InstalledPhoneApp, MapProvider } from '../types/endcar';

export interface EndcarAndroidBridge {
  speak?: (text: string) => void;
  stopSpeaking?: () => void;
  startVoiceListening?: () => void;
  stopVoiceListening?: () => void;
  getInstalledApps?: () => string;
  launchApp?: (packageName: string) => boolean;
  openExternalUrl?: (url: string) => void;
  openFullWebPage?: (url: string, adBlock: boolean) => void;
  closeFullWebPage?: () => void;
  startSpeedTracking?: () => void;
  stopSpeedTracking?: () => void;
  openSpeedometerOnCar?: () => boolean;
  isCarConnected?: () => boolean;
  setSharedValue?: (key: string, value: string) => void;
  getSharedValue?: (key: string) => string;
}

export interface NativeGpsPayload {
  speedKmh: number;
  lat: number;
  lng: number;
  bearing: number;
  accuracy: number;
  provider?: string;
}

declare global {
  interface Window {
    EndcarBridge?: EndcarAndroidBridge;
    __endcarOnVoiceResult?: (transcript: string) => void;
    __endcarOnVoiceError?: (reason: string) => void;
    __endcarOnGpsUpdate?: (payload: NativeGpsPayload) => void;
    __endcarOnCarNavigate?: (hash: string) => void;
  }
}

export function isAndroidApkBridgeAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.EndcarBridge !== 'undefined';
}

export function isAndroidAutoCarConnected(): boolean {
  try {
    return Boolean(window.EndcarBridge?.isCarConnected?.());
  } catch {
    return false;
  }
}

export function openSpeedometerOnCarDisplay(): boolean {
  try {
    if (window.EndcarBridge?.openSpeedometerOnCar) {
      return Boolean(window.EndcarBridge.openSpeedometerOnCar());
    }
  } catch {
    // ignore
  }
  return false;
}

export function setNativeSharedValue(key: string, value: string): void {
  try {
    window.EndcarBridge?.setSharedValue?.(key, value);
  } catch {
    // ignore
  }
}

export function getNativeSharedValue(key: string): string | null {
  try {
    const val = window.EndcarBridge?.getSharedValue?.(key);
    return val ? val : null;
  } catch {
    return null;
  }
}

export function canUseNativeFullWebPage(): boolean {
  return typeof window !== 'undefined' && typeof window.EndcarBridge?.openFullWebPage === 'function';
}

export function openNativeFullWebPage(url: string, adBlock = true): boolean {
  try {
    if (window.EndcarBridge?.openFullWebPage) {
      window.EndcarBridge.openFullWebPage(url, adBlock);
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function closeNativeFullWebPage(): void {
  try {
    window.EndcarBridge?.closeFullWebPage?.();
  } catch {
    // ignore
  }
}

export function speakTurkish(text: string) {
  if (!text) return;
  try {
    if (window.EndcarBridge?.speak) {
      window.EndcarBridge.speak(text);
      return;
    }
  } catch {
    // fallback to browser SpeechSynthesis
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'tr-TR';
      utterance.rate = 0.99;
      utterance.pitch = 1.03;
      const voices = window.speechSynthesis.getVoices();
      const trVoice =
        voices.find(
          (v) =>
            v.lang.toLowerCase().startsWith('tr') &&
            /female|yelda|eda|seda|emel|google/i.test(v.name)
        ) || voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
      if (trVoice) {
        utterance.voice = trVoice;
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore speech synthesis restrictions
    }
  }
}

export function fetchPhoneInstalledApps(): InstalledPhoneApp[] {
  try {
    if (window.EndcarBridge?.getInstalledApps) {
      const json = window.EndcarBridge.getInstalledApps();
      const parsed = JSON.parse(json) as InstalledPhoneApp[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore parse error
  }
  return [];
}

export function launchPhonePackageOrUrl(packageName?: string, fallbackUrl?: string): boolean {
  try {
    if (packageName && window.EndcarBridge?.launchApp) {
      const launched = window.EndcarBridge.launchApp(packageName);
      if (launched) return true;
    }
  } catch {
    // fallback
  }

  if (fallbackUrl) {
    if (window.EndcarBridge?.openFullWebPage && /^https?:/i.test(fallbackUrl)) {
      window.EndcarBridge.openFullWebPage(fallbackUrl, true);
      return true;
    }
    if (window.EndcarBridge?.openExternalUrl) {
      window.EndcarBridge.openExternalUrl(fallbackUrl);
      return true;
    }
    const link = document.createElement('a');
    link.href = fallbackUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  }
  return false;
}

export function openMapNavigation(
  provider: MapProvider,
  lat: number,
  lng: number,
  mode: 'walking' | 'driving' = 'walking'
): void {
  if (provider === 'yandex') {
    const yandexUrl = `https://yandex.com.tr/harita/?rtext=~${lat},${lng}&rtt=${mode === 'walking' ? 'pd' : 'auto'}`;
    if (window.EndcarBridge?.launchApp && window.EndcarBridge?.openExternalUrl) {
      const naviDeepUrl = `yandexnavi://build_route_on_map?lat_to=${lat}&lon_to=${lng}`;
      try {
        const openedPkg =
          window.EndcarBridge.launchApp('ru.yandex.yandexnavi') ||
          window.EndcarBridge.launchApp('ru.yandex.yandexmaps');
        if (openedPkg) {
          window.EndcarBridge.openExternalUrl(naviDeepUrl);
          return;
        }
      } catch {
        // fallback to web URL
      }
    }
    launchPhonePackageOrUrl('ru.yandex.yandexnavi', yandexUrl);
    return;
  }

  const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=${mode}`;
  launchPhonePackageOrUrl('com.google.android.apps.maps', googleUrl);
}

export function openMapHomeOrSearch(provider: MapProvider, query?: string): void {
  if (provider === 'yandex') {
    const url = query
      ? `https://yandex.com.tr/harita/?text=${encodeURIComponent(query)}`
      : 'https://yandex.com.tr/harita/';
    launchPhonePackageOrUrl('ru.yandex.yandexnavi', url);
    return;
  }
  const url = query
    ? `https://www.google.com/maps/search/${encodeURIComponent(query)}/`
    : 'https://www.google.com/maps';
  launchPhonePackageOrUrl('com.google.android.apps.maps', url);
}
