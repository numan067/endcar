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
    <div className="grid w-full max-w-full gap-6 overflow-x-hidden lg:grid-cols-12">
      {/* Left: Now Playing Automotive Console + Integrated EQ */}
      <div className="min-w-0 space-y-6 lg:col-span-5">
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-[#12161D] text-white dark:border-white/10">
          <div className="relative h-56 w-full overflow-hidden bg-gradient-to-br from-[#191E28] via-[#12161D] to-[#0B0D11]">
            {!dialImgBroken && (
              <img
                src="/src/assets/images/radio_studio_dial_1797374135150.jpg"
                alt="ENDCAR araç ses kontrol kadranı"
                referrerPolicy="no-referrer"
                onError={() => setDialImgBroken(true)}
                className="h-full w-full object-cover opacity-70"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#12161D] via-[#12161D]/55 to-black/25" />

            <div className="absolute left-5 top-5">
              <img
                src={ENDCAR_LOGO_SRC}
                alt="ENDCAR"
                referrerPolicy="no-referrer"
                className="h-10 w-10 object-contain drop-shadow-[0_2px_8px_rgba(37,99,235,0.45)]"
              />
            </div>

            <div className="absolute inset-x-0 bottom-0 p-5">
              <p className="text-xs font-medium text-blue-400">
                {currentStation
                  ? isBuffering
                    ? 'Yayına bağlanıyor'
                    : isPlaying
                      ? 'Canlı Çalıyor'
                      : 'Duraklatıldı'
                  : 'İstasyon Seçin'}
                {currentStation?.bitrate ? ` · ${currentStation.bitrate} kbps` : ''}
              </p>
              <h2 className="mt-1 truncate text-2xl font-bold tracking-tight text-white">
                {currentStation ? currentStation.name : 'ENDCAR Online Radyo'}
              </h2>
              <p className="mt-0.5 truncate text-xs text-slate-300">
                {currentStation
                  ? `${currentStation.genre}${eqActiveOnStream ? ' · 5-Bant EQ Aktif' : ' · Doğrudan Ses Akışı'}`
                  : 'Türkiye ve dünya radyolarını kesintisiz dinleyin'}
              </p>
            </div>
          </div>

          <div className="space-y-5 p-5">
            {error && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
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
                  className="inline-flex min-h-[52px] min-w-[140px] items-center justify-center gap-2.5 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 active:scale-[0.98]"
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
                    className="flex min-h-[52px] min-w-[52px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition-colors hover:bg-white/10"
                  >
                    <Square className="h-4 w-4 fill-current" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowEqDrawer((v) => !v)}
                className={`inline-flex min-h-[52px] items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  showEqDrawer
                    ? 'border-blue-500/50 bg-blue-500/15 text-blue-300'
                    : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <Sliders className="h-4 w-4" />
                <span>Ekolayzer</span>
              </button>
            </div>

            {/* Volume Control */}
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onVolumeChange(volume > 0 ? 0 : 0.85)}
                aria-label={volume === 0 ? 'Sesi aç' : 'Sesi kıs'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
              >
                {volume === 0 ? <VolumeX className="h-5 w-5 text-blue-400" /> : <Volume2 className="h-5 w-5" />}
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
              <span className="w-10 text-right font-mono-tabular text-xs font-medium text-slate-300">
                %{Math.round(volume * 100)}
              </span>
            </div>
          </div>
        </div>

        {/* Inline 5-Band Equalizer Panel */}
        {showEqDrawer && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#13171F]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  5-Bant Araç Ekolayzeri
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ses profilini araç hoparlörlerine göre ince ayarlayın
                </p>
              </div>
              <button
                type="button"
                onClick={() => onApplyPreset([0, 0, 0, 0, 0])}
                className="text-xs font-medium text-blue-500 hover:text-blue-400 whitespace-nowrap"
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
                  className="min-h-[36px] rounded-lg bg-slate-100 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-blue-600 hover:text-white dark:bg-white/5 dark:text-slate-300 dark:hover:bg-blue-600 dark:hover:text-white whitespace-nowrap"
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
                    className="endcar-slider w-full rounded-full bg-slate-200 dark:bg-white/10"
                  />
                  <span className="text-right font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100">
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
        <div className="flex h-full min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#13171F] sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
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
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingDirectory ? 'animate-spin' : ''}`} />
                <span>Yenile</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Radyo Ekle</span>
              </button>
            </div>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddStation}
              className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#0D1016] sm:grid-cols-3"
            >
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="İstasyon adı"
                className="min-h-[42px] rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#13171F]"
              />
              <input
                type="url"
                required
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="https://... (MP3/AAC/Icecast)"
                className="min-h-[42px] rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#13171F]"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customGenre}
                  onChange={(e) => setCustomGenre(e.target.value)}
                  placeholder="Tür"
                  className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#13171F]"
                />
                <button
                  type="submit"
                  className="min-h-[42px] rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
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
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#0D1016] dark:text-slate-100"
            />
          </div>

          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {GENRE_FILTERS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenreFilter(g)}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  genreFilter === g
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          {/* Station List */}
          <div className="mt-3 max-h-[470px] flex-1 divide-y divide-slate-100 overflow-y-auto pr-1 dark:divide-white/5">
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
                    className={`flex min-h-[62px] items-center justify-between gap-3 rounded-xl px-2.5 py-2 transition-colors ${
                      isSelected
                        ? 'bg-blue-500/12 dark:bg-blue-500/15'
                        : 'hover:bg-slate-50 dark:hover:bg-white/5'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayStation(st)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                          isSelected
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-600 dark:bg-white/8 dark:text-slate-300'
                        }`}
                      >
                        {isSelected && isPlaying ? (
                          <Pause className="h-4 w-4 fill-current" />
                        ) : (
                          <RadioIcon className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-semibold ${
                            isSelected
                              ? 'text-blue-600 dark:text-blue-400'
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

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(st.id)}
                        aria-label={`${st.name} favori`}
                        className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                          isFav
                            ? 'text-blue-500'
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
                          className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:text-red-500"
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
