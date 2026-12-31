import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  ExternalLink,
  Globe,
  Maximize2,
  Minimize2,
  RefreshCw,
  Search,
  ZoomIn,
  X,
} from 'lucide-react';
import type { AppShortcut } from '../types/endcar';
import { canUseNativeFullWebPage, openNativeFullWebPage } from '../utils/nativeBridge';

interface WebBrowserViewProps {
  initialUrl?: string;
  initialTitle?: string;
  webFitMode?: boolean;
  onToggleWebFitMode?: () => void;
  onAddWebShortcut: (shortcut: AppShortcut) => void;
}

interface QuickBookmark {
  name: string;
  url: string;
  subtitle: string;
  accent: string;
}

const QUICK_BOOKMARKS: QuickBookmark[] = [
  { name: 'Google', url: 'https://www.google.com', subtitle: 'Arama motoru', accent: '#2563EB' },
  { name: 'Haberler', url: 'https://news.google.com/?hl=tr&gl=TR&ceid=TR:tr', subtitle: 'Türkiye gündem', accent: '#0EA5E9' },
  { name: 'Hava Durumu', url: 'https://www.mgm.gov.tr', subtitle: 'Meteoroloji', accent: '#0284C7' },
  { name: 'Wikipedia', url: 'https://tr.wikipedia.org', subtitle: 'Özgür ansiklopedi', accent: '#475569' },
  { name: 'E-Devlet', url: 'https://www.turkiye.gov.tr', subtitle: 'Resmi hizmetler', accent: '#DC2626' },
  { name: 'WhatsApp Web', url: 'https://web.whatsapp.com', subtitle: 'Mesajlar', accent: '#16A34A' },
  { name: 'Instagram', url: 'https://www.instagram.com', subtitle: 'Sosyal medya', accent: '#DB2777' },
  { name: 'X (Twitter)', url: 'https://x.com', subtitle: 'Anlık akış', accent: '#1E293B' },
];

type ZoomPreset = 'fit' | 0.75 | 0.9 | 1;

function normalizeInputToUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'https://www.google.com';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(trimmed) && !trimmed.includes(' ')) {
    return `https://${trimmed}`;
  }
  return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
}

export const WebBrowserView: React.FC<WebBrowserViewProps> = ({
  initialUrl,
  initialTitle,
  webFitMode = true,
  onToggleWebFitMode,
  onAddWebShortcut,
}) => {
  const [addressInput, setAddressInput] = useState(initialUrl || 'https://www.google.com');
  const [currentUrl, setCurrentUrl] = useState(initialUrl || 'https://www.google.com');
  const [currentTitle, setCurrentTitle] = useState(initialTitle || 'Google');
  const [iframeKey, setIframeKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoomPreset, setZoomPreset] = useState<ZoomPreset>(webFitMode ? 'fit' : 1);
  const [containerWidth, setContainerWidth] = useState(380);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const viewportBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setZoomPreset(webFitMode ? 'fit' : 1);
  }, [webFitMode]);

  useEffect(() => {
    const el = viewportBoxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateWidth = () => {
      if (el.clientWidth > 0) setContainerWidth(el.clientWidth);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isFullscreen]);

  useEffect(() => {
    if (initialUrl) {
      const normalized = normalizeInputToUrl(initialUrl);
      setAddressInput(normalized);
      setCurrentUrl(normalized);
      setCurrentTitle(initialTitle || normalized);
      setIframeKey((k) => k + 1);
      if (canUseNativeFullWebPage()) {
        openNativeFullWebPage(normalized, true);
      }
    }
  }, [initialTitle, initialUrl]);

  const navigateToUrl = (rawUrl: string, label?: string) => {
    const next = normalizeInputToUrl(rawUrl);
    setAddressInput(next);
    setCurrentUrl(next);
    setCurrentTitle(label || next.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]);
    setIframeKey((k) => k + 1);
    if (canUseNativeFullWebPage()) {
      openNativeFullWebPage(next, true);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateToUrl(addressInput);
  };

  const handleSaveAsShortcut = () => {
    const url = normalizeInputToUrl(currentUrl || addressInput);
    const cleanHost = url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] || 'Web';
    onAddWebShortcut({
      id: `web-${Date.now()}`,
      name: currentTitle.slice(0, 24) || cleanHost,
      subtitle: cleanHost,
      url,
      category: 'Web',
      accent: '#2563EB',
      isCustom: true,
    });
    setSavedNotice(`"${cleanHost}" kokpit kısayollarına eklendi.`);
    window.setTimeout(() => setSavedNotice(null), 3500);
  };

  // Scale wide desktop pages neatly into narrow phone/cockpit widths when in Fit mode
  const effectiveScale =
    zoomPreset === 'fit'
      ? Math.min(1, Math.max(0.45, Number((containerWidth / 760).toFixed(3))))
      : zoomPreset;

  const viewportHeight = isFullscreen ? '100%' : 460;

  return (
    <div className="flex w-full max-w-full flex-col gap-3 overflow-x-hidden">
      {/* Address Bar & Controls */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-white/[0.08] dark:bg-[#0B0F17]/90"
      >
        <div className="relative min-w-0 flex-1 basis-[200px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            placeholder="Web adresi (https://...) veya Google araması yazın"
            className="endcar-input min-h-[46px] w-full rounded-xl pl-10 pr-3 text-sm text-slate-900 outline-none dark:text-slate-100"
          />
        </div>

        <button
          type="submit"
          className="inline-flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-bold text-white shadow-[0_6px_18px_-6px_rgba(14,165,233,0.7)] hover:bg-sky-500"
        >
          <Globe className="h-4 w-4" />
          <span>Git</span>
        </button>

        <button
          type="button"
          onClick={() => setIframeKey((k) => k + 1)}
          aria-label="Sayfayı yenile"
          className="endcar-icon-well flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl text-slate-700 hover:border-sky-400/40 dark:text-slate-200"
        >
          <RefreshCw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleSaveAsShortcut}
          className="inline-flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/12 px-3.5 text-xs font-bold text-sky-600 hover:bg-sky-500/20 dark:text-sky-300"
        >
          <BookmarkPlus className="h-4 w-4" />
          <span>Kokpite Ekle</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (canUseNativeFullWebPage()) {
              openNativeFullWebPage(currentUrl, true);
            } else {
              setIsFullscreen(true);
            }
          }}
          className="endcar-icon-well inline-flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold text-slate-900 hover:border-sky-400/40 dark:text-white"
        >
          <Maximize2 className="h-4 w-4" />
          <span>Tam Ekran</span>
        </button>
      </form>

      {/* Screen-Fit Scale Controls */}
      <div className="endcar-panel flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <ZoomIn className="h-4 w-4 text-sky-400" />
          <span>Sayfa Sığdırma:</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { value: 'fit', label: 'Ekrana Sığdır' },
              { value: 0.75, label: '%75' },
              { value: 0.9, label: '%90' },
              { value: 1, label: '%100' },
            ] as Array<{ value: ZoomPreset; label: string }>
          ).map((opt) => (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => {
                setZoomPreset(opt.value);
                if (opt.value === 'fit' && !webFitMode && onToggleWebFitMode) {
                  onToggleWebFitMode();
                } else if (opt.value === 1 && webFitMode && onToggleWebFitMode) {
                  onToggleWebFitMode();
                }
              }}
              className={`min-h-[34px] rounded-xl px-3 text-[11px] font-bold transition-all ${
                zoomPreset === opt.value
                  ? 'bg-sky-600 text-white shadow-[0_4px_14px_-4px_rgba(14,165,233,0.65)]'
                  : 'endcar-icon-well text-slate-700 dark:text-slate-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {savedNotice && (
        <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/12 px-3.5 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          {savedNotice}
        </p>
      )}

      {/* Quick Web Bookmarks */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {QUICK_BOOKMARKS.map((bm) => (
          <button
            key={bm.name}
            type="button"
            onClick={() => navigateToUrl(bm.url, bm.name)}
            className="endcar-tile flex items-center gap-2.5 rounded-2xl p-3 text-left"
          >
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
              style={{ backgroundColor: bm.accent }}
            >
              <Globe className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{bm.name}</p>
              <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">{bm.subtitle}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Embedded Web Viewport Inside ENDCAR */}
      <div
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 flex h-dvh w-screen flex-col bg-[#05070B]'
            : 'relative w-full max-w-full overflow-hidden rounded-[24px] border border-slate-200/80 bg-[#05070B] shadow-[0_18px_40px_-20px_rgba(0,0,0,0.85)] dark:border-white/[0.1]'
        }
      >
        {isFullscreen && (
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#090D15] px-4 py-2.5 text-white">
            <span className="font-display truncate text-xs font-bold">{currentTitle}</span>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomPreset((z) => (z === 'fit' ? 1 : 'fit'))}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-sky-600/85 px-3 text-xs font-semibold text-white"
              >
                <ZoomIn className="h-3.5 w-3.5" />
                <span>{zoomPreset === 'fit' ? 'Normal' : 'Sığdır'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/12 bg-white/10 px-3 text-xs font-semibold text-white"
              >
                <Minimize2 className="h-4 w-4" />
                <span>Küçült</span>
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                aria-label="Kapat"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-white/10 text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <div
          ref={viewportBoxRef}
          className={isFullscreen ? 'relative w-full flex-1 overflow-hidden bg-white' : 'relative w-full overflow-hidden bg-white'}
          style={isFullscreen ? undefined : { height: `${viewportHeight}px` }}
        >
          <iframe
            key={iframeKey}
            src={currentUrl}
            title={currentTitle}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; geolocation; microphone; camera; fullscreen"
            allowFullScreen
            className="border-0 bg-white"
            style={{
              width: `${(100 / effectiveScale).toFixed(2)}%`,
              height: `${(100 / effectiveScale).toFixed(2)}%`,
              transform: `scale(${effectiveScale})`,
              transformOrigin: 'top left',
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] bg-[#090D15] px-3.5 py-2.5 text-[11px] text-slate-300">
          <span className="truncate">
            ENDCAR Dahili Web ({Math.round(effectiveScale * 100)}%) · {currentUrl}
          </span>
          <a
            href={currentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 font-semibold text-sky-400 hover:text-sky-300"
          >
            <span>Harici</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
};

