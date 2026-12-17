import React, { useState } from 'react';
import { Globe, Plus, X } from 'lucide-react';
import type { AppShortcut } from '../types/endcar';

interface WebShortcutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddShortcut: (shortcut: AppShortcut) => void;
}

const PRESET_WEB_SHORTCUTS = [
  { name: 'Google', url: 'https://www.google.com', accent: '#2563EB' },
  { name: 'Haberler', url: 'https://news.google.com/?hl=tr&gl=TR&ceid=TR:tr', accent: '#0EA5E9' },
  { name: 'WhatsApp Web', url: 'https://web.whatsapp.com', accent: '#16A34A' },
  { name: 'Spotify Web', url: 'https://open.spotify.com', accent: '#15803D' },
  { name: 'Instagram', url: 'https://www.instagram.com', accent: '#DB2777' },
  { name: 'E-Devlet', url: 'https://www.turkiye.gov.tr', accent: '#DC2626' },
];

export const WebShortcutModal: React.FC<WebShortcutModalProps> = ({
  isOpen,
  onClose,
  onAddShortcut,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = urlInput.trim();
    if (!rawUrl) {
      setError('Lütfen bir web adresi girin.');
      return;
    }
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const host = normalized.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] || 'Web';
    const label = nameInput.trim() || host;

    onAddShortcut({
      id: `web-sc-${Date.now()}`,
      name: label.slice(0, 28),
      subtitle: host,
      url: normalized,
      category: 'Web',
      accent: '#2563EB',
      isCustom: true,
    });

    setNameInput('');
    setUrlInput('');
    setError(null);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Web Kısayolu Ekle"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl dark:border-white/12 dark:bg-[#101520] dark:text-slate-100"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/15 text-blue-500">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Kokpite Web Kısayolu Ekle</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Eklediğiniz site ENDCAR içinde ve Android Auto ekranında görünür
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Kısayol Adı
            </label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Örn: Haberler, Sahibinden, Google"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Web Adresi (URL)
            </label>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setError(null);
              }}
              placeholder="Örn: https://www.google.com"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#090C12]"
            />
          </div>

          {error && <p className="text-xs font-medium text-red-500">{error}</p>}

          <button
            type="submit"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-bold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>Kokpite Ekle</span>
          </button>
        </form>

        <div className="mt-4 border-t border-slate-200 pt-3.5 dark:border-white/10">
          <p className="mb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Hızlı Hazır Kısayollar
          </p>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_WEB_SHORTCUTS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  onAddShortcut({
                    id: `web-sc-${Date.now()}-${preset.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
                    name: preset.name,
                    subtitle: preset.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0],
                    url: preset.url,
                    category: 'Web',
                    accent: preset.accent,
                    isCustom: true,
                  });
                  onClose();
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-xs font-semibold text-slate-700 hover:bg-blue-600 hover:text-white dark:bg-white/6 dark:text-slate-200 dark:hover:bg-blue-600"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{preset.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
