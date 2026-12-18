import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Cast,
  Gauge,
  Globe,
  Grid2x2,
  Home,
  MapPin,
  Mic,
  Music2,
  Pause,
  Play,
  Radio as RadioIcon,
  Settings,
  Smartphone,
  Tv,
  X,
  Youtube,
} from 'lucide-react';
import {
  DEFAULT_APP_SHORTCUTS,
  DEFAULT_DRIVER_PROFILE,
  DEFAULT_SETTINGS,
  DEFAULT_TV_CHANNELS,
  FALLBACK_RADIO_STATIONS,
  IPTV_TR_PUBLIC_URL,
} from './data/defaults';
import { useAudioEngine } from './hooks/useAudioEngine';
import { useGpsTelemetry } from './hooks/useGpsTelemetry';
import { useVoiceAssistant } from './hooks/useVoiceAssistant';
import { AppsLauncherView } from './components/AppsLauncherView';
import { CockpitHomeView } from './components/CockpitHomeView';
import { EndamAssistantModal } from './components/EndamAssistantModal';
import { LiveTvView, parseM3U } from './components/LiveTvView';
import { MapParkingView } from './components/MapParkingView';
import { OfflineIndicator } from './components/PWAInstallButton';
import { PhoneAppsPickerView } from './components/PhoneAppsPickerView';
import { RadioView } from './components/RadioView';
import { ScreenMirrorView } from './components/ScreenMirrorView';
import { SettingsCategory, SettingsView } from './components/SettingsView';
import { SpeedometerMapView } from './components/SpeedometerMapView';
import { WebBrowserView } from './components/WebBrowserView';
import { WebShortcutModal } from './components/WebShortcutModal';
import { WelcomeOverlay } from './components/WelcomeOverlay';
import { YouTubeView } from './components/YouTubeView';
import type {
  AppShortcut,
  AssistantTurn,
  DriverProfile,
  EndcarSettings,
  EndcarTab,
  ParkingSpot,
  RadioStation,
  TvChannel,
  WarpVpnStatus,
} from './types/endcar';
import {
  checkLatestEndcarRelease,
  closeNativeFullWebPage,
  getNativeSharedValue,
  getNativeWarpVpnStatus,
  isAndroidApkBridgeAvailable,
  launchPhonePackageOrUrl,
  notifyEndcarUpdate,
  openMapNavigation,
  openSpeedometerOnCarDisplay,
  resolveApiUrl,
  setNativeSharedValue,
  setNativeWarpVpnEnabled,
  setNativeWebFitMode,
  speakTurkish,
  type EndcarReleaseCheckResult,
} from './utils/nativeBridge';
import { buildWelcomeGreeting } from './utils/turkish';

const STORAGE_KEYS = {
  settings: 'endcar_settings_v4',
  profile: 'endcar_driver_profile_v1',
  parking: 'endcar_parking_spot_v1',
  customTv: 'endcar_custom_tv_v1',
  favTv: 'endcar_fav_tv_v1',
  customRadio: 'endcar_custom_radio_v1',
  favRadio: 'endcar_fav_radio_v1',
  customApps: 'endcar_custom_apps_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const shared = getNativeSharedValue(key);
    if (shared) return JSON.parse(shared) as T;
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): void {
  try {
    const serialized = JSON.stringify(value);
    localStorage.setItem(key, serialized);
    setNativeSharedValue(key, serialized);
  } catch {
    // ignore
  }
}

const AUTO_TV_CACHE_KEY = 'endcar_auto_tv_channels_v1';

function parseHashTab(): EndcarTab {
  const h = window.location.hash.replace('#', '');
  if (
    h === 'speedometer' ||
    h === 'phone-apps' ||
    h === 'web' ||
    h === 'mirror' ||
    h === 'youtube' ||
    h === 'ytmusic' ||
    h === 'tv' ||
    h === 'radio' ||
    h === 'maps' ||
    h === 'apps' ||
    h === 'settings'
  ) {
    return h;
  }
  return 'cockpit';
}

const TAB_LABELS: Record<EndcarTab, string> = {
  cockpit: 'Ana ekran',
  speedometer: 'Hız Göstergesi',
  'phone-apps': 'Araç Uygulamaları',
  web: 'Web Tarayıcı',
  mirror: 'Ekran Yansıtma',
  youtube: 'YouTube',
  ytmusic: 'YT Müzik',
  tv: 'Canlı TV',
  radio: 'Radyo',
  maps: 'Harita ve Park',
  apps: 'Uygulamalar',
  settings: 'Ayarlar',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<EndcarTab>(() => {
    const h = window.location.hash.replace('#', '');
    return h === 'settings-update' ? 'settings' : parseHashTab();
  });
  const [settingsCategory, setSettingsCategory] = useState<SettingsCategory>(() =>
    window.location.hash.replace('#', '') === 'settings-update' ? 'update' : 'root'
  );
  const [assistantModalOpen, setAssistantModalOpen] = useState(false);
  const [webShortcutModalOpen, setWebShortcutModalOpen] = useState(false);
  const [webInitialTarget, setWebInitialTarget] = useState<{ url: string; title?: string }>({
    url: 'https://www.google.com',
    title: 'Google',
  });
  const [welcomeBanner, setWelcomeBanner] = useState<string | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<EndcarReleaseCheckResult | null>(null);
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);

  useEffect(() => {
    const onHashChange = () => {
      const h = window.location.hash.replace('#', '');
      if (h === 'settings-update') {
        setActiveTab('settings');
        setSettingsCategory('update');
      } else {
        setActiveTab(parseHashTab());
      }
    };
    window.addEventListener('hashchange', onHashChange);
    window.__endcarOnCarNavigate = (hash: string) => {
      const cleanRaw = (hash || '').replace('#', '');
      if (cleanRaw === 'settings-update') {
        window.location.hash = '#settings-update';
        setActiveTab('settings');
        setSettingsCategory('update');
        return;
      }
      const clean = cleanRaw as EndcarTab;
      if (clean) {
        window.location.hash = `#${clean}`;
        setActiveTab(clean);
      } else {
        window.location.hash = '';
        setActiveTab('cockpit');
      }
    };
    window.__endcarOnOpenInAppUrl = (url: string, title?: string) => {
      closeNativeFullWebPage();
      setWebInitialTarget({ url, title: title || 'Web' });
      setActiveTab('web');
    };
    window.__endcarOnWarpStateChanged = (stateJson: string) => {
      try {
        const parsed = JSON.parse(stateJson) as WarpVpnStatus;
        setWarpStatus(parsed);
        if (parsed.error && !parsed.connected && !parsed.connecting) {
          setSettings((prev) => ({ ...prev, warpVpnEnabled: false }));
          setWelcomeBanner(parsed.error);
        } else if (parsed.connected) {
          setSettings((prev) => ({ ...prev, warpVpnEnabled: true }));
        }
      } catch {
        // ignore invalid status
      }
    };
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      delete window.__endcarOnCarNavigate;
      delete window.__endcarOnOpenInAppUrl;
      delete window.__endcarOnWarpStateChanged;
    };
  }, []);

  const [settings, setSettings] = useState<EndcarSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...readStorage<Partial<EndcarSettings>>(STORAGE_KEYS.settings, {}),
  }));

  const [warpStatus, setWarpStatus] = useState<WarpVpnStatus>(() => {
    const native = getNativeWarpVpnStatus();
    if (native) return native;
    return {
      connected: false,
      connecting: false,
      mode: 'disconnected',
      endpoint: 'engage.cloudflareclient.com:2408',
      ip: '',
    };
  });

  const [profile, setProfile] = useState<DriverProfile>(() => ({
    ...DEFAULT_DRIVER_PROFILE,
    ...readStorage<Partial<DriverProfile>>(STORAGE_KEYS.profile, {}),
  }));

  const [parkingSpot, setParkingSpot] = useState<ParkingSpot | null>(() =>
    readStorage<ParkingSpot | null>(STORAGE_KEYS.parking, null)
  );

  const [customTvChannels, setCustomTvChannels] = useState<TvChannel[]>(() =>
    readStorage<TvChannel[]>(STORAGE_KEYS.customTv, [])
  );
  const [autoSyncedTvChannels, setAutoSyncedTvChannels] = useState<TvChannel[]>(() =>
    readStorage<TvChannel[]>(AUTO_TV_CACHE_KEY, [])
  );
  const [favoriteTvIds, setFavoriteTvIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.favTv, ['trt-1', 'trt-haber', 'atv', 'show-tv'])
  );

  const [directoryStations, setDirectoryStations] = useState<RadioStation[]>(FALLBACK_RADIO_STATIONS);
  const [loadingRadioDir, setLoadingRadioDir] = useState(false);
  const [customRadioStations, setCustomRadioStations] = useState<RadioStation[]>(() =>
    readStorage<RadioStation[]>(STORAGE_KEYS.customRadio, [])
  );
  const [favoriteRadioIds, setFavoriteRadioIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.favRadio, ['radio-trt-fm', 'radio-powerturk'])
  );

  const [customShortcuts, setCustomShortcuts] = useState<AppShortcut[]>(() =>
    readStorage<AppShortcut[]>(STORAGE_KEYS.customApps, [])
  );

  const allTvChannels = (() => {
    const seen = new Set<string>();
    const list: TvChannel[] = [];
    for (const ch of [...customTvChannels, ...DEFAULT_TV_CHANNELS, ...autoSyncedTvChannels]) {
      const key = ch.name.trim().toLocaleLowerCase('tr-TR');
      if (!seen.has(key)) {
        seen.add(key);
        list.push(ch);
      }
    }
    return list;
  })();
  const allRadioStations = [...customRadioStations, ...directoryStations];
  const allShortcuts = [...DEFAULT_APP_SHORTCUTS, ...customShortcuts];

  const [activeTvChannel, setActiveTvChannel] = useState<TvChannel>(allTvChannels[0]);
  const audio = useAudioEngine();
  const telemetry = useGpsTelemetry();
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const assistantHistoryRef = useRef<AssistantTurn[]>([]);

  const updateProfile = useCallback((patch: Partial<DriverProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      writeStorage(STORAGE_KEYS.profile, next);
      return next;
    });
  }, []);

  const saveParkingSpot = useCallback((spot: ParkingSpot) => {
    setParkingSpot(spot);
    writeStorage(STORAGE_KEYS.parking, spot);
  }, []);

  const clearParkingSpot = useCallback(() => {
    setParkingSpot(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.parking);
      setNativeSharedValue(STORAGE_KEYS.parking, '');
    } catch {
      // ignore
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setWelcomeBanner(msg);
    window.setTimeout(() => {
      setWelcomeBanner((curr) => (curr === msg ? null : curr));
    }, 6000);
  }, []);

  const speakGreetingAnnouncement = useCallback(
    (nameOverride?: string) => {
      const msg = buildWelcomeGreeting(nameOverride ?? profile.driverName);
      showToast(msg);
      void speakTurkish(msg);
    },
    [profile.driverName, showToast]
  );

  useEffect(() => {
    if (profile.hasCompletedWelcome && profile.voiceAutoGreet && isAndroidApkBridgeAvailable()) {
      const timer = window.setTimeout(() => {
        void speakTurkish(buildWelcomeGreeting(profile.driverName));
      }, 700);
      return () => window.clearTimeout(timer);
    }
  }, [profile.driverName, profile.hasCompletedWelcome, profile.voiceAutoGreet]);

  // Auto-sync full Turkish TV channel list once per session
  useEffect(() => {
    let cancelled = false;
    const syncTrChannels = async () => {
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 7500);
        const res = await fetch(IPTV_TR_PUBLIC_URL, { signal: controller.signal });
        window.clearTimeout(timer);
        if (!res.ok) return;
        const text = await res.text();
        const parsed = parseM3U(text);
        if (!cancelled && parsed.length > 0) {
          setAutoSyncedTvChannels(parsed);
          writeStorage(AUTO_TV_CACHE_KEY, parsed);
        }
      } catch {
        // offline or unavailable; default expanded lineup stays intact
      }
    };
    void syncTrChannels();
    return () => {
      cancelled = true;
    };
  }, []);

  // Automatic background update check & notification on startup
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const res = await checkLatestEndcarRelease();
      if (cancelled) return;
      setAvailableUpdate(res);
      if (res.hasUpdate) {
        const updateKey = `${res.latestVersion}_${res.latestVersionCode}`;
        const lastNotified = readStorage<string>('endcar_notified_update_v1', '');
        if (lastNotified !== updateKey) {
          writeStorage('endcar_notified_update_v1', updateKey);
          notifyEndcarUpdate(
            `ENDCAR v${res.latestVersion} Güncellemesi`,
            'Yeni ENDCAR güncellemesi yayınlandı. Ayarlar > Güncelleme bölümünden tek dokunuşla yükleyebilirsiniz.'
          );
        }
      }
    }, 3200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const navigateTo = useCallback(
    (tab: EndcarTab) => {
      closeNativeFullWebPage();
      if ((tab === 'tv' || tab === 'youtube' || tab === 'ytmusic') && audio.isPlaying) {
        audio.stop();
      }
      if (tab === 'settings') {
        setSettingsCategory('root');
      }
      setActiveTab(tab);
    },
    [audio]
  );

  const handleOpenSpeedometer = useCallback(() => {
    openSpeedometerOnCarDisplay();
    navigateTo('speedometer');
  }, [navigateTo]);

  const handleToggleWarpVpn = useCallback(
    (enable: boolean) => {
      setSettings((prev) => ({ ...prev, warpVpnEnabled: enable }));
      const handledNatively = setNativeWarpVpnEnabled(enable);
      if (handledNatively) {
        setWarpStatus((prev) => ({
          ...prev,
          connecting: enable,
          connected: enable ? prev.connected : false,
          mode: enable ? 'warp-wireguard' : 'disconnected',
          error: undefined,
        }));
        showToast(
          enable
            ? '1.1.1.1 + WARP VPN bağlantısı başlatılıyor...'
            : '1.1.1.1 + WARP VPN kapatılıyor.'
        );
      } else {
        setWarpStatus({
          connected: enable,
          connecting: false,
          mode: enable ? 'cloudflare-dns' : 'disconnected',
          endpoint: '1.1.1.1 · WARP',
          ip: enable ? '1.1.1.1 (Önizleme)' : '',
        });
        showToast(
          enable
            ? 'WARP VPN tercihi açıldı (tam tünel Android APK içinde aktif olur).'
            : 'WARP VPN kapatıldı.'
        );
      }
    },
    [showToast]
  );

  const handleParkHereQuick = useCallback(() => {
    const saveFallbackOrGps = (lat: number, lng: number, acc?: number) => {
      const nowLabel = new Date().toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      saveParkingSpot({
        lat,
        lng,
        savedAt: nowLabel,
        note: 'Park Ettim ile kaydedildi',
        accuracy: acc,
      });
      const msg = `Park konumunuz saat ${nowLabel} itibarıyla kaydedildi.`;
      showToast(msg);
      speakTurkish(msg);
    };

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => saveFallbackOrGps(pos.coords.latitude, pos.coords.longitude, Math.round(pos.coords.accuracy)),
        () => navigateTo('maps'),
        { enableHighAccuracy: true, timeout: 7000 }
      );
    } else {
      navigateTo('maps');
    }
  }, [navigateTo, saveParkingSpot, showToast]);

  const executeAssistantAction = useCallback(
    (action: string, query?: string): string | null => {
      switch (action) {
        case 'youtube':
          navigateTo('youtube');
          return null;
        case 'ytmusic':
          navigateTo('ytmusic');
          return null;
        case 'tv': {
          if (query) {
            const matched = allTvChannels.find((c) =>
              c.name.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR'))
            );
            if (matched) setActiveTvChannel(matched);
          }
          navigateTo('tv');
          return null;
        }
        case 'radio': {
          const matched = query
            ? allRadioStations.find((r) =>
                r.name.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR'))
              )
            : allRadioStations[0];
          if (matched) audio.playStation(matched);
          navigateTo('radio');
          return null;
        }
        case 'park_here':
          handleParkHereQuick();
          navigateTo('maps');
          return null;
        case 'where_is_car':
          if (parkingSpot) {
            openMapNavigation(settings.preferredMapApp, parkingSpot.lat, parkingSpot.lng, 'walking');
          } else {
            navigateTo('maps');
          }
          return null;
        case 'maps':
          navigateTo('maps');
          return null;
        case 'web':
          if (query && /^https?:\/\//i.test(query)) {
            setWebInitialTarget({ url: query, title: query });
          } else if (query && /\.[a-z]{2,}/i.test(query)) {
            setWebInitialTarget({ url: `https://${query}`, title: query });
          } else if (query) {
            setWebInitialTarget({
              url: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
              title: query,
            });
          }
          navigateTo('web');
          return null;
        case 'mirror':
          navigateTo('mirror');
          return null;
        case 'web_shortcut':
          setWebShortcutModalOpen(true);
          return null;
        case 'speedometer':
          handleOpenSpeedometer();
          return null;
        case 'phone_apps':
          navigateTo('phone-apps');
          return null;
        case 'whatsapp':
          launchPhonePackageOrUrl(
            'com.whatsapp',
            settings.openAppsInEndcar ? 'https://web.whatsapp.com' : 'https://wa.me/',
            settings.openAppsInEndcar,
            'WhatsApp'
          );
          return null;
        case 'apps':
          navigateTo('apps');
          return null;
        case 'settings':
          navigateTo('settings');
          return null;
        case 'cockpit':
          navigateTo('cockpit');
          return null;
        case 'vpn_on':
          handleToggleWarpVpn(true);
          return null;
        case 'vpn_off':
          handleToggleWarpVpn(false);
          return null;
        case 'dark_mode':
          setSettings((p) => ({ ...p, theme: 'dark' }));
          return null;
        case 'light_mode':
          setSettings((p) => ({ ...p, theme: 'light' }));
          return null;
        default:
          return null;
      }
    },
    [
      allRadioStations,
      allTvChannels,
      audio,
      handleOpenSpeedometer,
      handleParkHereQuick,
      handleToggleWarpVpn,
      navigateTo,
      parkingSpot,
      settings.openAppsInEndcar,
      settings.preferredMapApp,
    ]
  );

  // Hybrid Endam Voice Handler: Instant offline commands + Fluent Gemini Conversational AI
  const handleVoiceCommand = useCallback(
    async (cmdRaw: string): Promise<string | null> => {
      const cmd = cmdRaw.toLocaleLowerCase('tr-TR').trim();
      if (!cmd) return null;

      // Fast deterministic local intents for instant response & offline APK use
      if (cmd.includes('park ettim') || cmd.includes('park yeri') || cmd.includes('burayı işaretle')) {
        handleParkHereQuick();
        navigateTo('maps');
        return 'Park yeriniz kaydediliyor, harita ekranını açıyorum.';
      }
      if (cmd.includes('arabam nerede') || cmd.includes('aracım nerede')) {
        if (parkingSpot) {
          openMapNavigation(settings.preferredMapApp, parkingSpot.lat, parkingSpot.lng, 'walking');
          return `Kayıtlı park konumunuzu ${settings.preferredMapApp === 'yandex' ? 'Yandex Haritalar' : 'Google Haritalar'} üzerinde açıyorum.`;
        }
        navigateTo('maps');
        return 'Henüz kayıtlı bir park konumu yok. Park ettiğinizde Park Ettim demeniz yeterli.';
      }
      if (cmd.includes('web kısayol') || cmd.includes('kısayol ekle')) {
        setWebShortcutModalOpen(true);
        return 'Web kısayolu ekleme penceresini açtım.';
      }
      if (cmd.includes('ekran yansıt') || cmd.includes('ekranı yansıt') || cmd.includes('yansıtma')) {
        navigateTo('mirror');
        return 'Ekran yansıtma ekranını açıyorum.';
      }
      if (cmd === 'web' || cmd === 'web aç' || cmd.includes('tarayıcıyı aç') || cmd.includes('internete gir')) {
        navigateTo('web');
        return 'Dahili web tarayıcıyı açıyorum.';
      }
      if (cmd.includes('uygulama ekle') || cmd.includes('araç uygulamaları') || cmd.includes('telefondan uygulama')) {
        navigateTo('phone-apps');
        return 'Telefon uygulamalarını seçebileceğiniz ekranı açıyorum.';
      }
      if (cmd.includes('hız göstergesi') || cmd.includes('hızımı göster') || cmd.includes('hız ekranı')) {
        handleOpenSpeedometer();
        return 'Tam ekran hız göstergesi ve haritayı açıyorum.';
      }
      if (cmd === 'youtube' || cmd === 'youtube aç') {
        navigateTo('youtube');
        return 'YouTube’u açıyorum.';
      }
      if (cmd === 'yt müzik' || cmd === 'youtube müzik' || cmd === 'youtube müzik aç') {
        navigateTo('ytmusic');
        return 'YouTube Müzik’i açıyorum.';
      }
      if (cmd === 'radyo kapat' || cmd === 'radyoyu durdur' || cmd === 'müziği durdur') {
        audio.stop();
        return 'Radyoyu durdurdum.';
      }
      const matchedTv = allTvChannels.find((c) => cmd.includes(c.name.toLocaleLowerCase('tr-TR')));
      if (matchedTv) {
        if (audio.isPlaying) audio.stop();
        setActiveTvChannel(matchedTv);
        navigateTo('tv');
        return `${matchedTv.name} canlı yayınını açıyorum.`;
      }
      const matchedRadio = allRadioStations.find((r) =>
        cmd.includes(r.name.toLocaleLowerCase('tr-TR'))
      );
      if (matchedRadio) {
        audio.playStation(matchedRadio);
        navigateTo('radio');
        return `${matchedRadio.name} radyosunu başlatıyorum.`;
      }
      if (cmd.includes('vpn aç') || cmd.includes('warp aç') || cmd.includes('vpn bağlan')) {
        handleToggleWarpVpn(true);
        return '1.1.1.1 WARP VPN bağlantısını açıyorum.';
      }
      if (cmd.includes('vpn kapat') || cmd.includes('warp kapat') || cmd.includes('vpn kes')) {
        handleToggleWarpVpn(false);
        return '1.1.1.1 WARP VPN bağlantısını kapatıyorum.';
      }
      if (cmd === 'kokpit' || cmd === 'ana ekran' || cmd === 'ana ekrana dön') {
        navigateTo('cockpit');
        return 'Ana kokpit ekranına dönüyorum.';
      }

      // Fluent Conversational Gemini Assistant via server.ts /api/assistant (works on Web & online APK)
      try {
        const res = await fetch(resolveApiUrl('/api/assistant'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: cmdRaw,
            driverName: profile.driverName,
            hasParkingSpot: Boolean(parkingSpot),
            preferredMapApp: settings.preferredMapApp,
            history: assistantHistoryRef.current.slice(-6),
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            reply?: string;
            action?: string;
            query?: string;
          };
          if (data.action && data.action !== 'none') {
            executeAssistantAction(data.action, data.query);
          }
          if (data.reply) {
            return data.reply;
          }
        }
      } catch {
        // Offline / APK fallback continues below
      }

      // Clean offline Turkish fallback
      if (cmd.includes('youtube müzik') || cmd.includes('müzik')) {
        navigateTo('ytmusic');
        return 'YouTube Müzik açılıyor.';
      }
      if (cmd.includes('youtube')) {
        navigateTo('youtube');
        return 'YouTube açılıyor.';
      }
      if (cmd.includes('canlı tv') || cmd.includes('televizyon') || cmd.includes('tv')) {
        navigateTo('tv');
        return 'Canlı TV kanallarını açıyorum.';
      }
      if (cmd.includes('radyo')) {
        if (allRadioStations[0] && !audio.isPlaying) audio.playStation(allRadioStations[0]);
        navigateTo('radio');
        return 'Radyoyu açıyorum.';
      }
      if (cmd.includes('harita') || cmd.includes('navigasyon')) {
        navigateTo('maps');
        return 'Haritayı açıyorum.';
      }
      if (cmd.includes('whatsapp')) {
        launchPhonePackageOrUrl(
          'com.whatsapp',
          settings.openAppsInEndcar ? 'https://web.whatsapp.com' : 'https://wa.me/',
          settings.openAppsInEndcar,
          'WhatsApp'
        );
        return 'WhatsApp’ı açıyorum.';
      }
      if (cmd.includes('ayar')) {
        navigateTo('settings');
        return 'Ayarları açıyorum.';
      }
      if (cmd.includes('merhaba') || cmd.includes('selam') || cmd.includes('nasılsın')) {
        return buildWelcomeGreeting(profile.driverName);
      }

      return 'Sizi dinliyorum. YouTube, Web, Ekran Yansıtma, Harita, Park Ettim veya Canlı TV açmamı isteyebilirsiniz.';
    },
    [
      allRadioStations,
      allTvChannels,
      audio,
      executeAssistantAction,
      handleOpenSpeedometer,
      handleParkHereQuick,
      handleToggleWarpVpn,
      navigateTo,
      parkingSpot,
      profile.driverName,
      settings.openAppsInEndcar,
      settings.preferredMapApp,
    ]
  );

  const voice = useVoiceAssistant({
    alwaysOn: profile.hasCompletedWelcome && profile.voiceAlwaysOn,
    driverName: profile.driverName,
    onCommand: handleVoiceCommand,
  });

  useEffect(() => {
    assistantHistoryRef.current = voice.history;
  }, [voice.history]);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
      document.body.style.backgroundColor = '#090C12';
    } else {
      root.classList.remove('dark');
      document.body.style.backgroundColor = '#F4F6F9';
    }
    root.style.fontSize = `${Math.round(settings.uiScale * 16)}px`;
    writeStorage(STORAGE_KEYS.settings, settings);
    setNativeWebFitMode(settings.webFitMode);
  }, [settings]);

  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;

    const acquire = async () => {
      if (!settings.keepScreenAwake) {
        setWakeLockActive(false);
        return;
      }
      const nav = navigator as unknown as {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      };
      if (!nav.wakeLock) return;
      try {
        sentinel = await nav.wakeLock.request('screen');
        if (!cancelled) setWakeLockActive(true);
      } catch {
        if (!cancelled) setWakeLockActive(false);
      }
    };

    acquire();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && settings.keepScreenAwake) {
        acquire();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      sentinel?.release().catch(() => {});
    };
  }, [settings.keepScreenAwake]);

  const fetchTurkishRadios = useCallback(async () => {
    setLoadingRadioDir(true);
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 7000);
      const res = await fetch(
        'https://de1.api.radio-browser.info/json/stations/bycountrycodeexact/TR?limit=36&order=clickcount&reverse=true&hidebroken=true',
        { signal: controller.signal }
      );
      window.clearTimeout(timeout);
      if (!res.ok) throw new Error('Radio directory error');

      const data = (await res.json()) as Array<{
        stationuuid: string;
        name: string;
        tags: string;
        url_resolved: string;
        bitrate: number;
      }>;

      const parsed: RadioStation[] = [];
      const seenUrls = new Set<string>();
      for (const item of data) {
        const streamUrl = (item.url_resolved || '').trim();
        if (!streamUrl.startsWith('https://') || seenUrls.has(streamUrl)) continue;
        seenUrls.add(streamUrl);
        const cleanName = (item.name || '').trim().replace(/\s+/g, ' ');
        if (!cleanName) continue;
        const primaryGenre =
          (item.tags || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)[0] || 'Online Radyo';

        parsed.push({
          id: `rb-${item.stationuuid}`,
          name: cleanName.slice(0, 44),
          genre: primaryGenre.charAt(0).toUpperCase() + primaryGenre.slice(1),
          streamUrl,
          country: 'TR',
          bitrate: item.bitrate || undefined,
        });
      }

      if (parsed.length > 0) {
        const merged = [...FALLBACK_RADIO_STATIONS];
        const existingNames = new Set(merged.map((s) => s.name.toLowerCase()));
        for (const st of parsed) {
          if (!existingNames.has(st.name.toLowerCase())) {
            merged.push(st);
            existingNames.add(st.name.toLowerCase());
          }
        }
        setDirectoryStations(merged);
      }
    } catch {
      // Fallback intact
    } finally {
      setLoadingRadioDir(false);
    }
  }, []);

  useEffect(() => {
    fetchTurkishRadios();
  }, [fetchTurkishRadios]);

  const updateSettings = (patch: Partial<EndcarSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const toggleIdInList = (
    id: string,
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    storageKey: string
  ) => {
    const next = list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
    setter(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleAddTvChannels = (incoming: TvChannel[]) => {
    setCustomTvChannels((prev) => {
      const existingUrls = new Set(prev.map((c) => c.streamUrl));
      const unique = incoming.filter((c) => !existingUrls.has(c.streamUrl));
      const next = [...unique, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.customTv, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleRemoveCustomTv = (id: string) => {
    setCustomTvChannels((prev) => {
      const next = prev.filter((c) => c.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.customTv, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    if (activeTvChannel.id === id) {
      setActiveTvChannel(DEFAULT_TV_CHANNELS[0]);
    }
  };

  const handleAddRadioStation = (station: RadioStation) => {
    setCustomRadioStations((prev) => {
      const next = [station, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.customRadio, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleRemoveRadioStation = (id: string) => {
    setCustomRadioStations((prev) => {
      const next = prev.filter((s) => s.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.customRadio, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleAddShortcut = (shortcut: AppShortcut) => {
    setCustomShortcuts((prev) => {
      const next = [shortcut, ...prev];
      writeStorage(STORAGE_KEYS.customApps, next);
      return next;
    });
  };

  const handleRemoveShortcut = (id: string) => {
    setCustomShortcuts((prev) => {
      const next = prev.filter((a) => a.id !== id);
      writeStorage(STORAGE_KEYS.customApps, next);
      return next;
    });
  };

  const handleResetAll = () => {
    setSettings(DEFAULT_SETTINGS);
    audio.applyPreset([4, 2, -1, 3, 4]);
    try {
      localStorage.removeItem(STORAGE_KEYS.settings);
    } catch {
      // ignore
    }
  };

  const handleBackAction = () => {
    if (activeTab === 'settings' && settingsCategory !== 'root') {
      setSettingsCategory('root');
      return;
    }
    navigateTo('cockpit');
  };

  const oemRailItems: Array<{ id: EndcarTab; label: string; icon: typeof Home }> = [
    { id: 'cockpit', label: 'Kokpit', icon: Home },
    { id: 'speedometer', label: 'Hız', icon: Gauge },
    { id: 'web', label: 'Web', icon: Globe },
    { id: 'mirror', label: 'Yansıt', icon: Cast },
    { id: 'phone-apps', label: 'Telefon', icon: Smartphone },
    { id: 'youtube', label: 'YouTube', icon: Youtube },
    { id: 'ytmusic', label: 'YT Müzik', icon: Music2 },
    { id: 'tv', label: 'Canlı TV', icon: Tv },
    { id: 'radio', label: 'Radyo', icon: RadioIcon },
    { id: 'maps', label: 'Harita', icon: MapPin },
    { id: 'apps', label: 'Araçlar', icon: Grid2x2 },
    { id: 'settings', label: 'Ayarlar', icon: Settings },
  ];

  const isCockpit = activeTab === 'cockpit';
  const isSpeedometer = activeTab === 'speedometer';

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F4F6F9] text-slate-900 transition-colors dark:bg-[#090C12] dark:text-slate-100">
      {/* First-Launch Welcome Overlay */}
      {!profile.hasCompletedWelcome && (
        <WelcomeOverlay
          initialName={profile.driverName}
          initialVoiceAlwaysOn={profile.voiceAlwaysOn}
          onComplete={(name, alwaysOn) => {
            updateProfile({
              driverName: name,
              hasCompletedWelcome: true,
              voiceAlwaysOn: alwaysOn,
            });
            speakGreetingAnnouncement(name);
          }}
        />
      )}

      {/* Night Driving Dimmer */}
      {settings.dimmerOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 bg-black transition-opacity duration-200"
          style={{ opacity: settings.dimmerOpacity }}
        />
      )}

      {/* Layout Wrapper with Left OEM Rail on Large Car Displays */}
      <div className="mx-auto flex w-full max-w-[1440px]">
        <aside
          aria-label="Araç menü çubuğu"
          className={
            isSpeedometer
              ? 'hidden'
              : 'hidden w-[76px] shrink-0 flex-col items-center gap-1.5 border-r border-slate-200 bg-white/70 py-3 dark:border-white/8 dark:bg-[#0B0F17] lg:flex'
          }
        >
          {oemRailItems.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => (id === 'speedometer' ? handleOpenSpeedometer() : navigateTo(id))}
                className={`flex h-13 w-14 flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/8 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Main View Area */}
        <main
          className={`min-w-0 flex-1 overflow-x-hidden ${
            isSpeedometer
              ? 'p-2 sm:p-3'
              : 'px-3 pt-3 pb-24 sm:px-5 sm:pt-4'
          }`}
        >
          {/* Persistent Sub-page Top Return Bar */}
          {!isCockpit && !isSpeedometer && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 dark:border-white/10 dark:bg-[#11151E]">
              <button
                type="button"
                onClick={handleBackAction}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-800 hover:bg-slate-200 dark:bg-white/8 dark:text-white dark:hover:bg-white/15"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Geri</span>
              </button>

              <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {TAB_LABELS[activeTab]}
              </span>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAssistantModalOpen(true)}
                  aria-label="Endam Asistan"
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                    voice.isListening
                      ? 'border-amber-400 bg-amber-500 text-white'
                      : 'border-amber-500/35 bg-amber-500/10 text-amber-500'
                  }`}
                >
                  <Mic className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('cockpit')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-bold text-white hover:bg-blue-700"
                >
                  <Home className="h-4 w-4" />
                  <span>Kokpit</span>
                </button>
              </div>
            </div>
          )}

          {/* Update Available Notification Banner */}
          {availableUpdate?.hasUpdate && !updateBannerDismissed && !(activeTab === 'settings' && settingsCategory === 'update') && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/12 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 sm:text-sm">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('settings');
                  setSettingsCategory('update');
                }}
                className="min-w-0 flex-1 text-left font-semibold hover:underline"
              >
                Yeni ENDCAR güncellemesi hazır (v{availableUpdate.latestVersion}) — Uygulama içinden güncellemek için dokunun
              </button>
              <button
                type="button"
                onClick={() => setUpdateBannerDismissed(true)}
                aria-label="Güncelleme bildirimini gizle"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg hover:bg-emerald-500/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Toast Notification Banner */}
          {welcomeBanner && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-blue-500/30 bg-blue-600/12 px-3.5 py-2.5 text-xs font-medium text-blue-600 dark:text-blue-300 sm:text-sm">
              <span className="min-w-0 flex-1">{welcomeBanner}</span>
              <button
                type="button"
                onClick={() => setWelcomeBanner(null)}
                aria-label="Bildirimi kapat"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg hover:bg-blue-500/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Compact Background Radio Strip when browsing other tabs */}
          {audio.currentStation && activeTab !== 'radio' && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-blue-500/25 bg-blue-500/10 px-3.5 py-2">
              <button
                type="button"
                onClick={() => navigateTo('radio')}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <RadioIcon className="h-4 w-4 shrink-0 text-blue-500" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-white sm:text-sm">
                    {audio.currentStation.name}
                  </p>
                  <p className="truncate text-[11px] text-slate-600 dark:text-slate-300">
                    {audio.isPlaying ? 'Çalıyor' : 'Duraklatıldı'} · Radyoya geç
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={audio.togglePlay}
                aria-label={audio.isPlaying ? 'Radyoyu duraklat' : 'Radyoyu çal'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white"
              >
                {audio.isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current" />
                )}
              </button>
            </div>
          )}

          {activeTab === 'cockpit' && (
            <CockpitHomeView
              driverName={profile.driverName}
              voiceAlwaysOn={profile.voiceAlwaysOn}
              isListening={voice.isListening}
              parkingSpot={parkingSpot}
              preferredMapApp={settings.preferredMapApp}
              currentStation={audio.currentStation}
              isRadioPlaying={audio.isPlaying}
              customShortcuts={customShortcuts}
              speedKmh={telemetry.speedKmh}
              gpsActive={telemetry.gpsActive}
              gpsStatusText={telemetry.gpsStatusText}
              openAppsInEndcar={settings.openAppsInEndcar}
              warpActive={settings.warpVpnEnabled || warpStatus.connected}
              onNavigate={navigateTo}
              onOpenAssistant={() => setAssistantModalOpen(true)}
              onOpenPhoneAppPicker={() => navigateTo('phone-apps')}
              onOpenWebShortcutModal={() => setWebShortcutModalOpen(true)}
              onOpenSpeedometer={handleOpenSpeedometer}
              onOpenVpnSettings={() => {
                setActiveTab('settings');
                setSettingsCategory('vpn');
              }}
              onParkHereQuick={handleParkHereQuick}
              onSpeakWelcome={() => speakGreetingAnnouncement()}
            />
          )}

          {activeTab === 'speedometer' && (
            <SpeedometerMapView
              theme={settings.theme}
              telemetry={telemetry}
              preferredMapApp={settings.preferredMapApp}
              parkingSpot={parkingSpot}
              onParkHereQuick={handleParkHereQuick}
              onReturnCockpit={() => navigateTo('cockpit')}
            />
          )}

          {activeTab === 'phone-apps' && (
            <PhoneAppsPickerView
              shortcuts={allShortcuts}
              onAddShortcut={handleAddShortcut}
              onRemoveShortcut={handleRemoveShortcut}
            />
          )}

          {activeTab === 'web' && (
            <WebBrowserView
              initialUrl={webInitialTarget.url}
              initialTitle={webInitialTarget.title}
              webFitMode={settings.webFitMode}
              onToggleWebFitMode={() => updateSettings({ webFitMode: !settings.webFitMode })}
              onAddWebShortcut={(sc) => {
                handleAddShortcut(sc);
                showToast(`"${sc.name}" kokpit kısayollarına eklendi.`);
              }}
            />
          )}

          {activeTab === 'mirror' && <ScreenMirrorView />}

          {activeTab === 'youtube' && (
            <YouTubeView
              mode="video"
              adBlockEnabled={settings.youtubeAdBlock}
              autoFullscreen={settings.autoFullscreenVideo}
              onToggleAdBlock={() => updateSettings({ youtubeAdBlock: !settings.youtubeAdBlock })}
              onReturnCockpit={() => navigateTo('cockpit')}
            />
          )}

          {activeTab === 'ytmusic' && (
            <YouTubeView
              mode="music"
              adBlockEnabled={settings.youtubeAdBlock}
              autoFullscreen={false}
              onToggleAdBlock={() => updateSettings({ youtubeAdBlock: !settings.youtubeAdBlock })}
              onReturnCockpit={() => navigateTo('cockpit')}
            />
          )}

          {activeTab === 'tv' && (
            <LiveTvView
              channels={allTvChannels}
              activeChannel={activeTvChannel}
              favoriteIds={favoriteTvIds}
              screenMode={settings.screenMode}
              autoFullscreen={settings.autoFullscreenVideo}
              onSelectChannel={(ch) => {
                if (audio.isPlaying) audio.stop();
                setActiveTvChannel(ch);
              }}
              onToggleFavorite={(id) =>
                toggleIdInList(id, favoriteTvIds, setFavoriteTvIds, STORAGE_KEYS.favTv)
              }
              onAddChannels={handleAddTvChannels}
              onRemoveCustomChannel={handleRemoveCustomTv}
              onToggleScreenMode={() =>
                updateSettings({
                  screenMode: settings.screenMode === 'split' ? 'full' : 'split',
                })
              }
            />
          )}

          {activeTab === 'radio' && (
            <RadioView
              stations={allRadioStations}
              loadingDirectory={loadingRadioDir}
              favoriteIds={favoriteRadioIds}
              currentStation={audio.currentStation}
              isPlaying={audio.isPlaying}
              isBuffering={audio.isBuffering}
              error={audio.error}
              volume={audio.volume}
              gains={audio.gains}
              eqActiveOnStream={audio.eqActiveOnStream}
              onPlayStation={audio.playStation}
              onTogglePlay={audio.togglePlay}
              onStop={audio.stop}
              onVolumeChange={audio.setVolume}
              onBandGainChange={audio.setBandGain}
              onApplyPreset={audio.applyPreset}
              onToggleFavorite={(id) =>
                toggleIdInList(id, favoriteRadioIds, setFavoriteRadioIds, STORAGE_KEYS.favRadio)
              }
              onAddCustomStation={handleAddRadioStation}
              onRemoveCustomStation={handleRemoveRadioStation}
              onRefreshDirectory={fetchTurkishRadios}
            />
          )}

          {activeTab === 'maps' && (
            <MapParkingView
              theme={settings.theme}
              parkingSpot={parkingSpot}
              preferredMapApp={settings.preferredMapApp}
              onChangeMapProvider={(provider) => updateSettings({ preferredMapApp: provider })}
              onSaveParkingSpot={saveParkingSpot}
              onClearParkingSpot={clearParkingSpot}
            />
          )}

          {activeTab === 'apps' && (
            <AppsLauncherView
              shortcuts={allShortcuts}
              openAppsInEndcar={settings.openAppsInEndcar}
              onRemoveShortcut={handleRemoveShortcut}
              onOpenPhoneAppPicker={() => navigateTo('phone-apps')}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              profile={profile}
              gains={audio.gains}
              wakeLockActive={wakeLockActive}
              warpStatus={warpStatus}
              customShortcuts={customShortcuts}
              activeCategory={settingsCategory}
              availableUpdate={availableUpdate}
              onChangeCategory={setSettingsCategory}
              onUpdateSettings={updateSettings}
              onToggleWarpVpn={handleToggleWarpVpn}
              onUpdateProfile={updateProfile}
              onSpeakWelcome={() => speakGreetingAnnouncement()}
              onBandGainChange={audio.setBandGain}
              onApplyPreset={audio.applyPreset}
              onOpenPhoneAppPicker={() => navigateTo('phone-apps')}
              onRemoveShortcut={handleRemoveShortcut}
              onResetAll={handleResetAll}
            />
          )}
        </main>
      </div>

      {/* Persistent Bottom [Sayfa Adı] [🏠 Kokpit] Bar on Every Sub-view (except full-screen speedometer) */}
      {!isCockpit && !isSpeedometer && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200/80 bg-white/95 px-3 py-2.5 backdrop-blur-md dark:border-white/10 dark:bg-[#0B0F17]/95 lg:pl-[92px]">
          <div className="mx-auto flex max-w-[1440px] items-center gap-2.5">
            <button
              type="button"
              onClick={handleBackAction}
              className="flex min-h-[46px] min-w-0 flex-1 items-center justify-between gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 text-left text-sm font-bold text-slate-900 transition-colors hover:border-blue-500/40 dark:border-white/12 dark:bg-[#141822] dark:text-white"
            >
              <span className="flex min-w-0 items-center gap-2">
                <ArrowLeft className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="truncate">
                  {activeTab === 'settings' && settingsCategory !== 'root'
                    ? 'Ayarlar listesine dön'
                    : TAB_LABELS[activeTab]}
                </span>
              </span>
              <span className="shrink-0 text-[11px] font-medium text-slate-400">Geri</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('cockpit')}
              aria-label="Ana Kokpite Dön"
              title="Kokpit"
              className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-800 transition-colors hover:border-blue-500 hover:text-blue-500 dark:border-white/12 dark:bg-[#141822] dark:text-white"
            >
              <Home className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* Endam Conversational Voice Assistant Modal */}
      <EndamAssistantModal
        isOpen={assistantModalOpen}
        driverName={profile.driverName}
        alwaysOn={profile.voiceAlwaysOn}
        isListening={voice.isListening}
        isThinking={voice.isThinking}
        lastHeard={voice.lastHeard}
        lastReply={voice.lastReply}
        voiceError={voice.voiceError}
        history={voice.history}
        onClose={() => setAssistantModalOpen(false)}
        onToggleAlwaysOn={(next) => updateProfile({ voiceAlwaysOn: next })}
        onToggleListeningOnce={() => {
          if (voice.isListening) {
            voice.stopListening();
          } else {
            voice.startListening();
          }
        }}
        onRequestMicAndListen={() => {
          void voice.requestMicAndListen();
        }}
        onSendCommand={(cmd) => voice.submitManualCommand(cmd)}
        onSpeakWelcome={() => speakGreetingAnnouncement()}
      />

      {/* Web Kısayolu Ekle Modal */}
      <WebShortcutModal
        isOpen={webShortcutModalOpen}
        onClose={() => setWebShortcutModalOpen(false)}
        onAddShortcut={(sc) => {
          handleAddShortcut(sc);
          showToast(`"${sc.name}" kokpite ve Android Auto'ya eklendi.`);
        }}
      />

      <OfflineIndicator />
    </div>
  );
}
