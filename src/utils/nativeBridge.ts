import type { InstalledPhoneApp, MapProvider, WarpVpnStatus } from '../types/endcar';

export interface EndcarAndroidBridge {
  speak?: (text: string) => void;
  stopSpeaking?: () => void;
  startVoiceListening?: () => void;
  stopVoiceListening?: () => void;
  requestAllPermissions?: () => void;
  openCastSettings?: () => boolean;
  getInstalledApps?: () => string;
  launchApp?: (packageName: string) => boolean;
  openExternalUrl?: (url: string) => void;
  openNativeMapUrl?: (intentUrl: string, fallbackWebUrl: string, packageName: string) => boolean;
  openFullWebPage?: (url: string, adBlock: boolean) => void;
  closeFullWebPage?: () => void;
  setWebFitMode?: (fit: boolean) => void;
  toggleWarpVpn?: (enable: boolean) => void;
  getWarpVpnState?: () => string;
  startSpeedTracking?: () => void;
  stopSpeedTracking?: () => void;
  openSpeedometerOnCar?: () => boolean;
  isCarConnected?: () => boolean;
  setSharedValue?: (key: string, value: string) => void;
  getSharedValue?: (key: string) => string;
  getAppVersionInfo?: () => string;
  showUpdateNotification?: (title: string, body: string) => void;
  downloadAndInstallApk?: (apkUrl: string) => void;
}

export interface NativeGpsPayload {
  speedKmh: number;
  lat: number;
  lng: number;
  bearing: number;
  accuracy: number;
  provider?: string;
}

export interface PermissionSnapshot {
  mic: 'granted' | 'prompt' | 'denied';
  location: 'granted' | 'prompt' | 'denied';
  notifications: 'granted' | 'prompt' | 'denied';
}

export interface NativeUpdateState {
  status: 'idle' | 'downloading' | 'installing' | 'permission' | 'error';
  progress: number;
  message: string;
}

export interface EndcarReleaseCheckResult {
  hasUpdate: boolean;
  installedVersion: string;
  installedVersionCode: number;
  latestVersion: string;
  latestVersionCode: number;
  notes: string;
  apkUrl: string;
  htmlUrl: string;
  publishedAt?: string;
  repoPrivateOrUnavailable?: boolean;
}

declare global {
  interface Window {
    EndcarBridge?: EndcarAndroidBridge;
    __endcarOnVoiceResult?: (transcript: string) => void;
    __endcarOnVoiceError?: (reason: string) => void;
    __endcarOnGpsUpdate?: (payload: NativeGpsPayload) => void;
    __endcarOnCarNavigate?: (hash: string) => void;
    __endcarOnOpenInAppUrl?: (url: string, title?: string) => void;
    __endcarOnWarpStateChanged?: (stateJson: string) => void;
    __endcarOnUpdateState?: (stateJson: string) => void;
    __endcarExitTvFullscreen?: () => boolean;
  }
}

const REMOTE_CLOUD_API_BASE =
  import.meta.env.VITE_ENDCAR_API_URL ||
  'https://ais-pre-q7yurf6qjhdijkof6nwduj-765772929105.europe-west1.run.app';

export function resolveApiUrl(path: string): string {
  if (typeof window === 'undefined') return path;
  const host = window.location.hostname;
  const isCapacitorOrCarOrigin =
    host === 'appassets.androidplatform.net' ||
    (host === 'localhost' && !window.location.port);
  if (isCapacitorOrCarOrigin) {
    return `${REMOTE_CLOUD_API_BASE.replace(/\/$/, '')}${path}`;
  }
  return path;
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

export function openCastScreenMirroring(): boolean {
  try {
    if (window.EndcarBridge?.openCastSettings) {
      return Boolean(window.EndcarBridge.openCastSettings());
    }
  } catch {
    // ignore
  }
  return false;
}

export async function requestAllAppPermissions(): Promise<PermissionSnapshot> {
  const result: PermissionSnapshot = {
    mic: 'prompt',
    location: 'prompt',
    notifications: 'prompt',
  };

  try {
    window.EndcarBridge?.requestAllPermissions?.();
  } catch {
    // ignore
  }

  // Request Microphone
  if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      result.mic = 'granted';
    } catch {
      result.mic = isAndroidApkBridgeAvailable() ? 'granted' : 'denied';
    }
  } else if (isAndroidApkBridgeAvailable()) {
    result.mic = 'granted';
  }

  // Request Geolocation
  if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (!done) {
          done = true;
          resolve();
        }
      };
      const timer = window.setTimeout(finish, 3500);
      navigator.geolocation.getCurrentPosition(
        () => {
          result.location = 'granted';
          window.clearTimeout(timer);
          finish();
        },
        (err) => {
          result.location = err.code === 1 ? 'denied' : 'granted';
          window.clearTimeout(timer);
          finish();
        },
        { enableHighAccuracy: true, timeout: 3000 }
      );
    });
  }

  // Request Notifications
  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      if (Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        result.notifications = perm === 'granted' ? 'granted' : 'denied';
      } else {
        result.notifications = Notification.permission === 'granted' ? 'granted' : 'denied';
      }
    } catch {
      // ignore
    }
  }

  return result;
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

export function setNativeWebFitMode(fit: boolean): void {
  try {
    window.EndcarBridge?.setWebFitMode?.(fit);
  } catch {
    // ignore
  }
}

export function setNativeWarpVpnEnabled(enable: boolean): boolean {
  try {
    if (window.EndcarBridge?.toggleWarpVpn) {
      window.EndcarBridge.toggleWarpVpn(enable);
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function getNativeWarpVpnStatus(): WarpVpnStatus | null {
  try {
    const raw = window.EndcarBridge?.getWarpVpnState?.();
    if (!raw) return null;
    return JSON.parse(raw) as WarpVpnStatus;
  } catch {
    return null;
  }
}

export const ENDCAR_DEFAULT_APK_URL =
  'https://github.com/numan067/endcar/releases/download/latest/ENDCAR.apk';
export const ENDCAR_RELEASES_HTML_URL = 'https://github.com/numan067/endcar/releases';

export function getInstalledAppVersion(): { versionName: string; versionCode: number } {
  try {
    const raw = window.EndcarBridge?.getAppVersionInfo?.();
    if (raw) {
      const parsed = JSON.parse(raw) as { versionName?: string; versionCode?: number };
      if (parsed.versionName) {
        return {
          versionName: parsed.versionName,
          versionCode: Number(parsed.versionCode) || 150,
        };
      }
    }
  } catch {
    // ignore
  }
  const envVer = (import.meta.env.VITE_ENDCAR_VERSION as string | undefined) || '1.5.0';
  const envRun = Number(import.meta.env.VITE_ENDCAR_VERSION_CODE || '0');
  return {
    versionName: envVer,
    versionCode: envRun > 0 ? 150 + envRun : 150,
  };
}

export function notifyEndcarUpdate(title: string, body: string): void {
  try {
    window.EndcarBridge?.showUpdateNotification?.(title, body);
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      if (Notification.permission === 'granted') {
        new Notification(title, {
          body,
          icon: '/assets/aistudio/1797375044048_6e6c06a7.jpg',
        });
      }
    } catch {
      // ignore
    }
  }
}

export function startInAppApkUpdate(apkUrl = ENDCAR_DEFAULT_APK_URL): boolean {
  try {
    if (window.EndcarBridge?.downloadAndInstallApk) {
      window.EndcarBridge.downloadAndInstallApk(apkUrl);
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export async function checkLatestEndcarRelease(): Promise<EndcarReleaseCheckResult> {
  const installed = getInstalledAppVersion();
  const baseResult: EndcarReleaseCheckResult = {
    hasUpdate: false,
    installedVersion: installed.versionName,
    installedVersionCode: installed.versionCode,
    latestVersion: installed.versionName,
    latestVersionCode: installed.versionCode,
    notes: 'En son kararlı sürüm kullanılmakta.',
    apkUrl: ENDCAR_DEFAULT_APK_URL,
    htmlUrl: ENDCAR_RELEASES_HTML_URL,
  };

  // 1. Try GitHub Releases API (works reliably for public repos)
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7000);
    const res = await fetch('https://api.github.com/repos/numan067/endcar/releases/latest', {
      signal: controller.signal,
      cache: 'no-store',
    });
    window.clearTimeout(timer);

    if (res.status === 404 || res.status === 403) {
      return {
        ...baseResult,
        repoPrivateOrUnavailable: true,
        notes: 'GitHub deposu henüz public değil veya sürüm bulunamadı. Repoyu public yaptıktan sonra otomatik kontrol aktif olacaktır.',
      };
    }

    if (res.ok) {
      const data = (await res.json()) as {
        tag_name?: string;
        name?: string;
        body?: string;
        html_url?: string;
        published_at?: string;
        assets?: Array<{
          name?: string;
          browser_download_url?: string;
          updated_at?: string;
        }>;
      };

      const apkAsset = data.assets?.find((a) => a.name?.toLowerCase().endsWith('.apk'));
      const verJsonAsset = data.assets?.find((a) => a.name?.toLowerCase() === 'version.json');

      let remoteVersion = (data.name || data.tag_name || '').replace(/^ENDCAR\s*/i, '').replace(/^v/i, '').trim();
      let remoteCode = 0;
      let remoteNotes =
        data.body || 'Yeni ENDCAR sürümü yayınlandı. Uygulama içinden tek tıkla güncelleyebilirsiniz.';
      let remoteApkUrl = apkAsset?.browser_download_url || ENDCAR_DEFAULT_APK_URL;
      let publishedAt = apkAsset?.updated_at || data.published_at;

      if (verJsonAsset?.browser_download_url) {
        try {
          const vRes = await fetch(verJsonAsset.browser_download_url, { cache: 'no-store' });
          if (vRes.ok) {
            const vj = (await vRes.json()) as {
              version?: string;
              versionCode?: number;
              notes?: string;
              apkUrl?: string;
              publishedAt?: string;
            };
            if (vj.version) remoteVersion = vj.version.replace(/^v/i, '');
            if (vj.versionCode) remoteCode = Number(vj.versionCode);
            if (vj.notes) remoteNotes = vj.notes;
            if (vj.apkUrl) remoteApkUrl = vj.apkUrl;
            if (vj.publishedAt) publishedAt = vj.publishedAt;
          }
        } catch {
          // ignore version.json fetch error
        }
      }

      if (!remoteVersion || remoteVersion === 'latest' || remoteVersion === 'Android APK') {
        remoteVersion = installed.versionName;
      }

      const hasNewerCode = remoteCode > installed.versionCode;
      const hasNewerName =
        remoteVersion !== installed.versionName &&
        remoteVersion.localeCompare(installed.versionName, undefined, { numeric: true }) > 0;

      const hasUpdate = hasNewerCode || hasNewerName;

      return {
        hasUpdate,
        installedVersion: installed.versionName,
        installedVersionCode: installed.versionCode,
        latestVersion: remoteVersion,
        latestVersionCode: remoteCode || installed.versionCode,
        notes: remoteNotes,
        apkUrl: remoteApkUrl,
        htmlUrl: data.html_url || ENDCAR_RELEASES_HTML_URL,
        publishedAt,
      };
    }
  } catch {
    // network error
  }

  return baseResult;
}

export interface CloudflareTraceInfo {
  ip?: string;
  warp?: string;
  colo?: string;
  loc?: string;
}

export async function fetchCloudflareWarpTrace(): Promise<CloudflareTraceInfo | null> {
  const parseTrace = (text: string): CloudflareTraceInfo => {
    const out: CloudflareTraceInfo = {};
    for (const line of text.split('\n')) {
      const idx = line.indexOf('=');
      if (idx === -1) continue;
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim();
      if (k === 'ip') out.ip = v;
      if (k === 'warp') out.warp = v;
      if (k === 'colo') out.colo = v;
      if (k === 'loc') out.loc = v;
    }
    return out;
  };

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch('https://1.1.1.1/cdn-cgi/trace', { signal: controller.signal });
    window.clearTimeout(timer);
    if (res.ok) {
      return parseTrace(await res.text());
    }
  } catch {
    // fallback to backend trace endpoint
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch(resolveApiUrl('/api/warp-status'), { signal: controller.signal });
    window.clearTimeout(timer);
    if (res.ok) {
      return (await res.json()) as CloudflareTraceInfo;
    }
  } catch {
    // offline
  }

  return null;
}

let activeTtsAudio: HTMLAudioElement | null = null;
let activeTtsRequestId = 0;

export function stopSpeakingTurkish(): void {
  activeTtsRequestId++;
  if (activeTtsAudio) {
    try {
      activeTtsAudio.pause();
      activeTtsAudio.src = '';
    } catch {
      // ignore
    }
    activeTtsAudio = null;
  }
  try {
    window.EndcarBridge?.stopSpeaking?.();
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function speakWithDeviceFallback(text: string): void {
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
      utterance.pitch = 1.04;
      const voices = window.speechSynthesis.getVoices();
      const trVoice =
        voices.find(
          (v) =>
            v.lang.toLowerCase().startsWith('tr') &&
            /natural|neural|yelda|eda|seda|emel|google/i.test(v.name)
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

export async function speakTurkish(text: string): Promise<void> {
  const cleaned = (text || '').trim();
  if (!cleaned) return;

  stopSpeakingTurkish();
  const reqId = activeTtsRequestId;

  // Try Studio-natural Gemini 3.8 Flash Lite TTS first for human-like Turkish fluency
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 4500);
      const res = await fetch(resolveApiUrl('/api/tts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleaned }),
        signal: controller.signal,
      });
      window.clearTimeout(timer);

      if (reqId !== activeTtsRequestId) return;

      if (res.ok) {
        const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (data.audioBase64) {
          const mime = data.mimeType || 'audio/wav';
          const audio = new Audio(`data:${mime};base64,${data.audioBase64}`);
          activeTtsAudio = audio;
          try {
            await audio.play();
            return;
          } catch {
            // Autoplay blocked -> fallback to native speech
            activeTtsAudio = null;
          }
        }
      }
    } catch {
      // Offline or timeout -> instant native fallback
    }
  }

  if (reqId !== activeTtsRequestId) return;
  speakWithDeviceFallback(cleaned);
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

/**
 * Opens an app or website INSIDE ENDCAR whenever possible so drivers never get kicked out of Cockpit.
 */
export function launchPhonePackageOrUrl(
  packageName?: string,
  fallbackUrl?: string,
  preferInApp = true,
  title?: string
): boolean {
  const cleanUrl = (fallbackUrl || '').trim();
  const isWebHttp = /^https?:\/\//i.test(cleanUrl);

  // 1. In APK / Android Auto: open web-capable apps inside ENDCAR's own ad-blocked fullscreen WebView
  if (preferInApp && isWebHttp && window.EndcarBridge?.openFullWebPage) {
    window.EndcarBridge.openFullWebPage(cleanUrl, true);
    return true;
  }

  // 2. On Web SPA: open inside ENDCAR's built-in Web / Fullscreen Browser view instead of leaving app
  if (preferInApp && isWebHttp && !isAndroidApkBridgeAvailable() && window.__endcarOnOpenInAppUrl) {
    window.__endcarOnOpenInAppUrl(cleanUrl, title);
    return true;
  }

  // 3. Pure native Android phone app installed on device (no web URL or preferInApp=false)
  try {
    if (packageName && window.EndcarBridge?.launchApp) {
      const launched = window.EndcarBridge.launchApp(packageName);
      if (launched) return true;
    }
  } catch {
    // fallback
  }

  if (cleanUrl) {
    if (window.EndcarBridge?.openFullWebPage && isWebHttp) {
      window.EndcarBridge.openFullWebPage(cleanUrl, true);
      return true;
    }
    if (window.EndcarBridge?.openExternalUrl) {
      window.EndcarBridge.openExternalUrl(cleanUrl);
      return true;
    }
    const link = document.createElement('a');
    link.href = cleanUrl;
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
    const yandexWebUrl = `https://yandex.com.tr/harita/?rtext=~${lat},${lng}&rtt=${mode === 'walking' ? 'pd' : 'auto'}`;
    const yandexIntentUrl = `yandexnavi://build_route_on_map?lat_to=${lat}&lon_to=${lng}`;
    if (window.EndcarBridge?.openNativeMapUrl) {
      window.EndcarBridge.openNativeMapUrl(yandexIntentUrl, yandexWebUrl, 'ru.yandex.yandexnavi');
      return;
    }
    if (window.EndcarBridge?.openExternalUrl) {
      window.EndcarBridge.openExternalUrl(yandexWebUrl);
      return;
    }
    launchPhonePackageOrUrl('ru.yandex.yandexnavi', yandexWebUrl, false, 'Yandex Haritalar');
    return;
  }

  const googleWebUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=${mode}`;
  const googleNavUri = `google.navigation:q=${lat},${lng}&mode=${mode === 'walking' ? 'w' : 'd'}`;
  if (window.EndcarBridge?.openNativeMapUrl) {
    window.EndcarBridge.openNativeMapUrl(googleNavUri, googleWebUrl, 'com.google.android.apps.maps');
    return;
  }
  if (window.EndcarBridge?.openExternalUrl) {
    window.EndcarBridge.openExternalUrl(googleNavUri);
    return;
  }
  launchPhonePackageOrUrl('com.google.android.apps.maps', googleWebUrl, false, 'Google Haritalar');
}

export function openMapHomeOrSearch(provider: MapProvider, query?: string): void {
  if (provider === 'yandex') {
    const webUrl = query
      ? `https://yandex.com.tr/harita/?text=${encodeURIComponent(query)}`
      : 'https://yandex.com.tr/harita/';
    const intentUrl = query
      ? `yandexmaps://maps.yandex.com/?text=${encodeURIComponent(query)}`
      : 'yandexmaps://maps.yandex.com/';
    if (window.EndcarBridge?.openNativeMapUrl) {
      window.EndcarBridge.openNativeMapUrl(intentUrl, webUrl, 'ru.yandex.yandexmaps');
      return;
    }
    launchPhonePackageOrUrl('ru.yandex.yandexnavi', webUrl, false, 'Yandex Haritalar');
    return;
  }

  const webUrl = query
    ? `https://www.google.com/maps/search/${encodeURIComponent(query)}/`
    : 'https://www.google.com/maps';
  const geoUri = query
    ? `geo:0,0?q=${encodeURIComponent(query)}`
    : webUrl;
  if (window.EndcarBridge?.openNativeMapUrl) {
    window.EndcarBridge.openNativeMapUrl(geoUri, webUrl, 'com.google.android.apps.maps');
    return;
  }
  launchPhonePackageOrUrl('com.google.android.apps.maps', webUrl, false, 'Google Haritalar');
}
