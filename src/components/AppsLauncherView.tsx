import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Check,
  Clock,
  Expand,
  ExternalLink,
  Film,
  Fuel,
  Globe,
  MapPin,
  Maximize2,
  MessageCircle,
  Minimize2,
  Music2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Smartphone,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { PHONE_APP_CATALOG } from '../data/defaults';
import type { AppShortcut, InstalledPhoneApp } from '../types/endcar';
import {
  fetchPhoneInstalledApps,
  isAndroidApkBridgeAvailable,
  launchPhonePackageOrUrl,
} from '../utils/nativeBridge';
import { ENDCAR_LOGO_SRC } from './PWAInstallButton';

interface AppsLauncherViewProps {
  shortcuts: AppShortcut[];
  onAddShortcut: (shortcut: AppShortcut) => void;
  onRemoveShortcut: (id: string) => void;
}

const NOTES_STORAGE_KEY = 'endcar_car_notes_v1';

interface CarNote {
  id: string;
  text: string;
  createdAt: string;
}

interface ActiveFullscreenApp {
  name: string;
  url: string;
  mode: 'video' | 'hls' | 'iframe';
}

function detectMediaMode(url: string): ActiveFullscreenApp['mode'] {
  const lower = url.toLowerCase();
  if (lower.includes('.m3u8')) return 'hls';
  if (/\.(mp4|webm|ogg|mov)(\?|$)/i.test(lower)) return 'video';
  return 'iframe';
}

function normalizeEmbedUrl(raw: string): string {
  const trimmed = raw.trim();
  const full = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(full);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '').slice(0, 11);
      if (/^[a-zA-Z0-9_-]{11}$/.test(id)) {
        return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1&fs=1`;
      }
    }
    if (u.hostname.includes('youtube.com') && u.searchParams.get('v')) {
      const id = u.searchParams.get('v')!.slice(0, 11);
      return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1&fs=1`;
    }
    if (u.hostname.includes('vimeo.com') && !u.hostname.includes('player.vimeo.com')) {
      const match = u.pathname.match(/\/(\d+)/);
      if (match) return `https://player.vimeo.com/video/${match[1]}?autoplay=1`;
    }
  } catch {
    return full;
  }
  return full;
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.72);
  } catch {
    // audio context blocked
  }
}

export const AppsLauncherView: React.FC<AppsLauncherViewProps> = ({
  shortcuts,
  onAddShortcut,
  onRemoveShortcut,
}) => {
  const [activeTool, setActiveTool] = useState<'fuel' | 'drive-timer' | 'notes'>('drive-timer');
  const [categoryFilter, setCategoryFilter] = useState<'Tümü' | AppShortcut['category']>('Tümü');

  // Phone App Picker Modal ("Telefondan Uygulama Ekle")
  const [showPhonePicker, setShowPhonePicker] = useState(false);
  const [phoneSearch, setPhoneSearch] = useState('');
  const [deviceApps, setDeviceApps] = useState<InstalledPhoneApp[]>([]);
  const [newName, setNewName] = useState('');
  const [newUrlOrPkg, setNewUrlOrPkg] = useState('');
  const [newCategory, setNewCategory] = useState<AppShortcut['category']>('Sosyal');

  // WhatsApp Quick Message Composer
  const [waPhone, setWaPhone] = useState('');
  const [waText, setWaText] = useState('Yoldayım, birazdan oradayım.');

  // Direct Universal Fullscreen Video / Web Launcher
  const [quickVideoUrl, setQuickVideoUrl] = useState('');
  const [fullscreenApp, setFullscreenApp] = useState<ActiveFullscreenApp | null>(null);
  const [fillScreen, setFillScreen] = useState(true);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isNativeFs, setIsNativeFs] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hideBarTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (showPhonePicker) {
      const installed = fetchPhoneInstalledApps();
      setDeviceApps(installed);
    }
  }, [showPhonePicker]);

  const revealControlsTemporarily = () => {
    setControlsVisible(true);
    if (hideBarTimerRef.current) window.clearTimeout(hideBarTimerRef.current);
    hideBarTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 3200);
  };

  useEffect(() => {
    const onFsChange = () => setIsNativeFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!fullscreenApp) return;
    revealControlsTemporarily();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFullscreenApp(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (hideBarTimerRef.current) window.clearTimeout(hideBarTimerRef.current);
    };
  }, [fullscreenApp]);

  useEffect(() => {
    if (!fullscreenApp || fullscreenApp.mode === 'iframe') return;
    const video = videoRef.current;
    if (!video) return;
    let hls: Hls | null = null;

    if (fullscreenApp.mode === 'hls' && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true });
      hls.loadSource(fullscreenApp.url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {});
      });
    } else {
      video.src = fullscreenApp.url;
      video.play().catch(() => {});
    }

    return () => {
      if (hls) hls.destroy();
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [fullscreenApp]);

  const launchInFullscreen = (name: string, rawUrl: string, packageName?: string) => {
    // If this shortcut represents a native phone app & we're inside ENDCAR APK, launch native app directly!
    if (packageName && isAndroidApkBridgeAvailable()) {
      const ok = launchPhonePackageOrUrl(packageName, rawUrl);
      if (ok) return;
    }
    // For social/external sites that block iframe embedding (WhatsApp, Instagram, Maps), open externally cleanly
    if (
      /wa\.me|whatsapp\.com|instagram\.com|facebook\.com|x\.com|twitter\.com|tiktok\.com|t\.me|telegram\.org|google\.com\/maps|yandex\.com/i.test(
        rawUrl
      )
    ) {
      launchPhonePackageOrUrl(packageName, rawUrl);
      return;
    }

    const normalized = normalizeEmbedUrl(rawUrl);
    const mode = detectMediaMode(normalized);
    setFullscreenApp({ name, url: normalized, mode });
    window.setTimeout(() => {
      const el = stageRef.current;
      if (el && !document.fullscreenElement && el.requestFullscreen) {
        el.requestFullscreen().catch(() => {});
      }
    }, 40);
  };

  const closeFullscreenApp = () => {
    setFullscreenApp(null);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const toggleNativeFs = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  };

  const handleQuickLaunchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickVideoUrl.trim()) return;
    launchInFullscreen('Tam Ekran Video / Web', quickVideoUrl.trim());
    setQuickVideoUrl('');
  };

  // Built-in Tool 1: Fuel Calculator
  const [distanceKm, setDistanceKm] = useState('320');
  const [consumption, setConsumption] = useState('6.8');
  const [fuelPrice, setFuelPrice] = useState('44.50');
  const [passengers, setPassengers] = useState('2');

  const distVal = Math.max(0, parseFloat(distanceKm) || 0);
  const consVal = Math.max(0, parseFloat(consumption) || 0);
  const priceVal = Math.max(0, parseFloat(fuelPrice) || 0);
  const passVal = Math.max(1, parseInt(passengers, 10) || 1);
  const totalLiters = (distVal * consVal) / 100;
  const totalCost = totalLiters * priceVal;
  const costPerKm = distVal > 0 ? totalCost / distVal : 0;
  const perPerson = totalCost / passVal;

  // Built-in Tool 2: Drive Timer
  const [timerSeconds, setTimerSeconds] = useState(15 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!timerRunning) return;
    intervalRef.current = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setTimerFinished(true);
          playGentleChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [timerRunning]);

  const setPresetMinutes = (mins: number) => {
    setTimerRunning(false);
    setTimerFinished(false);
    setTimerSeconds(mins * 60);
  };

  const formattedTimer = `${String(Math.floor(timerSeconds / 60)).padStart(2, '0')}:${String(
    timerSeconds % 60
  ).padStart(2, '0')}`;

  // Built-in Tool 3: Car Notes
  const [notes, setNotes] = useState<CarNote[]>(() => {
    try {
      const saved = localStorage.getItem(NOTES_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [
      { id: 'note-1', text: 'AVM Otopark: -2. Kat, B-14 kolonu', createdAt: 'Örnek' },
      { id: 'note-2', text: 'Lastik basıncı: Ön 33 PSI / Arka 32 PSI', createdAt: 'Örnek' },
    ];
  });
  const [noteInput, setNoteInput] = useState('');

  const saveNotes = (next: CarNote[]) => {
    setNotes(next);
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const text = noteInput.trim();
    if (!text) return;
    const now = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    saveNotes([{ id: `note-${Date.now()}`, text, createdAt: now }, ...notes]);
    setNoteInput('');
  };

  const handleAddCatalogOrDeviceApp = (app: InstalledPhoneApp) => {
    const alreadyAdded = shortcuts.some(
      (s) =>
        (app.packageName && s.packageName === app.packageName) ||
        s.name.toLowerCase() === app.name.toLowerCase()
    );
    if (alreadyAdded) return;

    onAddShortcut({
      id: `phone-app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: app.name,
      subtitle: app.packageName ? 'Telefon Uygulaması' : app.category || 'Uygulama',
      url: app.fallbackUrl || `https://play.google.com/store/apps/details?id=${app.packageName}`,
      packageName: app.packageName,
      iconDataUrl: app.iconDataUrl,
      category: app.category || 'Web',
      accent: app.accent || '#2563EB',
      isCustom: true,
    });
  };

  const handleCreateCustomShortcut = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = newUrlOrPkg.trim();
    if (!newName.trim() || !raw) return;

    const looksLikePackage = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i.test(raw) && !raw.includes('/');
    onAddShortcut({
      id: `app-custom-${Date.now()}`,
      name: newName.trim(),
      subtitle: looksLikePackage ? 'Android Paket' : newCategory,
      url: looksLikePackage
        ? `https://play.google.com/store/apps/details?id=${raw}`
        : /^https?:\/\//i.test(raw)
          ? raw
          : `https://${raw}`,
      packageName: looksLikePackage ? raw : undefined,
      category: newCategory,
      accent: '#2563EB',
      isCustom: true,
    });
    setNewName('');
    setNewUrlOrPkg('');
    setShowPhonePicker(false);
  };

  const handleSendWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = waPhone.replace(/\D/g, '');
    const normalizedPhone = digits.startsWith('0') ? `90${digits.slice(1)}` : digits;
    const textParam = encodeURIComponent(waText.trim());
    const waUrl = normalizedPhone
      ? `https://wa.me/${normalizedPhone}?text=${textParam}`
      : `https://wa.me/?text=${textParam}`;
    launchPhonePackageOrUrl('com.whatsapp', waUrl);
  };

  const filteredShortcuts = useMemo(() => {
    if (categoryFilter === 'Tümü') return shortcuts;
    return shortcuts.filter((s) => s.category === categoryFilter);
  }, [categoryFilter, shortcuts]);

  const pickerCandidates = useMemo(() => {
    const source = deviceApps.length > 0 ? deviceApps : PHONE_APP_CATALOG;
    const q = phoneSearch.trim().toLowerCase();
    if (!q) return source;
    return source.filter(
      (a) => a.name.toLowerCase().includes(q) || a.packageName.toLowerCase().includes(q)
    );
  }, [deviceApps, phoneSearch]);

  const getShortcutIcon = (app: AppShortcut) => {
    if (app.iconDataUrl) {
      return (
        <img
          src={app.iconDataUrl}
          alt={app.name}
          referrerPolicy="no-referrer"
          className="h-7 w-7 rounded-lg object-cover"
        />
      );
    }
    if (app.builtInTool === 'fuel') return <Fuel className="h-5 w-5" />;
    if (app.builtInTool === 'drive-timer') return <Clock className="h-5 w-5" />;
    if (app.builtInTool === 'notes') return <StickyNote className="h-5 w-5" />;
    if (app.category === 'Navigasyon') return <MapPin className="h-5 w-5" />;
    if (app.category === 'Müzik') return <Music2 className="h-5 w-5" />;
    if (app.category === 'Sosyal') {
      return app.name.toLowerCase().includes('whatsapp') ? (
        <MessageCircle className="h-5 w-5" />
      ) : (
        <Share2 className="h-5 w-5" />
      );
    }
    if (app.url.includes('vimeo') || app.url.includes('video') || app.url.includes('.mp4')) {
      return <Film className="h-5 w-5" />;
    }
    return <Globe className="h-5 w-5" />;
  };

  // Full Edge-to-Edge Video / App Overlay
  if (fullscreenApp) {
    return (
      <div
        ref={stageRef}
        onMouseMove={revealControlsTemporarily}
        onClick={revealControlsTemporarily}
        className="fixed inset-0 z-50 flex h-dvh w-screen flex-col bg-black"
      >
        {fullscreenApp.mode === 'iframe' ? (
          <iframe
            src={fullscreenApp.url}
            title={fullscreenApp.name}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            className="h-full w-full border-0 bg-black"
          />
        ) : (
          <video
            ref={videoRef}
            controls
            playsInline
            autoPlay
            className={`h-full w-full bg-black ${fillScreen ? 'object-cover' : 'object-contain'}`}
          />
        )}

        <button
          type="button"
          onClick={revealControlsTemporarily}
          aria-label="Kontrolleri göster"
          className="fixed left-1/2 top-0 z-50 h-6 w-48 -translate-x-1/2 bg-transparent"
        />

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
              className="h-8 w-8 shrink-0 rounded-lg bg-white object-cover p-0.5"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{fullscreenApp.name}</p>
              <p className="truncate text-xs text-slate-300">ENDCAR Komple Tam Ekran</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {fullscreenApp.mode !== 'iframe' && (
              <button
                type="button"
                onClick={() => setFillScreen((f) => !f)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white/15 px-3 text-xs font-semibold text-white backdrop-blur-md hover:bg-white/25 whitespace-nowrap"
              >
                <Expand className="h-4 w-4" />
                <span>{fillScreen ? 'Ekranı Doldur' : 'Orantılı'}</span>
              </button>
            )}
            <a
              href={fullscreenApp.url}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden min-h-[44px] items-center gap-1.5 rounded-xl bg-white/15 px-3 text-xs font-semibold text-white backdrop-blur-md hover:bg-white/25 sm:inline-flex whitespace-nowrap"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Tarayıcıda Aç</span>
            </a>
            <button
              type="button"
              onClick={toggleNativeFs}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              {isNativeFs ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              <span>{isNativeFs ? 'Pencere' : 'Cihaz Tam Ekran'}</span>
            </button>
            <button
              type="button"
              onClick={closeFullscreenApp}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white/15 px-3.5 text-xs font-semibold text-white backdrop-blur-md hover:bg-white/25 whitespace-nowrap"
            >
              <X className="h-4 w-4" />
              <span>Kapat</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Universal Fullscreen Video / Web App Launcher Bar */}
      <form
        onSubmit={handleQuickLaunchSubmit}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620] sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Film className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-500" />
          <input
            type="text"
            value={quickVideoUrl}
            onChange={(e) => setQuickVideoUrl(e.target.value)}
            placeholder="Video (.mp4, .m3u8, Vimeo, YouTube) veya web adresi yapıştır — tam ekran aç"
            className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12] dark:text-slate-100"
          />
        </div>
        <button
          type="submit"
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Maximize2 className="h-4 w-4" />
          <span>Tam Ekran Aç</span>
        </button>
      </form>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: App Launcher Grid & Phone App Importer */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Uygulamalar, Sosyal Medya ve Telefon Kısayolları
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Telefonunuzdaki uygulamaları ekleyin ve tek dokunuşla başlatın
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPhonePicker(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
              >
                <Smartphone className="h-4 w-4" />
                <span>Telefondan Uygulama Ekle</span>
              </button>
            </div>

            {/* Category Filter Tabs */}
            <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1">
              {(['Tümü', 'Sosyal', 'Müzik', 'Navigasyon', 'Araç', 'Video', 'Web'] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`min-h-[38px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      categoryFilter === cat
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {filteredShortcuts.map((app) => {
                const isSelectedTool = app.builtInTool && activeTool === app.builtInTool;
                if (app.builtInTool) {
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => setActiveTool(app.builtInTool!)}
                      className={`flex min-h-[116px] flex-col items-start justify-between rounded-2xl border p-4 text-left transition-all active:scale-[0.98] ${
                        isSelectedTool
                          ? 'border-blue-500 bg-blue-500/10 dark:bg-blue-500/15'
                          : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-white/8 dark:bg-[#090C12] dark:hover:border-white/20'
                      }`}
                    >
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: app.accent }}
                      >
                        {getShortcutIcon(app)}
                      </div>
                      <div className="mt-3 w-full min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {app.name}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {app.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                }

                return (
                  <div
                    key={app.id}
                    className="group relative flex min-h-[116px] flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50 p-4 transition-all hover:border-blue-500/40 dark:border-white/8 dark:bg-[#090C12] dark:hover:border-blue-500/40"
                  >
                    {app.isCustom && (
                      <button
                        type="button"
                        onClick={() => onRemoveShortcut(app.id)}
                        aria-label={`${app.name} kısayolunu sil`}
                        className="absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-red-500/10 hover:text-red-500"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => launchInFullscreen(app.name, app.url, app.packageName)}
                      className="flex h-full flex-col items-start justify-between text-left"
                    >
                      <div className="flex w-full items-center justify-between">
                        <div
                          className="flex h-11 w-11 items-center justify-center rounded-xl text-white"
                          style={{ backgroundColor: app.iconDataUrl ? '#ffffff' : app.accent }}
                        >
                          {getShortcutIcon(app)}
                        </div>
                        {!app.isCustom && (
                          <ExternalLink className="h-4 w-4 text-slate-400 group-hover:text-blue-500" />
                        )}
                      </div>
                      <div className="mt-3 w-full min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {app.name}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {app.subtitle}
                        </p>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dedicated WhatsApp & Social Quick Hub */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <MessageCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  WhatsApp Hızlı Mesaj &amp; Sosyal Medya
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sürüş sırasında hızlı mesaj gönderin veya sosyal uygulamalara geçin
                </p>
              </div>
            </div>

            <form onSubmit={handleSendWhatsApp} className="mt-4 grid gap-2.5 sm:grid-cols-12">
              <input
                type="tel"
                value={waPhone}
                onChange={(e) => setWaPhone(e.target.value)}
                placeholder="Telefon (05XX... isteğe bağlı)"
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-[#090C12] sm:col-span-4"
              />
              <input
                type="text"
                value={waText}
                onChange={(e) => setWaText(e.target.value)}
                placeholder="Mesajınız..."
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-[#090C12] sm:col-span-5"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 sm:col-span-3 whitespace-nowrap"
              >
                WhatsApp Gönder
              </button>
            </form>

            <div className="mt-3 flex flex-wrap gap-2">
              {['Yoldayım, 10 dk içinde oradayım.', 'Şu an araç kullanıyorum, müsait olunca ararım.', 'Konumumu paylaşıyorum.'].map(
                (preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setWaText(preset)}
                    className="min-h-[36px] rounded-lg bg-slate-100 px-3 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:bg-white/6 dark:text-slate-300 dark:hover:bg-white/12"
                  >
                    {preset}
                  </button>
                )
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-white/8">
              {[
                { name: 'WhatsApp', pkg: 'com.whatsapp', url: 'https://wa.me/' },
                { name: 'Instagram', pkg: 'com.instagram.android', url: 'https://www.instagram.com' },
                { name: 'Telegram', pkg: 'org.telegram.messenger', url: 'https://web.telegram.org' },
                { name: 'X (Twitter)', pkg: 'com.twitter.android', url: 'https://x.com' },
                { name: 'TikTok', pkg: 'com.zhiliaoapp.musically', url: 'https://www.tiktok.com' },
                { name: 'Facebook', pkg: 'com.facebook.katana', url: 'https://www.facebook.com' },
              ].map((soc) => (
                <button
                  key={soc.name}
                  type="button"
                  onClick={() => launchPhonePackageOrUrl(soc.pkg, soc.url)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-800 hover:border-blue-500/40 dark:border-white/10 dark:bg-[#090C12] dark:text-slate-200"
                >
                  <span>{soc.name}</span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Right: Active Built-in Cockpit Tool */}
        <div className="lg:col-span-5">
          <div className="h-full rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620]">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#090C12]">
              <button
                type="button"
                onClick={() => setActiveTool('drive-timer')}
                className={`min-h-[40px] flex-1 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTool === 'drive-timer'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Sürüş Sayacı
              </button>
              <button
                type="button"
                onClick={() => setActiveTool('fuel')}
                className={`min-h-[40px] flex-1 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTool === 'fuel'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Yakıt Hesabı
              </button>
              <button
                type="button"
                onClick={() => setActiveTool('notes')}
                className={`min-h-[40px] flex-1 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTool === 'notes'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Araç Notları
              </button>
            </div>

            {activeTool === 'drive-timer' && (
              <div className="mt-6 flex flex-col items-center text-center">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Yolculuk ve zamanlayıcı hatırlatıcısı
                </p>
                <div className="mt-4 font-mono-tabular text-6xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {formattedTimer}
                </div>
                {timerFinished && (
                  <p className="mt-2 text-xs font-semibold text-blue-500">
                    Süre doldu. İyi yolculuklar!
                  </p>
                )}

                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {[10, 15, 20, 30, 45].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPresetMinutes(m)}
                      className="min-h-[40px] rounded-xl bg-slate-100 px-3.5 font-mono-tabular text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200 dark:bg-white/6 dark:text-slate-200 dark:hover:bg-white/12"
                    >
                      {m} dk
                    </button>
                  ))}
                </div>

                <div className="mt-6 flex w-full gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setTimerFinished(false);
                      setTimerRunning((r) => !r);
                    }}
                    disabled={timerSeconds === 0}
                    className="flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                  >
                    {timerRunning ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
                    <span>{timerRunning ? 'Duraklat' : 'Başlat'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetMinutes(15)}
                    aria-label="Sıfırla"
                    className="flex min-h-[50px] min-w-[50px] items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {activeTool === 'fuel' && (
              <div className="mt-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                      Mesafe (km)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={distanceKm}
                      onChange={(e) => setDistanceKm(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono-tabular text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                      Tüketim (L / 100 km)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={consumption}
                      onChange={(e) => setConsumption(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono-tabular text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                      Litre Fiyatı (₺)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={fuelPrice}
                      onChange={(e) => setFuelPrice(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono-tabular text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                      Yolcu Sayısı
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={passengers}
                      onChange={(e) => setPassengers(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono-tabular text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 dark:border-white/10">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Toplam Yakıt Maliyeti</p>
                    <p className="mt-1 font-mono-tabular text-2xl font-bold text-blue-500">
                      {totalCost.toFixed(0)} ₺
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Gereken Yakıt</p>
                    <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
                      {totalLiters.toFixed(1)} L
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Kilometre Başı</p>
                    <p className="mt-0.5 font-mono-tabular text-base font-semibold text-slate-700 dark:text-slate-200">
                      {costPerKm.toFixed(2)} ₺/km
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Kişi Başı Pay</p>
                    <p className="mt-0.5 font-mono-tabular text-base font-semibold text-slate-700 dark:text-slate-200">
                      {perPerson.toFixed(0)} ₺
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTool === 'notes' && (
              <div className="mt-5 flex flex-col">
                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Otopark katı, bakım km veya not ekle..."
                    className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                  >
                    Ekle
                  </button>
                </form>

                <div className="mt-4 max-h-[290px] divide-y divide-slate-100 overflow-y-auto dark:divide-white/5">
                  {notes.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-500">Henüz kayıtlı araç notu yok.</p>
                  ) : (
                    notes.map((n) => (
                      <div key={n.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="text-sm text-slate-800 dark:text-slate-100">{n.text}</p>
                          <p className="mt-0.5 font-mono-tabular text-[11px] text-slate-500">{n.createdAt}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => saveNotes(notes.filter((x) => x.id !== n.id))}
                          aria-label="Notu sil"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Telefondan Uygulama Ekleme Modal */}
      {showPhonePicker && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Telefondan Uygulama Ekle"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setShowPhonePicker(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-white/12 dark:bg-[#101520] dark:text-slate-100"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold">Telefondan Uygulama Ekle</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {deviceApps.length > 0
                    ? `Telefonunuzda yüklü ${deviceApps.length} uygulama listelendi`
                    : 'Popüler telefon uygulamalarından seçin veya özel paket/adres ekleyin'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPhonePicker(false)}
                aria-label="Kapat"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative mt-4">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={phoneSearch}
                onChange={(e) => setPhoneSearch(e.target.value)}
                placeholder="Telefon uygulaması ara (WhatsApp, YouTube, Instagram, Haritalar...)"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
              />
            </div>

            <div className="mt-4 grid flex-1 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {pickerCandidates.map((app) => {
                const added = shortcuts.some(
                  (s) =>
                    (app.packageName && s.packageName === app.packageName) ||
                    s.name.toLowerCase() === app.name.toLowerCase()
                );
                return (
                  <button
                    key={app.packageName || app.name}
                    type="button"
                    disabled={added}
                    onClick={() => handleAddCatalogOrDeviceApp(app)}
                    className={`flex min-h-[60px] items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                      added
                        ? 'border-emerald-500/30 bg-emerald-500/8 opacity-75'
                        : 'border-slate-200 bg-slate-50 hover:border-blue-500/50 dark:border-white/10 dark:bg-[#090C12] dark:hover:border-blue-500/50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {app.iconDataUrl ? (
                        <img
                          src={app.iconDataUrl}
                          alt={app.name}
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 shrink-0 rounded-lg bg-white object-cover"
                        />
                      ) : (
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
                          style={{ backgroundColor: app.accent || '#2563EB' }}
                        >
                          {app.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{app.name}</p>
                        <p className="truncate font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                          {app.packageName}
                        </p>
                      </div>
                    </div>
                    {added ? (
                      <Check className="h-4 w-4 shrink-0 text-emerald-500" />
                    ) : (
                      <Plus className="h-4 w-4 shrink-0 text-blue-500" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Custom Package or Web URL Form */}
            <form
              onSubmit={handleCreateCustomShortcut}
              className="mt-4 grid gap-2.5 border-t border-slate-200 pt-4 dark:border-white/10 sm:grid-cols-12"
            >
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Uygulama adı"
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12] sm:col-span-3"
              />
              <input
                type="text"
                required
                value={newUrlOrPkg}
                onChange={(e) => setNewUrlOrPkg(e.target.value)}
                placeholder="Paket (com.whatsapp) veya https://..."
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12] sm:col-span-5"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as AppShortcut['category'])}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs outline-none dark:border-white/10 dark:bg-[#090C12] sm:col-span-2"
              >
                <option value="Sosyal">Sosyal</option>
                <option value="Müzik">Müzik</option>
                <option value="Navigasyon">Navigasyon</option>
                <option value="Video">Video</option>
                <option value="Web">Web</option>
              </select>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 sm:col-span-2"
              >
                Ekle
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
