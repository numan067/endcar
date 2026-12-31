import React, { useEffect, useRef, useState } from 'react';
import endEmblemImg from '../assets/images/endcar_end_emblem.png';

interface StartupSplashProps {
  onFinish: () => void;
}

const TOTAL_TICKS = 25;
const START_ANGLE = -210;
const SWEEP_ANGLE = 240;
const GAUGE_RADIUS = 152;
const GAUGE_CIRC = 2 * Math.PI * GAUGE_RADIUS;
const GAUGE_ARC_LEN = (SWEEP_ANGLE / 360) * GAUGE_CIRC;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const StartupSplash: React.FC<StartupSplashProps> = ({ onFinish }) => {
  const [exiting, setExiting] = useState(false);
  const [sweepRatio, setSweepRatio] = useState(0);
  const [statusStep, setStatusStep] = useState(0);
  const finishedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const triggerExit = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setExiting(true);
    if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
    if (finishTimerRef.current) window.clearTimeout(finishTimerRef.current);
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    finishTimerRef.current = window.setTimeout(() => {
      onFinish();
    }, 460);
  };

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setSweepRatio(1);
      setStatusStep(2);
      exitTimerRef.current = window.setTimeout(triggerExit, 750);
      return () => {
        if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
        if (finishTimerRef.current) window.clearTimeout(finishTimerRef.current);
      };
    }

    const startTime = performance.now();
    const sweepUpStart = 200;
    const sweepUpDur = 760;
    const sweepHoldDur = 140;
    const sweepDownDur = 760;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      if (elapsed < sweepUpStart) {
        setSweepRatio(0);
      } else if (elapsed < sweepUpStart + sweepUpDur) {
        const p = (elapsed - sweepUpStart) / sweepUpDur;
        setSweepRatio(easeInOutCubic(p));
      } else if (elapsed < sweepUpStart + sweepUpDur + sweepHoldDur) {
        setSweepRatio(1);
      } else if (elapsed < sweepUpStart + sweepUpDur + sweepHoldDur + sweepDownDur) {
        const p = (elapsed - (sweepUpStart + sweepUpDur + sweepHoldDur)) / sweepDownDur;
        setSweepRatio(1 - easeInOutCubic(p));
      } else {
        setSweepRatio(0);
      }

      if (elapsed > 1450) {
        setStatusStep(2);
      } else if (elapsed > 720) {
        setStatusStep(1);
      }

      if (elapsed < 2250) {
        rafRef.current = window.requestAnimationFrame(tick);
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
    exitTimerRef.current = window.setTimeout(triggerExit, 2450);

    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
      if (finishTimerRef.current) window.clearTimeout(finishTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeArcLen = GAUGE_ARC_LEN * sweepRatio;
  const activeSpeedReadout = Math.round(sweepRatio * 240);
  const statusLabel =
    statusStep === 0 ? 'SİSTEM BAŞLATILIYOR' : statusStep === 1 ? 'KOKPİT KALİBRE EDİLİYOR' : 'HAZIR';

  return (
    <div
      role="presentation"
      onClick={triggerExit}
      aria-label="ENDCAR açılış animasyonu"
      className={`fixed inset-0 z-[2000] flex cursor-pointer select-none flex-col items-center justify-center overflow-hidden bg-[#04060A] px-6 text-white transition-opacity duration-[460ms] ease-out ${
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Ambient cabin ignition halo */}
      <div
        aria-hidden="true"
        className="endcar-splash-glow pointer-events-none absolute h-[520px] w-[520px] rounded-full sm:h-[680px] sm:w-[680px]"
        style={{
          background:
            'radial-gradient(circle, rgba(56,189,248,0.16) 0%, rgba(245,158,11,0.08) 38%, rgba(4,6,10,0) 70%)',
        }}
      />

      {/* Fine carbon horizontal horizon grid accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-white/[0.06] to-transparent"
      />

      {/* Center Precision Gauge Ring + END Emblem */}
      <div className="relative flex h-[300px] w-[300px] items-center justify-center sm:h-[380px] sm:w-[380px]">
        <svg viewBox="0 0 360 360" className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <linearGradient id="endcarSplashArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="52%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
            <filter id="endcarSplashGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Outer slow-orbit dashed radar ring */}
          <circle
            cx="180"
            cy="180"
            r="172"
            fill="none"
            stroke="rgba(56,189,248,0.18)"
            strokeWidth="1"
            strokeDasharray="3 11"
            className="endcar-splash-ring-orbit"
          />

          {/* Machined bezel draw-in ring */}
          <circle
            cx="180"
            cy="180"
            r="163"
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="1"
            className="endcar-splash-ring-draw"
          />

          {/* Background gauge track */}
          <circle
            cx="180"
            cy="180"
            r={GAUGE_RADIUS}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${GAUGE_ARC_LEN} ${GAUGE_CIRC}`}
            transform="rotate(150 180 180)"
          />

          {/* Live sweeping arc */}
          <circle
            cx="180"
            cy="180"
            r={GAUGE_RADIUS}
            fill="none"
            stroke="url(#endcarSplashArcGrad)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${activeArcLen} ${GAUGE_CIRC}`}
            transform="rotate(150 180 180)"
            filter="url(#endcarSplashGlow)"
          />

          {/* Sequential illuminated ticks */}
          {Array.from({ length: TOTAL_TICKS }).map((_, idx) => {
            const frac = idx / (TOTAL_TICKS - 1);
            const deg = START_ANGLE + frac * SWEEP_ANGLE;
            const rad = (deg * Math.PI) / 180;
            const isMajor = idx % 4 === 0;
            const rInner = isMajor ? 131 : 136;
            const rOuter = 143;
            const x1 = 180 + Math.cos(rad) * rInner;
            const y1 = 180 + Math.sin(rad) * rInner;
            const x2 = 180 + Math.cos(rad) * rOuter;
            const y2 = 180 + Math.sin(rad) * rOuter;
            const isLit = frac <= sweepRatio + 0.015 && sweepRatio > 0.01;
            const strokeColor = isLit
              ? frac > 0.72
                ? '#F59E0B'
                : '#38BDF8'
              : isMajor
                ? 'rgba(255,255,255,0.22)'
                : 'rgba(255,255,255,0.08)';
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={strokeColor}
                strokeWidth={isMajor ? 2.2 : 1.2}
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        {/* Sculpted Titanium END Emblem with Masked Specular Sheen */}
        <div className="endcar-splash-emblem relative flex w-[205px] flex-col items-center sm:w-[258px]">
          <div className="relative w-full">
            <img
              src={endEmblemImg}
              alt="END"
              className="block w-full select-none object-contain drop-shadow-[0_12px_36px_rgba(56,189,248,0.34)]"
            />
            {/* Metallic diagonal light sweep masked precisely to the END emblem */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
              style={{
                WebkitMaskImage: `url(${endEmblemImg})`,
                maskImage: `url(${endEmblemImg})`,
                WebkitMaskSize: 'contain',
                maskSize: 'contain',
                WebkitMaskRepeat: 'no-repeat',
                maskRepeat: 'no-repeat',
                WebkitMaskPosition: 'center',
                maskPosition: 'center',
              }}
            >
              <div
                className="endcar-splash-sheen absolute inset-y-0 w-1/3"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.85) 50%, rgba(56,189,248,0.25) 75%, rgba(255,255,255,0) 100%)',
                }}
              />
            </div>
          </div>

          {/* Luminous horizon beam beneath emblem */}
          <div
            aria-hidden="true"
            className="endcar-splash-beam mt-3 h-[2px] w-full origin-center rounded-full"
            style={{
              background:
                'linear-gradient(90deg, rgba(56,189,248,0) 0%, rgba(56,189,248,0.95) 36%, rgba(245,158,11,0.95) 68%, rgba(245,158,11,0) 100%)',
              boxShadow: '0 0 18px rgba(56,189,248,0.65)',
            }}
          />

          {/* Compact telemetry readout during sweep */}
          <div className="font-mono-tabular mt-3 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.18em] text-sky-300/85">
            <span>{String(activeSpeedReadout).padStart(3, '0')}</span>
            <span className="text-[9px] text-slate-400">KM/S</span>
          </div>
        </div>
      </div>

      {/* Wordmark & Status Reveal */}
      <div className="mt-4 flex flex-col items-center text-center sm:mt-6">
        <h1 className="font-display endcar-splash-wordmark pl-[0.36em] text-2xl font-bold text-white sm:text-3xl">
          ENDCAR
        </h1>
        <p className="endcar-splash-subtitle mt-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-400">
          Akıllı Araç Kokpiti
        </p>

        <div className="mt-5 flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 py-1.5">
          <span
            className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
              statusStep === 2
                ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                : 'animate-pulse bg-sky-400 shadow-[0_0_8px_#38bdf8]'
            }`}
          />
          <span className="font-mono-tabular text-[10px] font-medium tracking-[0.18em] text-slate-300">
            {statusLabel}
          </span>
        </div>
      </div>

      {/* Skip Hint */}
      <span className="absolute bottom-6 text-[10px] font-medium uppercase tracking-[0.2em] text-slate-500">
        Geçmek için dokunun
      </span>
    </div>
  );
};
