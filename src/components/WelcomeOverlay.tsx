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
import cockpitHeroImg from '../assets/images/cockpit_hero_night_1797374135806.jpg';
import endEmblemImg from '../assets/images/endcar_end_emblem.png';
import { requestAllAppPermissions } from '../utils/nativeBridge';
import { buildWelcomeGreeting } from '../utils/turkish';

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
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#04060A] p-4"
    >
      {/* Cinematic ambient cockpit backdrop */}
      <img
        src={cockpitHeroImg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-35"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(56,189,248,0.12),rgba(4,6,10,0.88)_60%,rgba(4,6,10,0.96)_100%)]"
      />

      <div className="relative my-auto w-full max-w-md overflow-hidden rounded-[30px] border border-white/14 bg-[#090D15]/85 p-6 text-slate-100 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-2xl sm:p-8">
        {/* Emblem Header */}
        <div className="flex flex-col items-center text-center">
          <div className="relative flex w-48 items-center justify-center py-2">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 inset-y-0 rounded-full opacity-60 blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(56,189,248,0.45) 0%, rgba(245,158,11,0.18) 60%, transparent 100%)',
              }}
            />
            <img
              src={endEmblemImg}
              alt="ENDCAR"
              className="relative w-full object-contain drop-shadow-[0_6px_22px_rgba(56,189,248,0.45)]"
            />
          </div>
          <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.26em] text-sky-300">
            ENDCAR Araç Multimedya Sistemi
          </p>
          <h1 className="font-display mt-1.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Hoş Geldiniz
          </h1>
          <p className="mt-1.5 text-xs text-slate-400">
            Sesli asistanınız Endam ve akıllı kokpit sistemleri hazır
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="driver-name-input"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400"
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
              className="min-h-[50px] w-full rounded-2xl border border-white/12 bg-black/50 px-4 text-base font-semibold text-white outline-none transition-all placeholder:text-slate-600 focus:border-sky-400 focus:shadow-[0_0_0_3px_rgba(56,189,248,0.16)]"
            />
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-sky-300">
              <Volume2 className="h-4 w-4 shrink-0" />
              <span>Sesli Karşılama Önizlemesi</span>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-200">
              &ldquo;{previewGreeting}&rdquo;
            </p>
          </div>

          {/* All Initial Permissions Card */}
          <div className="rounded-2xl border border-sky-400/20 bg-sky-500/[0.08] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-sky-200">
                <ShieldCheck className="h-4 w-4 shrink-0 text-sky-400" />
                <span>İlk Kurulum &amp; Cihaz İzinleri</span>
              </div>
              <button
                type="button"
                disabled={requestingPerms}
                onClick={handleGrantPermissionsOnly}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-sky-400/30 bg-sky-500/20 px-3 text-[11px] font-bold text-sky-200 transition-colors hover:bg-sky-500/30"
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
              <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.06] bg-black/45 px-2.5 py-2 font-medium">
                <Mic className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span className="truncate">Mikrofon</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.06] bg-black/45 px-2.5 py-2 font-medium">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate">GPS Konum</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.06] bg-black/45 px-2.5 py-2 font-medium">
                <Bell className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                <span className="truncate">Bildirim</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-500/12 text-amber-300">
                <Mic className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">
                  Endam Sürekli Dinlemede
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Dokunmadan sesli komut vermenizi sağlar
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={voiceAlwaysOn}
              onClick={() => setVoiceAlwaysOn((v) => !v)}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                voiceAlwaysOn ? 'bg-amber-500' : 'bg-white/15'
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
            className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-b from-sky-400 to-sky-600 px-6 text-sm font-bold text-white shadow-[0_12px_30px_-10px_rgba(14,165,233,0.7)] transition-all hover:from-sky-300 hover:to-sky-500 active:scale-[0.98] disabled:opacity-70"
          >
            <span>{requestingPerms ? 'Kontrol Ediliyor...' : 'Yolculuğa Başla'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
