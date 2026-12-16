import { useCallback, useEffect, useState } from 'react';
import {
  Grid2x2,
  Home,
  MapPin,
  Menu,
  Mic,
  Music2,
  Pause,
  Play,
  Radio as RadioIcon,
  Settings,
  Tv,
  X,
  Youtube,
} from 'lucide-react';
import {
  DEFAULT_APP_SHORTCUTS,
  DEFAULT_DRIVER_PROFILE,
  DEFAULT_SETTINGS,
  DEFAULT_TV_CHANNELS,
  DEFAULT_YOUTUBE_ITEMS,
  DEFAULT_YTMUSIC_ITEMS,
  FALLBACK_RADIO_STATIONS,
} from './data/defaults';
import { useAudioEngine } from './hooks/useAudioEngine';
import { useVoiceAssistant } from './hooks/useVoiceAssistant';
import { AppsLauncherView } from './components/AppsLauncherView';
import { CockpitHomeView } from './components/CockpitHomeView';
import { EndamAssistantModal } from './components/EndamAssistantModal';
import { LiveTvView } from './components/LiveTvView';
import { MapParkingView } from './components/MapParkingView';
import { ENDCAR_LOGO_SRC, OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { RadioView } from './components/RadioView';
import { SettingsView } from './components/SettingsView';
import { WelcomeOverlay } from './components/WelcomeOverlay';
import { YouTubeView } from './components/YouTubeView';
import type {
  AppShortcut,
  DriverProfile,
  EndcarSettings,
  EndcarTab,
  ParkingSpot,
  RadioStation,
  TvChannel,
  YouTubeItem,
} from './types/endcar';
import { isAndroidApkBridgeAvailable, launchPhonePackageOrUrl, speakTurkish } from './utils/nativeBridge';
import { buildWelcomeGreeting } from './utils/turkish';

const STORAGE_KEYS = {
  settings: 'endcar_settings_v3',
  profile: 'endcar_driver_profile_v1',
  parking: 'endcar_parking_spot_v1',
  customTv: 'endcar_custom_tv_v1',
  favTv: 'endcar_fav_tv_v1',
  customYt: 'endcar_custom_yt_v1',
  favYt: 'endcar_fav_yt_v1',
  customRadio: 'endcar_custom_radio_v1',
  favRadio: 'endcar_fav_radio_v1',
  customApps: 'endcar_custom_apps_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function parseHashTab(): EndcarTab {
  const h = window.location.hash.replace('#', '');
  if (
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

export default function App() {
  const [activeTab, setActiveTab] = useState<EndcarTab>(parseHashTab);
  const [assistantModalOpen, setAssistantModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [welcomeBanner, setWelcomeBanner] = useState<string | null>(null);

  useEffect(() => {
    const onHashChange = () => setActiveTab(parseHashTab());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Persisted Settings & Driver Profile
  const [settings, setSettings] = useState<EndcarSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...readStorage<Partial<EndcarSettings>>(STORAGE_KEYS.settings, {}),
  }));

  const [profile, setProfile] = useState<DriverProfile>(() => ({
    ...DEFAULT_DRIVER_PROFILE,
    ...readStorage<Partial<DriverProfile>>(STORAGE_KEYS.profile, {}),
  }));

  const [parkingSpot, setParkingSpot] = useState<ParkingSpot | null>(() =>
    readStorage<ParkingSpot | null>(STORAGE_KEYS.parking, null)
  );

  // Persisted Media & Favorites
  const [customTvChannels, setCustomTvChannels] = useState<TvChannel[]>(() =>
    readStorage<TvChannel[]>(STORAGE_KEYS.customTv, [])
  );
  const [favoriteTvIds, setFavoriteTvIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.favTv, ['trt-1', 'trt-haber'])
  );

  const [customYtItems, setCustomYtItems] = useState<YouTubeItem[]>(() =>
    readStorage<YouTubeItem[]>(STORAGE_KEYS.customYt, [])
  );
  const [favoriteYtIds, setFavoriteYtIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.favYt, [])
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

  const allTvChannels = [...customTvChannels, ...DEFAULT_TV_CHANNELS];
  const allYtItems = [...customYtItems, ...DEFAULT_YOUTUBE_ITEMS];
  const allYtMusicItems = [...customYtItems.filter((i) => i.category === 'Müzik'), ...DEFAULT_YTMUSIC_ITEMS];
  const allRadioStations = [...customRadioStations, ...directoryStations];
  const allShortcuts = [...DEFAULT_APP_SHORTCUTS, ...customShortcuts];

  const [activeTvChannel, setActiveTvChannel] = useState<TvChannel>(allTvChannels[0]);
  const [activeYoutubeItem, setActiveYoutubeItem] = useState<YouTubeItem>(allYtItems[0]);
  const [activeYtMusicItem, setActiveYtMusicItem] = useState<YouTubeItem>(allYtMusicItems[0]);

  const audio = useAudioEngine();
  const [wakeLockActive, setWakeLockActive] = useState(false);

  const updateProfile = useCallback((patch: Partial<DriverProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const saveParkingSpot = useCallback((spot: ParkingSpot) => {
    setParkingSpot(spot);
    try {
      localStorage.setItem(STORAGE_KEYS.parking, JSON.stringify(spot));
    } catch {
      // ignore
    }
  }, []);

  const clearParkingSpot = useCallback(() => {
    setParkingSpot(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.parking);
    } catch {
      // ignore
    }
  }, []);

  const speakGreetingAnnouncement = useCallback(
    (nameOverride?: string) => {
      const msg = buildWelcomeGreeting(nameOverride ?? profile.driverName);
      setWelcomeBanner(msg);
      speakTurkish(msg);
      window.setTimeout(() => {
        setWelcomeBanner((curr) => (curr === msg ? null : curr));
      }, 6500);
    },
    [profile.driverName]
  );

  // Auto-greet returning driver when APK native TTS is available
  useEffect(() => {
    if (profile.hasCompletedWelcome && profile.voiceAutoGreet && isAndroidApkBridgeAvailable()) {
      const timer = window.setTimeout(() => {
        speakTurkish(buildWelcomeGreeting(profile.driverName));
      }, 700);
      return () => window.clearTimeout(timer);
    }
  }, [profile.driverName, profile.hasCompletedWelcome, profile.voiceAutoGreet]);

  const navigateTo = useCallback(
    (tab: EndcarTab) => {
      if ((tab === 'tv' || tab === 'youtube' || tab === 'ytmusic') && audio.isPlaying) {
        audio.stop();
      }
      setActiveTab(tab);
      setMobileMenuOpen(false);
    },
    [audio]
  );

  // Voice Command Handler for Endam
  const handleVoiceCommand = useCallback(
    (cmdRaw: string): string | null => {
      const cmd = cmdRaw.toLocaleLowerCase('tr-TR').trim();
      if (!cmd) return null;

      if (cmd.includes('youtube müzik') || cmd.includes('youtube music') || cmd.includes('müzik aç')) {
        navigateTo('ytmusic');
        return 'YouTube Müzik açılıyor.';
      }
      if (cmd.includes('youtube')) {
        navigateTo('youtube');
        return 'Reklamsız YouTube açılıyor.';
      }
      if (cmd.includes('canlı tv') || cmd.includes('televizyon') || cmd === 'tv aç') {
        navigateTo('tv');
        return 'Canlı TV açılıyor.';
      }
      const matchedTv = allTvChannels.find((c) =>
        cmd.includes(c.name.toLocaleLowerCase('tr-TR'))
      );
      if (matchedTv) {
        if (audio.isPlaying) audio.stop();
        setActiveTvChannel(matchedTv);
        navigateTo('tv');
        return `${matchedTv.name} canlı yayını açılıyor.`;
      }
      if (cmd.includes('radyo kapat') || cmd.includes('radyoyu durdur') || cmd.includes('müziği durdur')) {
        audio.stop();
        return 'Radyo durduruldu.';
      }
      const matchedRadio = allRadioStations.find((r) =>
        cmd.includes(r.name.toLocaleLowerCase('tr-TR'))
      );
      if (matchedRadio) {
        audio.playStation(matchedRadio);
        navigateTo('radio');
        return `${matchedRadio.name} çalınıyor.`;
      }
      if (cmd.includes('radyo')) {
        if (allRadioStations[0] && !audio.isPlaying) {
          audio.playStation(allRadioStations[0]);
        }
        navigateTo('radio');
        return 'Online radyo açılıyor.';
      }
      if (cmd.includes('park yeri') || cmd.includes('park et') || cmd.includes('burayı işaretle')) {
        navigateTo('maps');
        if ('geolocation' in navigator) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const nowLabel = new Date().toLocaleTimeString('tr-TR', {
                hour: '2-digit',
                minute: '2-digit',
              });
              saveParkingSpot({
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
                savedAt: nowLabel,
                note: 'Endam sesli komutuyla işaretlendi',
                accuracy: Math.round(pos.coords.accuracy),
              });
            },
            () => {}
          );
        }
        return 'Harita açıldı, park yeriniz işaretleniyor.';
      }
      if (cmd.includes('aracım nerede') || cmd.includes('harita') || cmd.includes('navigasyon')) {
        navigateTo('maps');
        return 'Harita ve park konumu açılıyor.';
      }
      if (cmd.includes('whatsapp')) {
        launchPhonePackageOrUrl('com.whatsapp', 'https://wa.me/');
        return 'WhatsApp açılıyor.';
      }
      if (cmd.includes('instagram')) {
        launchPhonePackageOrUrl('com.instagram.android', 'https://www.instagram.com');
        return 'Instagram açılıyor.';
      }
      if (cmd.includes('uygulama') || cmd.includes('sosyal')) {
        navigateTo('apps');
        return 'Uygulamalar ekranı açılıyor.';
      }
      if (cmd.includes('ayarlar') || cmd.includes('ekolayzer')) {
        navigateTo('settings');
        return 'Ayarlar ve ekolayzer açılıyor.';
      }
      if (cmd.includes('kokpit') || cmd.includes('ana ekran')) {
        navigateTo('cockpit');
        return 'Ana kokpit ekranına dönülüyor.';
      }
      if (cmd.includes('gece modu') || cmd.includes('karanlık')) {
        setSettings((p) => ({ ...p, theme: 'dark' }));
        return 'Gece modu etkinleştirildi.';
      }
      if (cmd.includes('gündüz modu') || cmd.includes('aydınlık')) {
        setSettings((p) => ({ ...p, theme: 'light' }));
        return 'Gündüz modu etkinleştirildi.';
      }
      if (cmd.includes('merhaba') || cmd.includes('selam') || cmd.includes('nasılsın')) {
        return buildWelcomeGreeting(profile.driverName);
      }

      return `"${cmdRaw}" komutu alındı. YouTube, Canlı TV, Radyo, Harita veya Park Yeri diyebilirsiniz.`;
    },
    [allRadioStations, allTvChannels, audio, navigateTo, profile.driverName, saveParkingSpot]
  );

  const voice = useVoiceAssistant({
    alwaysOn: profile.hasCompletedWelcome && profile.voiceAlwaysOn,
    driverName: profile.driverName,
    onCommand: handleVoiceCommand,
  });

  // Sync theme (.dark) and UI font scaling on <html>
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
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  // Screen Wake Lock API so car screen stays awake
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

  // Fetch live Turkish online radio stations from Radio Browser API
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
      // Keep curated verified fallback stations seamlessly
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

  const handleAddYtItem = (item: YouTubeItem) => {
    setCustomYtItems((prev) => {
      const next = [item, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.customYt, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleRemoveYtItem = (id: string) => {
    setCustomYtItems((prev) => {
      const next = prev.filter((i) => i.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.customYt, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    if (activeYoutubeItem.id === id) {
      setActiveYoutubeItem(DEFAULT_YOUTUBE_ITEMS[0]);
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
      try {
        localStorage.setItem(STORAGE_KEYS.customApps, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleRemoveShortcut = (id: string) => {
    setCustomShortcuts((prev) => {
      const next = prev.filter((a) => a.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.customApps, JSON.stringify(next));
      } catch {
        // ignore
      }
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

  const handleSelectTvAndGo = (channel: TvChannel) => {
    if (audio.isPlaying) audio.stop();
    setActiveTvChannel(channel);
    setActiveTab('tv');
  };

  const handleSelectYoutubeAndGo = (item: YouTubeItem) => {
    if (audio.isPlaying) audio.stop();
    setActiveYoutubeItem(item);
    setActiveTab('youtube');
  };

  const desktopNavLinks: Array<{ id: EndcarTab; label: string }> = [
    { id: 'youtube', label: 'YouTube' },
    { id: 'tv', label: 'Canlı TV' },
    { id: 'radio', label: 'Radyo' },
    { id: 'maps', label: 'Harita' },
    { id: 'apps', label: 'Uygulamalar' },
  ];

  const oemRailItems: Array<{ id: EndcarTab; label: string; icon: typeof Home }> = [
    { id: 'cockpit', label: 'Kokpit', icon: Home },
    { id: 'youtube', label: 'YouTube', icon: Youtube },
    { id: 'ytmusic', label: 'YT Müzik', icon: Music2 },
    { id: 'tv', label: 'Canlı TV', icon: Tv },
    { id: 'radio', label: 'Radyo', icon: RadioIcon },
    { id: 'maps', label: 'Harita', icon: MapPin },
    { id: 'apps', label: 'Uygulama', icon: Grid2x2 },
    { id: 'settings', label: 'Ayarlar', icon: Settings },
  ];

  const mobileTabs: Array<{ id: EndcarTab; label: string; icon: typeof Home }> = [
    { id: 'cockpit', label: 'Kokpit', icon: Home },
    { id: 'youtube', label: 'YouTube', icon: Youtube },
    { id: 'maps', label: 'Harita', icon: MapPin },
    { id: 'radio', label: 'Radyo', icon: RadioIcon },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900 transition-colors dark:bg-[#090C12] dark:text-slate-100">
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

      {/* Night Driving Eye-Comfort Dimmer Overlay */}
      {settings.dimmerOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 bg-black transition-opacity duration-200"
          style={{ opacity: settings.dimmerOpacity }}
        />
      )}

      {/* Clean 3-Zone Top Bar */}
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-white/8 dark:bg-[#090C12]/95 md:sticky md:top-0 md:z-30">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-line ENDCAR Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('cockpit')}
            className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-slate-900 transition-colors hover:text-blue-500 dark:text-white dark:hover:text-blue-400 whitespace-nowrap shrink-0"
          >
            <img
              src={ENDCAR_LOGO_SRC}
              alt="ENDCAR"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-lg bg-white object-cover p-0.5 shadow-sm"
            />
            <span>ENDCAR</span>
          </button>

          {/* Zone 2: 5 Single-line Navigation Links */}
          <nav aria-label="Ana gezinme" className="hidden items-center gap-7 md:flex">
            {desktopNavLinks.map((link) => {
              const isActive = activeTab === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => navigateTo(link.id)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-blue-500'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {link.label}
                  {isActive && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-blue-500" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action (Endam Voice Assistant) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAssistantModalOpen(true)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                voice.isListening
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-white/12 dark:bg-white/8 dark:text-white dark:hover:bg-white/15'
              }`}
            >
              <Mic className="h-4 w-4" />
              <span>{voice.isListening ? 'Endam Dinliyor' : 'Endam Asistan'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout with Left OEM Car Dock on Wide Screens */}
      <div className="mx-auto flex max-w-[1440px]">
        <aside
          aria-label="Hızlı araç menü çubuğu"
          className="hidden w-[84px] shrink-0 flex-col items-center gap-2 border-r border-slate-200 bg-white/60 py-5 dark:border-white/8 dark:bg-[#0B0F17] lg:flex"
        >
          {oemRailItems.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-2xl transition-colors ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/8 dark:hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Main Content Container */}
        <main className="min-w-0 flex-1 px-4 pb-24 pt-5 sm:px-6 md:pb-10 md:pt-6">
          {/* Welcome / Voice Announcement Toast */}
          {welcomeBanner && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-blue-500/30 bg-blue-600/12 px-4 py-3 text-sm font-medium text-blue-600 dark:text-blue-300">
              <span>{welcomeBanner}</span>
              <button
                type="button"
                onClick={() => setWelcomeBanner(null)}
                aria-label="Bildirimi kapat"
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-blue-500/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Inline Now-Playing Radio Bar when browsing other tabs */}
          {audio.currentStation && activeTab !== 'radio' && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-blue-500/25 bg-blue-500/10 px-4 py-2.5">
              <button
                type="button"
                onClick={() => navigateTo('radio')}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <RadioIcon className="h-4 w-4 shrink-0 text-blue-500" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {audio.currentStation.name}
                  </p>
                  <p className="truncate text-xs text-slate-600 dark:text-slate-300">
                    {audio.isPlaying ? 'Arka planda çalıyor' : 'Duraklatıldı'} · Radyo ekranına dön
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={audio.togglePlay}
                aria-label={audio.isPlaying ? 'Radyoyu duraklat' : 'Radyoyu çal'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-700"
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
              onNavigate={navigateTo}
              onOpenAssistant={() => setAssistantModalOpen(true)}
              onSpeakWelcome={() => speakGreetingAnnouncement()}
              tvChannels={allTvChannels}
              youtubeItems={allYtItems}
              radioStations={allRadioStations}
              favoriteTvIds={favoriteTvIds}
              favoriteRadioIds={favoriteRadioIds}
              currentStation={audio.currentStation}
              isRadioPlaying={audio.isPlaying}
              onQuickPlayTv={handleSelectTvAndGo}
              onQuickPlayYoutube={handleSelectYoutubeAndGo}
              onQuickPlayRadio={(st) => {
                audio.playStation(st);
              }}
              onToggleRadioPlay={audio.togglePlay}
            />
          )}

          {activeTab === 'youtube' && (
            <YouTubeView
              mode="video"
              items={allYtItems}
              activeVideo={activeYoutubeItem}
              favoriteIds={favoriteYtIds}
              screenMode={settings.screenMode}
              autoFullscreen={settings.autoFullscreenVideo}
              adBlockEnabled={settings.youtubeAdBlock}
              onSelectVideo={(item) => {
                if (audio.isPlaying) audio.stop();
                setActiveYoutubeItem(item);
              }}
              onAddVideo={handleAddYtItem}
              onRemoveVideo={handleRemoveYtItem}
              onToggleFavorite={(id) =>
                toggleIdInList(id, favoriteYtIds, setFavoriteYtIds, STORAGE_KEYS.favYt)
              }
              onToggleScreenMode={() =>
                updateSettings({
                  screenMode: settings.screenMode === 'split' ? 'full' : 'split',
                })
              }
              onToggleAdBlock={() => updateSettings({ youtubeAdBlock: !settings.youtubeAdBlock })}
            />
          )}

          {activeTab === 'ytmusic' && (
            <YouTubeView
              mode="music"
              items={allYtMusicItems}
              activeVideo={activeYtMusicItem}
              favoriteIds={favoriteYtIds}
              screenMode={settings.screenMode}
              autoFullscreen={false}
              adBlockEnabled={settings.youtubeAdBlock}
              onSelectVideo={(item) => {
                if (audio.isPlaying) audio.stop();
                setActiveYtMusicItem(item);
              }}
              onAddVideo={handleAddYtItem}
              onRemoveVideo={handleRemoveYtItem}
              onToggleFavorite={(id) =>
                toggleIdInList(id, favoriteYtIds, setFavoriteYtIds, STORAGE_KEYS.favYt)
              }
              onToggleScreenMode={() =>
                updateSettings({
                  screenMode: settings.screenMode === 'split' ? 'full' : 'split',
                })
              }
              onToggleAdBlock={() => updateSettings({ youtubeAdBlock: !settings.youtubeAdBlock })}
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
              onSaveParkingSpot={saveParkingSpot}
              onClearParkingSpot={clearParkingSpot}
            />
          )}

          {activeTab === 'apps' && (
            <AppsLauncherView
              shortcuts={allShortcuts}
              onAddShortcut={handleAddShortcut}
              onRemoveShortcut={handleRemoveShortcut}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              profile={profile}
              gains={audio.gains}
              wakeLockActive={wakeLockActive}
              onUpdateSettings={updateSettings}
              onUpdateProfile={updateProfile}
              onSpeakWelcome={() => speakGreetingAnnouncement()}
              onBandGainChange={audio.setBandGain}
              onApplyPreset={audio.applyPreset}
              onResetAll={handleResetAll}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar + Quick Menu Drawer */}
      <nav
        aria-label="Mobil alt menü"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-white/10 dark:bg-[#0B0F17]/95 md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {mobileTabs.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
                  isActive ? 'text-blue-500' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
              mobileMenuOpen ? 'text-blue-500' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Menu className="h-5 w-5" />
            <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
              Menü
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile Full Quick Menu Sheet */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-black/70 backdrop-blur-sm md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-3xl border-t border-slate-200 bg-white p-5 pb-8 dark:border-white/10 dark:bg-[#101520]"
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-white/20" />
            <div className="grid grid-cols-3 gap-2.5">
              {oemRailItems.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateTo(id)}
                  className={`flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-2xl border p-2 text-xs font-semibold ${
                    activeTab === id
                      ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                      : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-white/10 dark:bg-[#090C12] dark:text-slate-200'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAssistantModalOpen(true);
                }}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white"
              >
                <Mic className="h-4 w-4" />
                <span>Endam Asistan</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Endam Voice Assistant Modal */}
      <EndamAssistantModal
        isOpen={assistantModalOpen}
        driverName={profile.driverName}
        alwaysOn={profile.voiceAlwaysOn}
        isListening={voice.isListening}
        lastHeard={voice.lastHeard}
        lastReply={voice.lastReply}
        voiceError={voice.voiceError}
        onClose={() => setAssistantModalOpen(false)}
        onToggleAlwaysOn={(next) => updateProfile({ voiceAlwaysOn: next })}
        onToggleListeningOnce={() => {
          if (voice.isListening) {
            voice.stopListening();
          } else {
            voice.startListening();
          }
        }}
        onSendCommand={(cmd) => voice.submitManualCommand(cmd)}
        onSpeakWelcome={() => speakGreetingAnnouncement()}
      />

      <OfflineIndicator />
    </div>
  );
}
