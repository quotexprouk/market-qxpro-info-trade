import React, { useEffect, useRef } from 'react';
import { useSettings } from '../context/SettingsContext';

interface LoadingOverlayProps {
  visible: boolean;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ visible }) => {
  const { settings } = useSettings();
  const ringRef = useRef<SVGGElement>(null);
  const arcRef = useRef<SVGCircleElement>(null);
  const pulseRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!visible) return;
    let rafId = 0;
    const start = performance.now();

    const animate = (now: number) => {
      const t = (now - start) / 1000;
      // Smooth 120fps continuous rotation + subtle breathing dash arc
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

  if (!visible) return null;

  const isLight = settings.theme === 'light';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading"
      className={`fixed inset-0 z-[120] flex items-center justify-center transition-opacity duration-150 ${
        isLight ? 'bg-[#EEF2F8]/35' : 'bg-[#121520]/30'
      }`}
    >
      <div className="relative w-[78px] h-[78px] flex items-center justify-center select-none pointer-events-none">
        {/* Thin 120 FPS Rotating Blue Ring around all 4 sides of the logo */}
        <svg
          viewBox="0 0 60 60"
          className="w-full h-full will-change-transform"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="qxBlueSpinnerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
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
            stroke={isLight ? 'rgba(0, 149, 255, 0.18)' : 'rgba(0, 149, 255, 0.16)'}
            strokeWidth="1.6"
          />
          {/* Thin spinning blue arc */}
          <g ref={ringRef} transform="rotate(0 30 30)">
            <circle
              ref={arcRef}
              cx="30"
              cy="30"
              r="26"
              fill="none"
              stroke="url(#qxBlueSpinnerGrad)"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeDasharray="82 164"
            />
          </g>
        </svg>

        {/* Uploaded Transparent Quotex Logo centered inside the ring */}
        <img
          ref={pulseRef}
          src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
          alt="Loading"
          className="absolute w-[35px] h-[35px] object-contain will-change-transform theme-invert-icon"
        />
      </div>
    </div>
  );
};
