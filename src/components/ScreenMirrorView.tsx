import React, { useEffect, useRef, useState } from 'react';
import {
  Cast,
  Maximize2,
  Minimize2,
  MonitorSmartphone,
  Play,
  Square,
  Wifi,
} from 'lucide-react';
import {
  isAndroidApkBridgeAvailable,
  isAndroidAutoCarConnected,
  openCastScreenMirroring,
} from '../utils/nativeBridge';

export const ScreenMirrorView: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isMirroring, setIsMirroring] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const isApk = isAndroidApkBridgeAvailable();
  const isCar = isAndroidAutoCarConnected();

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const handleStartNativeCast = () => {
    const opened = openCastScreenMirroring();
    if (opened) {
      setStatusMessage(
        'Cihazın Kablosuz Ekran / Smart View / Cast ekranı açıldı. Araç ekranınızı veya alıcıyı seçebilirsiniz.'
      );
    } else {
      setStatusMessage(
        'Android Cast / Smart View ayarları yalnızca Android APK ortamında doğrudan başlatılır.'
      );
    }
  };

  const handleStartBrowserMirror = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      handleStartNativeCast();
      return;
    }
    try {
      setStatusMessage(null);
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      streamRef.current = stream;
      setIsMirroring(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setIsMirroring(false);
        streamRef.current = null;
      });
    } catch {
      setStatusMessage('Ekran paylaşımı başlatılamadı veya iptal edildi.');
    }
  };

  const handleStopBrowserMirror = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsMirroring(false);
    setIsFullscreen(false);
  };

  return (
    <div className="flex w-full max-w-full flex-col gap-4 overflow-x-hidden">
      <div className="endcar-panel rounded-[26px] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-sky-400/25 bg-sky-500/12 text-sky-500 dark:text-sky-300">
              <Cast className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Ekran Yansıtma
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isCar
                  ? 'Android Auto araç ekranı aktif · Tam kokpit yansıtma hazır'
                  : 'Telefon ekranını kablosuz Cast, Smart View veya canlı yakalama ile yansıtın'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {isApk && (
              <button
                type="button"
                onClick={handleStartNativeCast}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-sky-600 px-4 text-xs font-bold text-white shadow-[0_6px_18px_-6px_rgba(14,165,233,0.7)] hover:bg-sky-500"
              >
                <Wifi className="h-4 w-4" />
                <span>Kablosuz Ekran / Smart View Aç</span>
              </button>
            )}

            {!isMirroring ? (
              <button
                type="button"
                onClick={isApk ? handleStartNativeCast : handleStartBrowserMirror}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-emerald-600 px-5 text-xs font-bold text-white shadow-[0_6px_18px_-6px_rgba(16,185,129,0.65)] hover:bg-emerald-500"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{isApk ? 'Yansıtmayı Başlat' : 'Ekran Yansıtmayı Başlat'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopBrowserMirror}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-rose-600 px-5 text-xs font-bold text-white hover:bg-rose-500"
              >
                <Square className="h-4 w-4 fill-current" />
                <span>Yansıtmayı Durdur</span>
              </button>
            )}
          </div>
        </div>

        {statusMessage && (
          <p className="mt-4 rounded-xl border border-sky-500/30 bg-sky-500/12 px-4 py-2.5 text-xs font-semibold text-sky-600 dark:text-sky-300">
            {statusMessage}
          </p>
        )}
      </div>

      {/* Live Mirror Preview Stage */}
      <div
        ref={stageRef}
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 flex h-dvh w-screen flex-col bg-black'
            : 'relative overflow-hidden rounded-[26px] border border-white/[0.09] bg-[radial-gradient(ellipse_at_50%_0%,#101929_0%,#06090F_65%,#04060A_100%)] shadow-[0_20px_50px_-24px_rgba(0,0,0,0.85)]'
        }
      >
        {isMirroring ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="h-[340px] w-full bg-black object-contain sm:h-[460px]"
            />
            <button
              type="button"
              onClick={() => setIsFullscreen((f) => !f)}
              className="absolute right-3 top-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-black/70 px-3 text-xs font-semibold text-white backdrop-blur-xl"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              <span>{isFullscreen ? 'Küçült' : 'Tam Ekran'}</span>
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-sky-400/25 bg-sky-500/12 text-sky-400 shadow-[0_0_40px_-10px_rgba(56,189,248,0.45)]">
              <MonitorSmartphone className="h-8 w-8" />
            </div>
            <h2 className="font-display mt-4 text-lg font-bold text-white">
              Araç Ekranı &amp; Kablosuz Yansıtma Hazır
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
              Android Auto bağlandığında ENDCAR kokpitindeki tüm kartlar, Web tarayıcı, Canlı TV, Hız Göstergesi ve Web kısayollarınız doğrudan araç ekranında tam ekran çalışır.
            </p>
            <div className="mt-6 grid w-full max-w-2xl gap-3 text-left sm:grid-cols-3">
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
                <p className="text-[11px] font-bold text-sky-300">01</p>
                <p className="font-display mt-1 text-sm font-bold text-white">Android Auto</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                  USB veya kablosuz Android Auto ile araç ekranında ENDCAR&apos;ı seçin.
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
                <p className="text-[11px] font-bold text-amber-300">02</p>
                <p className="font-display mt-1 text-sm font-bold text-white">Smart View / Cast</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                  Miracast veya Wi-Fi Display destekli ekranlara doğrudan yansıtın.
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
                <p className="text-[11px] font-bold text-emerald-300">03</p>
                <p className="font-display mt-1 text-sm font-bold text-white">ENDCAR Tam Ekran</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                  Tüm uygulama ve web sayfaları ENDCAR içinde tam ekran açılır.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
