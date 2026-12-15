import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Link2,
  ListVideo,
  Maximize2,
  Minimize2,
  Play,
  Trash2,
} from 'lucide-react';
import type { ScreenMode, YouTubeItem } from '../types/mola';
import { ENDCAR_LOGO_SRC } from './PWAInstallButton';

interface YouTubeViewProps {
  items: YouTubeItem[];
  activeVideo: YouTubeItem;
  favoriteIds: string[];
  screenMode: ScreenMode;
  autoFullscreen: boolean;
  onSelectVideo: (item: YouTubeItem) => void;
  onAddVideo: (item: YouTubeItem) => void;
  onRemoveVideo: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onToggleScreenMode: () => void;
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
  items,
  activeVideo,
  favoriteIds,
  screenMode,
  autoFullscreen,
  onSelectVideo,
  onAddVideo,
  onRemoveVideo,
  onToggleFavorite,
  onToggleScreenMode,
}) => {
  const fullscreenStageRef = useRef<HTMLDivElement | null>(null);
  const hideBarTimerRef = useRef<number | null>(null);

  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'Tümü' | 'Favoriler' | YouTubeItem['category']>('Tümü');

  // Immersive edge-to-edge full vehicle screen mode (opens immediately by default)
  const [isImmersiveFullscreen, setIsImmersiveFullscreen] = useState<boolean>(autoFullscreen);
  const [controlsVisible, setControlsVisible] = useState<boolean>(true);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(false);

  useEffect(() => {
    const onFsChange = () => {
      setIsNativeFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Auto-hide top floating bar inside fullscreen so video covers 100% of car display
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
    if (autoFullscreen) {
      enterFullScreen();
    }
  };

  const handlePlayFromUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const videoId = extractYouTubeId(urlInput);
    if (!videoId) {
      setInputError('Geçerli bir YouTube bağlantısı veya 11 haneli video kodu yapıştırın.');
      return;
    }
    setInputError(null);
    const existing = items.find((i) => i.videoId === videoId);
    if (existing) {
      handleSelectAndPlay(existing);
      setUrlInput('');
      setTitleInput('');
      return;
    }
    const newItem: YouTubeItem = {
      id: `yt-custom-${Date.now()}`,
      videoId,
      title: titleInput.trim() || `YouTube Videosu (${videoId})`,
      channel: 'Kayıtlı Bağlantı',
      category: 'Kayıtlı',
      duration: 'Video',
      isCustom: true,
    };
    onAddVideo(newItem);
    handleSelectAndPlay(newItem);
    setUrlInput('');
    setTitleInput('');
  };

  const currentIndex = items.findIndex((i) => i.videoId === activeVideo.videoId);
  const playOffset = (delta: number) => {
    if (items.length === 0) return;
    const nextIdx = (currentIndex + delta + items.length) % items.length;
    onSelectVideo(items[nextIdx]);
    revealControlsTemporarily();
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedCategory === 'Favoriler') return favoriteIds.includes(item.id);
      if (selectedCategory === 'Tümü') return true;
      return item.category === selectedCategory;
    });
  }, [favoriteIds, items, selectedCategory]);

  const isSplit = screenMode === 'split';
  const embedSrc = `https://www.youtube-nocookie.com/embed/${activeVideo.videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1&fs=1`;

  // Edge-to-edge 100% Full Vehicle Screen Overlay
  if (isImmersiveFullscreen) {
    return (
      <div
        ref={fullscreenStageRef}
        onMouseMove={revealControlsTemporarily}
        className="fixed inset-0 z-50 h-dvh w-screen overflow-hidden bg-black"
      >
        <iframe
          key={activeVideo.videoId}
          src={embedSrc}
          title={activeVideo.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          className="h-full w-full border-0"
        />

        {/* Subtle touch zone at top edge to wake controls without blocking video taps */}
        <button
          type="button"
          onClick={revealControlsTemporarily}
          aria-label="Kontrolleri göster"
          className="fixed left-1/2 top-0 z-50 h-6 w-48 -translate-x-1/2 bg-transparent"
        />

        {/* Floating Auto-Hiding Top Control Bar */}
        <div
          className={`fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-3 bg-gradient-to-b from-black/90 via-black/60 to-transparent px-4 py-3 text-white transition-opacity duration-200 ${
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
                {activeVideo.channel} · Tam Ekran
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
    <div className="space-y-6">
      {/* Direct YouTube URL / Video ID Bar */}
      <form
        onSubmit={handlePlayFromUrl}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#13171F] sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (inputError) setInputError(null);
            }}
            placeholder="YouTube bağlantısı yapıştır (örn: https://youtu.be/8URObluFUHk)"
            className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#0D1016] dark:text-slate-100"
          />
        </div>
        <input
          type="text"
          value={titleInput}
          onChange={(e) => setTitleInput(e.target.value)}
          placeholder="Başlık (isteğe bağlı)"
          className="min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#0D1016] dark:text-slate-100 sm:w-48"
        />
        <button
          type="submit"
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>Tam Ekran Oynat</span>
        </button>
      </form>
      {inputError && <p className="-mt-3 px-1 text-xs font-medium text-red-500">{inputError}</p>}

      <div className={`grid gap-6 ${isSplit ? 'lg:grid-cols-12' : 'grid-cols-1'}`}>
        {/* YouTube Player Stage */}
        <div className={isSplit ? 'lg:col-span-7 xl:col-span-8' : 'col-span-1'}>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-black dark:border-white/10">
            <div className="relative aspect-video w-full bg-black">
              <iframe
                key={activeVideo.videoId}
                src={embedSrc}
                title={activeVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#12161D] px-4 py-3 text-white">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-semibold tracking-tight">{activeVideo.title}</h2>
                <p className="truncate text-xs text-slate-400">
                  {activeVideo.channel} · {activeVideo.category} · {activeVideo.duration}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(activeVideo.id)}
                  aria-label="Videoyu favorilere ekle"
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
          <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#13171F]">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  ENDCAR YouTube Listesi
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {items.length} video · Tek dokunuşla tam ekran oynat
                </p>
              </div>
            </div>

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

            <div className="mt-3 max-h-[430px] flex-1 space-y-2 overflow-y-auto pr-1">
              {filteredItems.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  Bu listede henüz video yok. Yukarıdan YouTube bağlantısı yapıştırabilirsiniz.
                </p>
              ) : (
                filteredItems.map((item) => {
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
