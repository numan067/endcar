import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  MapPin,
  Mic,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { requestAllAppPermissions } from '../utils/nativeBridge';
import { buildWelcomeGreeting } from '../utils/turkish';
import { ENDCAR_LOGO_SRC } from './PWAInstallButton';

interface WelcomeOverlayProps {
  initialName: string;
  initialVoiceAlwaysOn: boolean;
  onComplete: (driverName: string, voiceAlwaysOn: boolean) => void;
}

export const WelcomeOverlay: React.FC<WelcomeOverlayProps> = ({
  initialName,
  initialVoiceAlwaysOn,
  onComplete,
}) => {
  const [nameInput, setNameInput] = useState(initialName);
  const [voiceAlwaysOn, setVoiceAlwaysOn] = useState(initialVoiceAlwaysOn);
  const [requestingPerms, setRequestingPerms] = useState(false);
  const [permsGrantedOnce, setPermsGrantedOnce] = useState(false);

  const previewGreeting = buildWelcomeGreeting(nameInput || 'Numan');

  const handleGrantPermissionsOnly = async () => {
    setRequestingPerms(true);
    try {
      await requestAllAppPermissions();
      setPermsGrantedOnce(true);
    } finally {
      setRequestingPerms(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestingPerms(true);
    try {
      if (!permsGrantedOnce) {
        await requestAllAppPermissions();
        setPermsGrantedOnce(true);
      }
    } finally {
      setRequestingPerms(false);
    }
    const cleaned = nameInput.trim() || 'Sürücü';
    onComplete(cleaned, voiceAlwaysOn);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ENDCAR Karşılama"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#07090E]/95 p-4 backdrop-blur-xl"
    >
      <div className="my-auto w-full max-w-lg overflow-hidden rounded-3xl border border-white/12 bg-[#101520] p-6 text-slate-100 shadow-2xl sm:p-7">
        <div className="flex items-center gap-4">
          <img
            src={ENDCAR_LOGO_SRC}
            alt="ENDCAR"
            referrerPolicy="no-referrer"
            className="h-14 w-14 shrink-0 object-contain drop-shadow-[0_4px_12px_rgba(37,99,235,0.45)]"
          />
          <div>
            <p className="text-xs font-medium text-blue-400">Akıllı Araç Kokpiti</p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              ENDCAR&apos;a Hoş Geldiniz
            </h1>
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          Sesli asistanınız <strong className="text-white">Endam</strong>, canlı hız ve harita özelliklerinin tam çalışması için adınızı girin ve gerekli izinleri onaylayın.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="driver-name-input"
              className="mb-1.5 block text-xs font-medium text-slate-400"
            >
              Sürücü Adınız
            </label>
            <input
              id="driver-name-input"
              type="text"
              autoFocus
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Örn: Numan"
              className="min-h-[50px] w-full rounded-2xl border border-white/15 bg-[#090C12] px-4 text-base font-medium text-white outline-none transition-colors placeholder:text-slate-500 focus:border-blue-500"
            />
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0B0F17] p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-400">
              <Volume2 className="h-4 w-4 shrink-0" />
              <span>Asistan Karşılama Önizlemesi</span>
            </div>
            <p className="mt-1 text-sm font-medium text-slate-100">
              &ldquo;{previewGreeting}&rdquo;
            </p>
          </div>

          {/* All Initial Permissions Card */}
          <div className="rounded-2xl border border-blue-500/25 bg-blue-500/8 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-300">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>İlk Kurulum İzinleri</span>
              </div>
              <button
                type="button"
                disabled={requestingPerms}
                onClick={handleGrantPermissionsOnly}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-xl bg-blue-600/25 px-2.5 text-[11px] font-semibold text-blue-200 hover:bg-blue-600/40"
              >
                {permsGrantedOnce ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>İzinler İstendi</span>
                  </>
                ) : (
                  <span>{requestingPerms ? 'İsteniyor...' : 'İzinleri Şimdi Ver'}</span>
                )}
              </button>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11px] text-slate-300">
              <div className="flex items-center gap-1.5 rounded-xl bg-[#0B0F17] px-2.5 py-2">
                <Mic className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span className="truncate">Mikrofon</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl bg-[#0B0F17] px-2.5 py-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate">GPS Konum</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl bg-[#0B0F17] px-2.5 py-2">
                <Bell className="h-3.5 w-3.5 shrink-0 text-blue-400" />
                <span className="truncate">Bildirim</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0B0F17] p-3.5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400">
                <Mic className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  Sesli Asistan (Endam) Sürekli Açık
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  İşaretlendiğinde Endam sürüş boyunca sürekli dinlemede kalır
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={voiceAlwaysOn}
              onClick={() => setVoiceAlwaysOn((v) => !v)}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                voiceAlwaysOn ? 'bg-blue-600' : 'bg-white/15'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  voiceAlwaysOn ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <button
            type="submit"
            disabled={requestingPerms}
            className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-blue-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-blue-700 active:scale-[0.98] disabled:opacity-70"
          >
            <span>{requestingPerms ? 'İzinler Kontrol Ediliyor...' : 'Tüm İzinleri Ver ve Başla'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
