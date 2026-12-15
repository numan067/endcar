import React, { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const ENDCAR_LOGO_SRC = '/assets/aistudio/1797375044048_6e6c06a7.jpg';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 active:scale-[0.98] whitespace-nowrap shrink-0'
            : 'inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 active:scale-[0.98] whitespace-nowrap shrink-0'
        }
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{isInstallable ? 'Android’e Kur' : 'Cihaza Kur'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-white/10 dark:bg-[#141820] dark:text-slate-100">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src={ENDCAR_LOGO_SRC}
                  alt="ENDCAR logosu"
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 shrink-0 rounded-xl object-cover bg-white p-0.5"
                />
                <div>
                  <h3 id="pwa-install-title" className="text-base font-semibold">
                    ENDCAR Uygulamasını Kur
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tam ekran araç uygulaması olarak ana ekrana ekleyin
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Kapat"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {isIOS ? (
                <>
                  <p>1. Safari alt çubuğundaki <strong>Paylaş</strong> düğmesine dokunun.</p>
                  <p>2. Aşağı kaydırın ve <strong>Ana Ekrana Ekle</strong> seçeneğine dokunun.</p>
                  <p>3. Sağ üstten <strong>Ekle</strong> diyerek ENDCAR’ı uygulama gibi başlatın.</p>
                </>
              ) : isAndroid ? (
                <>
                  <p>1. Android Chrome sağ üst menüsüne (<strong>⋮</strong>) dokunun.</p>
                  <p>2. <strong>Uygulamayı yükle</strong> veya <strong>Ana ekrana ekle</strong> seçeneğini seçin.</p>
                  <p>3. ENDCAR bağımsız tam ekran Android uygulaması olarak kurulacaktır.</p>
                </>
              ) : (
                <>
                  <p>1. Android telefonunuzda veya araç ekranınızda bu sayfayı <strong>Chrome</strong> ile açın.</p>
                  <p>2. Menüden (<strong>⋮</strong>) <strong>Uygulamayı yükle</strong> seçeneğine dokunun.</p>
                  <p>3. Masaüstünde adres çubuğundaki yükleme simgesiyle de kurabilirsiniz.</p>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 flex min-h-[46px] w-full items-center justify-center rounded-xl bg-slate-900 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700"
            >
              Anladım
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-xl border border-blue-500/30 bg-slate-950/95 px-3.5 py-2 text-xs font-medium text-blue-100 shadow-lg backdrop-blur-md md:bottom-4"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-blue-400" />
      <span>Çevrimdışı mod — Kayıtlı veriler kullanılıyor</span>
    </div>
  );
};
