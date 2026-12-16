import React, { useState } from 'react';
import { Mic, MicOff, Send, Volume2, X } from 'lucide-react';
import { ENDCAR_LOGO_SRC } from './PWAInstallButton';

interface EndamAssistantModalProps {
  isOpen: boolean;
  driverName: string;
  alwaysOn: boolean;
  isListening: boolean;
  lastHeard: string;
  lastReply: string;
  voiceError: string | null;
  onClose: () => void;
  onToggleAlwaysOn: (next: boolean) => void;
  onToggleListeningOnce: () => void;
  onSendCommand: (text: string) => void;
  onSpeakWelcome: () => void;
}

const QUICK_COMMANDS = [
  'YouTube aç',
  'YouTube Müzik aç',
  'Canlı TV aç',
  'TRT FM çal',
  'Harita aç',
  'Park yeri işaretle',
  'WhatsApp aç',
  'Gece modu',
];

export const EndamAssistantModal: React.FC<EndamAssistantModalProps> = ({
  isOpen,
  driverName,
  alwaysOn,
  isListening,
  lastHeard,
  lastReply,
  voiceError,
  onClose,
  onToggleAlwaysOn,
  onToggleListeningOnce,
  onSendCommand,
  onSpeakWelcome,
}) => {
  const [textCmd, setTextCmd] = useState('');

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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-white/12 dark:bg-[#101520] dark:text-slate-100"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={ENDCAR_LOGO_SRC}
              alt="ENDCAR"
              referrerPolicy="no-referrer"
              className="h-11 w-11 rounded-xl bg-white object-cover p-0.5 shadow-sm"
            />
            <div>
              <h2 className="text-lg font-bold tracking-tight">Endam Sesli Asistan</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {driverName ? `${driverName} için hazır` : 'Eller serbest Türkçe araç komutu'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Asistanı kapat"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Continuous Always-On Toggle */}
        <div className="mt-5 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#0A0E16]">
          <div>
            <p className="text-sm font-semibold">Sesli Asistan Sürekli Açık Kalsın</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              İşaretliyken tüm menülerde &ldquo;Endam ...&rdquo; veya doğrudan komut verebilirsiniz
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

        {/* Mic Trigger & Live Transcript */}
        <div className="mt-4 flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center dark:border-white/10 dark:bg-[#0A0E16]">
          <button
            type="button"
            onClick={onToggleListeningOnce}
            className={`flex h-20 w-20 items-center justify-center rounded-full transition-all active:scale-95 ${
              isListening
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/35 ring-8 ring-blue-500/20'
                : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white/10 dark:hover:bg-white/20'
            }`}
            aria-label={isListening ? 'Dinlemeyi durdur' : 'Şimdi konuş'}
          >
            {isListening ? <Mic className="h-8 w-8" /> : <MicOff className="h-8 w-8" />}
          </button>

          <p className="mt-3 text-sm font-semibold">
            {isListening ? 'Endam sizi dinliyor...' : 'Konuşmak için mikrofona dokunun'}
          </p>

          {lastHeard && (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Algılanan: <span className="font-medium text-slate-900 dark:text-white">&ldquo;{lastHeard}&rdquo;</span>
            </p>
          )}
          {lastReply && (
            <p className="mt-1 text-xs font-medium text-blue-600 dark:text-blue-400">
              Endam: {lastReply}
            </p>
          )}
          {voiceError && (
            <p className="mt-2 text-xs font-medium text-red-500">{voiceError}</p>
          )}

          <button
            type="button"
            onClick={onSpeakWelcome}
            className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-[#131924] dark:text-slate-200 dark:hover:bg-white/10"
          >
            <Volume2 className="h-3.5 w-3.5 text-blue-500" />
            <span>Karşılama Anonsunu Dinle</span>
          </button>
        </div>

        {/* Quick 1-Tap Voice Command Chips */}
        <div className="mt-4">
          <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">Hızlı Komutlar</p>
          <div className="flex flex-wrap gap-2">
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => onSendCommand(cmd)}
                className="min-h-[38px] rounded-xl bg-slate-100 px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-blue-600 hover:text-white dark:bg-white/6 dark:text-slate-200 dark:hover:bg-blue-600 whitespace-nowrap"
              >
                {cmd}
              </button>
            ))}
          </div>
        </div>

        {/* Text Command Fallback */}
        <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
          <input
            type="text"
            value={textCmd}
            onChange={(e) => setTextCmd(e.target.value)}
            placeholder="Endam'a komut yazın (örn: Park yeri işaretle)..."
            className="min-h-[46px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#0A0E16]"
          />
          <button
            type="submit"
            aria-label="Komut gönder"
            className="flex min-h-[46px] min-w-[46px] items-center justify-center rounded-xl bg-blue-600 px-4 text-white hover:bg-blue-700"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
