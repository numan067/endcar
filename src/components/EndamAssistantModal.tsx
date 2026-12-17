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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xl dark:border-white/12 dark:bg-[#101520] dark:text-slate-100 sm:p-5"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={ENDCAR_LOGO_SRC}
              alt="ENDCAR"
              referrerPolicy="no-referrer"
              className="h-10 w-10 shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(37,99,235,0.4)]"
            />
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold tracking-tight sm:text-lg">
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
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Continuous Always-On Switch */}
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-white/10 dark:bg-[#0A0E16]">
          <div className="min-w-0">
            <p className="text-xs font-semibold sm:text-sm">Sesli Asistan Sürekli Açık Kalsın</p>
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
              alwaysOn ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/15'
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
        <div className="mt-3 flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-white/10 dark:bg-[#0A0E16]">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 pb-3 dark:border-white/8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onToggleListeningOnce}
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-all active:scale-95 ${
                  isListening
                    ? 'bg-amber-500 text-white shadow-md shadow-amber-500/30 ring-4 ring-amber-500/20'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
                aria-label={isListening ? 'Dinlemeyi durdur' : 'Şimdi konuş'}
              >
                {isListening ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
              </button>
              <div className="min-w-0">
                <p className="text-xs font-semibold sm:text-sm">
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
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-[#131924] dark:text-slate-200"
            >
              <Volume2 className="h-3.5 w-3.5 text-amber-400" />
              <span>Karşıla</span>
            </button>
          </div>

          <div className="mt-3 max-h-48 min-h-[110px] flex-1 space-y-2 overflow-y-auto pr-1">
            {history.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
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
                        ? 'bg-blue-600 text-white'
                        : 'bg-white text-slate-800 shadow-sm dark:bg-[#151C28] dark:text-slate-100'
                    }`}
                  >
                    {turn.text}
                  </div>
                </div>
              ))
            )}
            {isThinking && (
              <div className="flex items-center gap-2 text-xs text-blue-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Endam yanıtlıyor...</span>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {voiceError && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2">
              <p className="text-xs font-medium text-amber-400">{voiceError}</p>
              <button
                type="button"
                onClick={onRequestMicAndListen}
                className="shrink-0 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-600"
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
              className="min-h-[34px] rounded-xl bg-slate-100 px-2.5 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-blue-600 hover:text-white dark:bg-white/6 dark:text-slate-200 dark:hover:bg-blue-600"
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
            className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#0A0E16]"
          />
          <button
            type="submit"
            disabled={isThinking}
            aria-label="Komut gönder"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-blue-600 px-4 text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
