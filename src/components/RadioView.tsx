import React, { useMemo, useState } from 'react';
import {
  Heart,
  Loader2,
  Pause,
  Play,
  Plus,
  Radio as RadioIcon,
  RefreshCw,
  Search,
  Sliders,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { EQUALIZER_BANDS_META, EQUALIZER_PRESETS } from '../data/defaults';
import radioDialImg from '../assets/images/radio_studio_dial_1797374135150.jpg';
import type { RadioStation } from '../types/endcar';
import { ENDCAR_LOGO_SRC } from './PWAInstallButton';

interface RadioViewProps {
  stations: RadioStation[];
  loadingDirectory: boolean;
  favoriteIds: string[];
  currentStation: RadioStation | null;
  isPlaying: boolean;
  isBuffering: boolean;
  error: string | null;
  volume: number;
  gains: [number, number, number, number, number];
  eqActiveOnStream: boolean;
  onPlayStation: (station: RadioStation) => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onVolumeChange: (v: number) => void;
  onBandGainChange: (index: number, gain: number) => void;
  onApplyPreset: (gains: [number, number, number, number, number]) => void;
  onToggleFavorite: (id: string) => void;
  onAddCustomStation: (station: RadioStation) => void;
  onRemoveCustomStation: (id: string) => void;
  onRefreshDirectory: () => void;
}

const GENRE_FILTERS = ['Tümü', 'Favoriler', 'Pop', 'Arabesk', 'Haber', 'Slow', 'Rock', 'Türkü'];

export const RadioView: React.FC<RadioViewProps> = ({
  stations,
  loadingDirectory,
  favoriteIds,
  currentStation,
  isPlaying,
  isBuffering,
  error,
  volume,
  gains,
  eqActiveOnStream,
  onPlayStation,
  onTogglePlay,
  onStop,
  onVolumeChange,
  onBandGainChange,
  onApplyPreset,
  onToggleFavorite,
  onAddCustomStation,
  onRemoveCustomStation,
  onRefreshDirectory,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [genreFilter, setGenreFilter] = useState('Tümü');
  const [showEqDrawer, setShowEqDrawer] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customGenre, setCustomGenre] = useState('Türkçe Pop');
  const [customUrl, setCustomUrl] = useState('');
  const [dialImgBroken, setDialImgBroken] = useState(false);

  const filteredStations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stations.filter((st) => {
      if (genreFilter === 'Favoriler' && !favoriteIds.includes(st.id)) return false;
      if (genreFilter !== 'Tümü' && genreFilter !== 'Favoriler') {
        const hay = `${st.name} ${st.genre}`.toLowerCase();
        const key = genreFilter.toLowerCase();
        if (key === 'arabesk' && !/(arabesk|damar|fantezi|kral)/.test(hay)) return false;
        if (key === 'türkü' && !/(türkü|turku|halk|folk)/.test(hay)) return false;
        if (key !== 'arabesk' && key !== 'türkü' && !hay.includes(key)) return false;
      }
      if (q && !st.name.toLowerCase().includes(q) && !st.genre.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [favoriteIds, genreFilter, searchQuery, stations]);

  const handleAddStation = (e: React.FormEvent) => {
    e.preventDefault();
    const url = customUrl.trim();
    if (!/^https?:\/\//i.test(url)) return;
    const newStation: RadioStation = {
      id: `custom-radio-${Date.now()}`,
      name: customName.trim() || 'Özel Radyo',
      genre: customGenre.trim() || 'Online Radyo',
      streamUrl: url,
      country: 'TR',
      isCustom: true,
    };
    onAddCustomStation(newStation);
    onPlayStation(newStation);
    setCustomName('');
    setCustomUrl('');
    setShowAddForm(false);
  };

  return (
    <div className="grid w-full max-w-full gap-5 overflow-x-hidden lg:grid-cols-12">
      {/* Left: Now Playing Automotive Console + Integrated EQ */}
      <div className="min-w-0 space-y-4 lg:col-span-5">
        <div className="relative overflow-hidden rounded-[24px] border border-white/[0.1] bg-[#080B12] text-white shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)]">
          <div className="relative h-60 w-full overflow-hidden bg-gradient-to-br from-[#141A26] via-[#0B0F17] to-[#05070B]">
            {!dialImgBroken && (
              <img
                src={radioDialImg}
                alt="ENDCAR araç ses kontrol kadranı"
                referrerPolicy="no-referrer"
                onError={() => setDialImgBroken(true)}
                className="h-full w-full object-cover opacity-80 transition-transform duration-700"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#080B12] via-[#080B12]/55 to-black/25" />

            <div className="absolute left-5 top-5 flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-black/45 backdrop-blur-md">
                <img
                  src={ENDCAR_LOGO_SRC}
                  alt="ENDCAR"
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 object-contain drop-shadow-[0_2px_8px_rgba(56,189,248,0.5)]"
                />
              </div>
              {currentStation && isPlaying && (
                <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-black/55 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-amber-300 backdrop-blur-md">
                  <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
                    <span className="endcar-eq-bar h-3 w-[2px] rounded-full bg-amber-400" style={{ animationDelay: '0ms' }} />
                    <span className="endcar-eq-bar h-3 w-[2px] rounded-full bg-amber-400" style={{ animationDelay: '220ms' }} />
                    <span className="endcar-eq-bar h-3 w-[2px] rounded-full bg-amber-400" style={{ animationDelay: '440ms' }} />
                  </span>
                  <span>Canlı</span>
                </span>
              )}
            </div>

            <div className="absolute inset-x-0 bottom-0 p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-300">
                {currentStation
                  ? isBuffering
                    ? 'Yayına bağlanıyor'
                    : isPlaying
                      ? 'Canlı Çalıyor'
                      : 'Duraklatıldı'
                  : 'İstasyon Seçin'}
                {currentStation?.bitrate ? ` · ${currentStation.bitrate} kbps` : ''}
              </p>
              <h2 className="font-display mt-1 truncate text-2xl font-bold tracking-tight text-white">
                {currentStation ? currentStation.name : 'ENDCAR Online Radyo'}
              </h2>
              <p className="mt-0.5 truncate text-xs text-slate-300/85">
                {currentStation
                  ? `${currentStation.genre}${eqActiveOnStream ? ' · 5-Bant EQ Aktif' : ' · Doğrudan Ses Akışı'}`
                  : 'Türkiye ve dünya radyolarını kesintisiz dinleyin'}
              </p>
            </div>
          </div>

          <div className="space-y-5 p-5">
            {error && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </p>
            )}

            {/* Playback Controls */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (currentStation) {
                      onTogglePlay();
                    } else if (stations.length > 0) {
                      onPlayStation(stations[0]);
                    }
                  }}
                  className="inline-flex min-h-[52px] min-w-[146px] items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-b from-amber-400 to-amber-500 px-5 text-sm font-bold text-slate-950 shadow-[0_8px_24px_-8px_rgba(245,158,11,0.65)] transition-all hover:from-amber-300 hover:to-amber-400 active:scale-[0.98]"
                >
                  {isBuffering ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="h-5 w-5 fill-current" />
                  ) : (
                    <Play className="h-5 w-5 fill-current" />
                  )}
                  <span>{isPlaying ? 'Duraklat' : 'Dinle'}</span>
                </button>

                {currentStation && (
                  <button
                    type="button"
                    onClick={onStop}
                    aria-label="Durdur"
                    className="flex min-h-[52px] min-w-[52px] items-center justify-center rounded-2xl border border-white/12 bg-white/[0.05] text-slate-200 transition-colors hover:bg-white/[0.1]"
                  >
                    <Square className="h-4 w-4 fill-current" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowEqDrawer((v) => !v)}
                className={`inline-flex min-h-[52px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border px-4 text-xs font-semibold transition-all ${
                  showEqDrawer
                    ? 'border-sky-400/50 bg-sky-500/18 text-sky-300'
                    : 'border-white/12 bg-white/[0.05] text-slate-200 hover:bg-white/[0.1]'
                }`}
              >
                <Sliders className="h-4 w-4" />
                <span>Ekolayzer</span>
              </button>
            </div>

            {/* Volume Control */}
            <div className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-2">
              <button
                type="button"
                onClick={() => onVolumeChange(volume > 0 ? 0 : 0.85)}
                aria-label={volume === 0 ? 'Sesi aç' : 'Sesi kıs'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10"
              >
                {volume === 0 ? <VolumeX className="h-5 w-5 text-amber-400" /> : <Volume2 className="h-5 w-5" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={volume}
                onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                aria-label="Radyo ses seviyesi"
                className="endcar-slider flex-1 rounded-full bg-white/15"
              />
              <span className="font-mono-tabular w-10 text-right text-xs font-semibold text-slate-200">
                %{Math.round(volume * 100)}
              </span>
            </div>
          </div>
        </div>

        {/* Inline 5-Band Equalizer Panel */}
        {showEqDrawer && (
          <div className="endcar-panel rounded-[22px] p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  5-Bant Araç Ekolayzeri
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ses profilini araç hoparlörlerine göre ince ayarlayın
                </p>
              </div>
              <button
                type="button"
                onClick={() => onApplyPreset([0, 0, 0, 0, 0])}
                className="whitespace-nowrap text-xs font-semibold text-sky-500 hover:text-sky-400"
              >
                Sıfırla
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {EQUALIZER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset.gains)}
                  className="endcar-icon-well min-h-[36px] whitespace-nowrap rounded-xl px-3 text-xs font-semibold text-slate-700 transition-all hover:border-sky-400/50 hover:bg-sky-500 hover:text-white dark:text-slate-200 dark:hover:bg-sky-600"
                >
                  {preset.name}
                </button>
              ))}
            </div>

            <div className="mt-5 space-y-3.5">
              {EQUALIZER_BANDS_META.map((band, index) => (
                <div key={band.frequency} className="grid grid-cols-[58px_1fr_48px] items-center gap-3">
                  <span className="font-mono-tabular text-xs font-medium text-slate-500 dark:text-slate-400">
                    {band.label}
                  </span>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={1}
                    value={gains[index]}
                    onChange={(e) => onBandGainChange(index, Number(e.target.value))}
                    aria-label={`${band.label} kazanç`}
                    className="endcar-slider w-full rounded-full bg-slate-200 dark:bg-white/12"
                  />
                  <span className="font-mono-tabular text-right text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {gains[index] > 0 ? `+${gains[index]}` : gains[index]} dB
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right: Live Turkish Radio Directory */}
      <div className="min-w-0 lg:col-span-7">
        <div className="endcar-panel flex h-full min-w-0 flex-col rounded-[24px] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Online Radyo İstasyonları
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {stations.length} istasyon · Türkiye canlı internet yayınları
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRefreshDirectory}
                disabled={loadingDirectory}
                aria-label="Listeyi yenile"
                className="endcar-icon-well inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:border-sky-400/40 disabled:opacity-50 dark:text-slate-200"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingDirectory ? 'animate-spin' : ''}`} />
                <span>Yenile</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-sky-600 px-3.5 text-xs font-bold text-white shadow-[0_6px_18px_-6px_rgba(14,165,233,0.7)] transition-colors hover:bg-sky-500"
              >
                <Plus className="h-4 w-4" />
                <span>Radyo Ekle</span>
              </button>
            </div>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddStation}
              className="mt-4 grid gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/[0.08] dark:bg-black/30 sm:grid-cols-3"
            >
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="İstasyon adı"
                className="endcar-input min-h-[42px] rounded-xl px-3 text-xs outline-none"
              />
              <input
                type="url"
                required
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="https://... (MP3/AAC/Icecast)"
                className="endcar-input min-h-[42px] rounded-xl px-3 text-xs outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customGenre}
                  onChange={(e) => setCustomGenre(e.target.value)}
                  placeholder="Tür"
                  className="endcar-input min-h-[42px] w-full rounded-xl px-3 text-xs outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[42px] shrink-0 whitespace-nowrap rounded-xl bg-sky-600 px-4 text-xs font-bold text-white hover:bg-sky-500"
                >
                  Kaydet
                </button>
              </div>
            </form>
          )}

          {/* Search & Genre Filters */}
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="İstasyon veya tür ara (örn: Kral, Power, Damar, TRT)..."
              className="endcar-input min-h-[46px] w-full rounded-xl pl-10 pr-4 text-sm text-slate-900 outline-none dark:text-slate-100"
            />
          </div>

          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {GENRE_FILTERS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenreFilter(g)}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold transition-all ${
                  genreFilter === g
                    ? 'bg-sky-600 text-white shadow-[0_4px_14px_-4px_rgba(14,165,233,0.65)]'
                    : 'endcar-icon-well text-slate-600 hover:border-sky-400/35 dark:text-slate-300'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          {/* Station List */}
          <div className="mt-3 max-h-[470px] flex-1 space-y-1 overflow-y-auto pr-1">
            {filteredStations.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Aramanızla eşleşen radyo istasyonu bulunamadı.
              </div>
            ) : (
              filteredStations.map((st) => {
                const isSelected = currentStation?.id === st.id;
                const isFav = favoriteIds.includes(st.id);
                return (
                  <div
                    key={st.id}
                    className={`flex min-h-[62px] items-center justify-between gap-3 rounded-2xl border px-3 py-2 transition-all ${
                      isSelected
                        ? 'border-amber-400/35 bg-amber-500/10'
                        : 'border-transparent hover:border-slate-200/70 hover:bg-slate-100/60 dark:hover:border-white/[0.06] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayStation(st)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          isSelected
                            ? 'bg-amber-500 text-slate-950 shadow-[0_4px_16px_-4px_rgba(245,158,11,0.7)]'
                            : 'endcar-icon-well text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {isSelected && isPlaying ? (
                          <span className="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
                            <span className="endcar-eq-bar h-3.5 w-[2.5px] rounded-full bg-current" style={{ animationDelay: '0ms' }} />
                            <span className="endcar-eq-bar h-3.5 w-[2.5px] rounded-full bg-current" style={{ animationDelay: '220ms' }} />
                            <span className="endcar-eq-bar h-3.5 w-[2.5px] rounded-full bg-current" style={{ animationDelay: '440ms' }} />
                          </span>
                        ) : (
                          <RadioIcon className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-bold ${
                            isSelected
                              ? 'text-amber-600 dark:text-amber-300'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {st.name}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {st.genre}
                          {st.bitrate ? ` · ${st.bitrate} kbps` : ''}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(st.id)}
                        aria-label={`${st.name} favori`}
                        className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                          isFav
                            ? 'text-amber-500 dark:text-amber-400'
                            : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                        }`}
                      >
                        <Heart className="h-4 w-4" fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                      {st.isCustom && (
                        <button
                          type="button"
                          onClick={() => onRemoveCustomStation(st.id)}
                          aria-label={`${st.name} sil`}
                          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:text-rose-500"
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
    </div>
  );
};
