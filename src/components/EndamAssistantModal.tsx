import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, MicOff, Send, Volume2, X } from 'lucide-react';
import type { AssistantTurn } from '../types/endcar';
import { ENDCAR_LOGO_SRC } from './PWAInstallButton';

interface EndamAssistantModalProps {
  isOpen: boolean;
  driverName: string;
  alwaysOn: boolean;
  isListening: boolean;
  isThinking: boolean;
  lastHeard: string;
  lastReply: string;
  voiceError: string | null;
  history: AssistantTurn[];
  onClose: () => void;
  onToggleAlwaysOn: (next: boolean) => void;
  onToggleListeningOnce: () => void;
  onRequestMicAndListen: () => void;
  onSendCommand: (text: string) => void;
  onSpeakWelcome: () => void;
}

const QUICK_COMMANDS = [
  'YouTube aç',
  'Web aç',
  'Ekran yansıtma',
  'Park ettim',
  'Arabam nerede',
  'Canlı TV aç',
  'Radyo çal',
  'Uzun yolda dikkat edilecekler neler?',
];

export const EndamAssistantModal: React.FC<EndamAssistantModalProps> = ({
  isOpen,
  driverName,
  alwaysOn,
  isListening,
  isThinking,
  lastHeard,
  lastReply,
  voiceError,
  history,
  onClose,
  onToggleAlwaysOn,
  onToggleListeningOnce,
  onRequestMicAndListen,
  onSendCommand,
  onSpeakWelcome,
}) => {
  const [textCmd, setTextCmd] = useState('');
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [history.length, isThinking, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textCmd.trim()) return;
    onSendCommand(textCmd.trim());
    setTextCmd('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Endam Sesli Asistan"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="endcar-panel flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-[28px] p-4 text-slate-900 dark:text-slate-100 sm:p-6"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/12">
              <img
                src={ENDCAR_LOGO_SRC}
                alt="ENDCAR"
                referrerPolicy="no-referrer"
                className="h-7 w-7 object-contain drop-shadow-[0_2px_8px_rgba(245,158,11,0.4)]"
              />
            </div>
            <div className="min-w-0">
              <h2 className="font-display truncate text-base font-bold tracking-tight sm:text-lg">
                Endam Akıllı Asistan
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {driverName ? `${driverName} ile akıcı sesli sohbet` : 'Doğal konuşan Türkçe araç asistanı'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Asistanı kapat"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Continuous Always-On Switch */}
        <div className="mt-3.5 flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/[0.08] dark:bg-black/35">
          <div className="min-w-0">
            <p className="text-xs font-bold sm:text-sm">Sesli Asistan Sürekli Açık Kalsın</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              Açıkken dokunmadan doğrudan &ldquo;Endam ...&rdquo; diye konuşabilirsiniz
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={alwaysOn}
            onClick={() => onToggleAlwaysOn(!alwaysOn)}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
              alwaysOn ? 'bg-amber-500' : 'bg-slate-300 dark:bg-white/15'
            }`}
          >
            <span
              className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                alwaysOn ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Conversational Thread + Voice Trigger */}
        <div className="mt-3 flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/[0.08] dark:bg-black/35">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 pb-3 dark:border-white/[0.08]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onToggleListeningOnce}
                className={`relative flex h-13 w-13 shrink-0 items-center justify-center rounded-full transition-all active:scale-95 ${
                  isListening
                    ? 'bg-amber-500 text-slate-950 shadow-[0_0_28px_rgba(245,158,11,0.6)]'
                    : 'bg-gradient-to-b from-amber-400 to-amber-500 text-slate-950 shadow-[0_8px_22px_-8px_rgba(245,158,11,0.65)] hover:from-amber-300 hover:to-amber-400'
                }`}
                aria-label={isListening ? 'Dinlemeyi durdur' : 'Şimdi konuş'}
              >
                {isListening && (
                  <span className="endcar-voice-ring pointer-events-none absolute inset-0 rounded-full border-2 border-amber-400" />
                )}
                {isListening ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
              </button>
              <div className="min-w-0">
                <p className="text-xs font-bold sm:text-sm">
                  {isListening
                    ? 'Endam sizi dinliyor...'
                    : isThinking
                      ? 'Endam düşünüyor...'
                      : 'Konuşmak için mikrofona basın'}
                </p>
                {lastHeard && (
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    Son söz: &ldquo;{lastHeard}&rdquo;
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onSpeakWelcome}
              className="endcar-icon-well inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-[11px] font-semibold text-slate-700 hover:border-amber-400/40 dark:text-slate-200"
            >
              <Volume2 className="h-3.5 w-3.5 text-amber-400" />
              <span>Karşıla</span>
            </button>
          </div>

          <div className="mt-3 max-h-48 min-h-[110px] flex-1 space-y-2 overflow-y-auto pr-1">
            {history.length === 0 ? (
              <p className="py-6 text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {lastReply ||
                  'Komut verebilir ya da trafik, rota, hava veya yolculuk hakkında sohbet edebilirsiniz.'}
              </p>
            ) : (
              history.map((turn, idx) => (
                <div
                  key={`${idx}-${turn.role}`}
                  className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                      turn.role === 'user'
                        ? 'bg-sky-600 text-white'
                        : 'border border-slate-200/70 bg-white text-slate-800 dark:border-white/[0.08] dark:bg-[#111722] dark:text-slate-100'
                    }`}
                  >
                    {turn.text}
                  </div>
                </div>
              ))
            )}
            {isThinking && (
              <div className="flex items-center gap-2 text-xs text-amber-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Endam yanıtlıyor...</span>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {voiceError && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2">
              <p className="text-xs font-medium text-amber-500 dark:text-amber-300">{voiceError}</p>
              <button
                type="button"
                onClick={onRequestMicAndListen}
                className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
              >
                İzin Ver ve Dinle
              </button>
            </div>
          )}
        </div>

        {/* Quick 1-Tap Chips */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => onSendCommand(cmd)}
              className="endcar-icon-well min-h-[34px] rounded-xl px-3 text-[11px] font-semibold text-slate-700 transition-all hover:border-amber-400/45 hover:bg-amber-500/15 hover:text-amber-600 dark:text-slate-200 dark:hover:text-amber-200"
            >
              {cmd}
            </button>
          ))}
        </div>

        {/* Text Input */}
        <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
          <input
            type="text"
            value={textCmd}
            onChange={(e) => setTextCmd(e.target.value)}
            placeholder="Endam'a sorun veya komut yazın..."
            className="endcar-input min-h-[46px] min-w-0 flex-1 rounded-xl px-3.5 text-sm outline-none"
          />
          <button
            type="submit"
            disabled={isThinking}
            aria-label="Komut gönder"
            className="flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-xl bg-sky-600 px-4 text-white shadow-[0_6px_18px_-6px_rgba(14,165,233,0.7)] transition-colors hover:bg-sky-500 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
