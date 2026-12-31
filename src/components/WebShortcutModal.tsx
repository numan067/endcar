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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="endcar-panel w-full max-w-lg rounded-[26px] p-5 text-slate-900 dark:text-slate-100 sm:p-6"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-sky-400/25 bg-sky-500/12 text-sky-500 dark:text-sky-300">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold sm:text-lg">Kokpite Web Kısayolu Ekle</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Eklediğiniz site ENDCAR içinde ve Android Auto ekranında görünür
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-500 dark:text-slate-400">
              Kısayol Adı
            </label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Örn: Haberler, Sahibinden, Google"
              className="endcar-input min-h-[46px] w-full rounded-xl px-3.5 text-sm outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-500 dark:text-slate-400">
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
              className="endcar-input min-h-[46px] w-full rounded-xl px-3.5 text-sm outline-none"
            />
          </div>

          {error && <p className="text-xs font-semibold text-rose-500">{error}</p>}

          <button
            type="submit"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 text-sm font-bold text-white shadow-[0_6px_18px_-6px_rgba(14,165,233,0.7)] hover:bg-sky-500"
          >
            <Plus className="h-4 w-4" />
            <span>Kokpite Ekle</span>
          </button>
        </form>

        <div className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-white/[0.08]">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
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
                className="endcar-icon-well inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-slate-700 transition-all hover:border-sky-400/45 hover:bg-sky-600 hover:text-white dark:text-slate-200"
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
