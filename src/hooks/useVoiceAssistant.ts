import { useCallback, useEffect, useRef, useState } from 'react';
import { isAndroidApkBridgeAvailable, speakTurkish } from '../utils/nativeBridge';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface UseVoiceAssistantOptions {
  alwaysOn: boolean;
  driverName: string;
  onCommand: (commandText: string) => string | null;
}

export function useVoiceAssistant({ alwaysOn, driverName, onCommand }: UseVoiceAssistantOptions) {
  const [isListening, setIsListening] = useState(false);
  const [lastHeard, setLastHeard] = useState('');
  const [lastReply, setLastReply] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(true);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const alwaysOnRef = useRef(alwaysOn);
  const permissionBlockedRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const onCommandRef = useRef(onCommand);
  const driverNameRef = useRef(driverName);

  alwaysOnRef.current = alwaysOn;
  onCommandRef.current = onCommand;
  driverNameRef.current = driverName;

  const processTranscript = useCallback((rawText: string) => {
    const clean = rawText.trim();
    if (!clean) return;
    setLastHeard(clean);

    const lower = clean.toLocaleLowerCase('tr-TR');
    // Strip optional wake word "endam"
    const normalized = lower.replace(/^(hey\s+|merhaba\s+)?endam[,:\s]*/i, '').trim();

    if (!normalized && /endam/.test(lower)) {
      const greeting = driverNameRef.current
        ? `Buyurun ${driverNameRef.current}, sizi dinliyorum.`
        : 'Buyurun, ben asistanınız Endam. Sizi dinliyorum.';
      setLastReply(greeting);
      speakTurkish(greeting);
      return;
    }

    const reply = onCommandRef.current(normalized || lower);
    if (reply) {
      setLastReply(reply);
      speakTurkish(reply);
    }
  }, []);

  const stopListening = useCallback(() => {
    if (restartTimerRef.current) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    try {
      window.EndcarBridge?.stopVoiceListening?.();
    } catch {
      // ignore
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    setVoiceError(null);
    permissionBlockedRef.current = false;

    const Win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = Win.SpeechRecognition || Win.webkitSpeechRecognition;

    if (!SpeechRec) {
      if (isAndroidApkBridgeAvailable() && window.EndcarBridge?.startVoiceListening) {
        setIsListening(true);
        window.EndcarBridge.startVoiceListening();
        return;
      }
      setSpeechSupported(false);
      setVoiceError('Bu tarayıcıda ses tanıma desteklenmiyor. Aşağıdan yazılı komut verebilirsiniz.');
      return;
    }

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }

      const rec = new SpeechRec();
      rec.lang = 'tr-TR';
      rec.continuous = alwaysOnRef.current;
      rec.interimResults = true;

      rec.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalText += piece + ' ';
          } else {
            interim += piece;
          }
        }
        if (interim.trim()) {
          setLastHeard(interim.trim());
        }
        if (finalText.trim()) {
          processTranscript(finalText.trim());
        }
      };

      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          permissionBlockedRef.current = true;
          setVoiceError('Mikrofon izni verilmedi. Tarayıcı veya cihaz ayarlarından mikrofon izni verin.');
          setIsListening(false);
        } else if (ev.error === 'no-speech') {
          // Benign timeout while continuous listening
        } else if (ev.error === 'audio-capture') {
          setVoiceError('Mikrofon bulunamadı.');
          setIsListening(false);
        }
      };

      rec.onend = () => {
        setIsListening(false);
        if (alwaysOnRef.current && !permissionBlockedRef.current) {
          restartTimerRef.current = window.setTimeout(() => {
            if (alwaysOnRef.current) {
              startListening();
            }
          }, 400);
        }
      };

      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      if (isAndroidApkBridgeAvailable() && window.EndcarBridge?.startVoiceListening) {
        setIsListening(true);
        window.EndcarBridge.startVoiceListening();
      } else {
        setVoiceError('Sesli asistan başlatılamadı.');
        setIsListening(false);
      }
    }
  }, [processTranscript]);

  // Register Android APK native callback for SpeechRecognizer
  useEffect(() => {
    window.__endcarOnVoiceResult = (transcript: string) => {
      processTranscript(transcript);
      if (alwaysOnRef.current && window.EndcarBridge?.startVoiceListening) {
        window.setTimeout(() => {
          if (alwaysOnRef.current) {
            window.EndcarBridge?.startVoiceListening?.();
          }
        }, 450);
      } else {
        setIsListening(false);
      }
    };
    window.__endcarOnVoiceError = (reason: string) => {
      if (alwaysOnRef.current && window.EndcarBridge?.startVoiceListening && reason !== 'PERMISSION') {
        window.setTimeout(() => {
          if (alwaysOnRef.current) {
            window.EndcarBridge?.startVoiceListening?.();
          }
        }, 900);
      } else {
        setIsListening(false);
      }
    };
    return () => {
      delete window.__endcarOnVoiceResult;
      delete window.__endcarOnVoiceError;
    };
  }, [processTranscript]);

  // Keep continuous listening alive whenever alwaysOn is checked ON
  useEffect(() => {
    if (alwaysOn) {
      startListening();
    } else {
      stopListening();
    }
    return () => {
      if (restartTimerRef.current) {
        window.clearTimeout(restartTimerRef.current);
      }
    };
  }, [alwaysOn, startListening, stopListening]);

  const submitManualCommand = useCallback(
    (text: string) => {
      processTranscript(text);
    },
    [processTranscript]
  );

  return {
    isListening,
    lastHeard,
    lastReply,
    voiceError,
    speechSupported,
    startListening,
    stopListening,
    submitManualCommand,
  };
}
