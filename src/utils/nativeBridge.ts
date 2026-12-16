import type { InstalledPhoneApp } from '../types/endcar';

export interface EndcarAndroidBridge {
  speak?: (text: string) => void;
  stopSpeaking?: () => void;
  startVoiceListening?: () => void;
  stopVoiceListening?: () => void;
  getInstalledApps?: () => string;
  launchApp?: (packageName: string) => boolean;
  openExternalUrl?: (url: string) => void;
}

declare global {
  interface Window {
    EndcarBridge?: EndcarAndroidBridge;
    __endcarOnVoiceResult?: (transcript: string) => void;
    __endcarOnVoiceError?: (reason: string) => void;
  }
}

export function isAndroidApkBridgeAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.EndcarBridge !== 'undefined';
}

export function speakTurkish(text: string) {
  if (!text) return;
  try {
    if (window.EndcarBridge?.speak) {
      window.EndcarBridge.speak(text);
      return;
    }
  } catch {
    // fallback to browser SpeechSynthesis
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'tr-TR';
      utterance.rate = 0.98;
      utterance.pitch = 1.04;
      const voices = window.speechSynthesis.getVoices();
      const trVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('tr') && /female|yelda|eda|seda|emel|google/i.test(v.name)) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
      if (trVoice) {
        utterance.voice = trVoice;
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore speech synthesis restrictions
    }
  }
}

export function fetchPhoneInstalledApps(): InstalledPhoneApp[] {
  try {
    if (window.EndcarBridge?.getInstalledApps) {
      const json = window.EndcarBridge.getInstalledApps();
      const parsed = JSON.parse(json) as InstalledPhoneApp[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore parse error
  }
  return [];
}

export function launchPhonePackageOrUrl(packageName?: string, fallbackUrl?: string): boolean {
  try {
    if (packageName && window.EndcarBridge?.launchApp) {
      const launched = window.EndcarBridge.launchApp(packageName);
      if (launched) return true;
    }
  } catch {
    // fallback
  }

  if (fallbackUrl) {
    if (window.EndcarBridge?.openExternalUrl) {
      window.EndcarBridge.openExternalUrl(fallbackUrl);
      return true;
    }
    const link = document.createElement('a');
    link.href = fallbackUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  }
  return false;
}
