import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Home,
  Link2,
  Maximize2,
  Minimize2,
  Music2,
  Play,
  Search,
  ShieldCheck,
  X,
  Youtube,
} from 'lucide-react';
import type { YouTubeItem } from '../types/endcar';
import {
  canUseNativeFullWebPage,
  launchPhonePackageOrUrl,
  openNativeFullWebPage,
} from '../utils/nativeBridge';
import { ENDCAR_LOGO_SRC } from './PWAInstallButton';

interface YouTubeViewProps {
  mode?: 'video' | 'music';
  adBlockEnabled: boolean;
  autoFullscreen: boolean;
  onToggleAdBlock: () => void;
  onReturnCockpit: () => void;
}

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
  adBlockEnabled,
  autoFullscreen,
  onToggleAdBlock,
  onReturnCockpit,
}) => {
  const isMusicMode = mode === 'music';
  const targetHomeUrl = isMusicMode ? 'https://music.youtube.com' : 'https://m.youtube.com';
  const targetPkg = isMusicMode
    ? 'com.google.android.apps.youtube.music'
    : 'com.google.android.youtube';

  const [queryInput, setQueryInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<YouTubeItem[]>([]);
  const [activeVideo, setActiveVideo] = useState<YouTubeItem | null>(null);
  const [directStreamUrl, setDirectStreamUrl] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isImmersiveFullscreen, setIsImmersiveFullscreen] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const fullscreenStageRef = useRef<HTMLDivElement | null>(null);
  const autoOpenedRef = useRef<string | null>(null);

  // In Android APK, immediately open real YouTube / YT Müzik home inside native ad-blocked WebView overlay
  useEffect(() => {
    if (autoOpenedRef.current === mode) return;
    autoOpenedRef.current = mode;
    if (canUseNativeFullWebPage()) {
      openNativeFullWebPage(targetHomeUrl, adBlockEnabled);
    }
  }, [adBlockEnabled, mode, targetHomeUrl]);

  useEffect(() => {
    const onFsChange = () => setIsNativeFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setDirectStreamUrl(null);
    if (!activeVideo || !adBlockEnabled) return;

    const resolveCleanStream = async () => {
      for (const base of PIPED_INSTANCES) {
        try {
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 3000);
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
            const audioStream =
              data.audioStreams.find((s) => s.url && s.mimeType?.includes('mp4')) ||
              data.audioStreams[0];
            if (audioStream?.url && !cancelled) {
              setDirectStreamUrl(audioStream.url);
              return;
            }
          } else if (data.videoStreams?.length) {
            const muxed = data.videoStreams.find(
              (s) => s.url && !s.videoOnly && (s.quality === '720p' || s.quality === '480p' || s.quality === '360p')
            );
            if (muxed?.url && !cancelled) {
              setDirectStreamUrl(muxed.url);
              return;
            }
          }
        } catch {
          // fallback cleanly
        }
      }
    };

    resolveCleanStream();
    return () => {
      cancelled = true;
    };
  }, [activeVideo, adBlockEnabled, isMusicMode]);

  const openRealYouTubeHome = () => {
    if (canUseNativeFullWebPage()) {
      openNativeFullWebPage(targetHomeUrl, adBlockEnabled);
      return;
    }
    launchPhonePackageOrUrl(targetPkg, targetHomeUrl);
  };

  const handleSearchOrUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = queryInput.trim();
    if (!raw) {
      openRealYouTubeHome();
      return;
    }
    setFeedback(null);

    const videoId = extractYouTubeId(raw);
    if (videoId) {
      if (canUseNativeFullWebPage()) {
        openNativeFullWebPage(`https://m.youtube.com/watch?v=${videoId}`, adBlockEnabled);
        return;
      }
      const item: YouTubeItem = {
        id: `yt-${videoId}`,
        videoId,
        title: `Video (${videoId})`,
        channel: isMusicMode ? 'YT Müzik' : 'YouTube',
        category: isMusicMode ? 'Müzik' : 'Kayıtlı',
        duration: 'Hazır',
      };
      setActiveVideo(item);
      if (autoFullscreen && !isMusicMode) {
        setIsImmersiveFullscreen(true);
      }
      return;
    }

    if (canUseNativeFullWebPage()) {
      const searchUrl = isMusicMode
        ? `https://music.youtube.com/search?q=${encodeURIComponent(raw)}`
        : `https://m.youtube.com/results?search_query=${encodeURIComponent(raw)}`;
      openNativeFullWebPage(searchUrl, adBlockEnabled);
      return;
    }

    setSearching(true);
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
            const mins =
              entry.duration && entry.duration > 0
                ? `${Math.floor(entry.duration / 60)}:${String(entry.duration % 60).padStart(2, '0')}`
                : 'Canlı';
            parsed.push({
              id: `yt-s-${match[1]}`,
              videoId: match[1],
              title: entry.title,
              channel: entry.uploaderName || 'YouTube',
              category: isMusicMode ? 'Müzik' : 'Kayıtlı',
              duration: mins,
            });
            if (parsed.length >= 12) break;
          }
          if (parsed.length > 0) {
            found = parsed;
            break;
          }
        } catch {
          // next
        }
      }
      if (found.length > 0) {
        setSearchResults(found);
      } else {
        setFeedback('Doğrudan YouTube uygulamasını veya web ana ekranını açabilirsiniz.');
      }
    } finally {
      setSearching(false);
    }
  };

  const embedHost = adBlockEnabled ? 'https://www.youtube-nocookie.com' : 'https://www.youtube.com';

  if (isImmersiveFullscreen && activeVideo) {
    const embedSrc = `${embedHost}/embed/${activeVideo.videoId}?autoplay=1&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1&fs=1`;
    return (
      <div
        ref={fullscreenStageRef}
        className="fixed inset-0 z-50 flex h-dvh w-screen flex-col overflow-hidden bg-black"
      >
        {adBlockEnabled && directStreamUrl ? (
          <video
            src={directStreamUrl}
            controls
            autoPlay
            playsInline
            className="h-full w-full bg-black object-contain"
          />
        ) : (
          <iframe
            src={embedSrc}
            title={activeVideo.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            className="h-full w-full border-0"
          />
        )}

        <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-2 bg-gradient-to-b from-black/85 to-transparent px-4 py-3 text-white">
          <button
            type="button"
            onClick={() => {
              setIsImmersiveFullscreen(false);
              if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
              onReturnCockpit();
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/15 px-3 text-xs font-semibold text-white backdrop-blur-md hover:bg-white/25"
          >
            <Home className="h-4 w-4" />
            <span>Kokpit</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const el = fullscreenStageRef.current;
                if (!el) return;
                if (document.fullscreenElement) {
                  document.exitFullscreen().catch(() => {});
                } else {
                  el.requestFullscreen?.().catch(() => {});
                }
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white"
            >
              {isNativeFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              <span>{isNativeFullscreen ? 'Küçült' : 'Tam Ekran'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsImmersiveFullscreen(false);
                if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
              }}
              className="flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-white/15 text-white"
              aria-label="Tam ekrandan çık"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-full flex-col gap-4 overflow-x-hidden">
      {/* Clean Empty YouTube Home Card — NO Pre-listed Default Video Feed */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                isMusicMode ? 'bg-rose-600 text-white' : 'bg-red-600 text-white'
              }`}
            >
              {isMusicMode ? <Music2 className="h-6 w-6" /> : <Youtube className="h-6 w-6" />}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                {isMusicMode ? 'YT Müzik' : 'YouTube'}
              </h1>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                Kendi hesabınız ve boş ana ekran ile doğrudan açılır
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openRealYouTubeHome}
            className={`inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-2xl px-5 text-sm font-semibold text-white transition-colors active:scale-[0.98] ${
              isMusicMode ? 'bg-rose-600 hover:bg-rose-700' : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            <ExternalLink className="h-4 w-4" />
            <span>{isMusicMode ? 'YT Müzik Aç' : "YouTube'u Aç"}</span>
          </button>
        </div>

        {/* Search or Paste Direct Link */}
        <form onSubmit={handleSearchOrUrl} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            {queryInput.includes('http') || queryInput.includes('youtu') ? (
              <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-500" />
            ) : (
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            )}
            <input
              type="text"
              value={queryInput}
              onChange={(e) => {
                setQueryInput(e.target.value);
                if (!e.target.value.trim()) setSearchResults([]);
              }}
              placeholder={
                isMusicMode
                  ? 'YT Müzik’te ara veya bağlantı yapıştır...'
                  : 'YouTube’da ara veya video bağlantısı yapıştır...'
              }
              className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-red-500 dark:border-white/10 dark:bg-[#090C12] dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{searching ? 'Aranıyor...' : 'Git'}</span>
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-white/8">
          <button
            type="button"
            onClick={onToggleAdBlock}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors ${
              adBlockEnabled
                ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Reklam Engelleyici: {adBlockEnabled ? 'Açık' : 'Kapalı'}</span>
          </button>

          {searchResults.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSearchResults([]);
                setQueryInput('');
              }}
              className="text-xs font-semibold text-blue-500 hover:text-blue-400"
            >
              Sonuçları Temizle
            </button>
          )}
        </div>

        {feedback && (
          <p className="mt-2 text-xs font-medium text-blue-500">{feedback}</p>
        )}
      </div>

      {/* Player appears ONLY when user searches/pastes a video */}
      {activeVideo && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-black dark:border-white/10">
          <div className="aspect-video w-full bg-black">
            {adBlockEnabled && directStreamUrl ? (
              <video
                src={directStreamUrl}
                controls
                autoPlay
                playsInline
                className="h-full w-full bg-black object-contain"
              />
            ) : (
              <iframe
                src={`${embedHost}/embed/${activeVideo.videoId}?autoplay=1&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1&fs=1`}
                title={activeVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                className="h-full w-full border-0"
              />
            )}
          </div>
          <div className="flex items-center justify-between gap-3 bg-[#101520] px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src={ENDCAR_LOGO_SRC}
                alt="ENDCAR"
                referrerPolicy="no-referrer"
                className="h-7 w-7 shrink-0 rounded-lg bg-white object-cover p-0.5"
              />
              <p className="truncate text-sm font-semibold">{activeVideo.title}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setIsImmersiveFullscreen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Tam Ekran</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label="Oynatıcıyı kapat"
                className="flex h-[38px] w-[38px] items-center justify-center rounded-xl bg-white/10 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search results appear ONLY after explicit user search */}
      {searchResults.length > 0 && (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {searchResults.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveVideo(item);
                if (autoFullscreen && !isMusicMode) setIsImmersiveFullscreen(true);
              }}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-2.5 text-left transition-colors hover:border-red-500/40 dark:border-white/10 dark:bg-[#111620]"
            >
              <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-xl bg-black">
                <img
                  src={`https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-xs font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </p>
                <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {item.channel} · {item.duration}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
