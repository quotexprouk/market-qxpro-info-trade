import React, { useEffect, useRef } from 'react';
import { useSettings } from '../context/SettingsContext';

interface LoadingOverlayProps {
  visible: boolean;
  /** When true, covers only its nearest positioned parent (e.g. chart area during pair switch) */
  scoped?: boolean;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  visible,
  scoped = false,
}) => {
  const { settings } = useSettings();
  const ringRef = useRef<SVGGElement>(null);
  const arcRef = useRef<SVGCircleElement>(null);
  const pulseRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!visible) return;
    let rafId = 0;
    const start = performance.now();

    const animate = (now: number) => {
      const t = (now - start) / 1000;
      // Smooth 120fps continuous rotation + subtle breathing blue arc
      const deg = (t * 420) % 360;
      const sweep = 78 + Math.sin(t * 4.2) * 34; // ~44..112 of 163.36 circumference
      if (ringRef.current) {
        ringRef.current.setAttribute('transform', `rotate(${deg.toFixed(2)} 30 30)`);
      }
      if (arcRef.current) {
        arcRef.current.setAttribute('stroke-dasharray', `${sweep.toFixed(2)} 164`);
      }
      if (pulseRef.current) {
        const s = 1 + Math.sin(t * 5.2) * 0.03;
        pulseRef.current.style.transform = `scale(${s.toFixed(4)})`;
      }
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [visible]);

  const isLight = settings.theme === 'light';
  const gradId = scoped ? 'qxBlueSpinnerGradScoped' : 'qxBlueSpinnerGradFull';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-hidden={!visible}
      aria-label="Loading"
      className={`${
        scoped ? 'absolute inset-0 z-[25]' : 'fixed inset-0 z-[120]'
      } pointer-events-none flex items-center justify-center transition-opacity duration-200 ease-out will-change-[opacity] ${
        visible ? 'opacity-100' : 'opacity-0'
      } ${isLight ? 'bg-[#EEF2F8]/25' : 'bg-[#121520]/20'}`}
    >
      <div className="relative w-[78px] h-[78px] flex items-center justify-center select-none pointer-events-none">
        {/* Solid pure white circular background inside the rotating blue ring */}
        <div
          className="absolute w-[64px] h-[64px] rounded-full bg-white shadow-[0_6px_24px_rgba(0,0,0,0.32)]"
          aria-hidden="true"
        />

        {/* Thin 120 FPS Rotating Blue Ring around all 4 sides of the white circle */}
        <svg
          viewBox="0 0 60 60"
          className="w-full h-full will-change-transform relative z-10"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0095FF" />
              <stop offset="65%" stopColor="#35B2FF" />
              <stop offset="100%" stopColor="#0073E6" stopOpacity="0.25" />
            </linearGradient>
          </defs>
          {/* Faint circular guide track */}
          <circle
            cx="30"
            cy="30"
            r="26"
            fill="none"
            stroke="rgba(0, 149, 255, 0.22)"
            strokeWidth="1.8"
          />
          {/* Thin spinning blue arc */}
          <g ref={ringRef} transform="rotate(0 30 30)">
            <circle
              ref={arcRef}
              cx="30"
              cy="30"
              r="26"
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="82 164"
            />
          </g>
        </svg>

        {/* Uploaded Transparent Quotex Main Logo rendered in crisp pure RED centered on the white circle */}
        <div
          ref={pulseRef}
          role="img"
          aria-label="QUOTEX"
          className="absolute z-20 w-[34px] h-[34px] bg-[#EC3B36] will-change-transform [mask-image:url('/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png')] [mask-size:contain] [mask-repeat:no-repeat] [mask-position:center] [-webkit-mask-image:url('/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png')] [-webkit-mask-size:contain] [-webkit-mask-repeat:no-repeat] [-webkit-mask-position:center]"
        />
      </div>
    </div>
  );
};
