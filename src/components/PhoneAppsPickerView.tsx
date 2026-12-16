import React, { useEffect, useMemo, useState } from 'react';
import { Heart, Info, Plus, RefreshCw, Search, Smartphone } from 'lucide-react';
import { PHONE_APP_CATALOG } from '../data/defaults';
import type { AppShortcut, InstalledPhoneApp } from '../types/endcar';
import {
  fetchPhoneInstalledApps,
  isAndroidApkBridgeAvailable,
} from '../utils/nativeBridge';

interface PhoneAppsPickerViewProps {
  shortcuts: AppShortcut[];
  onAddShortcut: (shortcut: AppShortcut) => void;
  onRemoveShortcut: (id: string) => void;
}

export const PhoneAppsPickerView: React.FC<PhoneAppsPickerViewProps> = ({
  shortcuts,
  onAddShortcut,
  onRemoveShortcut,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [deviceApps, setDeviceApps] = useState<InstalledPhoneApp[]>([]);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customPkgOrUrl, setCustomPkgOrUrl] = useState('');
  const [customCategory, setCustomCategory] = useState<AppShortcut['category']>('Sosyal');

  const refreshApps = () => {
    setDeviceApps(fetchPhoneInstalledApps());
  };

  useEffect(() => {
    refreshApps();
  }, []);

  const appCandidates = useMemo(() => {
    const source = deviceApps.length > 0 ? deviceApps : PHONE_APP_CATALOG;
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (!q) return source;
    return source.filter(
      (app) =>
        app.name.toLocaleLowerCase('tr-TR').includes(q) ||
        app.packageName.toLowerCase().includes(q)
    );
  }, [deviceApps, searchQuery]);

  const findExistingShortcut = (app: InstalledPhoneApp) =>
    shortcuts.find(
      (s) =>
        (app.packageName && s.packageName === app.packageName) ||
        s.name.toLocaleLowerCase('tr-TR') === app.name.toLocaleLowerCase('tr-TR')
    );

  const handleToggleApp = (app: InstalledPhoneApp) => {
    const existing = findExistingShortcut(app);
    if (existing) {
      if (existing.isCustom) {
        onRemoveShortcut(existing.id);
      }
      return;
    }

    onAddShortcut({
      id: `phone-app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: app.name,
      subtitle: 'Telefon Uygulaması',
      url: app.fallbackUrl || `https://play.google.com/store/apps/details?id=${app.packageName}`,
      packageName: app.packageName,
      iconDataUrl: app.iconDataUrl,
      category: app.category || 'Web',
      accent: app.accent || '#2563EB',
      isCustom: true,
    });
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = customPkgOrUrl.trim();
    if (!customName.trim() || !raw) return;

    const looksLikePkg = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i.test(raw) && !raw.includes('/');
    onAddShortcut({
      id: `app-custom-${Date.now()}`,
      name: customName.trim(),
      subtitle: looksLikePkg ? 'Telefon Uygulaması' : customCategory,
      url: looksLikePkg
        ? `https://play.google.com/store/apps/details?id=${raw}`
        : /^https?:\/\//i.test(raw)
          ? raw
          : `https://${raw}`,
      packageName: looksLikePkg ? raw : undefined,
      category: customCategory,
      accent: '#2563EB',
      isCustom: true,
    });
    setCustomName('');
    setCustomPkgOrUrl('');
    setShowCustomForm(false);
  };

  const customCount = shortcuts.filter((s) => s.isCustom).length;

  return (
    <div className="flex w-full max-w-full flex-col gap-3 overflow-x-hidden">
      {/* Amber Info Strip matching Reference Screenshot */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/8 px-3.5 py-2.5 text-amber-700 dark:border-amber-400/30 dark:bg-[#19160E] dark:text-amber-300">
        <div className="flex min-w-0 items-center gap-2.5">
          <Info className="h-4 w-4 shrink-0" />
          <p className="text-xs leading-snug">
            {deviceApps.length > 0
              ? `Telefonunuzdaki ${deviceApps.length} uygulama listelendi. Kalp simgesine dokunarak araç ekranına ekleyin.`
              : isAndroidApkBridgeAvailable()
                ? 'Seçtiğiniz uygulamalar Android Auto ve kokpit ekranında görünür.'
                : 'Seçtiğiniz uygulamalar ENDCAR kokpit ve Android Auto ekranına eklenir.'}
          </p>
        </div>
        <button
          type="button"
          onClick={refreshApps}
          aria-label="Uygulama listesini yenile"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-500/25 hover:bg-amber-500/15"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Section Header */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
          Araç ekranında görünecek uygulamaları seçin
        </p>
        <span className="font-mono-tabular text-xs font-semibold text-amber-500">
          {customCount} seçili
        </span>
      </div>

      {/* Rounded Search Input matching Reference Screenshot */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Uygulama ara..."
          className="min-h-[46px] w-full rounded-full border border-slate-200 bg-white pl-11 pr-4 text-sm text-slate-900 outline-none focus:border-amber-400 dark:border-white/10 dark:bg-[#11151E] dark:text-white"
        />
      </div>

      {/* Installed Phone Apps List with Heart Selection Toggle */}
      <div className="flex flex-col gap-2">
        {appCandidates.map((app) => {
          const existing = findExistingShortcut(app);
          const isSelected = Boolean(existing);

          return (
            <button
              key={app.packageName || app.name}
              type="button"
              onClick={() => handleToggleApp(app)}
              className={`flex min-h-[64px] w-full min-w-0 items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors active:scale-[0.99] ${
                isSelected
                  ? 'border-amber-400/40 bg-amber-500/8 dark:border-amber-400/35 dark:bg-[#191710]'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-[#11151E]'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {app.iconDataUrl ? (
                  <img
                    src={app.iconDataUrl}
                    alt={app.name}
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 shrink-0 rounded-xl bg-white object-cover"
                  />
                ) : (
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                    style={{ backgroundColor: app.accent || '#2563EB' }}
                  >
                    {app.name.slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {app.name}
                  </p>
                  <p className="truncate font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                    {app.packageName}
                  </p>
                </div>
              </div>

              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
                <Heart
                  className={`h-5 w-5 transition-colors ${
                    isSelected
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
              </span>
            </button>
          );
        })}

        {appCandidates.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 dark:border-white/10 dark:bg-[#11151E] dark:text-slate-400">
            Aramanızla eşleşen uygulama bulunamadı.
          </div>
        )}
      </div>

      {/* Optional Manual Package / Web App Adder */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => setShowCustomForm((v) => !v)}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:border-blue-500/40 dark:border-white/10 dark:bg-[#11151E] dark:text-slate-300"
        >
          <Plus className="h-4 w-4" />
          <span>Listede Yoksa Paket Adı veya Link Ekle</span>
        </button>

        {showCustomForm && (
          <form
            onSubmit={handleCreateCustom}
            className="mt-2 grid gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-[#11151E] sm:grid-cols-12"
          >
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Uygulama adı (Örn: BluTV)"
              className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12] sm:col-span-4"
            />
            <input
              type="text"
              value={customPkgOrUrl}
              onChange={(e) => setCustomPkgOrUrl(e.target.value)}
              placeholder="com.paket.adi veya https://..."
              className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12] sm:col-span-4"
            />
            <select
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value as AppShortcut['category'])}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs outline-none dark:border-white/10 dark:bg-[#090C12] sm:col-span-2"
            >
              <option value="Sosyal">Sosyal</option>
              <option value="Müzik">Müzik</option>
              <option value="Navigasyon">Navigasyon</option>
              <option value="Video">Video</option>
              <option value="Web">Web</option>
            </select>
            <button
              type="submit"
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 sm:col-span-2"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Ekle</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
