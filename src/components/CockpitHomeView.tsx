import React, { useEffect, useState } from 'react';
import {
  Grid2x2,
  MapPin,
  MessageCircle,
  Mic,
  Music2,
  ParkingSquare,
  Pause,
  Play,
  Radio as RadioIcon,
  Settings,
  Tv,
  Volume2,
  Youtube,
} from 'lucide-react';
import type {
  EndcarTab,
  ParkingSpot,
  RadioStation,
  TvChannel,
  YouTubeItem,
} from '../types/endcar';
import { launchPhonePackageOrUrl } from '../utils/nativeBridge';
import { buildWelcomeGreeting, formatTurkishGenitive } from '../utils/turkish';
import { ENDCAR_LOGO_SRC } from './PWAInstallButton';

interface CockpitHomeViewProps {
  driverName: string;
  voiceAlwaysOn: boolean;
  isListening: boolean;
  parkingSpot: ParkingSpot | null;
  onNavigate: (tab: EndcarTab) => void;
  onOpenAssistant: () => void;
  onSpeakWelcome: () => void;
  tvChannels: TvChannel[];
  youtubeItems: YouTubeItem[];
  radioStations: RadioStation[];
  favoriteTvIds: string[];
  favoriteRadioIds: string[];
  currentStation: RadioStation | null;
  isRadioPlaying: boolean;
  onQuickPlayTv: (channel: TvChannel) => void;
  onQuickPlayYoutube: (item: YouTubeItem) => void;
  onQuickPlayRadio: (station: RadioStation) => void;
  onToggleRadioPlay: () => void;
}

export const CockpitHomeView: React.FC<CockpitHomeViewProps> = ({
  driverName,
  voiceAlwaysOn,
  isListening,
  parkingSpot,
  onNavigate,
  onOpenAssistant,
  onSpeakWelcome,
  tvChannels,
  youtubeItems,
  radioStations,
  favoriteTvIds,
  favoriteRadioIds,
  currentStation,
  isRadioPlaying,
  onQuickPlayTv,
  onQuickPlayYoutube,
  onQuickPlayRadio,
  onToggleRadioPlay,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [heroImgBroken, setHeroImgBroken] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const timeString = now.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const dateString = now.toLocaleDateString('tr-TR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const quickTvList =
    favoriteTvIds.length > 0
      ? tvChannels.filter((c) => favoriteTvIds.includes(c.id)).slice(0, 4)
      : tvChannels.slice(0, 4);

  const quickRadioList =
    favoriteRadioIds.length > 0
      ? radioStations.filter((r) => favoriteRadioIds.includes(r.id)).slice(0, 4)
      : radioStations.slice(0, 4);

  const heroTitle = driverName
    ? `${formatTurkishGenitive(driverName)} Aracına Hoş Geldiniz`
    : 'ENDCAR Araç Multimedya Sistemi';

  const heroSubtitle = driverName
    ? buildWelcomeGreeting(driverName)
    : 'Reklamsız Tam Ekran YouTube, Müzik, Canlı TV, Harita ve Endam Asistan';

  return (
    <div className="space-y-6">
      {/* OEM Hero Split */}
      <div className="grid items-stretch gap-6 lg:grid-cols-12">
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-[#0D1119] text-white dark:border-white/10 lg:col-span-8">
          <div className="relative min-h-[290px] w-full sm:min-h-[340px] lg:h-full">
            {!heroImgBroken && (
              <img
                src="/src/assets/images/cockpit_hero_night_1797374135806.jpg"
                alt="ENDCAR araç içi multimedya kokpit görünümü"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgBroken(true)}
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#090C12] via-[#090C12]/70 to-black/35" />

            <div className="relative flex h-full flex-col justify-between p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <img
                    src={ENDCAR_LOGO_SRC}
                    alt="ENDCAR logosu"
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 shrink-0 rounded-2xl bg-white object-cover p-1 shadow-lg sm:h-16 sm:w-16"
                  />
                  <div>
                    <p className="text-xs font-medium text-blue-400">
                      ENDCAR Kokpit · Asistan Endam {voiceAlwaysOn ? 'Sürekli Açık' : 'Hazır'}
                    </p>
                    <h1 className="mt-1 max-w-xl text-balance text-2xl font-bold tracking-tight text-white sm:text-4xl">
                      {heroTitle}
                    </h1>
                    <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-slate-300 sm:text-sm">
                      {heroSubtitle}
                    </p>
                  </div>
                </div>
                <div className="hidden text-right sm:block">
                  <div className="font-mono-tabular text-4xl font-bold tracking-tight text-white">
                    {timeString}
                  </div>
                  <p className="mt-0.5 text-xs capitalize text-slate-300">{dateString}</p>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('youtube')}
                    className="inline-flex min-h-[50px] items-center gap-2.5 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 active:scale-[0.98] whitespace-nowrap"
                  >
                    <Youtube className="h-4 w-4" />
                    <span>Reklamsız YouTube</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAssistant}
                    className="inline-flex min-h-[50px] items-center gap-2 rounded-xl border border-white/20 bg-black/55 px-4 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-black/75 active:scale-[0.98] whitespace-nowrap"
                  >
                    <Mic className={`h-4 w-4 ${isListening ? 'text-blue-400' : 'text-slate-300'}`} />
                    <span>{isListening ? 'Endam Dinliyor' : 'Endam Asistan'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSpeakWelcome}
                    aria-label="Karşılamayı sesli dinle"
                    className="flex min-h-[50px] min-w-[50px] items-center justify-center rounded-xl border border-white/20 bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/75"
                  >
                    <Volume2 className="h-4 w-4 text-blue-400" />
                  </button>
                </div>

                <div className="sm:hidden">
                  <div className="font-mono-tabular text-2xl font-bold text-white">{timeString}</div>
                  <p className="text-[11px] capitalize text-slate-300">{dateString}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Companion Card: Radio Console + Parking Status */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620] lg:col-span-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {currentStation ? 'Aktif Ses Yayını' : 'Hızlı Radyo Başlat'}
            </p>
            <h2 className="mt-1 truncate text-xl font-bold text-slate-900 dark:text-white">
              {currentStation ? currentStation.name : radioStations[0]?.name || 'TRT FM'}
            </h2>
            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
              {currentStation
                ? `${currentStation.genre} · ${isRadioPlaying ? 'Çalıyor' : 'Duraklatıldı'}`
                : 'Kesintisiz internet radyosu ve 5-bant ekolayzer'}
            </p>

            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (currentStation) {
                    onToggleRadioPlay();
                  } else if (radioStations[0]) {
                    onQuickPlayRadio(radioStations[0]);
                  }
                }}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700"
              >
                {isRadioPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current" />
                )}
                <span>{isRadioPlaying ? 'Duraklat' : 'Radyoyu Çal'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                aria-label="Ekolayzer ve Ayarlar"
                className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-white/8">
            <button
              type="button"
              onClick={() => onNavigate('maps')}
              className="flex w-full items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3.5 text-left transition-colors hover:bg-slate-100 dark:bg-[#090C12] dark:hover:bg-white/8"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/15 text-blue-500">
                  <ParkingSquare className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {parkingSpot ? `Park Yeri Kayıtlı · ${parkingSpot.savedAt}` : 'Park Yeri İşaretle'}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {parkingSpot
                      ? `${parkingSpot.floor ? parkingSpot.floor + ' · ' : ''}${parkingSpot.note}`
                      : 'Harita ve GPS üzerinden aracınızı işaretleyin'}
                  </p>
                </div>
              </div>
              <MapPin className="h-4 w-4 shrink-0 text-blue-500" />
            </button>
          </div>
        </div>
      </div>

      {/* OEM 8-Tile Quick Menu Launcher ("Menülere kolay ulaşım") */}
      <section aria-label="Hızlı Menü Erişimi">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {[
            {
              label: 'YouTube',
              sub: 'Reklamsız',
              icon: Youtube,
              color: 'text-red-500',
              onClick: () => onNavigate('youtube'),
            },
            {
              label: 'YT Müzik',
              sub: 'Mix & Şarkı',
              icon: Music2,
              color: 'text-rose-500',
              onClick: () => onNavigate('ytmusic'),
            },
            {
              label: 'Canlı TV',
              sub: 'HD IPTV',
              icon: Tv,
              color: 'text-blue-500',
              onClick: () => onNavigate('tv'),
            },
            {
              label: 'Radyo',
              sub: 'Online FM',
              icon: RadioIcon,
              color: 'text-sky-500',
              onClick: () => onNavigate('radio'),
            },
            {
              label: 'Harita & Park',
              sub: 'GPS Konum',
              icon: MapPin,
              color: 'text-emerald-500',
              onClick: () => onNavigate('maps'),
            },
            {
              label: 'WhatsApp',
              sub: 'Hızlı Mesaj',
              icon: MessageCircle,
              color: 'text-green-500',
              onClick: () => launchPhonePackageOrUrl('com.whatsapp', 'https://wa.me/'),
            },
            {
              label: 'Uygulamalar',
              sub: 'Telefon & Sosyal',
              icon: Grid2x2,
              color: 'text-indigo-500',
              onClick: () => onNavigate('apps'),
            },
            {
              label: 'Ayarlar',
              sub: 'EQ & Asistan',
              icon: Settings,
              color: 'text-slate-400',
              onClick: () => onNavigate('settings'),
            },
          ].map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.label}
                type="button"
                onClick={tile.onClick}
                className="flex min-h-[96px] flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition-all hover:border-blue-500/45 active:scale-[0.98] dark:border-white/10 dark:bg-[#111620] dark:hover:border-blue-500/45"
              >
                <Icon className={`h-6 w-6 ${tile.color}`} />
                <div className="w-full min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {tile.label}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {tile.sub}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quick Access Strip: Channels, Radio & YouTube */}
      <div className="grid gap-6 md:grid-cols-3">
        {/* Quick TV */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {favoriteTvIds.length > 0 ? 'Favori TV Kanalları' : 'Hızlı Canlı TV'}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('tv')}
              className="text-xs font-medium text-blue-500 hover:text-blue-400"
            >
              Tümü
            </button>
          </div>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-white/5">
            {quickTvList.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => onQuickPlayTv(ch)}
                className="flex min-h-[54px] w-full items-center justify-between gap-3 py-2 text-left transition-colors hover:text-blue-500"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono-tabular text-[11px] font-bold text-slate-700 dark:bg-white/8 dark:text-slate-200">
                    {ch.shortCode}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {ch.name}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">{ch.category}</p>
                  </div>
                </div>
                <Play className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            ))}
          </div>
        </section>

        {/* Quick Radio */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {favoriteRadioIds.length > 0 ? 'Favori Radyolar' : 'Popüler Radyolar'}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('radio')}
              className="text-xs font-medium text-blue-500 hover:text-blue-400"
            >
              Tümü
            </button>
          </div>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-white/5">
            {quickRadioList.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onQuickPlayRadio(st)}
                className="flex min-h-[54px] w-full items-center justify-between gap-3 py-2 text-left transition-colors hover:text-blue-500"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {st.name}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {st.genre}
                    {st.bitrate ? ` · ${st.bitrate} kbps` : ''}
                  </p>
                </div>
                <Play className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            ))}
          </div>
        </section>

        {/* Quick YouTube */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              YouTube Tam Ekran
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('youtube')}
              className="text-xs font-medium text-blue-500 hover:text-blue-400"
            >
              Tümü
            </button>
          </div>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-white/5">
            {youtubeItems.slice(0, 4).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onQuickPlayYoutube(item)}
                className="flex min-h-[54px] w-full items-center justify-between gap-3 py-2 text-left transition-colors hover:text-blue-500"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.title}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {item.channel} · {item.duration}
                  </p>
                </div>
                <Play className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
