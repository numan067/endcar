import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Search, Smartphone, Trash2, X } from 'lucide-react';
import { PHONE_APP_CATALOG } from '../data/defaults';
import type { AppShortcut, InstalledPhoneApp } from '../types/endcar';
import { fetchPhoneInstalledApps, isAndroidApkBridgeAvailable } from '../utils/nativeBridge';

interface PhoneAppPickerModalProps {
  isOpen: boolean;
  shortcuts: AppShortcut[];
  onClose: () => void;
  onAddShortcut: (shortcut: AppShortcut) => void;
  onRemoveShortcut: (id: string) => void;
}

export const PhoneAppPickerModal: React.FC<PhoneAppPickerModalProps> = ({
  isOpen,
  shortcuts,
  onClose,
  onAddShortcut,
  onRemoveShortcut,
}) => {
  const [phoneSearch, setPhoneSearch] = useState('');
  const [deviceApps, setDeviceApps] = useState<InstalledPhoneApp[]>([]);
  const [newName, setNewName] = useState('');
  const [newUrlOrPkg, setNewUrlOrPkg] = useState('');
  const [newCategory, setNewCategory] = useState<AppShortcut['category']>('Sosyal');

  useEffect(() => {
    if (isOpen) {
      setDeviceApps(fetchPhoneInstalledApps());
    }
  }, [isOpen]);

  const pickerCandidates = useMemo(() => {
    const source = deviceApps.length > 0 ? deviceApps : PHONE_APP_CATALOG;
    const q = phoneSearch.trim().toLowerCase();
    if (!q) return source;
    return source.filter(
      (a) => a.name.toLowerCase().includes(q) || a.packageName.toLowerCase().includes(q)
    );
  }, [deviceApps, phoneSearch]);

  if (!isOpen) return null;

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
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Telefondan Uygulama Ekle"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xl dark:border-white/12 dark:bg-[#101520] dark:text-slate-100 sm:p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/15 text-blue-500">
              <Smartphone className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold sm:text-lg">
                Telefondan Uygulama Ekle
              </h3>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {deviceApps.length > 0
                  ? `Telefonunuzda yüklü ${deviceApps.length} uygulama · Ekledikleriniz araç ekranında görünür`
                  : isAndroidApkBridgeAvailable()
                    ? 'Telefon uygulamalarından seçip kokpite ekleyin'
                    : 'Seçtiğiniz uygulamalar doğrudan araç kokpitinize eklenir'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={phoneSearch}
            onChange={(e) => setPhoneSearch(e.target.value)}
            placeholder="Uygulama ara (WhatsApp, Spotify, Yandex, Telegram...)"
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
          />
        </div>

        <div className="mt-3 grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {pickerCandidates.map((app) => {
            const existing = shortcuts.find(
              (s) =>
                (app.packageName && s.packageName === app.packageName) ||
                s.name.toLowerCase() === app.name.toLowerCase()
            );
            const isAdded = Boolean(existing);
            return (
              <div
                key={app.packageName || app.name}
                className={`flex min-h-[58px] items-center justify-between gap-2.5 rounded-xl border p-2.5 transition-colors ${
                  isAdded
                    ? 'border-emerald-500/35 bg-emerald-500/10'
                    : 'border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-[#090C12]'
                }`}
              >
                <button
                  type="button"
                  disabled={isAdded}
                  onClick={() => handleAddCatalogOrDeviceApp(app)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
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
                    <p className="truncate font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400">
                      {app.packageName}
                    </p>
                  </div>
                </button>

                {isAdded && existing?.isCustom ? (
                  <button
                    type="button"
                    onClick={() => onRemoveShortcut(existing.id)}
                    aria-label={`${app.name} kaldır`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-red-400 hover:bg-red-500/15"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : isAdded ? (
                  <Check className="h-4 w-4 shrink-0 text-emerald-500" />
                ) : (
                  <button
                    type="button"
                    onClick={() => handleAddCatalogOrDeviceApp(app)}
                    aria-label={`${app.name} ekle`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600/15 text-blue-500 hover:bg-blue-600 hover:text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Custom App / Web URL */}
        <form
          onSubmit={handleCreateCustomShortcut}
          className="mt-3 grid gap-2 border-t border-slate-200 pt-3 dark:border-white/10 sm:grid-cols-12"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Özel Uygulama Adı"
            className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12] sm:col-span-4"
          />
          <input
            type="text"
            value={newUrlOrPkg}
            onChange={(e) => setNewUrlOrPkg(e.target.value)}
            placeholder="https://... veya paket adı"
            className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12] sm:col-span-4"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as AppShortcut['category'])}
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
            className="min-h-[40px] rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 sm:col-span-2"
          >
            Ekle
          </button>
        </form>
      </div>
    </div>
  );
};
