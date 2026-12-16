import React, { useState } from 'react';
import {
  Check,
  Columns2,
  Eye,
  Maximize2,
  Mic,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sun,
  User,
  Volume2,
  Zap,
} from 'lucide-react';
import { EQUALIZER_BANDS_META, EQUALIZER_PRESETS } from '../data/defaults';
import type { DriverProfile, EndcarSettings, ScreenMode, UiScale } from '../types/endcar';
import { ENDCAR_LOGO_SRC, PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: EndcarSettings;
  profile: DriverProfile;
  gains: [number, number, number, number, number];
  wakeLockActive: boolean;
  onUpdateSettings: (patch: Partial<EndcarSettings>) => void;
  onUpdateProfile: (patch: Partial<DriverProfile>) => void;
  onSpeakWelcome: () => void;
  onBandGainChange: (index: number, gain: number) => void;
  onApplyPreset: (gains: [number, number, number, number, number]) => void;
  onResetAll: () => void;
}

const SCALES: Array<{ value: UiScale; label: string }> = [
  { value: 0.9, label: '%90 Küçük' },
  { value: 1, label: '%100 Standart' },
  { value: 1.1, label: '%110 Geniş' },
  { value: 1.2, label: '%120 Büyük Ekran' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  profile,
  gains,
  wakeLockActive,
  onUpdateSettings,
  onUpdateProfile,
  onSpeakWelcome,
  onBandGainChange,
  onApplyPreset,
  onResetAll,
}) => {
  const [nameDraft, setNameDraft] = useState(profile.driverName);
  const [nameSaved, setNameSaved] = useState(false);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim() || 'Sürücü';
    onUpdateProfile({ driverName: cleaned, hasCompletedWelcome: true });
    setNameSaved(true);
    window.setTimeout(() => setNameSaved(false), 2000);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Column: Driver Profile, Endam Voice, Display & Ergonomics */}
      <div className="space-y-6 lg:col-span-6">
        {/* Driver & Endam Assistant Settings */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620]">
          <div className="flex items-center gap-2.5">
            <User className="h-5 w-5 text-blue-500" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Sürücü Profili ve Endam Sesli Asistan
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Karşılama isminizi ve sürekli sesli dinleme modunu yönetin
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveName} className="mt-4 flex gap-2">
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="Sürücü adınız (Örn: Numan)"
              className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              {nameSaved ? <Check className="h-4 w-4" /> : null}
              <span>{nameSaved ? 'Kaydedildi' : 'Kaydet'}</span>
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-white/8">
            <div className="flex items-start gap-2.5">
              <Mic className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Endam Sesli Asistan Sürekli Açık
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  İşaretlendiğinde Endam sürüş boyunca sürekli komut dinler
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.voiceAlwaysOn}
              onClick={() => onUpdateProfile({ voiceAlwaysOn: !profile.voiceAlwaysOn })}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                profile.voiceAlwaysOn ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/15'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  profile.voiceAlwaysOn ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="mt-4 flex items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-white/8">
            <div className="flex items-start gap-2.5">
              <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Açılışta Sesli Karşılama Anonsu
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  &ldquo;... aracına hoş geldiniz. Ben asistanınız Endam.&rdquo;
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSpeakWelcome}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 whitespace-nowrap"
            >
              Şimdi Dinle
            </button>
          </div>
        </section>

        {/* Display & AdBlock Settings */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620]">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            ENDCAR Ekran, Reklam Engelleyici ve Görünüm
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tam ekran video, reklam filtreleme, ölçeklendirme ve gece parlaklığı
          </p>

          {/* YouTube AdBlock Toggle */}
          <div className="mt-5 flex items-center justify-between gap-4 border-b border-slate-100 pb-5 dark:border-white/8">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  YouTube Reklam Engelleyici
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Video ve müzik oynatırken reklam ağlarını ve sponsor katmanlarını engeller
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.youtubeAdBlock}
              onClick={() => onUpdateSettings({ youtubeAdBlock: !settings.youtubeAdBlock })}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                settings.youtubeAdBlock ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-white/15'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  settings.youtubeAdBlock ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Auto Fullscreen Video Toggle */}
          <div className="mt-5 flex items-center justify-between gap-4 border-b border-slate-100 pb-5 dark:border-white/8">
            <div className="flex items-start gap-2.5">
              <Maximize2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Otomatik Komple Tam Ekran Video
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  YouTube ve Canlı TV videoları doğrudan aracın tüm ekranını kaplar
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoFullscreenVideo}
              onClick={() => onUpdateSettings({ autoFullscreenVideo: !settings.autoFullscreenVideo })}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                settings.autoFullscreenVideo ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/15'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  settings.autoFullscreenVideo ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Theme Switch */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5 dark:border-white/8">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Kokpit Teması</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Gece sürüşünde koyu OLED veya gündüz yüksek kontrast
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#090C12]">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  settings.theme === 'dark'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>Gece</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  settings.theme === 'light'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>Gündüz</span>
              </button>
            </div>
          </div>

          {/* Screen Mode (Split vs Full) */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5 dark:border-white/8">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Liste Görünüm Düzeni</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Geniş video sahnesi veya bölünmüş kanal listesi
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#090C12]">
              {(
                [
                  { id: 'full', label: 'Geniş Ekran', icon: Maximize2 },
                  { id: 'split', label: 'Bölünmüş', icon: Columns2 },
                ] as Array<{ id: ScreenMode; label: string; icon: typeof Columns2 }>
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdateSettings({ screenMode: id })}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    settings.screenMode === id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* UI Scaling */}
          <div className="mt-5 border-b border-slate-100 pb-5 dark:border-white/8">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Ekran Ölçeklendirme</p>
              <span className="font-mono-tabular text-xs font-semibold text-blue-500">
                %{Math.round(settings.uiScale * 100)}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SCALES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => onUpdateSettings({ uiScale: s.value })}
                  className={`min-h-[42px] rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    settings.uiScale === s.value
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Night Dimmer */}
          <div className="mt-5 border-b border-slate-100 pb-5 dark:border-white/8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-blue-500" />
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Gece Ekran Karartıcı
                </p>
              </div>
              <span className="font-mono-tabular text-xs font-semibold text-slate-600 dark:text-slate-300">
                %{Math.round(settings.dimmerOpacity * 100)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={0.65}
              step={0.05}
              value={settings.dimmerOpacity}
              onChange={(e) => onUpdateSettings({ dimmerOpacity: parseFloat(e.target.value) })}
              aria-label="Gece karartma seviyesi"
              className="endcar-slider mt-3 w-full rounded-full bg-slate-200 dark:bg-white/10"
            />
          </div>

          {/* Wake Lock */}
          <div className="mt-5 flex items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <Zap className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Ekranı Açık Tut (Uyanık Kal)
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {wakeLockActive
                    ? 'Etkin · Araç ekranı kendiliğinden kapanmaz'
                    : 'Araç içi kullanımda ekran zaman aşımını engeller'}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.keepScreenAwake}
              onClick={() => onUpdateSettings({ keepScreenAwake: !settings.keepScreenAwake })}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                settings.keepScreenAwake ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/15'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  settings.keepScreenAwake ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </section>

        {/* Android PWA Installation Section */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620]">
          <div className="flex items-start gap-3.5">
            <img
              src={ENDCAR_LOGO_SRC}
              alt="ENDCAR logosu"
              referrerPolicy="no-referrer"
              className="h-14 w-14 shrink-0 rounded-2xl bg-white object-cover p-0.5 shadow-sm"
            />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                ENDCAR’ı Android’e Kur (PWA)
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                ENDCAR’ı Android telefonunuza veya araç multimedya ekranınıza tam ekran bağımsız uygulama olarak yükleyin.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Varsayılanlara Sıfırla</span>
            </button>
          </div>

          <div className="mt-4 rounded-xl border border-blue-500/20 bg-blue-500/8 p-3.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            <p className="font-semibold text-blue-600 dark:text-blue-400">
              Android Auto Başlatıcıya Ekleme Adımları
            </p>
            <p className="mt-1">
              1. Telefonda <strong>Android Auto → Sürüm</strong> bilgisine 10 kez dokunup Geliştirici Ayarları içinden <strong>Bilinmeyen Kaynaklar</strong>’ı açın.
            </p>
            <p className="mt-1">
              2. Android 14+ sürümlerde başlatıcı listesinde görünmezse, indirdiğiniz <strong>ENDCAR.apk</strong> dosyasını <strong>KingInstaller</strong> (veya PC’den <code className="font-mono-tabular">adb install -i com.android.vending ENDCAR.apk</code>) ile kurun.
            </p>
          </div>
        </section>
      </div>

      {/* Right Column: Full 5-Band Audio Equalizer Console */}
      <div className="lg:col-span-6">
        <section className="h-full rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sliders className="h-5 w-5 text-blue-500" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Ses ve 5-Bant Ekolayzer
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Web Audio motoru ile anlık frekans dengesi (-12 dB / +12 dB)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onApplyPreset([0, 0, 0, 0, 0])}
              className="text-xs font-semibold text-blue-500 hover:text-blue-400"
            >
              Düzle
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {EQUALIZER_PRESETS.map((preset) => {
              const isCurrent = preset.gains.every((g, i) => g === gains[i]);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset.gains)}
                  className={`min-h-[44px] rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                    isCurrent
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10'
                  }`}
                >
                  {preset.name}
                </button>
              );
            })}
          </div>

          <div className="mt-6 space-y-5">
            {EQUALIZER_BANDS_META.map((band, index) => {
              const val = gains[index];
              const pct = ((val + 12) / 24) * 100;
              return (
                <div key={band.frequency} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-tabular font-semibold text-slate-700 dark:text-slate-200">
                      {band.label}
                    </span>
                    <span className="font-mono-tabular font-semibold text-blue-500">
                      {val > 0 ? `+${val}` : val} dB
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={1}
                      value={val}
                      onChange={(e) => onBandGainChange(index, Number(e.target.value))}
                      aria-label={`${band.label} bandı`}
                      className="endcar-slider relative z-10 w-full rounded-full"
                      style={{
                        background: `linear-gradient(to right, #2563eb 0%, #2563eb ${pct}%, rgba(148,163,184,0.22) ${pct}%, rgba(148,163,184,0.22) 100%)`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
