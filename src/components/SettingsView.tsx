import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Columns2,
  Compass,
  Download,
  Eye,
  Home,
  LayoutGrid,
  MapPin,
  Maximize2,
  Mic,
  Moon,
  MoreHorizontal,
  Navigation,
  RotateCcw,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sun,
  Trash2,
  Volume2,
  Wrench,
  Youtube,
  Zap,
} from 'lucide-react';
import { EQUALIZER_BANDS_META, EQUALIZER_PRESETS } from '../data/defaults';
import type {
  AppShortcut,
  DriverProfile,
  EndcarSettings,
  ScreenMode,
  UiScale,
  WarpVpnStatus,
} from '../types/endcar';
import {
  checkLatestEndcarRelease,
  ENDCAR_DEFAULT_APK_URL,
  ENDCAR_RELEASES_HTML_URL,
  fetchCloudflareWarpTrace,
  getInstalledAppVersion,
  isAndroidApkBridgeAvailable,
  launchPhonePackageOrUrl,
  notifyEndcarUpdate,
  requestAllAppPermissions,
  startInAppApkUpdate,
  type CloudflareTraceInfo,
  type EndcarReleaseCheckResult,
  type NativeUpdateState,
} from '../utils/nativeBridge';
import { ENDCAR_LOGO_SRC, PWAInstallButton } from './PWAInstallButton';

export type SettingsCategory =
  | 'root'
  | 'vpn'
  | 'appearance'
  | 'maps'
  | 'assistant'
  | 'audio'
  | 'home'
  | 'youtube'
  | 'system'
  | 'update'
  | 'repair';

interface SettingsViewProps {
  settings: EndcarSettings;
  profile: DriverProfile;
  gains: [number, number, number, number, number];
  wakeLockActive: boolean;
  warpStatus: WarpVpnStatus;
  customShortcuts: AppShortcut[];
  activeCategory: SettingsCategory;
  availableUpdate?: EndcarReleaseCheckResult | null;
  onChangeCategory: (cat: SettingsCategory) => void;
  onUpdateSettings: (patch: Partial<EndcarSettings>) => void;
  onToggleWarpVpn: (enable: boolean) => void;
  onUpdateProfile: (patch: Partial<DriverProfile>) => void;
  onSpeakWelcome: () => void;
  onBandGainChange: (index: number, gain: number) => void;
  onApplyPreset: (gains: [number, number, number, number, number]) => void;
  onOpenPhoneAppPicker: () => void;
  onRemoveShortcut: (id: string) => void;
  onResetAll: () => void;
}

const SCALES: Array<{ value: UiScale; label: string }> = [
  { value: 0.9, label: '%90' },
  { value: 1, label: '%100' },
  { value: 1.1, label: '%110' },
  { value: 1.2, label: '%120' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  profile,
  gains,
  wakeLockActive,
  warpStatus,
  customShortcuts,
  activeCategory,
  availableUpdate,
  onChangeCategory,
  onUpdateSettings,
  onToggleWarpVpn,
  onUpdateProfile,
  onSpeakWelcome,
  onBandGainChange,
  onApplyPreset,
  onOpenPhoneAppPicker,
  onRemoveShortcut,
  onResetAll,
}) => {
  const installedVersion = getInstalledAppVersion();
  const [nameDraft, setNameDraft] = useState(profile.driverName);
  const [nameSaved, setNameSaved] = useState(false);
  const [traceInfo, setTraceInfo] = useState<CloudflareTraceInfo | null>(null);
  const [checkingTrace, setCheckingTrace] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<EndcarReleaseCheckResult | null>(availableUpdate ?? null);
  const [nativeUpdateState, setNativeUpdateState] = useState<NativeUpdateState>({
    status: 'idle',
    progress: 0,
    message: '',
  });

  useEffect(() => {
    if (availableUpdate) {
      setUpdateInfo(availableUpdate);
    }
  }, [availableUpdate]);

  useEffect(() => {
    window.__endcarOnUpdateState = (stateJson: string) => {
      try {
        const parsed = JSON.parse(stateJson) as NativeUpdateState;
        setNativeUpdateState(parsed);
      } catch {
        // ignore
      }
    };
    return () => {
      delete window.__endcarOnUpdateState;
    };
  }, []);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim() || 'Sürücü';
    onUpdateProfile({ driverName: cleaned, hasCompletedWelcome: true });
    setNameSaved(true);
    window.setTimeout(() => setNameSaved(false), 2000);
  };

  const handleTestWarpTrace = async () => {
    setCheckingTrace(true);
    const info = await fetchCloudflareWarpTrace();
    setTraceInfo(info);
    setCheckingTrace(false);
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    const res = await checkLatestEndcarRelease();
    setUpdateInfo(res);
    if (res.hasUpdate) {
      notifyEndcarUpdate(
        `ENDCAR v${res.latestVersion} Güncellemesi`,
        'Yeni sürüm hazır! Uygulama içinden tek dokunuşla güncelleyebilirsiniz.'
      );
    }
    setCheckingUpdate(false);
  };

  const handleTriggerInAppUpdate = () => {
    const apkUrl = updateInfo?.apkUrl || ENDCAR_DEFAULT_APK_URL;
    const startedNative = startInAppApkUpdate(apkUrl);
    if (!startedNative) {
      launchPhonePackageOrUrl(undefined, apkUrl, false, 'ENDCAR Güncelleme');
    }
  };

  const categoryCards: Array<{
    id: Exclude<SettingsCategory, 'root'>;
    title: string;
    subtitle: string;
    gradientClass: string;
    iconBgClass: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'vpn',
      title: '1.1.1.1 + WARP VPN',
      subtitle: settings.warpVpnEnabled
        ? warpStatus.connected
          ? 'WARP WireGuard tüneli aktif ve bağlı'
          : warpStatus.connecting
            ? 'WARP bağlantısı kuruluyor...'
            : 'WARP VPN açık'
        : 'Cloudflare WARP altyapısı ile güvenli tünel (Kapalı)',
      gradientClass:
        'from-orange-950/60 via-[#221614] to-[#101319] dark:from-[#472116]/85 dark:via-[#211513] dark:to-[#101319]',
      iconBgClass: settings.warpVpnEnabled
        ? 'bg-emerald-600/35 text-emerald-300 border-emerald-500/40'
        : 'bg-orange-600/30 text-orange-300 border-orange-500/35',
      icon: <Shield className="h-5 w-5" />,
    },
    {
      id: 'appearance',
      title: 'Görünüm',
      subtitle: 'Tema, ölçeklendirme, ekran modu ve gece parlaklığı',
      gradientClass:
        'from-blue-950/55 via-[#141A24] to-[#101319] dark:from-[#1A293F]/80 dark:via-[#141A25] dark:to-[#101319]',
      iconBgClass: 'bg-blue-600/30 text-blue-300 border-blue-500/30',
      icon: <Settings className="h-5 w-5" />,
    },
    {
      id: 'maps',
      title: 'Harita ve Park',
      subtitle: 'Google Haritalar / Yandex Haritalar ve park konumu',
      gradientClass:
        'from-emerald-950/55 via-[#131E1B] to-[#101319] dark:from-[#16392E]/80 dark:via-[#131E1A] dark:to-[#101319]',
      iconBgClass: 'bg-emerald-600/30 text-emerald-300 border-emerald-500/30',
      icon: <MapPin className="h-5 w-5" />,
    },
    {
      id: 'assistant',
      title: 'Asistan',
      subtitle: 'Endam sesli asistan, sürekli dinleme ve karşılama',
      gradientClass:
        'from-amber-950/50 via-[#1E1714] to-[#101319] dark:from-[#3D2518]/80 dark:via-[#1E1713] dark:to-[#101319]',
      iconBgClass: 'bg-amber-600/30 text-amber-300 border-amber-500/30',
      icon: <Mic className="h-5 w-5" />,
    },
    {
      id: 'audio',
      title: 'Ses ve video',
      subtitle: '5-bant ekolayzer, ses profilleri ve tam ekran video',
      gradientClass:
        'from-indigo-950/55 via-[#181726] to-[#101319] dark:from-[#2A2648]/80 dark:via-[#191726] dark:to-[#101319]',
      iconBgClass: 'bg-indigo-600/30 text-indigo-300 border-indigo-500/30',
      icon: <Sliders className="h-5 w-5" />,
    },
    {
      id: 'home',
      title: 'Ana ekran',
      subtitle: 'Telefondan uygulama ekle, kısayollar ve kokpit düzeni',
      gradientClass:
        'from-yellow-950/45 via-[#1D1B14] to-[#101319] dark:from-[#3B3318]/80 dark:via-[#1D1A13] dark:to-[#101319]',
      iconBgClass: 'bg-amber-500/25 text-amber-300 border-amber-500/30',
      icon: <Home className="h-5 w-5" />,
    },
    {
      id: 'youtube',
      title: 'YouTube',
      subtitle: 'Reklam engelleyici ve tam ekran açılış ayarları',
      gradientClass:
        'from-rose-950/55 via-[#201417] to-[#101319] dark:from-[#43191E]/80 dark:via-[#1F1417] dark:to-[#101319]',
      iconBgClass: 'bg-red-600/30 text-red-400 border-red-500/30',
      icon: <Youtube className="h-5 w-5" />,
    },
    {
      id: 'system',
      title: 'Sistem',
      subtitle: 'Ekran kilidi, PWA kurulum ve sıfırlama',
      gradientClass:
        'from-slate-800/60 via-[#171A21] to-[#101319] dark:from-[#262B35]/80 dark:via-[#171A20] dark:to-[#101319]',
      iconBgClass: 'bg-slate-600/35 text-slate-200 border-slate-400/25',
      icon: <MoreHorizontal className="h-5 w-5" />,
    },
    {
      id: 'update',
      title: 'Güncelleme ve Sürüm',
      subtitle: 'ENDCAR güncellemelerini kontrol et ve APK indir',
      gradientClass:
        'from-cyan-950/60 via-[#142128] to-[#101319] dark:from-[#163B48]/85 dark:via-[#142128] dark:to-[#101319]',
      iconBgClass: 'bg-cyan-600/35 text-cyan-300 border-cyan-500/40',
      icon: <Zap className="h-5 w-5" />,
    },
    {
      id: 'repair',
      title: 'Onarma ekranı',
      subtitle: 'Uygulama araçta görünmüyor ya da kurulum sorunluysa',
      gradientClass:
        'from-green-950/50 via-[#131D16] to-[#101319] dark:from-[#1A3923]/80 dark:via-[#131D16] dark:to-[#101319]',
      iconBgClass: 'bg-emerald-600/30 text-emerald-300 border-emerald-500/30',
      icon: <Wrench className="h-5 w-5" />,
    },
  ];

  // Root Category List matching Screenshot 2
  if (activeCategory === 'root') {
    return (
      <div className="flex w-full max-w-full flex-col gap-2.5 overflow-x-hidden">
        {categoryCards.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onChangeCategory(cat.id)}
            className={`group flex min-h-[76px] w-full min-w-0 items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-gradient-to-r px-4 py-3 text-left transition-transform active:scale-[0.99] dark:border-white/10 ${cat.gradientClass}`}
          >
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${cat.iconBgClass}`}
              >
                {cat.icon}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-bold tracking-tight text-white">
                  {cat.title}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-300/85">
                  {cat.subtitle}
                </p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-amber-400/80 transition-transform group-hover:translate-x-0.5" />
          </button>
        ))}
      </div>
    );
  }

  const activeMeta = categoryCards.find((c) => c.id === activeCategory);

  return (
    <div className="flex w-full max-w-full flex-col gap-4 overflow-x-hidden">
      {/* Sub-page Header */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-white/10 dark:bg-[#111620]">
        <button
          type="button"
          onClick={() => onChangeCategory('root')}
          aria-label="Ayarlar listesine dön"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/6 dark:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-slate-900 dark:text-white">
            {activeMeta?.title}
          </h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {activeMeta?.subtitle}
          </p>
        </div>
      </div>

      {/* Category 0: 1.1.1.1 + WARP VPN */}
      {activeCategory === 'vpn' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620]">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-orange-500/25 bg-gradient-to-r from-orange-500/12 via-rose-500/8 to-transparent p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-rose-600 font-mono-tabular text-lg font-black text-white shadow-md shadow-orange-600/25">
                1⁴
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  1.1.1.1 + WARP VPN
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {warpStatus.connected
                    ? 'Bağlı · WireGuard Şifreli Tünel Aktif'
                    : warpStatus.connecting
                      ? 'WARP sunucusuna bağlanılıyor...'
                      : settings.warpVpnEnabled
                        ? 'Etkin · Tünel hazırlanıyor'
                        : 'Devre dışı · Açmak için anahtarı kullanın'}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.warpVpnEnabled}
              onClick={() => onToggleWarpVpn(!settings.warpVpnEnabled)}
              className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
                settings.warpVpnEnabled ? 'bg-orange-500' : 'bg-slate-300 dark:bg-white/15'
              }`}
            >
              <span
                className={`block h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                  settings.warpVpnEnabled ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#090C12]">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Altyapı &amp; Protokol</p>
              <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                Cloudflare WARP WireGuard
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#090C12]">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Sunucu / DNS</p>
              <p className="mt-1 font-mono-tabular font-semibold text-slate-900 dark:text-white">
                {warpStatus.endpoint || '1.1.1.1 · 2408'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#090C12]">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Tünel IP Adresi</p>
              <p className="mt-1 font-mono-tabular font-semibold text-slate-900 dark:text-white">
                {warpStatus.ip || (traceInfo?.ip ?? '—')}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#090C12]">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">WARP Durumu</p>
              <p
                className={`mt-1 font-semibold ${
                  warpStatus.connected || traceInfo?.warp === 'on'
                    ? 'text-emerald-500'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                {warpStatus.connected
                  ? 'WARP Açık (Şifreli)'
                  : traceInfo?.warp === 'on'
                    ? `WARP Aktif (${traceInfo.colo || 'CF'})`
                    : traceInfo
                      ? `Standart (${traceInfo.colo || traceInfo.loc || 'Bağlı'})`
                      : 'Hazır'}
              </p>
            </div>
          </div>

          {warpStatus.error && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
              {warpStatus.error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3 dark:border-white/8">
            <p className="min-w-0 flex-1 text-[11px] text-slate-500 dark:text-slate-400">
              {isAndroidApkBridgeAvailable()
                ? 'Android cihazda tüm trafik WireGuard (1.1.1.1 WARP) tüneli üzerinden yönlendirilir. İlk açılışta sistem VPN izni ister.'
                : 'Tam cihaz WireGuard VPN tüneli ENDCAR Android APK içinde çalışır; web önizlemede Cloudflare 1.1.1.1 bağlantı doğrulaması yapılır.'}
            </p>
            <button
              type="button"
              onClick={() => void handleTestWarpTrace()}
              disabled={checkingTrace}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{checkingTrace ? 'Kontrol ediliyor...' : 'Bağlantıyı Doğrula'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Category 1: Görünüm */}
      {activeCategory === 'appearance' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Kokpit Teması</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Gece sürüşü veya gündüz görünümü</p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#090C12]">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
                  settings.theme === 'dark' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>Gece</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
                  settings.theme === 'light' ? 'bg-slate-900 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>Gündüz</span>
              </button>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-white/8">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Ekran Ölçeklendirme</p>
              <span className="font-mono-tabular text-xs font-semibold text-blue-500">
                %{Math.round(settings.uiScale * 100)}
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {SCALES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => onUpdateSettings({ uiScale: s.value })}
                  className={`min-h-[40px] rounded-xl text-xs font-semibold ${
                    settings.uiScale === s.value
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700 dark:bg-white/6 dark:text-slate-300'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-white/8">
            <div>
              <p className="text-sm font-semibold">Liste Düzeni</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Geniş veya bölünmüş görünüm</p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#090C12]">
              {(
                [
                  { id: 'full', label: 'Geniş', icon: Maximize2 },
                  { id: 'split', label: 'Bölünmüş', icon: Columns2 },
                ] as Array<{ id: ScreenMode; label: string; icon: typeof Columns2 }>
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdateSettings({ screenMode: id })}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
                    settings.screenMode === id ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-white/8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-blue-500" />
                <p className="text-sm font-semibold">Gece Ekran Karartıcı</p>
              </div>
              <span className="font-mono-tabular text-xs font-semibold">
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
        </div>
      )}

      {/* Category 2: Harita ve Park */}
      {activeCategory === 'maps' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620]">
          <p className="text-sm font-semibold">Tercih Edilen Harita Uygulaması</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            &ldquo;Arabam Nerede&rdquo; ve yol tarifi işlemlerinde kullanılacak harita uygulaması
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onUpdateSettings({ preferredMapApp: 'google' })}
              className={`flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-semibold transition-colors ${
                settings.preferredMapApp === 'google'
                  ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-[#090C12] dark:text-slate-200'
              }`}
            >
              <Navigation className="h-4 w-4" />
              <span>Google Haritalar</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ preferredMapApp: 'yandex' })}
              className={`flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-semibold transition-colors ${
                settings.preferredMapApp === 'yandex'
                  ? 'border-red-500 bg-red-600/15 text-red-500'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-[#090C12] dark:text-slate-200'
              }`}
            >
              <Compass className="h-4 w-4" />
              <span>Yandex Haritalar</span>
            </button>
          </div>
        </div>
      )}

      {/* Category 3: Asistan (Endam) */}
      {activeCategory === 'assistant' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620]">
          <form onSubmit={handleSaveName} className="flex gap-2">
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="Sürücü adınız (Örn: Numan)"
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {nameSaved ? <Check className="h-4 w-4" /> : null}
              <span>{nameSaved ? 'Kaydedildi' : 'Kaydet'}</span>
            </button>
          </form>

          <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-white/8">
            <div className="min-w-0">
              <p className="text-sm font-semibold">Endam Sürekli Açık</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sürüş boyunca dokunmadan sesli komutları ve sohbeti dinler
              </p>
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

          <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-white/8">
            <div className="min-w-0">
              <p className="text-sm font-semibold">Açılış Karşılama Anonsu</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                &ldquo;... aracına hoş geldiniz. Ben asistanınız Endam.&rdquo;
              </p>
            </div>
            <button
              type="button"
              onClick={onSpeakWelcome}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 dark:border-white/10 dark:bg-white/6 dark:text-slate-200"
            >
              <Volume2 className="h-3.5 w-3.5 text-blue-500" />
              <span>Dinle</span>
            </button>
          </div>
        </div>
      )}

      {/* Category 4: Ses ve Video (5-Bant Equalizer) */}
      {activeCategory === 'audio' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">5-Bant Ses Ekolayzeri</p>
            <button
              type="button"
              onClick={() => onApplyPreset([0, 0, 0, 0, 0])}
              className="text-xs font-semibold text-blue-500"
            >
              Sıfırla
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {EQUALIZER_PRESETS.map((preset) => {
              const isCurrent = preset.gains.every((g, i) => g === gains[i]);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset.gains)}
                  className={`min-h-[40px] rounded-xl px-2.5 text-xs font-semibold ${
                    isCurrent
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700 dark:bg-white/6 dark:text-slate-200'
                  }`}
                >
                  {preset.name}
                </button>
              );
            })}
          </div>

          <div className="space-y-4 pt-2">
            {EQUALIZER_BANDS_META.map((band, index) => {
              const val = gains[index];
              const pct = ((val + 12) / 24) * 100;
              return (
                <div key={band.frequency} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-tabular font-semibold">{band.label}</span>
                    <span className="font-mono-tabular font-semibold text-blue-500">
                      {val > 0 ? `+${val}` : val} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={1}
                    value={val}
                    onChange={(e) => onBandGainChange(index, Number(e.target.value))}
                    aria-label={`${band.label} bandı`}
                    className="endcar-slider w-full rounded-full"
                    style={{
                      background: `linear-gradient(to right, #2563eb 0%, #2563eb ${pct}%, rgba(148,163,184,0.22) ${pct}%, rgba(148,163,184,0.22) 100%)`,
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Category 5: Ana Ekran & Telefondan Uygulama Ekle */}
      {activeCategory === 'home' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Telefondan Uygulama Ekle</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Eklediğiniz telefon uygulamaları ana kokpit sayfasında görünür
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPhoneAppPicker}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Smartphone className="h-4 w-4" />
              <span>Uygulama Seç / Ekle</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-white/8">
            <div className="min-w-0">
              <p className="text-sm font-semibold">Uygulamaları ENDCAR İçinde Aç</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Web kısayolları ve uyumlu uygulamalar dışarı çıkmadan kokpit içinde tam ekran açılır
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.openAppsInEndcar}
              onClick={() => onUpdateSettings({ openAppsInEndcar: !settings.openAppsInEndcar })}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                settings.openAppsInEndcar ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/15'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  settings.openAppsInEndcar ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-white/8">
            <div className="min-w-0">
              <p className="text-sm font-semibold">Web Sitelerini Ekrana Sığdır</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Açılan sitelerin sağa taşmasını veya yarım görünmesini önler
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.webFitMode}
              onClick={() => onUpdateSettings({ webFitMode: !settings.webFitMode })}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                settings.webFitMode ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-white/15'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  settings.webFitMode ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="border-t border-slate-100 pt-3 dark:border-white/8">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Kokpite Eklenen Uygulamalar ({customShortcuts.length})
            </p>
            {customShortcuts.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Henüz eklenmiş özel uygulama yok.
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                {customShortcuts.map((sc) => (
                  <div
                    key={sc.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-white/8 dark:bg-[#090C12]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <LayoutGrid className="h-4 w-4 shrink-0 text-blue-500" />
                      <span className="truncate text-sm font-semibold">{sc.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveShortcut(sc.id)}
                      aria-label={`${sc.name} kaldır`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Category 6: YouTube */}
      {activeCategory === 'youtube' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <div>
                <p className="text-sm font-semibold">YouTube Reklam Engelleyici</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Video ve müzik açarken reklamları sessizce atlar ve gizler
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

          <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-white/8">
            <div className="flex items-start gap-2.5">
              <Maximize2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
              <div>
                <p className="text-sm font-semibold">Otomatik Tam Ekran Video</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Video oynatılırken araç ekranını tamamen kaplar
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
        </div>
      )}

      {/* Category 7: Sistem */}
      {activeCategory === 'system' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Zap className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
              <div>
                <p className="text-sm font-semibold">Ekranı Açık Tut</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {wakeLockActive ? 'Etkin · Ekran kapanmaz' : 'Sürüş sırasında ekran kapanmasını önler'}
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

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-white/8">
            <div className="flex items-center gap-3">
              <img
                src={ENDCAR_LOGO_SRC}
                alt="ENDCAR"
                referrerPolicy="no-referrer"
                className="h-10 w-10 shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(37,99,235,0.4)]"
              />
              <div>
                <p className="text-sm font-semibold">ENDCAR Web Uygulaması</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Ana ekrana PWA olarak ekle</p>
              </div>
            </div>
            <PWAInstallButton />
          </div>

          <div className="flex flex-wrap gap-2.5 border-t border-slate-100 pt-4 dark:border-white/8">
            <button
              type="button"
              onClick={() => void requestAllAppPermissions()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Tüm İzinleri İste (Mikrofon · Konum · Bildirim)</span>
            </button>
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/6"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Varsayılan Ayarlara Dön</span>
            </button>
          </div>
        </div>
      )}

      {/* Category: Güncelleme ve Sürüm */}
      {activeCategory === 'update' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111620]">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-500/25 bg-gradient-to-r from-cyan-500/12 via-blue-500/8 to-transparent p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-600/25">
                <Download className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  ENDCAR Güncelleme Merkezi
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Yüklü Sürüm: v{installedVersion.versionName}
                  {updateInfo?.hasUpdate ? ` · Yeni: v${updateInfo.latestVersion}` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleCheckUpdate()}
              disabled={checkingUpdate || nativeUpdateState.status === 'downloading'}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-60"
            >
              <span>{checkingUpdate ? 'Kontrol Ediliyor...' : 'Güncellemeleri Kontrol Et'}</span>
            </button>
          </div>

          {nativeUpdateState.status !== 'idle' && (
            <div className="space-y-2 rounded-xl border border-blue-500/30 bg-blue-500/10 p-3.5 text-xs">
              <div className="flex items-center justify-between font-semibold text-slate-900 dark:text-white">
                <span>{nativeUpdateState.message}</span>
                {nativeUpdateState.status === 'downloading' && (
                  <span className="font-mono-tabular text-blue-500">%{nativeUpdateState.progress}</span>
                )}
              </div>
              {nativeUpdateState.status === 'downloading' && (
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 transition-all duration-200"
                    style={{ width: `${Math.max(5, nativeUpdateState.progress)}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {updateInfo && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-white/10 dark:bg-[#090C12]">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-slate-900 dark:text-white">
                  {updateInfo.hasUpdate
                    ? `Yeni Sürüm Hazır: v${updateInfo.latestVersion}`
                    : updateInfo.repoPrivateOrUnavailable
                      ? 'GitHub Bağlantı Durumu'
                      : `Güncel Sürümdesiniz (v${updateInfo.latestVersion})`}
                </p>
                {updateInfo.publishedAt && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {new Date(updateInfo.publishedAt).toLocaleDateString('tr-TR')}
                  </span>
                )}
              </div>
              <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                {updateInfo.notes}
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={nativeUpdateState.status === 'downloading'}
                  onClick={handleTriggerInAppUpdate}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white shadow-md shadow-emerald-600/25 hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {nativeUpdateState.status === 'downloading'
                      ? `İndiriliyor (%${nativeUpdateState.progress})`
                      : 'Şimdi Güncelle (Uygulamadan Kur)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    launchPhonePackageOrUrl(
                      undefined,
                      updateInfo.htmlUrl || ENDCAR_RELEASES_HTML_URL,
                      false,
                      'GitHub Releases'
                    )
                  }
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/6 dark:text-slate-200"
                >
                  <span>Sürüm Sayfası</span>
                </button>
              </div>
            </div>
          )}

          {!updateInfo && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={nativeUpdateState.status === 'downloading'}
                onClick={handleTriggerInAppUpdate}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white shadow-md shadow-emerald-600/25 hover:bg-emerald-700 disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                <span>Son Sürümü İndir ve Güncelle</span>
              </button>
            </div>
          )}

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Yeni bir sürüm yayınlandığında ENDCAR otomatik bildirim gönderir ve bu ekrandan doğrudan uygulama içinden güncellenir.
          </p>
        </div>
      )}

      {/* Category 8: Onarma ekranı */}
      {activeCategory === 'repair' && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600 dark:border-white/10 dark:bg-[#111620] dark:text-slate-300">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            Android Auto Başlatıcı Kurulumu
          </p>
          <p>
            1. Telefonda <strong>Android Auto → Sürüm</strong> satırına 10 kez dokunup Geliştirici Seçenekleri içinden <strong>Bilinmeyen Kaynaklar</strong>’ı açın.
          </p>
          <p>
            2. Android 14+ cihazlarda başlatıcıda görünmezse indirdiğiniz <strong>ENDCAR.apk</strong> dosyasını <strong>KingInstaller</strong> ile yükleyin veya bilgisayardan <code className="font-mono-tabular">adb install -i com.android.vending ENDCAR.apk</code> komutunu çalıştırın.
          </p>
          <p>
            3. Ardından telefonunuzda Android Auto → Başlatıcıyı Özelleştir menüsünde hem <strong>ENDCAR</strong> hem <strong>ENDCAR Tam Ekran</strong> seçeneğini işaretleyin.
          </p>
        </div>
      )}
    </div>
  );
};
