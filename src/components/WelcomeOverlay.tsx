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

  const previewGreeting = buildWelcomeGreeting(nameInput || 'Sürücü');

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
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#07090E]/98 p-4 backdrop-blur-2xl"
    >
      <div className="my-auto w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-b from-[#141B29] to-[#0A0E17] p-6 text-slate-100 shadow-[0_20px_50px_rgba(0,0,0,0.8)] sm:p-8">
        {/* Modern Pulsing Logo Animation Header */}
        <div className="flex flex-col items-center text-center">
          <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl border border-blue-500/30 bg-gradient-to-tr from-blue-600/20 via-indigo-500/10 to-transparent p-4 shadow-[0_0_40px_rgba(37,99,235,0.35)]">
            <div className="absolute inset-0 animate-ping rounded-3xl bg-blue-600/10 opacity-75 duration-1000" />
            <img
              src={ENDCAR_LOGO_SRC}
              alt="ENDCAR"
              referrerPolicy="no-referrer"
              className="relative h-16 w-16 object-contain drop-shadow-[0_4px_16px_rgba(37,99,235,0.6)]"
            />
          </div>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-[11px] font-semibold text-blue-400">
            PREMIUM ARAÇ KOKPİTİ
          </span>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">
            ENDCAR&apos;a Hoş Geldiniz
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Sesli asistanınız Endam ve akıllı araç sistemleri hazır
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="driver-name-input"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400"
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
              className="min-h-[50px] w-full rounded-2xl border border-white/15 bg-[#090C12] px-4 text-base font-semibold text-white outline-none transition-colors placeholder:text-slate-600 focus:border-blue-500"
            />
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0B0F17]/80 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-400">
              <Volume2 className="h-4 w-4 shrink-0" />
              <span>Sesli Karşılama Önizlemesi</span>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-200">
              &ldquo;{previewGreeting}&rdquo;
            </p>
          </div>

          {/* All Initial Permissions Card */}
          <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-blue-300">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>İlk Kurulum &amp; Cihaz İzinleri</span>
              </div>
              <button
                type="button"
                disabled={requestingPerms}
                onClick={handleGrantPermissionsOnly}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-blue-600/30 px-3 text-[11px] font-bold text-blue-200 hover:bg-blue-600/50"
              >
                {permsGrantedOnce ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Verildi</span>
                  </>
                ) : (
                  <span>{requestingPerms ? 'İsteniyor...' : 'İzinleri Ver'}</span>
                )}
              </button>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11px] text-slate-300">
              <div className="flex items-center gap-1.5 rounded-xl bg-[#090C12] px-2.5 py-2 font-medium">
                <Mic className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span className="truncate">Mikrofon</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl bg-[#090C12] px-2.5 py-2 font-medium">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate">GPS Konum</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl bg-[#090C12] px-2.5 py-2 font-medium">
                <Bell className="h-3.5 w-3.5 shrink-0 text-blue-400" />
                <span className="truncate">Bildirim</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0B0F17]/80 p-3.5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400">
                <Mic className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">
                  Endam Asistan Sürekli Dinlemede
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Dokunmadan komut vermenizi sağlar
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
            className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition-all hover:from-blue-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-70"
          >
            <span>{requestingPerms ? 'Kontrol Ediliyor...' : 'Yolculuğa Başla'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

