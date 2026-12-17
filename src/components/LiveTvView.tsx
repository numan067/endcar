import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Expand,
  Heart,
  ListVideo,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  Search,
  Tv,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { IPTV_TR_PUBLIC_URL } from '../data/defaults';
import type { ScreenMode, TvChannel } from '../types/endcar';
import { launchPhonePackageOrUrl } from '../utils/nativeBridge';
import { ENDCAR_LOGO_SRC } from './PWAInstallButton';

interface LiveTvViewProps {
  channels: TvChannel[];
  activeChannel: TvChannel;
  favoriteIds: string[];
  screenMode: ScreenMode;
  autoFullscreen: boolean;
  onSelectChannel: (channel: TvChannel) => void;
  onToggleFavorite: (id: string) => void;
  onAddChannels: (newChannels: TvChannel[]) => void;
  onRemoveCustomChannel: (id: string) => void;
  onToggleScreenMode: () => void;
}

const CATEGORIES: Array<'Tümü' | 'Favoriler' | TvChannel['category']> = [
  'Tümü',
  'Favoriler',
  'Ulusal',
  'Haber',
  'Belgesel',
  'Spor',
  'Müzik',
  'Çocuk',
  'Özel',
];

export function parseM3U(content: string): TvChannel[] {
  const lines = content.split(/\r?\n/);
  const parsed: TvChannel[] = [];
  let pendingName = '';
  let pendingGroup = 'Özel';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith('#EXTINF:')) {
      const commaIdx = line.lastIndexOf(',');
      pendingName = commaIdx !== -1 ? line.slice(commaIdx + 1).trim() : 'IPTV Kanalı';
      const groupMatch = line.match(/group-title="([^"]+)"/i);
      pendingGroup = groupMatch ? groupMatch[1] : 'Özel';
    } else if (!line.startsWith('#') && /^https?:\/\//i.test(line)) {
      const cleanName = pendingName || `Kanal ${parsed.length + 1}`;
      const mappedCategory: TvChannel['category'] =
        /haber|news/i.test(pendingGroup) || /haber|tv\s*100|halk|sözcü|tele1|global|bloomberg|ntv|cnn/i.test(cleanName)
          ? 'Haber'
          : /spor|sport/i.test(pendingGroup) || /spor/i.test(cleanName)
            ? 'Spor'
            : /belgesel|doc|kültür/i.test(pendingGroup) || /belgesel/i.test(cleanName)
              ? 'Belgesel'
              : /müzik|music/i.test(pendingGroup) || /müzik|power|kral|dream|number/i.test(cleanName)
                ? 'Müzik'
                : /çocuk|kids/i.test(pendingGroup) || /çocuk|minika|cartoon/i.test(cleanName)
                  ? 'Çocuk'
                  : /trt|atv|show|kanal|star|now|fox|tv8|beyaz|ulusal/i.test(cleanName)
                    ? 'Ulusal'
                    : 'Özel';

      parsed.push({
        id: `m3u-${parsed.length}-${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)}`,
        name: cleanName.slice(0, 48),
        category: mappedCategory,
        streamUrl: line,
        streamType: 'hls',
        shortCode: cleanName.replace(/[^A-Za-z0-9ÇĞİÖŞÜçğıöşü]/g, '').slice(0, 4).toUpperCase() || 'TV',
        description: `${pendingGroup} · Canlı Akış`,
        isCustom: true,
      });
      pendingName = '';
    }
    if (parsed.length >= 250) break;
  }
  return parsed;
}

export const LiveTvView: React.FC<LiveTvViewProps> = ({
  channels,
  activeChannel,
  favoriteIds,
  screenMode,
  autoFullscreen,
  onSelectChannel,
  onToggleFavorite,
  onAddChannels,
  onRemoveCustomChannel,
  onToggleScreenMode,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerWrapperRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hideBarTimerRef = useRef<number | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<'Tümü' | 'Favoriler' | TvChannel['category']>('Tümü');
  const [searchQuery, setSearchQuery] = useState('');
  const [status, setStatus] = useState<'loading' | 'playing' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Full car display edge-to-edge mode & cover/contain aspect toggle
  const [isImmersiveFullscreen, setIsImmersiveFullscreen] = useState<boolean>(false);
  const [fillScreen, setFillScreen] = useState<boolean>(true);
  const [controlsVisible, setControlsVisible] = useState<boolean>(true);

  const [showAddModal, setShowAddModal] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [importingPublic, setImportingPublic] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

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
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsImmersiveFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (hideBarTimerRef.current) window.clearTimeout(hideBarTimerRef.current);
    };
  }, [isImmersiveFullscreen]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeChannel) return;

    let hls: Hls | null = null;
    let cancelled = false;
    setStatus('loading');
    setErrorMessage(null);

    const handleCanPlay = () => {
      if (cancelled) return;
      video
        .play()
        .then(() => {
          if (!cancelled) setStatus('playing');
        })
        .catch(() => {
          video.muted = true;
          setIsMuted(true);
          video
            .play()
            .then(() => {
              if (!cancelled) setStatus('playing');
            })
            .catch(() => {
              if (!cancelled) {
                setStatus('error');
                setErrorMessage('Oynatma başlatılamadı. Tekrar dene düğmesine dokunun.');
              }
            });
        });
    };

    if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 30,
      });
      hls.loadSource(activeChannel.streamUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, handleCanPlay);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal && !cancelled) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            setStatus('error');
            setErrorMessage(
              'Yayın akışı şu an erişilemiyor veya tarayıcı CORS kısıtlaması uyguluyor. Başka bir kanal seçebilir ya da kendi .m3u8 bağlantınızı ekleyebilirsiniz.'
            );
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls?.recoverMediaError();
          } else {
            setStatus('error');
            setErrorMessage('Bu yayın formatı tarayıcıda açılamadı.');
          }
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = activeChannel.streamUrl;
      video.addEventListener('loadedmetadata', handleCanPlay);
      video.addEventListener('error', () => {
        if (!cancelled) {
          setStatus('error');
          setErrorMessage('Canlı yayın akışı yüklenemedi.');
        }
      });
    } else {
      setStatus('error');
      setErrorMessage('Bu tarayıcı HLS canlı yayın akışlarını desteklemiyor.');
    }

    return () => {
      cancelled = true;
      if (hls) {
        hls.destroy();
      }
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [activeChannel, reloadNonce]);

  const filteredChannels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return channels.filter((ch) => {
      if (selectedCategory === 'Favoriler' && !favoriteIds.includes(ch.id)) return false;
      if (selectedCategory !== 'Tümü' && selectedCategory !== 'Favoriler' && ch.category !== selectedCategory) {
        return false;
      }
      if (q && !ch.name.toLowerCase().includes(q) && !ch.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [channels, favoriteIds, searchQuery, selectedCategory]);

  const handleToggleMute = () => {
    if (!videoRef.current) return;
    const next = !isMuted;
    videoRef.current.muted = next;
    setIsMuted(next);
  };

  const enterFullScreen = () => {
    setIsImmersiveFullscreen(true);
    const el = playerWrapperRef.current;
    if (el && !document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  };

  const exitFullScreen = () => {
    setIsImmersiveFullscreen(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleChannelClick = (ch: TvChannel) => {
    onSelectChannel(ch);
    if (autoFullscreen) {
      enterFullScreen();
    }
  };

  const currentIdx = channels.findIndex((c) => c.id === activeChannel.id);
  const switchChannelBy = (delta: number) => {
    if (channels.length === 0) return;
    const next = channels[(currentIdx + delta + channels.length) % channels.length];
    onSelectChannel(next);
    revealControlsTemporarily();
  };

  const handleAddSingleStream = (e: React.FormEvent) => {
    e.preventDefault();
    const url = customUrl.trim();
    const name = customName.trim() || 'Özel IPTV Kanalı';
    if (!/^https?:\/\//i.test(url)) {
      setImportFeedback('Lütfen https:// ile başlayan geçerli bir .m3u8 yayın adresi girin.');
      return;
    }
    const newCh: TvChannel = {
      id: `custom-tv-${Date.now()}`,
      name,
      category: 'Özel',
      streamUrl: url,
      streamType: 'hls',
      shortCode: name.slice(0, 4).toUpperCase(),
      description: 'Kullanıcı IPTV Akışı',
      isCustom: true,
    };
    onAddChannels([newCh]);
    handleChannelClick(newCh);
    setCustomName('');
    setCustomUrl('');
    setImportFeedback(null);
    setShowAddModal(false);
  };

  const handleImportPublicTrList = async () => {
    setImportingPublic(true);
    setImportFeedback(null);
    try {
      const res = await fetch(IPTV_TR_PUBLIC_URL);
      if (!res.ok) throw new Error('Liste alınamadı');
      const text = await res.text();
      const parsed = parseM3U(text);
      if (parsed.length === 0) {
        setImportFeedback('Listede uyumlu kanal bulunamadı.');
      } else {
        onAddChannels(parsed);
        setImportFeedback(`${parsed.length} açık Türkiye IPTV kanalı eklendi.`);
        setSelectedCategory('Tümü');
      }
    } catch {
      setImportFeedback('Açık IPTV listesine şu an ulaşılamadı. Yerel .m3u dosyası yükleyebilirsiniz.');
    } finally {
      setImportingPublic(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const parsed = parseM3U(content);
      if (parsed.length > 0) {
        onAddChannels(parsed);
        setImportFeedback(`${parsed.length} kanal dosyanızdan içe aktarıldı.`);
        setShowAddModal(false);
      } else {
        setImportFeedback('Dosyada geçerli .m3u8 yayın bağlantısı bulunamadı.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const isSplit = screenMode === 'split';

  return (
    <div className={`grid w-full max-w-full gap-6 overflow-x-hidden ${isSplit ? 'lg:grid-cols-12' : 'grid-cols-1'}`}>
      {/* Primary Video Stage — seamlessly becomes fixed inset-0 h-dvh w-screen in Fullscreen without unmounting <video> */}
      <div className={isSplit ? 'min-w-0 lg:col-span-7 xl:col-span-8' : 'col-span-1 min-w-0'}>
        <div
          ref={playerWrapperRef}
          onMouseMove={isImmersiveFullscreen ? revealControlsTemporarily : undefined}
          onClick={isImmersiveFullscreen ? revealControlsTemporarily : undefined}
          className={
            isImmersiveFullscreen
              ? 'fixed inset-0 z-50 flex h-dvh w-screen flex-col bg-black'
              : 'relative overflow-hidden rounded-2xl border border-slate-200 bg-black dark:border-white/10'
          }
        >
          <div className={isImmersiveFullscreen ? 'relative h-full w-full bg-black' : 'relative aspect-video w-full bg-black'}>
            <video
              ref={videoRef}
              className={`h-full w-full ${
                isImmersiveFullscreen && fillScreen ? 'object-cover' : 'object-contain'
              }`}
              playsInline
              controls={!isImmersiveFullscreen}
              muted={isMuted}
            />

            {/* Floating Auto-Hiding Fullscreen Bar */}
            {isImmersiveFullscreen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className={`fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-3 bg-gradient-to-b from-black/90 via-black/60 to-transparent px-4 py-3 text-white transition-opacity duration-200 ${
                  controlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={ENDCAR_LOGO_SRC}
                    alt="ENDCAR"
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 shrink-0 object-contain"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{activeChannel.name}</p>
                    <p className="truncate text-xs text-slate-300">
                      {activeChannel.category} · Komple Tam Ekran
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => switchChannelBy(-1)}
                    aria-label="Önceki kanal"
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => switchChannelBy(1)}
                    aria-label="Sonraki kanal"
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={isMuted ? 'Sesi aç' : 'Sesi kapat'}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                  >
                    {isMuted ? <VolumeX className="h-4 w-4 text-blue-400" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFillScreen((f) => !f)}
                    className="hidden min-h-[44px] items-center gap-1.5 rounded-xl bg-white/15 px-3 text-xs font-semibold text-white backdrop-blur-md hover:bg-white/25 sm:inline-flex whitespace-nowrap"
                  >
                    <Expand className="h-4 w-4" />
                    <span>{fillScreen ? 'Ekranı Doldur' : 'Orantılı'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={exitFullScreen}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                  >
                    <ListVideo className="h-4 w-4" />
                    <span>Kanallar</span>
                  </button>
                </div>
              </div>
            )}

            {status === 'loading' && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-6 text-center">
                <RefreshCw className="h-8 w-8 animate-spin text-blue-500" />
                <p className="mt-3 text-sm font-medium text-white">
                  {activeChannel.name} canlı yayına bağlanıyor...
                </p>
              </div>
            )}

            {status === 'error' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0D11]/95 p-6 text-center">
                <Tv className="h-10 w-10 text-slate-500" />
                <p className="mt-3 max-w-md text-sm font-medium text-slate-200">{activeChannel.name}</p>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
                  {errorMessage}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setReloadNonce((n) => n + 1)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Tekrar Dene
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exitFullScreen();
                      setShowAddModal(true);
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10"
                  >
                    <Plus className="h-4 w-4" />
                    IPTV / M3U Ekle
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      launchPhonePackageOrUrl(
                        undefined,
                        `https://www.google.com/search?q=${encodeURIComponent(activeChannel.name + ' canlı izle')}`,
                        true,
                        activeChannel.name
                      )
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10"
                  >
                    <Tv className="h-4 w-4" />
                    Web Oynatıcıda Aç
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Standard Player Action Bar (hidden when immersive fullscreen covers screen) */}
          {!isImmersiveFullscreen && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#12161D] px-4 py-3 text-white">
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold tracking-tight">{activeChannel.name}</h2>
                <p className="truncate text-xs text-slate-400">
                  {activeChannel.category} · {activeChannel.description}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(activeChannel.id)}
                  aria-label="Favorilere ekle"
                  className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition-colors ${
                    favoriteIds.includes(activeChannel.id)
                      ? 'border-blue-500/40 bg-blue-500/15 text-blue-400'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Heart
                    className="h-4 w-4"
                    fill={favoriteIds.includes(activeChannel.id) ? 'currentColor' : 'none'}
                  />
                </button>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={isMuted ? 'Sesi aç' : 'Sesi kapat'}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/10"
                >
                  {isMuted ? <VolumeX className="h-4 w-4 text-blue-400" /> : <Volume2 className="h-4 w-4" />}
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
                  aria-label="Komple tam ekran"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
                >
                  <Maximize2 className="h-4 w-4" />
                  <span>Komple Tam Ekran</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Channel List Panel */}
      <div className={isSplit ? 'min-w-0 lg:col-span-5 xl:col-span-4' : 'col-span-1 min-w-0'}>
        <div className="flex h-full min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#13171F]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Canlı TV Kanalları
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {channels.length} kanal · HLS & IPTV destekli
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>M3U Ekle</span>
            </button>
          </div>

          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Kanal ara..."
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-blue-500 dark:border-white/10 dark:bg-[#0D1016] dark:text-slate-100"
            />
          </div>

          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => (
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

          <div className="mt-3 max-h-[420px] flex-1 divide-y divide-slate-100 overflow-y-auto pr-1 dark:divide-white/5">
            {filteredChannels.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Bu kategoride kanal bulunamadı.
              </div>
            ) : (
              filteredChannels.map((ch) => {
                const isActive = ch.id === activeChannel.id;
                const isFav = favoriteIds.includes(ch.id);
                return (
                  <div
                    key={ch.id}
                    className={`flex min-h-[60px] items-center justify-between gap-3 rounded-xl px-2 py-2.5 transition-colors ${
                      isActive
                        ? 'bg-blue-500/12 dark:bg-blue-500/15'
                        : 'hover:bg-slate-50 dark:hover:bg-white/5'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleChannelClick(ch)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div
                        className={`flex h-11 w-14 shrink-0 items-center justify-center rounded-xl font-mono-tabular text-xs font-bold ${
                          isActive
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-700 dark:bg-white/8 dark:text-slate-200'
                        }`}
                      >
                        {ch.shortCode}
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-semibold ${
                            isActive
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {ch.name}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {ch.category} · {ch.description}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(ch.id)}
                        aria-label={`${ch.name} favori`}
                        className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                          isFav
                            ? 'text-blue-500'
                            : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                        }`}
                      >
                        <Heart className="h-4 w-4" fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                      {ch.isCustom && (
                        <button
                          type="button"
                          onClick={() => onRemoveCustomChannel(ch.id)}
                          aria-label={`${ch.name} sil`}
                          className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-red-500"
                        >
                          <X className="h-4 w-4" />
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

      {/* Add IPTV / M3U Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-white/10 dark:bg-[#141820] dark:text-slate-100">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-lg font-semibold">IPTV Kanalı veya M3U Listesi Ekle</h3>
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  setImportFeedback(null);
                }}
                aria-label="Kapat"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddSingleStream} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Kanal Adı
                </label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Örn: Show TV, Spor Kanalı"
                  className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#0D1016]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Yayın Adresi (.m3u8 HLS URL)
                </label>
                <input
                  type="url"
                  required
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://ornek.com/canli/master.m3u8"
                  className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#0D1016]"
                />
              </div>

              <button
                type="submit"
                className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-blue-600 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                Kanalı Ekle ve Tam Ekran Oynat
              </button>
            </form>

            <div className="my-5 border-t border-slate-200 dark:border-white/10" />

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={importingPublic}
                onClick={handleImportPublicTrList}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
              >
                <Download className="h-4 w-4 shrink-0 text-blue-500" />
                <span>{importingPublic ? 'Yükleniyor...' : 'Açık TR IPTV Yükle'}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
              >
                <Upload className="h-4 w-4 shrink-0 text-blue-500" />
                <span>.M3U Dosyası Seç</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".m3u,.m3u8,text/plain"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>

            {importFeedback && (
              <p className="mt-4 text-center text-xs font-medium text-blue-500">{importFeedback}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
