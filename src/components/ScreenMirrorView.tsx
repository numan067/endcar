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
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111620]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-600/15 text-blue-500">
              <Cast className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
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
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Wifi className="h-4 w-4" />
                <span>Kablosuz Ekran / Smart View Aç</span>
              </button>
            )}

            {!isMirroring ? (
              <button
                type="button"
                onClick={isApk ? handleStartNativeCast : handleStartBrowserMirror}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{isApk ? 'Yansıtmayı Başlat' : 'Ekran Yansıtmayı Başlat'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopBrowserMirror}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700"
              >
                <Square className="h-4 w-4 fill-current" />
                <span>Yansıtmayı Durdur</span>
              </button>
            )}
          </div>
        </div>

        {statusMessage && (
          <p className="mt-4 rounded-xl border border-blue-500/25 bg-blue-500/10 px-3.5 py-2.5 text-xs font-medium text-blue-600 dark:text-blue-300">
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
            : 'relative overflow-hidden rounded-2xl border border-slate-200 bg-[#090C12] dark:border-white/10'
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
              className="absolute right-3 top-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-black/70 px-3 text-xs font-semibold text-white backdrop-blur-md"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              <span>{isFullscreen ? 'Küçült' : 'Tam Ekran'}</span>
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <MonitorSmartphone className="h-12 w-12 text-blue-500" />
            <h2 className="mt-3 text-base font-bold text-white">
              Araç Ekranı &amp; Kablosuz Yansıtma Hazır
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
              Android Auto bağlandığında ENDCAR kokpitindeki tüm kartlar, Web tarayıcı, Canlı TV, Hız Göstergesi ve Web kısayollarınız doğrudan araç ekranında tam ekran çalışır.
            </p>
            <div className="mt-5 grid w-full max-w-xl gap-2.5 text-left sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-[#111620] p-3">
                <p className="text-xs font-bold text-white">1. Android Auto</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  USB veya kablosuz Android Auto ile araç ekranında ENDCAR&apos;ı seçin.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#111620] p-3">
                <p className="text-xs font-bold text-white">2. Smart View / Cast</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Miracast veya Wi-Fi Display destekli ekranlara doğrudan yansıtın.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#111620] p-3">
                <p className="text-xs font-bold text-white">3. ENDCAR Tam Ekran</p>
                <p className="mt-1 text-[11px] text-slate-400">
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
