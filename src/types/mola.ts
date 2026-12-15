export type MolaTab = 'cockpit' | 'tv' | 'youtube' | 'radio' | 'apps' | 'settings';

export type ScreenMode = 'full' | 'split';

export type UiScale = 0.9 | 1 | 1.1 | 1.2;

export interface TvChannel {
  id: string;
  name: string;
  category: 'Ulusal' | 'Haber' | 'Belgesel' | 'Spor' | 'Müzik' | 'Çocuk' | 'Özel';
  streamUrl: string;
  streamType: 'hls' | 'youtube-live';
  shortCode: string;
  description: string;
  isCustom?: boolean;
}

export interface YouTubeItem {
  id: string;
  videoId: string;
  title: string;
  channel: string;
  category: 'Müzik' | 'Otomobil' | 'Haber' | 'Belgesel' | 'Kayıtlı';
  duration: string;
  isCustom?: boolean;
}

export interface RadioStation {
  id: string;
  name: string;
  genre: string;
  streamUrl: string;
  country?: string;
  bitrate?: number;
  homepage?: string;
  isCustom?: boolean;
}

export interface AppShortcut {
  id: string;
  name: string;
  subtitle: string;
  url: string;
  category: 'Navigasyon' | 'Müzik' | 'Araç' | 'Web';
  accent: string;
  builtInTool?: 'fuel' | 'break-timer' | 'notes';
  isCustom?: boolean;
}

export interface EqualizerBand {
  frequency: number;
  label: string;
  gain: number; // -12 to +12 dB
}

export interface EqualizerPreset {
  id: string;
  name: string;
  gains: [number, number, number, number, number];
}

export interface MolaSettings {
  theme: 'dark' | 'light';
  screenMode: ScreenMode;
  uiScale: UiScale;
  dimmerOpacity: number; // 0 to 0.65 for night driving eye comfort
  keepScreenAwake: boolean;
  autoFullscreenVideo: boolean;
}
