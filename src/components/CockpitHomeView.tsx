import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Cast,
  ChevronRight,
  Compass,
  Fuel,
  Gauge,
  Globe,
  Grid2x2,
  Home,
  MapPin,
  MessageCircle,
  Mic,
  Music2,
  Navigation,
  Radio as RadioIcon,
  Settings,
  Shield,
  Smartphone,
  Tv,
  Youtube,
} from 'lucide-react';
import cockpitHeroImg from '../assets/images/cockpit_hero_night_1797374135806.jpg';
import radioDialImg from '../assets/images/radio_studio_dial_1797374135150.jpg';
import type {
  AppShortcut,
  EndcarTab,
  MapProvider,
  ParkingSpot,
  RadioStation,
} from '../types/endcar';
import {
  isAndroidAutoCarConnected,
  launchPhonePackageOrUrl,
  openMapHomeOrSearch,
  openMapNavigation,
} from '../utils/nativeBridge';
import { formatTurkishGenitive } from '../utils/turkish';
import { ENDCAR_LOGO_SRC } from './PWAInstallButton';

interface CockpitHomeViewProps {
  driverName: string;
  voiceAlwaysOn: boolean;
  isListening: boolean;
  parkingSpot: ParkingSpot | null;
  preferredMapApp: MapProvider;
  currentStation: RadioStation | null;
  isRadioPlaying: boolean;
  customShortcuts: AppShortcut[];
  speedKmh: number;
  gpsActive: boolean;
  gpsStatusText: string;
  openAppsInEndcar: boolean;
  warpActive?: boolean;
  onNavigate: (tab: EndcarTab) => void;
  onOpenAssistant: () => void;
  onOpenPhoneAppPicker: () => void;
  onOpenWebShortcutModal: () => void;
  onOpenSpeedometer: () => void;
  onOpenVpnSettings?: () => void;
  onParkHereQuick: () => void;
  onSpeakWelcome: () => void;
}

interface FeaturedTile {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  accentClass: string;
  dotColorClass: string;
  bgImage?: string;
  isLivePlaying?: boolean;
  onClick: () => void;
}

interface QuickTile {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconToneClass: string;
  badge?: string;
  onClick: () => void;
}

export const CockpitHomeView: React.FC<CockpitHomeViewProps> = ({
  driverName,
  voiceAlwaysOn,
  isListening,
  parkingSpot,
  preferredMapApp,
  currentStation,
  isRadioPlaying,
  customShortcuts,
  speedKmh,
  gpsActive,
  gpsStatusText,
  openAppsInEndcar,
  warpActive = false,
  onNavigate,
  onOpenAssistant,
  onOpenPhoneAppPicker,
  onOpenWebShortcutModal,
  onOpenSpeedometer,
  onOpenVpnSettings,
  onParkHereQuick,
  onSpeakWelcome,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [carConnected, setCarConnected] = useState(false);
  const [heroSweepSpeed, setHeroSweepSpeed] = useState<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
      setCarConnected(isAndroidAutoCarConnected());
    }, 1000);
    setCarConnected(isAndroidAutoCarConnected());
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let raf = 0;
    const startDelay = window.setTimeout(() => {
      const start = performance.now();
      const upDur = 520;
      const downDur = 540;
      const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

      const frame = (ts: number) => {
        const el = ts - start;
        if (el < upDur) {
          setHeroSweepSpeed(Math.round(ease(el / upDur) * 220));
          raf = window.requestAnimationFrame(frame);
        } else if (el < upDur + downDur) {
          const p = (el - upDur) / downDur;
          setHeroSweepSpeed(Math.round(220 * (1 - ease(p))));
          raf = window.requestAnimationFrame(frame);
        } else {
          setHeroSweepSpeed(null);
        }
      };
      raf = window.requestAnimationFrame(frame);
    }, 260);

    return () => {
      window.clearTimeout(startDelay);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  const timeString = now.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const dateString = now.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
  });

  const hour = now.getHours();
  const baseGreeting =
    hour >= 5 && hour < 12
      ? 'Günaydın'
      : hour >= 12 && hour < 18
        ? 'İyi günler'
        : 'İyi akşamlar';

  const greetingLine = driverName ? `${baseGreeting}, ${driverName}` : baseGreeting;
  const mapSubtitle = preferredMapApp === 'yandex' ? 'Yandex Haritalar' : 'Google Haritalar';

  const handleWhereIsMyCar = () => {
    if (parkingSpot) {
      openMapNavigation(preferredMapApp, parkingSpot.lat, parkingSpot.lng, 'walking');
    } else {
      onNavigate('maps');
    }
  };

  // Mini circular arc calculation for the hero speed widget (0..220 km/h)
  const displaySpeed = heroSweepSpeed !== null ? heroSweepSpeed : gpsActive ? speedKmh : 0;
  const speedRatio = Math.min(1, Math.max(0, displaySpeed / 220));
  const arcRadius = 24;
  const arcCirc = 2 * Math.PI * arcRadius;
  const arcSweep = arcCirc * 0.72;
  const arcFill = arcSweep * speedRatio;

  const featuredTiles: FeaturedTile[] = [
    {
      id: 'radio',
      eyebrow: currentStation ? (isRadioPlaying ? 'CANLI YAYINDA' : 'DURAKLATILDI') : 'SES SİSTEMİ',
      title: 'Radyo',
      subtitle: currentStation ? currentStation.name : 'Türkiye & dünya radyoları',
      icon: <RadioIcon className="h-5 w-5" />,
      accentClass: 'text-amber-400 border-amber-400/25 bg-amber-500/12',
      dotColorClass: isRadioPlaying ? 'bg-amber-400' : 'bg-slate-400/60',
      bgImage: radioDialImg,
      isLivePlaying: isRadioPlaying && Boolean(currentStation),
      onClick: () => onNavigate('radio'),
    },
    {
      id: 'maps',
      eyebrow: 'NAVİGASYON',
      title: 'Harita',
      subtitle: parkingSpot ? `Park kayıtlı · ${parkingSpot.savedAt}` : mapSubtitle,
      icon:
        preferredMapApp === 'yandex' ? (
          <Compass className="h-5 w-5" />
        ) : (
          <Navigation className="h-5 w-5" />
        ),
      accentClass: 'text-sky-400 border-sky-400/25 bg-sky-500/12',
      dotColorClass: gpsActive ? 'bg-emerald-400' : 'bg-sky-400/70',
      onClick: () => onNavigate('maps'),
    },
    {
      id: 'youtube',
      eyebrow: 'VİDEO',
      title: 'YouTube',
      subtitle: 'Reklamsız tam ekran izle',
      icon: <Youtube className="h-5 w-5" />,
      accentClass: 'text-rose-400 border-rose-400/25 bg-rose-500/12',
      dotColorClass: 'bg-rose-400',
      onClick: () => onNavigate('youtube'),
    },
    {
      id: 'tv',
      eyebrow: 'YAYIN',
      title: 'Canlı TV',
      subtitle: 'Ulusal kanallar & IPTV',
      icon: <Tv className="h-5 w-5" />,
      accentClass: 'text-sky-300 border-sky-300/25 bg-sky-400/10',
      dotColorClass: 'bg-sky-400',
      onClick: () => onNavigate('tv'),
    },
  ];

  const secondaryTiles: QuickTile[] = [
    {
      id: 'ytmusic',
      title: 'YT Müzik',
      subtitle: 'Müzik & listeler',
      icon: <Music2 className="h-[18px] w-[18px]" />,
      iconToneClass: 'text-slate-700 dark:text-slate-200',
      onClick: () => onNavigate('ytmusic'),
    },
    {
      id: 'where-is-car',
      title: 'Arabam Nerede',
      subtitle: parkingSpot ? `Park: ${parkingSpot.savedAt}` : 'Konum kaydet',
      icon: <MapPin className="h-[18px] w-[18px]" />,
      iconToneClass: parkingSpot ? 'text-emerald-500 dark:text-emerald-400' : 'text-amber-500 dark:text-amber-400',
      badge: parkingSpot ? 'Kayıtlı' : undefined,
      onClick: handleWhereIsMyCar,
    },
    {
      id: 'mirror',
      title: 'Ekran Yansıtma',
      subtitle: 'Cast & Android Auto',
      icon: <Cast className="h-[18px] w-[18px]" />,
      iconToneClass: 'text-sky-600 dark:text-sky-400',
      onClick: () => onNavigate('mirror'),
    },
    {
      id: 'web',
      title: 'Web Tarayıcı',
      subtitle: 'Dahili & tam ekran',
      icon: <Globe className="h-[18px] w-[18px]" />,
      iconToneClass: 'text-sky-600 dark:text-sky-300',
      onClick: () => onNavigate('web'),
    },
    {
      id: 'phone-apps',
      title: 'Araç Uygulamaları',
      subtitle: 'Telefondan seç',
      icon: <Smartphone className="h-[18px] w-[18px]" />,
      iconToneClass: 'text-slate-700 dark:text-slate-200',
      onClick: onOpenPhoneAppPicker,
    },
    {
      id: 'web-shortcut-add',
      title: 'Web Kısayolu',
      subtitle: 'Kokpite site sabitle',
      icon: <BookmarkPlus className="h-[18px] w-[18px]" />,
      iconToneClass: 'text-sky-600 dark:text-sky-400',
      onClick: onOpenWebShortcutModal,
    },
    {
      id: 'whatsapp',
      title: 'WhatsApp',
      subtitle: 'Mesaj & arama',
      icon: <MessageCircle className="h-[18px] w-[18px]" />,
      iconToneClass: 'text-emerald-600 dark:text-emerald-400',
      onClick: () =>
        launchPhonePackageOrUrl(
          'com.whatsapp',
          openAppsInEndcar ? 'https://web.whatsapp.com' : 'https://wa.me/',
          openAppsInEndcar,
          'WhatsApp'
        ),
    },
    {
      id: 'apps-hub',
      title: 'Araçlar',
      subtitle: 'Sayaç, not & sosyal',
      icon: <Grid2x2 className="h-[18px] w-[18px]" />,
      iconToneClass: 'text-amber-600 dark:text-amber-400',
      onClick: () => onNavigate('apps'),
    },
  ];

  const userPhoneCards: QuickTile[] = customShortcuts.map((sc) => ({
    id: sc.id,
    title: sc.name,
    subtitle: sc.subtitle || (sc.category === 'Web' ? 'Web Kısayolu' : 'Telefon Uygulaması'),
    icon: sc.iconDataUrl ? (
      <img
        src={sc.iconDataUrl}
        alt={sc.name}
        referrerPolicy="no-referrer"
        className="h-5 w-5 rounded-md object-cover"
      />
    ) : (
      <Globe className="h-[18px] w-[18px]" />
    ),
    iconToneClass: 'text-sky-400',
    onClick: () =>
      launchPhonePackageOrUrl(
        sc.packageName,
        sc.url,
        sc.category === 'Web' ? true : openAppsInEndcar,
        sc.name
      ),
  }));

  return (
    <div className="flex w-full max-w-full flex-col gap-3.5 overflow-x-hidden sm:gap-4">
      {/* HERO COCKPIT SHOWCASE — Obsidian Smoked Glass + Night Highway Backdrop */}
      <section className="relative overflow-hidden rounded-[28px] border border-white/[0.1] bg-[#070A10] text-white shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.1)]">
        <img
          src={cockpitHeroImg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-[1.02] object-cover object-center opacity-45"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#05080F]/95 via-[#070C15]/78 to-[#070A11]/55"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05070C]/92 via-transparent to-[#05070C]/50"
        />

        <div className="relative flex flex-col gap-5 p-4 sm:gap-6 sm:p-6">
          {/* Top Utility Strip */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onSpeakWelcome}
              title="Karşılama anonsunu dinle"
              className="group flex min-w-0 items-center gap-3 text-left"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl transition-transform group-hover:scale-105">
                <img
                  src={ENDCAR_LOGO_SRC}
                  alt="ENDCAR"
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 object-contain drop-shadow-[0_4px_14px_rgba(56,189,248,0.35)]"
                />
              </div>
              <div className="min-w-0">
                <h1 className="font-display truncate text-base font-bold tracking-tight text-white sm:text-xl">
                  {greetingLine}
                </h1>
                <p className="truncate text-[11px] font-medium capitalize text-slate-300/85">
                  {dateString} · {driverName ? `${formatTurkishGenitive(driverName)} aracı` : 'İyi yolculuklar'}
                </p>
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={onOpenPhoneAppPicker}
                aria-label="Araç Uygulamaları"
                title="Araç Uygulamaları"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-black/35 text-slate-200 backdrop-blur-md transition-all hover:border-sky-400/45 hover:text-white active:scale-95"
              >
                <Smartphone className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => (onOpenVpnSettings ? onOpenVpnSettings() : onNavigate('settings'))}
                aria-label="1.1.1.1 WARP VPN"
                title={warpActive ? 'WARP VPN Açık' : '1.1.1.1 WARP VPN Ayarı'}
                className={`flex h-10 w-10 items-center justify-center rounded-xl border backdrop-blur-md transition-all active:scale-95 ${
                  warpActive
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.28)]'
                    : 'border-white/12 bg-black/35 text-slate-300 hover:border-amber-400/45 hover:text-amber-300'
                }`}
              >
                <Shield className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('settings')}
                aria-label="Ayarlar"
                title="Ayarlar"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-black/35 text-slate-200 backdrop-blur-md transition-all hover:border-sky-400/45 hover:text-white active:scale-95"
              >
                <Settings className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onOpenAssistant}
                aria-label="Endam Sesli Asistan"
                title={voiceAlwaysOn ? 'Endam Sürekli Açık' : 'Endam Sesli Asistan'}
                className={`relative flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold backdrop-blur-md transition-all active:scale-95 ${
                  isListening
                    ? 'border-amber-300 bg-amber-500 text-slate-950 shadow-[0_0_24px_rgba(245,158,11,0.55)]'
                    : voiceAlwaysOn
                      ? 'border-amber-400/60 bg-amber-500/22 text-amber-200 shadow-[0_0_18px_rgba(245,158,11,0.22)] hover:bg-amber-500/30'
                      : 'border-amber-400/40 bg-amber-500/14 text-amber-200 hover:bg-amber-500/22'
                }`}
              >
                {(isListening || voiceAlwaysOn) && (
                  <span className="endcar-voice-ring pointer-events-none absolute inset-0 rounded-xl border border-amber-400/70" />
                )}
                <Mic className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">Endam</span>
              </button>
            </div>
          </div>

          {/* Bottom Row: Architectural Digital Clock + Integrated Speed Telemetry Cluster */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="min-w-0">
              <div className="font-display tabular-nums text-[48px] font-semibold leading-none tracking-[-0.04em] text-white sm:text-[62px]">
                {timeString}
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] font-medium">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-black/40 px-2.5 py-1 text-slate-200 backdrop-blur-md">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      gpsActive ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-sky-400'
                    }`}
                  />
                  <span>{gpsActive ? 'GPS Aktif' : gpsStatusText}</span>
                </span>

                {carConnected && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-sky-200 backdrop-blur-md">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-300" />
                    <span>Android Auto</span>
                  </span>
                )}

                {warpActive && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-emerald-200 backdrop-blur-md">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                    <span>WARP Güvenli</span>
                  </span>
                )}

                {parkingSpot && (
                  <button
                    type="button"
                    onClick={handleWhereIsMyCar}
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/14 px-2.5 py-1 text-amber-200 backdrop-blur-md transition-colors hover:bg-amber-500/24"
                  >
                    <MapPin className="h-3 w-3" />
                    <span>Park: {parkingSpot.savedAt}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Tactile Mini Speedometer Launch Cluster */}
            <button
              type="button"
              onClick={onOpenSpeedometer}
              className="group flex shrink-0 items-center gap-3.5 rounded-2xl border border-white/14 bg-black/45 px-4 py-3 text-left backdrop-blur-xl transition-all hover:border-sky-400/45 hover:bg-black/60 active:scale-[0.98]"
            >
              <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
                <svg viewBox="0 0 60 60" className="h-14 w-14">
                  <defs>
                    <linearGradient id="endcarHeroArc" x1="0%" y1="100%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#38BDF8" />
                      <stop offset="100%" stopColor={displaySpeed >= 120 ? '#EF4444' : '#F59E0B'} />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="30"
                    cy="30"
                    r={arcRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={`${arcSweep} ${arcCirc}`}
                    transform="rotate(140 30 30)"
                  />
                  <circle
                    cx="30"
                    cy="30"
                    r={arcRadius}
                    fill="none"
                    stroke="url(#endcarHeroArc)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={`${arcFill} ${arcCirc}`}
                    strokeOpacity={displaySpeed > 0 ? 1 : 0}
                    transform="rotate(140 30 30)"
                    style={{ transition: heroSweepSpeed !== null ? 'none' : 'stroke-dasharray 240ms ease-out, stroke-opacity 240ms ease-out' }}
                  />
                </svg>
                <Gauge className="absolute h-4 w-4 text-sky-300 transition-transform group-hover:scale-110" />
              </div>

              <div className="min-w-0 pr-1">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display tabular-nums text-2xl font-bold leading-none text-white sm:text-3xl">
                    {displaySpeed}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-300">km/s</span>
                </div>
                <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-sky-300">
                  <span>Hız ve Harita</span>
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </p>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* PRIMARY FEATURED MEDIA & NAV DECK — Balanced 2x2 / 4-Column Instrument Cards */}
      <section aria-label="Öne çıkan araç sistemleri">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          {featuredTiles.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={tile.onClick}
              className={`endcar-tile group flex min-h-[126px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl p-4 text-left sm:min-h-[138px] ${
                tile.id === 'radio' ? 'endcar-tile-amber' : ''
              }`}
            >
              {tile.bgImage && (
                <>
                  <img
                    src={tile.bgImage}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-35 dark:opacity-28 dark:group-hover:opacity-42"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 hidden bg-gradient-to-t from-[#080B12]/96 via-[#080B12]/72 to-[#080B12]/42 dark:block"
                  />
                </>
              )}

              <div className="relative flex w-full items-start justify-between gap-2">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${tile.accentClass}`}
                >
                  {tile.icon}
                </div>

                <div className="flex items-center gap-1.5">
                  {tile.isLivePlaying ? (
                    <span className="flex h-3.5 items-end gap-[2px] text-amber-400" aria-label="Çalıyor">
                      <span className="endcar-eq-bar h-3.5 w-[2.5px] rounded-full bg-current" style={{ animationDelay: '0ms' }} />
                      <span className="endcar-eq-bar h-3.5 w-[2.5px] rounded-full bg-current" style={{ animationDelay: '220ms' }} />
                      <span className="endcar-eq-bar h-3.5 w-[2.5px] rounded-full bg-current" style={{ animationDelay: '440ms' }} />
                    </span>
                  ) : (
                    <span className={`h-1.5 w-1.5 rounded-full ${tile.dotColorClass}`} />
                  )}
                  <ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-500 dark:text-slate-500 dark:group-hover:text-sky-300" />
                </div>
              </div>

              <div className="relative mt-4 min-w-0 w-full">
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">
                  {tile.eyebrow}
                </p>
                <p className="font-display mt-0.5 truncate text-lg font-bold tracking-tight text-slate-900 dark:text-white sm:text-[19px]">
                  {tile.title}
                </p>
                <p className="truncate text-xs text-slate-600 dark:text-slate-300/80">
                  {tile.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* SECONDARY COCKPIT GRID — Cohesive Monochrome Smoked-Glass Tiles */}
      <section aria-label="Diğer araç kısayolları">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {secondaryTiles.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={tile.onClick}
              className="endcar-tile group flex min-h-[74px] min-w-0 items-center gap-3 rounded-2xl px-3.5 py-3 text-left"
            >
              <div
                className={`endcar-icon-well flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${tile.iconToneClass}`}
              >
                {tile.icon}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-[13px] font-bold tracking-tight text-slate-900 dark:text-white sm:text-sm">
                    {tile.title}
                  </p>
                  {tile.badge && (
                    <span className="shrink-0 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-300">
                      {tile.badge}
                    </span>
                  )}
                </div>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {tile.subtitle}
                </p>
              </div>

              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400/70 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-500 dark:text-slate-600 dark:group-hover:text-sky-300" />
            </button>
          ))}
        </div>
      </section>

      {/* USER-PINNED SHORTCUTS (Rendered cleanly when present) */}
      {userPhoneCards.length > 0 && (
        <section aria-label="Sabitlenen kısayollar" className="pt-0.5">
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
              Sabitlenen Kısayollar
            </h2>
            <button
              type="button"
              onClick={onOpenWebShortcutModal}
              className="text-[11px] font-semibold text-sky-600 hover:underline dark:text-sky-400"
            >
              + Yeni Ekle
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {userPhoneCards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={card.onClick}
                className="endcar-tile group flex min-h-[68px] min-w-0 items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left"
              >
                <div
                  className={`endcar-icon-well flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.iconToneClass}`}
                >
                  {card.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">
                    {card.title}
                  </p>
                  <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                    {card.subtitle}
                  </p>
                </div>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400/60 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-400" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* FLOATING LUXURY QUICK-ACTION DOCK (Kokpit / Yakıt / Park Ettim / Arabam / Endam) */}
      <nav
        aria-label="Hızlı alt menü"
        className="fixed bottom-3 left-3 right-3 z-30 lg:left-[98px] lg:right-5"
      >
        <div className="endcar-dock mx-auto grid max-w-2xl grid-cols-5 items-center gap-1 rounded-[24px] p-1.5 sm:gap-1.5 sm:p-2">
          <button
            type="button"
            onClick={onSpeakWelcome}
            className="flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 text-sky-600 transition-colors hover:bg-slate-200/60 dark:text-sky-300 dark:hover:bg-white/[0.06]"
            title="Karşılama"
          >
            <Home className="h-[18px] w-[18px]" />
            <span className="w-full truncate text-center text-[10px] font-semibold text-slate-700 dark:text-slate-200">
              Kokpit
            </span>
          </button>

          <button
            type="button"
            onClick={() => openMapHomeOrSearch(preferredMapApp, 'akaryakıt istasyonu')}
            className="flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-amber-500 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-amber-300"
            title="Yakın akaryakıt"
          >
            <Fuel className="h-[18px] w-[18px]" />
            <span className="w-full truncate text-center text-[10px] font-semibold text-slate-700 dark:text-slate-200">
              Yakıt
            </span>
          </button>

          <button
            type="button"
            onClick={onParkHereQuick}
            className="flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[18px] bg-slate-900/5 px-1 text-amber-600 transition-colors hover:bg-amber-500/12 dark:bg-white/[0.04] dark:text-amber-400"
            title="Mevcut konumu park yeri olarak kaydet"
          >
            <span className="font-display flex h-[20px] w-[20px] items-center justify-center rounded-md border border-amber-500/50 bg-amber-500/15 text-[11px] font-extrabold leading-none">
              P
            </span>
            <span className="w-full truncate text-center text-[10px] font-semibold text-slate-800 dark:text-slate-100">
              Park Ettim
            </span>
          </button>

          <button
            type="button"
            onClick={handleWhereIsMyCar}
            className="flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 text-emerald-600 transition-colors hover:bg-slate-200/60 dark:text-emerald-400 dark:hover:bg-white/[0.06]"
            title="Kayıtlı park konumunu haritada aç"
          >
            <MapPin className="h-[18px] w-[18px]" />
            <span className="w-full truncate text-center text-[10px] font-semibold text-slate-700 dark:text-slate-200">
              Arabam
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenAssistant}
            className={`relative flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 transition-all active:scale-95 ${
              isListening
                ? 'bg-amber-500 text-slate-950 shadow-[0_0_24px_rgba(245,158,11,0.55)]'
                : 'bg-gradient-to-b from-amber-500/24 to-amber-600/16 text-amber-600 hover:from-amber-500/32 hover:to-amber-600/22 dark:text-amber-300'
            }`}
            title="Endam Asistan"
          >
            <Mic className="h-[18px] w-[18px]" />
            <span className="w-full truncate text-center text-[10px] font-bold">
              Endam
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
};
