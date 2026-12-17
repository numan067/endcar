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

interface LauncherCard {
  id: string;
  title: string;
  subtitle: string;
  gradientClass: string;
  iconBgClass: string;
  icon: React.ReactNode;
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

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
      setCarConnected(isAndroidAutoCarConnected());
    }, 1000);
    setCarConnected(isAndroidAutoCarConnected());
    return () => window.clearInterval(id);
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

  const greetingLine = driverName
    ? `${baseGreeting}, ${driverName}`
    : baseGreeting;

  const mapSubtitle =
    preferredMapApp === 'yandex' ? 'Yandex Haritalar' : 'Google Haritalar';

  const handleWhereIsMyCar = () => {
    if (parkingSpot) {
      openMapNavigation(preferredMapApp, parkingSpot.lat, parkingSpot.lng, 'walking');
    } else {
      onNavigate('maps');
    }
  };

  const cards: LauncherCard[] = [
    {
      id: 'tv',
      title: 'TV',
      subtitle: 'Canlı TV ve IPTV',
      gradientClass:
        'from-amber-900/35 via-[#181512] to-[#111319] dark:from-[#3A2B16]/75 dark:via-[#1B1712] dark:to-[#12141A]',
      iconBgClass: 'bg-amber-600/30 text-amber-300 border-amber-500/30',
      icon: <Tv className="h-4 w-4" />,
      onClick: () => onNavigate('tv'),
    },
    {
      id: 'youtube',
      title: 'YouTube',
      subtitle: 'Video izle',
      gradientClass:
        'from-rose-950/50 via-[#1E1316] to-[#121319] dark:from-[#43191D]/80 dark:via-[#1E1417] dark:to-[#12141A]',
      iconBgClass: 'bg-red-600/30 text-red-400 border-red-500/30',
      icon: <Youtube className="h-4 w-4" />,
      onClick: () => onNavigate('youtube'),
    },
    {
      id: 'ytmusic',
      title: 'YT Müzik',
      subtitle: 'YouTube Müzik',
      gradientClass:
        'from-slate-800/60 via-[#181920] to-[#12141A] dark:from-[#2B2D36]/80 dark:via-[#181A22] dark:to-[#12141A]',
      iconBgClass: 'bg-slate-600/35 text-slate-200 border-slate-400/25',
      icon: <Music2 className="h-4 w-4" />,
      onClick: () => onNavigate('ytmusic'),
    },
    {
      id: 'phone-apps',
      title: 'Araç Uygulamaları',
      subtitle: 'Telefondan uygulama seç',
      gradientClass:
        'from-cyan-950/55 via-[#121B22] to-[#11141B] dark:from-[#163644]/80 dark:via-[#131E26] dark:to-[#11141A]',
      iconBgClass: 'bg-cyan-600/30 text-cyan-300 border-cyan-500/30',
      icon: <Smartphone className="h-4 w-4" />,
      onClick: onOpenPhoneAppPicker,
    },
    {
      id: 'radio',
      title: 'Radyo',
      subtitle: currentStation
        ? `${currentStation.name} · ${isRadioPlaying ? 'Çalıyor' : 'Durdu'}`
        : 'İnternet Radyoları',
      gradientClass:
        'from-emerald-950/50 via-[#121D1A] to-[#11141A] dark:from-[#163A2E]/80 dark:via-[#121E1A] dark:to-[#11141A]',
      iconBgClass: 'bg-emerald-600/30 text-emerald-300 border-emerald-500/30',
      icon: <RadioIcon className="h-4 w-4" />,
      onClick: () => onNavigate('radio'),
    },
    {
      id: 'maps',
      title: 'Harita',
      subtitle: mapSubtitle,
      gradientClass:
        'from-blue-950/55 via-[#131826] to-[#11141B] dark:from-[#182E52]/80 dark:via-[#141C2B] dark:to-[#11141A]',
      iconBgClass: 'bg-blue-600/30 text-blue-300 border-blue-500/30',
      icon:
        preferredMapApp === 'yandex' ? (
          <Compass className="h-4 w-4" />
        ) : (
          <Navigation className="h-4 w-4" />
        ),
      onClick: () => onNavigate('maps'),
    },
    {
      id: 'where-is-car',
      title: 'Arabam Nerede',
      subtitle: parkingSpot
        ? `Park: ${parkingSpot.savedAt} · Konumu aç`
        : 'Park Ettim ile kaydet',
      gradientClass:
        'from-green-950/50 via-[#121D15] to-[#11141A] dark:from-[#183C22]/80 dark:via-[#132018] dark:to-[#11141A]',
      iconBgClass: 'bg-green-600/30 text-green-300 border-green-500/30',
      icon: <MapPin className="h-4 w-4" />,
      onClick: handleWhereIsMyCar,
    },
    {
      id: 'web',
      title: 'Web',
      subtitle: 'Dahili tarayıcı',
      gradientClass:
        'from-sky-950/55 via-[#121926] to-[#11141B] dark:from-[#16314A]/80 dark:via-[#131C2B] dark:to-[#11141A]',
      iconBgClass: 'bg-sky-600/30 text-sky-300 border-sky-500/30',
      icon: <Globe className="h-4 w-4" />,
      onClick: () => onNavigate('web'),
    },
    {
      id: 'mirror',
      title: 'Ekran Yansıtma',
      subtitle: 'Kablosuz & Android Auto',
      gradientClass:
        'from-violet-950/55 via-[#181526] to-[#11141B] dark:from-[#2C204D]/80 dark:via-[#19162B] dark:to-[#11141A]',
      iconBgClass: 'bg-violet-600/30 text-violet-300 border-violet-500/30',
      icon: <Cast className="h-4 w-4" />,
      onClick: () => onNavigate('mirror'),
    },
    {
      id: 'web-shortcut-add',
      title: 'Web Kısayolu Ekle',
      subtitle: 'Kokpite site sabitle',
      gradientClass:
        'from-blue-950/50 via-[#131823] to-[#11141B] dark:from-[#1B2C4A]/80 dark:via-[#141B29] dark:to-[#11141A]',
      iconBgClass: 'bg-blue-600/30 text-blue-300 border-blue-500/30',
      icon: <BookmarkPlus className="h-4 w-4" />,
      onClick: onOpenWebShortcutModal,
    },
    {
      id: 'whatsapp',
      title: 'WhatsApp',
      subtitle: 'Mesaj ve hızlı arama',
      gradientClass:
        'from-teal-950/50 via-[#121C1B] to-[#11141A] dark:from-[#163932]/75 dark:via-[#131E1C] dark:to-[#11141A]',
      iconBgClass: 'bg-emerald-600/30 text-emerald-300 border-emerald-500/30',
      icon: <MessageCircle className="h-4 w-4" />,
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
      subtitle: 'Sosyal medya & hesap',
      gradientClass:
        'from-indigo-950/50 via-[#161522] to-[#11141A] dark:from-[#262148]/80 dark:via-[#181726] dark:to-[#11141A]',
      iconBgClass: 'bg-indigo-600/30 text-indigo-300 border-indigo-500/30',
      icon: <Grid2x2 className="h-4 w-4" />,
      onClick: () => onNavigate('apps'),
    },
  ];

  const userPhoneCards: LauncherCard[] = customShortcuts.map((sc) => ({
    id: sc.id,
    title: sc.name,
    subtitle: sc.subtitle || (sc.category === 'Web' ? 'Web Kısayolu' : 'Telefon Uygulaması'),
    gradientClass:
      'from-slate-800/50 via-[#151822] to-[#11141A] dark:from-[#202636]/80 dark:via-[#151923] dark:to-[#11141A]',
    iconBgClass: 'bg-white/10 text-white border-white/15',
    icon: sc.iconDataUrl ? (
      <img
        src={sc.iconDataUrl}
        alt={sc.name}
        referrerPolicy="no-referrer"
        className="h-5 w-5 rounded-md object-cover"
      />
    ) : (
      <Globe className="h-4 w-4" />
    ),
    onClick: () =>
      launchPhonePackageOrUrl(
        sc.packageName,
        sc.url,
        sc.category === 'Web' ? true : openAppsInEndcar,
        sc.name
      ),
  }));

  const allCards = [...cards, ...userPhoneCards];

  return (
    <div className="flex w-full max-w-full flex-col gap-2.5 overflow-x-hidden">
      {/* Compact Header with Transparent Floating ENDCAR Logo */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white/90 px-3 py-2 dark:border-white/8 dark:bg-[#11151E] sm:px-3.5">
        <button
          type="button"
          onClick={onSpeakWelcome}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
          title="Karşılama anonsunu dinle"
        >
          <img
            src={ENDCAR_LOGO_SRC}
            alt="ENDCAR"
            referrerPolicy="no-referrer"
            className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_2px_8px_rgba(37,99,235,0.45)]"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white sm:text-base">
              {greetingLine}
            </p>
            <p className="truncate text-[10px] capitalize text-slate-500 dark:text-slate-400">
              {dateString} · {driverName ? `${formatTurkishGenitive(driverName)} aracı` : 'İyi yolculuklar'}
            </p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="font-mono-tabular pr-0.5 text-lg font-bold tracking-tight text-slate-900 dark:text-white sm:text-xl">
            {timeString}
          </span>

          <button
            type="button"
            onClick={onOpenPhoneAppPicker}
            aria-label="Araç Uygulamaları"
            title="Araç Uygulamaları"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-700 transition-colors hover:border-blue-500/40 hover:text-blue-500 dark:border-white/12 dark:bg-white/6 dark:text-slate-200"
          >
            <Smartphone className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => (onOpenVpnSettings ? onOpenVpnSettings() : onNavigate('settings'))}
            aria-label="1.1.1.1 WARP VPN"
            title={warpActive ? 'WARP VPN Açık' : '1.1.1.1 WARP VPN Ayarı'}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
              warpActive
                ? 'border-orange-500/60 bg-orange-500/20 text-orange-400'
                : 'border-slate-200 bg-slate-100 text-slate-600 hover:border-orange-500/40 hover:text-orange-500 dark:border-white/12 dark:bg-white/6 dark:text-slate-300'
            }`}
          >
            <Shield className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="Ayarlar"
            title="Ayarlar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-700 transition-colors hover:border-blue-500/40 hover:text-blue-500 dark:border-white/12 dark:bg-white/6 dark:text-slate-200"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenAssistant}
            aria-label="Endam Sesli Asistan"
            title={voiceAlwaysOn ? 'Endam Sürekli Açık' : 'Endam Sesli Asistan'}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all ${
              isListening
                ? 'border-amber-400 bg-amber-500 text-white shadow-md shadow-amber-500/30'
                : voiceAlwaysOn
                  ? 'border-amber-400/70 bg-amber-500/20 text-amber-300'
                  : 'border-amber-500/45 bg-amber-500/12 text-amber-500 dark:text-amber-300'
            }`}
          >
            <Mic className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Slim Line-Card Speedometer Strip */}
      <button
        type="button"
        onClick={onOpenSpeedometer}
        className="flex min-h-[46px] w-full items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-left transition-colors hover:border-blue-500/45 active:scale-[0.99] dark:border-white/10 dark:bg-[#11151E]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600/15 text-blue-500 dark:text-blue-400">
            <Gauge className="h-4 w-4" />
          </div>
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="font-mono-tabular text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              {gpsActive ? speedKmh : 0} km/s
            </span>
            <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {carConnected ? 'Android Auto bağlı · Araçta aç' : `${gpsStatusText} · Hız ve Harita`}
            </span>
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white">
          <span>Göster</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </span>
      </button>

      {/* Compact OEM Tinted Card Grid */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {allCards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={card.onClick}
            className={`group flex min-h-[76px] min-w-0 flex-col justify-between rounded-xl border border-slate-200/80 bg-gradient-to-b p-2.5 text-left transition-transform active:scale-[0.98] dark:border-white/10 ${card.gradientClass}`}
          >
            <div className="flex w-full items-center justify-between gap-1.5">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${card.iconBgClass}`}
              >
                {card.icon}
              </div>
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/12 bg-black/25 text-slate-300 transition-colors group-hover:text-white">
                <ChevronRight className="h-3 w-3" />
              </span>
            </div>

            <div className="mt-1.5 min-w-0 w-full">
              <p className="truncate text-xs font-bold tracking-tight text-white sm:text-sm">
                {card.title}
              </p>
              <p className="truncate text-[10px] text-slate-300/80">
                {card.subtitle}
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* Fixed Bottom 5-Action Quick Dock (Kokpit / Yakıt / Park Ettim / Arabam / Endam) */}
      <nav
        aria-label="Hızlı alt menü"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200/80 bg-white/95 px-2.5 py-2 backdrop-blur-md dark:border-white/10 dark:bg-[#0B0F17]/95 lg:pl-[88px]"
      >
        <div className="mx-auto grid max-w-[1440px] grid-cols-5 gap-1.5">
          <button
            type="button"
            onClick={onSpeakWelcome}
            className="flex min-h-[46px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50/80 p-1 text-amber-500 transition-colors hover:border-amber-500/40 dark:border-white/10 dark:bg-[#141821] dark:text-amber-400"
            title="Karşılama"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-amber-500/35 bg-amber-500/12">
              <Home className="h-3.5 w-3.5" />
            </span>
            <span className="w-full truncate text-center text-[10px] font-semibold text-slate-700 dark:text-slate-300">
              Kokpit
            </span>
          </button>

          <button
            type="button"
            onClick={() => openMapHomeOrSearch(preferredMapApp, 'akaryakıt istasyonu')}
            className="flex min-h-[46px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50/80 p-1 text-amber-500 transition-colors hover:border-amber-500/40 dark:border-white/10 dark:bg-[#141821] dark:text-amber-400"
            title="Yakın akaryakıt"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-amber-500/35 bg-amber-500/12">
              <Fuel className="h-3.5 w-3.5" />
            </span>
            <span className="w-full truncate text-center text-[10px] font-semibold text-slate-700 dark:text-slate-300">
              Yakıt
            </span>
          </button>

          <button
            type="button"
            onClick={onParkHereQuick}
            className="flex min-h-[46px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50/80 p-1 text-amber-500 transition-colors hover:border-amber-500/40 dark:border-white/10 dark:bg-[#141821] dark:text-amber-400"
            title="Mevcut konumu park yeri olarak kaydet"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-amber-500/35 bg-amber-500/12 font-mono-tabular text-[11px] font-extrabold">
              P
            </span>
            <span className="w-full truncate text-center text-[10px] font-semibold text-slate-700 dark:text-slate-300">
              Park Ettim
            </span>
          </button>

          <button
            type="button"
            onClick={handleWhereIsMyCar}
            className="flex min-h-[46px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50/80 p-1 text-emerald-500 transition-colors hover:border-emerald-500/40 dark:border-white/10 dark:bg-[#141821] dark:text-emerald-400"
            title="Kayıtlı park konumunu haritada aç"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-emerald-500/35 bg-emerald-500/12">
              <MapPin className="h-3.5 w-3.5" />
            </span>
            <span className="w-full truncate text-center text-[10px] font-semibold text-slate-700 dark:text-slate-300">
              Arabam
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenAssistant}
            className="flex min-h-[46px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50/80 p-1 text-blue-500 transition-colors hover:border-blue-500/40 dark:border-white/10 dark:bg-[#141821] dark:text-blue-400"
            title="Endam Asistan"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-blue-500/35 bg-blue-500/12">
              <Mic className="h-3.5 w-3.5" />
            </span>
            <span className="w-full truncate text-center text-[10px] font-semibold text-slate-700 dark:text-slate-300">
              Endam
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
};
