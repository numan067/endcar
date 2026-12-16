import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Heart,
  Link2,
  ListVideo,
  Maximize2,
  Minimize2,
  Music2,
  Play,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { ScreenMode, YouTubeItem } from '../types/endcar';
import { launchPhonePackageOrUrl } from '../utils/nativeBridge';
import { ENDCAR_LOGO_SRC } from './PWAInstallButton';

interface YouTubeViewProps {
  mode?: 'video' | 'music';
  items: YouTubeItem[];
  activeVideo: YouTubeItem;
  favoriteIds: string[];
  screenMode: ScreenMode;
  autoFullscreen: boolean;
  adBlockEnabled: boolean;
  onSelectVideo: (item: YouTubeItem) => void;
  onAddVideo: (item: YouTubeItem) => void;
  onRemoveVideo: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onToggleScreenMode: () => void;
  onToggleAdBlock: () => void;
}

const YT_CATEGORIES: Array<'Tümü' | 'Favoriler' | YouTubeItem['category']> = [
  'Tümü',
  'Favoriler',
  'Müzik',
  'Otomobil',
  'Belgesel',
  'Haber',
  'Kayıtlı',
];

const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
];

function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (url.hostname.includes('youtu.be')) {
      const id = url.pathname.replace('/', '').slice(0, 11);
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    const vParam = url.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;

    const pathMatch = url.pathname.match(/\/(embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
    if (pathMatch) return pathMatch[2];
  } catch {
    return null;
  }
  return null;
}

export const YouTubeView: React.FC<YouTubeViewProps> = ({
  mode = 'video',
  items,
  activeVideo,
  favoriteIds,
  screenMode,
  autoFullscreen,
  adBlockEnabled,
  onSelectVideo,
  onAddVideo,
  onRemoveVideo,
  onToggleFavorite,
  onToggleScreenMode,
  onToggleAdBlock,
}) => {
  const fullscreenStageRef = useRef<HTMLDivElement | null>(null);
  const hideBarTimerRef = useRef<number | null>(null);

  const [urlOrSearchInput, setUrlOrSearchInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [inputFeedback, setInputFeedback] = useState<string | null>(null);
  const [searchingYt, setSearchingYt] = useState(false);
  const [searchResults, setSearchResults] = useState<YouTubeItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<'Tümü' | 'Favoriler' | YouTubeItem['category']>('Tümü');

  // Direct ad-free native <video> stream via Piped when available
  const [directStreamUrl, setDirectStreamUrl] = useState<string | null>(null);
  const [blockedAdsCount, setBlockedAdsCount] = useState<number>(0);

  const [isImmersiveFullscreen, setIsImmersiveFullscreen] = useState<boolean>(
    mode === 'video' ? autoFullscreen : false
  );
  const [controlsVisible, setControlsVisible] = useState<boolean>(true);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(false);

  const isMusicMode = mode === 'music';

  useEffect(() => {
    const onFsChange = () => {
      setIsNativeFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Attempt to resolve a clean ad-free direct MP4 stream when AdBlock is enabled
  useEffect(() => {
    let cancelled = false;
    setDirectStreamUrl(null);
    if (!adBlockEnabled) return;

    const resolveCleanStream = async () => {
      for (const base of PIPED_INSTANCES) {
        try {
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 3200);
          const res = await fetch(`${base}/streams/${activeVideo.videoId}`, {
            signal: controller.signal,
          });
          window.clearTimeout(timer);
          if (!res.ok) continue;
          const data = (await res.json()) as {
            videoStreams?: Array<{ url: string; quality: string; videoOnly?: boolean; mimeType?: string }>;
            audioStreams?: Array<{ url: string; mimeType?: string }>;
          };

          if (isMusicMode && data.audioStreams?.length) {
            const bestAudio = data.audioStreams.find((s) => s.url && s.mimeType?.includes('mp4')) || data.audioStreams[0];
            if (bestAudio?.url && !cancelled) {
              setDirectStreamUrl(bestAudio.url);
              setBlockedAdsCount((c) => c + 1);
              return;
            }
          } else if (data.videoStreams?.length) {
            const muxed = data.videoStreams.find(
              (s) => s.url && !s.videoOnly && (s.quality === '720p' || s.quality === '480p' || s.quality === '360p')
            );
            if (muxed?.url && !cancelled) {
              setDirectStreamUrl(muxed.url);
              setBlockedAdsCount((c) => c + 1);
              return;
            }
          }
        } catch {
          // try next instance or fallback cleanly to youtube-nocookie
        }
      }
    };

    resolveCleanStream();
    return () => {
      cancelled = true;
    };
  }, [activeVideo.videoId, adBlockEnabled, isMusicMode]);

  const revealControlsTemporarily = () => {
    setControlsVisible(true);
    if (hideBarTimerRef.current) window.clearTimeout(hideBarTimerRef.current);
    hideBarTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 3200);
  };

  useEffect(() => {
    if (!isImmersiveFullscreen) {
      setControlsVisible(true);
      if (hideBarTimerRef.current) window.clearTimeout(hideBarTimerRef.current);
      return;
    }
    revealControlsTemporarily();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsImmersiveFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (hideBarTimerRef.current) window.clearTimeout(hideBarTimerRef.current);
    };
  }, [isImmersiveFullscreen]);

  const enterFullScreen = () => {
    setIsImmersiveFullscreen(true);
    window.setTimeout(() => {
      const el = fullscreenStageRef.current;
      if (el && !document.fullscreenElement && el.requestFullscreen) {
        el.requestFullscreen().catch(() => {});
      }
    }, 40);
  };

  const exitFullScreen = () => {
    setIsImmersiveFullscreen(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const toggleNativeBrowserFullscreen = () => {
    const el = fullscreenStageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  };

  const handleSelectAndPlay = (item: YouTubeItem) => {
    onSelectVideo(item);
    if (autoFullscreen && !isMusicMode) {
      enterFullScreen();
    }
  };

  const handleUrlOrSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = urlOrSearchInput.trim();
    if (!raw) return;
    setInputFeedback(null);

    const videoId = extractYouTubeId(raw);
    if (videoId) {
      const existing = items.find((i) => i.videoId === videoId);
      if (existing) {
        handleSelectAndPlay(existing);
        setUrlOrSearchInput('');
        setTitleInput('');
        return;
      }
      const newItem: YouTubeItem = {
        id: `yt-custom-${Date.now()}`,
        videoId,
        title: titleInput.trim() || `${isMusicMode ? 'Parça' : 'Video'} (${videoId})`,
        channel: isMusicMode ? 'YouTube Müzik' : 'Kayıtlı Bağlantı',
        category: isMusicMode ? 'Müzik' : 'Kayıtlı',
        duration: 'Hazır',
        isCustom: true,
      };
      onAddVideo(newItem);
      handleSelectAndPlay(newItem);
      setUrlOrSearchInput('');
      setTitleInput('');
      return;
    }

    // Search YouTube via Piped API when a text query is entered
    setSearchingYt(true);
    try {
      let found: YouTubeItem[] = [];
      for (const base of PIPED_INSTANCES) {
        try {
          const filter = isMusicMode ? 'music_songs' : 'videos';
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 4500);
          const res = await fetch(`${base}/search?q=${encodeURIComponent(raw)}&filter=${filter}`, {
            signal: controller.signal,
          });
          window.clearTimeout(timer);
          if (!res.ok) continue;
          const data = (await res.json()) as {
            items?: Array<{
              url?: string;
              title?: string;
              uploaderName?: string;
              duration?: number;
            }>;
          };
          const parsed: YouTubeItem[] = [];
          for (const entry of data.items || []) {
            const match = entry.url?.match(/v=([a-zA-Z0-9_-]{11})/);
            if (!match || !entry.title) continue;
            const mins = entry.duration && entry.duration > 0
              ? `${Math.floor(entry.duration / 60)}:${String(entry.duration % 60).padStart(2, '0')}`
              : 'Canlı';
            parsed.push({
              id: `yt-search-${match[1]}`,
              videoId: match[1],
              title: entry.title,
              channel: entry.uploaderName || 'YouTube',
              category: isMusicMode ? 'Müzik' : 'Kayıtlı',
              duration: mins,
              isCustom: true,
            });
            if (parsed.length >= 10) break;
          }
          if (parsed.length > 0) {
            found = parsed;
            break;
          }
        } catch {
          // try next instance
        }
      }
      if (found.length > 0) {
        setSearchResults(found);
        setInputFeedback(`"${raw}" için ${found.length} sonuç bulundu.`);
      } else {
        setInputFeedback('Arama sunucusuna şu an ulaşılamadı. Doğrudan YouTube video bağlantısı yapıştırabilirsiniz.');
      }
    } finally {
      setSearchingYt(false);
    }
  };

  const displayedList = useMemo(() => {
    if (searchResults.length > 0) return searchResults;
    return items.filter((item) => {
      if (selectedCategory === 'Favoriler') return favoriteIds.includes(item.id);
      if (selectedCategory === 'Tümü') return true;
      return item.category === selectedCategory;
    });
  }, [favoriteIds, items, searchResults, selectedCategory]);

  const currentIndex = items.findIndex((i) => i.videoId === activeVideo.videoId);
  const playOffset = (delta: number) => {
    const pool = searchResults.length > 0 ? searchResults : items;
    if (pool.length === 0) return;
    const idx = pool.findIndex((i) => i.videoId === activeVideo.videoId);
    const baseIdx = idx >= 0 ? idx : Math.max(0, currentIndex);
    const nextIdx = (baseIdx + delta + pool.length) % pool.length;
    onSelectVideo(pool[nextIdx]);
    revealControlsTemporarily();
  };

  const isSplit = screenMode === 'split';
  const embedHost = adBlockEnabled ? 'https://www.youtube-nocookie.com' : 'https://www.youtube.com';
  const embedSrc = `${embedHost}/embed/${activeVideo.videoId}?autoplay=1&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1&fs=1`;

  const renderPlayerContent = (fullscreenMode: boolean) => {
    if (adBlockEnabled && directStreamUrl) {
      return (
        <video
          key={`direct-${activeVideo.videoId}`}
          src={directStreamUrl}
          controls
          autoPlay
          playsInline
          onEnded={() => playOffset(1)}
          className="h-full w-full bg-black object-contain"
        />
      );
    }
    return (
      <iframe
        key={`${embedHost}-${activeVideo.videoId}-${fullscreenMode ? 'fs' : 'std'}`}
        src={embedSrc}
        title={activeVideo.title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
        className="h-full w-full border-0"
      />
    );
  };

  // Edge-to-edge 100% Full Vehicle Screen Overlay
  if (isImmersiveFullscreen) {
    return (
      <div
        ref={fullscreenStageRef}
        onMouseMove={revealControlsTemporarily}
        className="fixed inset-0 z-50 h-dvh w-screen overflow-hidden bg-black"
      >
        {renderPlayerContent(true)}

        <button
          type="button"
          onClick={revealControlsTemporarily}
          aria-label="Kontrolleri göster"
          className="fixed left-1/2 top-0 z-50 h-6 w-48 -translate-x-1/2 bg-transparent"
        />

        <div
          className={`fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-3 bg-gradient-to-b from-black/90 via-black/65 to-transparent px-4 py-3 text-white transition-opacity duration-200 ${
            controlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={ENDCAR_LOGO_SRC}
              alt="ENDCAR"
              referrerPolicy="no-referrer"
              className="h-8 w-8 shrink-0 rounded-lg bg-white object-cover p-0.5"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{activeVideo.title}</p>
              <p className="truncate text-xs text-slate-300">
                {activeVideo.channel} · {adBlockEnabled ? 'Reklamsız Mod Aktif' : 'Tam Ekran'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => playOffset(-1)}
              aria-label="Önceki video"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => playOffset(1)}
              aria-label="Sonraki video"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={toggleNativeBrowserFullscreen}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
            >
              {isNativeFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              <span>{isNativeFullscreen ? 'Pencere' : 'Cihaz Tam Ekran'}</span>
            </button>
            <button
              type="button"
              onClick={exitFullScreen}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white/15 px-3.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/25 whitespace-nowrap"
            >
              <ListVideo className="h-4 w-4" />
              <span>Liste</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Toolbar: Search/URL + AdBlock Status + YT Music App Shortcut */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620]">
        <form onSubmit={handleUrlOrSearchSubmit} className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            {urlOrSearchInput.includes('http') || urlOrSearchInput.includes('youtu') ? (
              <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-500" />
            ) : (
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            )}
            <input
              type="text"
              value={urlOrSearchInput}
              onChange={(e) => {
                setUrlOrSearchInput(e.target.value);
                if (!e.target.value.trim()) setSearchResults([]);
              }}
              placeholder={
                isMusicMode
                  ? 'Şarkı ara veya YouTube Music bağlantısı yapıştır...'
                  : 'YouTube video ara veya bağlantı yapıştır (youtu.be / youtube.com)...'
              }
              className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12] dark:text-slate-100"
            />
          </div>
          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="Başlık (opsiyonel)"
            className="min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12] dark:text-slate-100 sm:w-44"
          />
          <button
            type="submit"
            disabled={searchingYt}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{searchingYt ? 'Aranıyor...' : 'Ara / Oynat'}</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-white/8">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onToggleAdBlock}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                adBlockEnabled
                  ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                  : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
              }`}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>
                YouTube Reklam Engelleyici: {adBlockEnabled ? 'Açık' : 'Kapalı'}
              </span>
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {adBlockEnabled
                ? directStreamUrl
                  ? `Doğrudan reklamsız akış aktif${blockedAdsCount > 0 ? ` · ${blockedAdsCount} reklam engellendi` : ''}`
                  : 'Reklam domainleri ve sponsor katmanları filtreleniyor'
                : 'Standart YouTube oynatıcısı'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {searchResults.length > 0 && (
              <button
                type="button"
                onClick={() => setSearchResults([])}
                className="min-h-[38px] rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
              >
                Aramayı Temizle
              </button>
            )}
            {isMusicMode && (
              <button
                type="button"
                onClick={() =>
                  launchPhonePackageOrUrl(
                    'com.google.android.apps.youtube.music',
                    'https://music.youtube.com'
                  )
                }
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
              >
                <Music2 className="h-4 w-4" />
                <span>YT Music Uygulaması</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {inputFeedback && (
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">{inputFeedback}</p>
        )}
      </div>

      <div className={`grid gap-6 ${isSplit ? 'lg:grid-cols-12' : 'grid-cols-1'}`}>
        {/* Player Stage */}
        <div className={isSplit ? 'lg:col-span-7 xl:col-span-8' : 'col-span-1'}>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-black dark:border-white/10">
            <div className="relative aspect-video w-full bg-black">{renderPlayerContent(false)}</div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#101520] px-4 py-3 text-white">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-semibold tracking-tight">{activeVideo.title}</h2>
                <p className="truncate text-xs text-slate-400">
                  {activeVideo.channel} · {activeVideo.category} · {activeVideo.duration}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => playOffset(-1)}
                  aria-label="Önceki"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => playOffset(1)}
                  aria-label="Sonraki"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(activeVideo.id)}
                  aria-label="Favorilere ekle"
                  className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition-colors ${
                    favoriteIds.includes(activeVideo.id)
                      ? 'border-blue-500/40 bg-blue-500/15 text-blue-400'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Heart
                    className="h-4 w-4"
                    fill={favoriteIds.includes(activeVideo.id) ? 'currentColor' : 'none'}
                  />
                </button>
                <button
                  type="button"
                  onClick={onToggleScreenMode}
                  className="hidden min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 lg:inline-flex whitespace-nowrap shrink-0"
                >
                  {isSplit ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
                  <span>{isSplit ? 'Geniş Düzen' : 'Bölünmüş Düzen'}</span>
                </button>
                <button
                  type="button"
                  onClick={enterFullScreen}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
                >
                  <Maximize2 className="h-4 w-4" />
                  <span>Komple Tam Ekran</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Playlist / Queue Panel */}
        <div className={isSplit ? 'lg:col-span-5 xl:col-span-4' : 'col-span-1'}>
          <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620]">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {searchResults.length > 0
                    ? 'YouTube Arama Sonuçları'
                    : isMusicMode
                      ? 'YouTube Müzik Listesi'
                      : 'ENDCAR YouTube Listesi'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {displayedList.length} içerik · Reklamsız tek dokunuşla oynat
                </p>
              </div>
            </div>

            {searchResults.length === 0 && !isMusicMode && (
              <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
                {YT_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[38px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      selectedCategory === cat
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-3 max-h-[440px] flex-1 space-y-2 overflow-y-auto pr-1">
              {displayedList.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  Bu listede henüz içerik yok. Yukarıdan YouTube bağlantısı veya arama yapabilirsiniz.
                </p>
              ) : (
                displayedList.map((item) => {
                  const isActive = item.videoId === activeVideo.videoId;
                  const isFav = favoriteIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center gap-3 rounded-xl p-2.5 transition-colors ${
                        isActive
                          ? 'bg-blue-500/12 dark:bg-blue-500/15'
                          : 'hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectAndPlay(item)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-900">
                          <img
                            src={`https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                            <Play className="h-4 w-4 fill-white text-white" />
                          </div>
                        </div>

                        <div className="min-w-0 flex-1">
                          <p
                            className={`line-clamp-2 text-xs font-semibold leading-snug ${
                              isActive
                                ? 'text-blue-600 dark:text-blue-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {item.title}
                          </p>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="truncate">{item.channel}</span>
                            <span aria-hidden="true">·</span>
                            <Clock className="h-3 w-3 shrink-0" />
                            <span className="tabular-nums shrink-0">{item.duration}</span>
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(item.id)}
                          aria-label="Favori"
                          className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                            isFav ? 'text-blue-500' : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <Heart className="h-4 w-4" fill={isFav ? 'currentColor' : 'none'} />
                        </button>
                        {item.isCustom && (
                          <button
                            type="button"
                            onClick={() => onRemoveVideo(item.id)}
                            aria-label="Videoyu kaldır"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-red-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
