import { useCallback, useEffect, useRef, useState } from 'react';
import { EQUALIZER_BANDS_META } from '../data/defaults';
import type { RadioStation } from '../types/mola';

const EQ_STORAGE_KEY = 'mola_eq_gains_v1';
const VOL_STORAGE_KEY = 'mola_volume_v1';

export function useAudioEngine() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const filtersRef = useRef<BiquadFilterNode[]>([]);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const eqConnectedRef = useRef(false);

  const [currentStation, setCurrentStation] = useState<RadioStation | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [eqActiveOnStream, setEqActiveOnStream] = useState(false);

  const [volume, setVolumeState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(VOL_STORAGE_KEY);
      return saved ? Math.min(1, Math.max(0, parseFloat(saved))) : 0.85;
    } catch {
      return 0.85;
    }
  });

  const [gains, setGainsState] = useState<[number, number, number, number, number]>(() => {
    try {
      const saved = localStorage.getItem(EQ_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 5) {
          return parsed as [number, number, number, number, number];
        }
      }
    } catch {
      // ignore storage errors
    }
    return [4, 2, -1, 3, 4]; // Araç Kokpiti default
  });

  const setupAudioElement = useCallback((withCors: boolean) => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }
    eqConnectedRef.current = false;
    sourceNodeRef.current = null;
    filtersRef.current = [];

    const audio = new Audio();
    audio.preload = 'none';
    audio.volume = volume;
    if (withCors) {
      audio.crossOrigin = 'anonymous';
    }
    audioRef.current = audio;
    return audio;
  }, [volume]);

  const attachEqualizer = useCallback(
    (audio: HTMLAudioElement) => {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;

        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }

        if (!sourceNodeRef.current) {
          const source = ctx.createMediaElementSource(audio);
          const filters = EQUALIZER_BANDS_META.map((band, index) => {
            const filter = ctx.createBiquadFilter();
            filter.type = index === 0 ? 'lowshelf' : index === 4 ? 'highshelf' : 'peaking';
            filter.frequency.value = band.frequency;
            filter.Q.value = 1.1;
            filter.gain.value = gains[index];
            return filter;
          });

          source.connect(filters[0]);
          for (let i = 0; i < filters.length - 1; i++) {
            filters[i].connect(filters[i + 1]);
          }
          filters[filters.length - 1].connect(ctx.destination);

          sourceNodeRef.current = source;
          filtersRef.current = filters;
          eqConnectedRef.current = true;
          setEqActiveOnStream(true);
        }
      } catch {
        setEqActiveOnStream(false);
      }
    },
    [gains]
  );

  const playStation = useCallback(
    async (station: RadioStation) => {
      setError(null);
      setCurrentStation(station);
      setIsBuffering(true);

      // First try with CORS enabled so Web Audio 5-Band EQ processes live audio
      const tryPlay = async (useCors: boolean): Promise<boolean> => {
        const audio = setupAudioElement(useCors);
        audio.src = station.streamUrl;

        audio.onplaying = () => {
          setIsBuffering(false);
          setIsPlaying(true);
          setError(null);
        };
        audio.onpause = () => {
          setIsPlaying(false);
        };
        audio.onwaiting = () => {
          setIsBuffering(true);
        };

        if (useCors) {
          attachEqualizer(audio);
        } else {
          setEqActiveOnStream(false);
        }

        try {
          await audio.play();
          return true;
        } catch {
          return false;
        }
      };

      const corsSucceeded = await tryPlay(true);
      if (!corsSucceeded) {
        // Fallback to direct stream playback without CORS restriction
        const directSucceeded = await tryPlay(false);
        if (!directSucceeded) {
          setIsBuffering(false);
          setIsPlaying(false);
          setError('Bu radyo yayınına şu an bağlanılamadı. Başka bir istasyon seçin.');
        }
      }
    },
    [attachEqualizer, setupAudioElement]
  );

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !currentStation) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      setIsBuffering(true);
      try {
        if (audioCtxRef.current?.state === 'suspended') {
          await audioCtxRef.current.resume();
        }
        await audio.play();
        setIsPlaying(true);
        setIsBuffering(false);
      } catch {
        await playStation(currentStation);
      }
    }
  }, [currentStation, isPlaying, playStation]);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }
    setIsPlaying(false);
    setIsBuffering(false);
  }, []);

  const setVolume = useCallback((nextVol: number) => {
    const clamped = Math.min(1, Math.max(0, nextVol));
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
    try {
      localStorage.setItem(VOL_STORAGE_KEY, String(clamped));
    } catch {
      // ignore
    }
  }, []);

  const setBandGain = useCallback((bandIndex: number, gainDb: number) => {
    const clamped = Math.min(12, Math.max(-12, gainDb));
    setGainsState((prev) => {
      const next = [...prev] as [number, number, number, number, number];
      next[bandIndex] = clamped;
      try {
        localStorage.setItem(EQ_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    if (filtersRef.current[bandIndex]) {
      filtersRef.current[bandIndex].gain.value = clamped;
    }
  }, []);

  const applyPreset = useCallback((presetGains: [number, number, number, number, number]) => {
    setGainsState(presetGains);
    presetGains.forEach((g, idx) => {
      if (filtersRef.current[idx]) {
        filtersRef.current[idx].gain.value = g;
      }
    });
    try {
      localStorage.setItem(EQ_STORAGE_KEY, JSON.stringify(presetGains));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  return {
    currentStation,
    isPlaying,
    isBuffering,
    error,
    volume,
    gains,
    eqActiveOnStream,
    playStation,
    togglePlay,
    stop,
    setVolume,
    setBandGain,
    applyPreset,
  };
}
