import React, { useState } from 'react';
import { ArrowRight, Mic, Volume2 } from 'lucide-react';
import { ENDCAR_LOGO_SRC } from './PWAInstallButton';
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

  const previewGreeting = buildWelcomeGreeting(nameInput || 'Numan');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim() || 'Sürücü';
    onComplete(cleaned, voiceAlwaysOn);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ENDCAR Karşılama"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#07090E]/95 p-4 backdrop-blur-xl"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-white/12 bg-[#101520] p-6 text-slate-100 shadow-2xl sm:p-8">
        <div className="flex items-center gap-4">
          <img
            src={ENDCAR_LOGO_SRC}
            alt="ENDCAR"
            referrerPolicy="no-referrer"
            className="h-16 w-16 shrink-0 object-contain drop-shadow-[0_4px_12px_rgba(37,99,235,0.45)]"
          />
          <div>
            <p className="text-xs font-medium text-blue-400">Akıllı Araç Kokpiti</p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              ENDCAR&apos;a Hoş Geldiniz
            </h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-300">
          Kişisel karşılama ve sesli asistanınız <strong className="text-white">Endam</strong> için adınızı yazın.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label
              htmlFor="driver-name-input"
              className="mb-2 block text-xs font-medium text-slate-400"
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
              className="min-h-[52px] w-full rounded-2xl border border-white/15 bg-[#090C12] px-4 text-base font-medium text-white outline-none transition-colors placeholder:text-slate-500 focus:border-blue-500"
            />
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0B0F17] p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-400">
              <Volume2 className="h-4 w-4 shrink-0" />
              <span>Asistan Karşılama Önizlemesi</span>
            </div>
            <p className="mt-1.5 text-sm font-medium text-slate-100">
              &ldquo;{previewGreeting}&rdquo;
            </p>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0B0F17] p-4">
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
            className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-blue-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-blue-700 active:scale-[0.98]"
          >
            <span>Başla ve Sesli Karşıla</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
