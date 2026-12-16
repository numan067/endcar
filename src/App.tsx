import { useCallback, useEffect, useState } from 'react';
import {
  Grid2x2,
  Home,
  Pause,
  Play,
  Radio as RadioIcon,
  Sliders,
  Tv,
  Youtube,
} from 'lucide-react';
import {
  DEFAULT_APP_SHORTCUTS,
  DEFAULT_SETTINGS,
  DEFAULT_TV_CHANNELS,
  DEFAULT_YOUTUBE_ITEMS,
  FALLBACK_RADIO_STATIONS,
} from './data/defaults';
import { useAudioEngine } from './hooks/useAudioEngine';
import { AppsLauncherView } from './components/AppsLauncherView';
import { CockpitHomeView } from './components/CockpitHomeView';
import { LiveTvView } from './components/LiveTvView';
import { ENDCAR_LOGO_SRC, OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { RadioView } from './components/RadioView';
import { SettingsView } from './components/SettingsView';
import { YouTubeView } from './components/YouTubeView';
import type {
  AppShortcut,
  MolaSettings,
  MolaTab,
  RadioStation,
  TvChannel,
  YouTubeItem,
} from './types/mola';

const STORAGE_KEYS = {
  settings: 'endcar_settings_v2',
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

export default function App() {
  const [activeTab, setActiveTab] = useState<MolaTab>(() => {
    const h = window.location.hash.replace('#', '');
    if (h === 'youtube' || h === 'tv' || h === 'radio' || h === 'apps' || h === 'settings') {
      return h;
    }
    return 'cockpit';
  });

  useEffect(() => {
    const onHashChange = () => {
      const h = window.location.hash.replace('#', '');
      if (h === 'youtube' || h === 'tv' || h === 'radio' || h === 'apps' || h === 'settings') {
        setActiveTab(h);
      } else {
        setActiveTab('cockpit');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Persisted Settings
  const [settings, setSettings] = useState<MolaSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...readStorage<Partial<MolaSettings>>(STORAGE_KEYS.settings, {}),
  }));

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
  const allRadioStations = [...customRadioStations, ...directoryStations];
  const allShortcuts = [...DEFAULT_APP_SHORTCUTS, ...customShortcuts];

  const [activeTvChannel, setActiveTvChannel] = useState<TvChannel>(allTvChannels[0]);
  const [activeYoutubeItem, setActiveYoutubeItem] = useState<YouTubeItem>(allYtItems[0]);

  const audio = useAudioEngine();
  const [wakeLockActive, setWakeLockActive] = useState(false);

  // Sync theme (.dark) and UI font scaling on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
      document.body.style.backgroundColor = '#0B0D11';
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

  const updateSettings = (patch: Partial<MolaSettings>) => {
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

  const desktopNavLinks: Array<{ id: MolaTab; label: string }> = [
    { id: 'tv', label: 'Canlı TV' },
    { id: 'youtube', label: 'YouTube' },
    { id: 'radio', label: 'Radyo' },
    { id: 'apps', label: 'Uygulamalar' },
    { id: 'settings', label: 'Ayarlar' },
  ];

  const mobileTabs: Array<{ id: MolaTab; label: string; icon: typeof Home }> = [
    { id: 'cockpit', label: 'Kokpit', icon: Home },
    { id: 'tv', label: 'Canlı TV', icon: Tv },
    { id: 'youtube', label: 'YouTube', icon: Youtube },
    { id: 'radio', label: 'Radyo', icon: RadioIcon },
    { id: 'apps', label: 'Uygulamalar', icon: Grid2x2 },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900 transition-colors dark:bg-[#0B0D11] dark:text-slate-100">
      {/* Night Driving Eye-Comfort Dimmer Overlay */}
      {settings.dimmerOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 bg-black transition-opacity duration-200"
          style={{ opacity: settings.dimmerOpacity }}
        />
      )}

      {/* Clean 3-Zone Top Bar */}
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-white/8 dark:bg-[#0B0D11]/95 md:sticky md:top-0 md:z-30">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-line ENDCAR Brand Logo & Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('cockpit')}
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
                  onClick={() => {
                    if ((link.id === 'tv' || link.id === 'youtube') && audio.isPlaying) {
                      audio.stop();
                    }
                    setActiveTab(link.id);
                  }}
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

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-label="Ayarlar"
              className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10 md:hidden"
            >
              <Sliders className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-5 sm:px-6 md:pb-10 md:pt-6">
        {/* Inline Now-Playing Radio Bar when browsing other tabs */}
        {audio.currentStation && activeTab !== 'radio' && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-blue-500/25 bg-blue-500/10 px-4 py-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('radio')}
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
            onNavigate={(tab) => {
              if ((tab === 'tv' || tab === 'youtube') && audio.isPlaying) {
                audio.stop();
              }
              setActiveTab(tab);
            }}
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

        {activeTab === 'youtube' && (
          <YouTubeView
            items={allYtItems}
            activeVideo={activeYoutubeItem}
            favoriteIds={favoriteYtIds}
            screenMode={settings.screenMode}
            autoFullscreen={settings.autoFullscreenVideo}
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
            gains={audio.gains}
            wakeLockActive={wakeLockActive}
            onUpdateSettings={updateSettings}
            onBandGainChange={audio.setBandGain}
            onApplyPreset={audio.applyPreset}
            onResetAll={handleResetAll}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobil alt menü"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-white/10 dark:bg-[#0E1117]/95 md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {mobileTabs.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if ((id === 'tv' || id === 'youtube') && audio.isPlaying) {
                    audio.stop();
                  }
                  setActiveTab(id);
                }}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
                  isActive
                    ? 'text-blue-500'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
