export type EndcarTab =
  | 'cockpit'
  | 'speedometer'
  | 'phone-apps'
  | 'web'
  | 'mirror'
  | 'youtube'
  | 'ytmusic'
  | 'tv'
  | 'radio'
  | 'maps'
  | 'apps'
  | 'settings';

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
  fallbackWebUrl?: string;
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
  packageName?: string;
  iconDataUrl?: string;
  category: 'Navigasyon' | 'Müzik' | 'Sosyal' | 'Video' | 'Araç' | 'Web';
  accent: string;
  builtInTool?: 'fuel' | 'drive-timer' | 'notes';
  isCustom?: boolean;
}

export interface InstalledPhoneApp {
  name: string;
  packageName: string;
  iconDataUrl?: string;
  category?: AppShortcut['category'];
  fallbackUrl?: string;
  accent?: string;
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

export type MapProvider = 'google' | 'yandex';

export interface EndcarSettings {
  theme: 'dark' | 'light';
  screenMode: ScreenMode;
  uiScale: UiScale;
  dimmerOpacity: number; // 0 to 0.65 for night driving eye comfort
  keepScreenAwake: boolean;
  autoFullscreenVideo: boolean;
  youtubeAdBlock: boolean;
  preferredMapApp: MapProvider;
  openAppsInEndcar: boolean;
  warpVpnEnabled: boolean;
  webFitMode: boolean;
}

export interface WarpVpnStatus {
  connected: boolean;
  connecting: boolean;
  mode: 'warp-wireguard' | 'cloudflare-dns' | 'disconnected';
  endpoint: string;
  ip: string;
  colo?: string;
  error?: string;
}

export interface DriverProfile {
  driverName: string;
  hasCompletedWelcome: boolean;
  voiceAlwaysOn: boolean;
  voiceAutoGreet: boolean;
}

export interface ParkingSpot {
  lat: number;
  lng: number;
  savedAt: string;
  note: string;
  floor?: string;
  accuracy?: number;
}

export interface AssistantTurn {
  role: 'user' | 'assistant';
  text: string;
}
