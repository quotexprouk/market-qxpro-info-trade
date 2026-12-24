import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  X,
  ArrowRight,
  ArrowLeft,
  Check,
  Info,
  Lightbulb,
} from 'lucide-react';
import { AssetPair } from '../types/trading';

export type TutorialStep =
  | 'idle'
  | 'welcome'
  | 'explore'
  | 'how_to_start'
  | 'select_asset'
  | 'first_prediction'
  | 'tooltip_settings'
  | 'tooltip_direction'
  | 'simulating'
  | 'trade_success'
  | 'ready'
  | 'account_select';

export interface SimulatedTutorialTrade {
  pair: AssetPair;
  direction: 'buy' | 'sell';
  amount: number;
  payoutAmount: number;
  entryPrice: number;
  durationSec: number;
  startedAtMs: number;
  endsAtMs: number;
}

interface TradingOnboardingTutorialProps {
  step: TutorialStep;
  platformName?: string;
  demoBalance: number;
  liveBalance: number;
  currencySymbol: string;
  activePair: AssetPair;
  simulatedTrade: SimulatedTutorialTrade | null;
  onStartTutorial: () => void;
  onLaterOrClose: () => void;
  onExploreNext: () => void;
  onOpenAssetSelector: () => void;
  onStartFirstTradeGuidance: () => void;
  onTooltipStepChange: (step: 'tooltip_settings' | 'tooltip_direction') => void;
  onFinishEarly: () => void;
  onSimulationSuccessNext: () => void;
  onReadyStartTrading: () => void;
  onSelectRealAccount: () => void;
  onSelectDemoAccount: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function formatMoney(amount: number, symbol: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${symbol}${formatted}`;
}

function formatMoneyTrailing(amount: number, symbol: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${symbol}`;
}

function formatDemoWhole(amount: number, symbol: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isWhole = Math.abs(safe - Math.round(safe)) < 0.005;
  return `${symbol}${safe.toLocaleString('en-US', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  })}`;
}

function formatPrice(price: number, decimals?: number): string {
  const d = typeof decimals === 'number' ? decimals : price < 10 ? 5 : price < 1000 ? 3 : 2;
  return Number.isFinite(price) ? price.toFixed(d) : '0.00000';
}

function findVisibleTarget(attrValue: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const candidates = document.querySelectorAll<HTMLElement>(
    `[data-tutorial-target="${attrValue}"]`
  );
  for (const el of candidates) {
    const r = el.getBoundingClientRect();
    if (r.width > 12 && r.height > 12) {
      const style = window.getComputedStyle(el);
      if (style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0') {
        return el;
      }
    }
  }
  return null;
}

/* Graduation cap + blue wallet/account card illustration (matches Welcome & Ready screens) */
const WelcomeIllustration: React.FC<{ variant?: 'welcome' | 'ready' }> = ({ variant = 'welcome' }) => (
  <div className="relative w-[96px] h-[84px] mx-auto mb-3 flex items-center justify-center">
    <div
      className="absolute inset-2 rounded-full blur-xl opacity-45 pointer-events-none"
      style={{
        background:
          variant === 'ready'
            ? 'radial-gradient(circle, rgba(15,175,89,0.55) 0%, rgba(0,149,255,0.2) 60%, transparent 100%)'
            : 'radial-gradient(circle, rgba(0,149,255,0.55) 0%, rgba(250,204,21,0.18) 60%, transparent 100%)',
      }}
    />
    <svg
      viewBox="0 0 110 96"
      className="w-[88px] h-[78px] qx-tut-float drop-shadow-[0_10px_20px_rgba(0,0,0,0.45)]"
      fill="none"
      aria-hidden="true"
    >
      {/* Blue Account Card */}
      <g transform="translate(18 32) rotate(-18 28 24)">
        <rect x="0" y="0" width="44" height="54" rx="8" fill="#1E88E5" />
        <rect x="0" y="0" width="44" height="54" rx="8" fill="url(#qxTutCardGrad)" />
        <circle cx="15" cy="18" r="5.5" fill="#E3F2FD" />
        <rect x="9" y="28" width="12" height="10" rx="3" fill="#BBDEFB" />
        <rect x="25" y="15" width="12" height="3.5" rx="1.75" fill="#E3F2FD" opacity="0.95" />
        <rect x="25" y="22" width="10" height="3.5" rx="1.75" fill="#BBDEFB" opacity="0.8" />
        <rect x="9" y="43" width="26" height="3.5" rx="1.75" fill="#E3F2FD" opacity="0.7" />
      </g>
      {/* Graduation Cap */}
      <g transform="translate(42 8)">
        <path
          d="M12 31V44C12 48 21 53 31 53C41 53 50 48 50 44V31"
          fill="#2F354A"
          stroke="#49516E"
          strokeWidth="1.2"
        />
        <path
          d="M31 11L61 24L31 37L1 24L31 11Z"
          fill="url(#qxTutCapGrad)"
          stroke="#646E8F"
          strokeWidth="1"
        />
        <path
          d="M19 19L31 24V40"
          stroke="#FACC15"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0"
        />
        {/* Golden tassel */}
        <path
          d="M31 24L13 15.5"
          stroke="#F5B700"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="31" cy="24" r="2.8" fill="#FCD34D" />
        <path d="M13 15.5L8 25" stroke="#F5B700" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="8" cy="26" r="2.5" fill="#FCD34D" />
      </g>
      {variant === 'ready' && (
        <g transform="translate(68 54)">
          <circle cx="14" cy="14" r="14" fill="#0FAF59" />
          <path
            d="M8 14.5L12.2 18.5L20 10.5"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="qx-tut-check-draw"
          />
        </g>
      )}
      <defs>
        <linearGradient id="qxTutCardGrad" x1="0" y1="0" x2="44" y2="54" gradientUnits="userSpaceOnUse">
          <stop stopColor="#64B5F6" />
          <stop offset="1" stopColor="#026FD3" />
        </linearGradient>
        <linearGradient id="qxTutCapGrad" x1="1" y1="11" x2="61" y2="37" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5D678A" />
          <stop offset="1" stopColor="#262C3E" />
        </linearGradient>
      </defs>
    </svg>
  </div>
);

/* Mini terminal illustration with callout badges for "Explore the Terminal" */
const ExploreTerminalIllustration: React.FC = () => (
  <div className="relative rounded-[8px] bg-[#161922] border border-[#343B50] p-3 mb-3.5 overflow-hidden">
    <div className="flex gap-2 h-[148px]">
      {/* Mini Sidebar */}
      <div className="w-[26px] rounded-[4px] bg-[#212534] border border-[#2E344A] flex flex-col items-center py-2 gap-2 shrink-0">
        <span className="w-3.5 h-3.5 rounded-[3px] bg-[#026FD3]" />
        <span className="w-3 h-3 rounded-[2px] bg-[#3A4158]" />
        <span className="w-3 h-3 rounded-[2px] bg-[#3A4158]" />
        <span className="w-3 h-3 rounded-[2px] bg-[#3A4158]" />
      </div>
      {/* Mini Chart Area */}
      <div className="flex-1 rounded-[4px] bg-[#1B1F2B] border border-[#2C3245] relative overflow-hidden p-2">
        {/* Top asset pill */}
        <div className="flex items-center gap-1.5 mb-2">
          <span className="w-4 h-4 rounded-[3px] bg-[#026FD3] flex items-center justify-center text-[10px] font-bold text-white leading-none">
            +
          </span>
          <span className="px-2 py-0.5 rounded-[3px] bg-[#0F121A] border border-[#333A4F] text-[9px] font-bold text-white">
            EUR/USD · 91%
          </span>
        </div>
        {/* Grid lines */}
        <div className="absolute inset-x-0 top-9 border-t border-dashed border-[#2C3347]" />
        <div className="absolute inset-x-0 top-[68px] border-t border-dashed border-[#2C3347]" />
        <div className="absolute inset-x-0 top-[100px] border-t border-dashed border-[#2C3347]" />
        {/* Candlesticks SVG */}
        <svg viewBox="0 0 220 96" className="w-full h-[96px] mt-1" fill="none" aria-hidden="true">
          {[
            { x: 10, o: 68, c: 54, h: 48, l: 74, up: true },
            { x: 26, o: 54, c: 62, h: 48, l: 69, up: false },
            { x: 42, o: 62, c: 46, h: 41, l: 66, up: true },
            { x: 58, o: 46, c: 38, h: 31, l: 52, up: true },
            { x: 74, o: 38, c: 48, h: 35, l: 55, up: false },
            { x: 90, o: 48, c: 56, h: 44, l: 64, up: false },
            { x: 106, o: 56, c: 42, h: 36, l: 60, up: true },
            { x: 122, o: 42, c: 32, h: 25, l: 46, up: true },
            { x: 138, o: 32, c: 39, h: 28, l: 45, up: false },
            { x: 154, o: 39, c: 24, h: 18, l: 43, up: true },
            { x: 170, o: 24, c: 19, h: 12, l: 30, up: true },
            { x: 186, o: 19, c: 28, h: 14, l: 35, up: false },
            { x: 202, o: 28, c: 16, h: 10, l: 32, up: true },
          ].map((b) => (
            <g key={b.x}>
              <line
                x1={b.x}
                y1={b.h}
                x2={b.x}
                y2={b.l}
                stroke={b.up ? '#0FAF59' : '#DB4635'}
                strokeWidth="1.5"
              />
              <rect
                x={b.x - 4}
                y={Math.min(b.o, b.c)}
                width="8"
                height={Math.max(3, Math.abs(b.o - b.c))}
                rx="1"
                fill={b.up ? '#0FAF59' : '#DB4635'}
              />
            </g>
          ))}
        </svg>
        {/* Callout Labels */}
        <div className="absolute left-1.5 bottom-1.5 px-1.5 py-0.5 rounded-[4px] bg-[#2B3040]/95 border border-[#46506D] text-[8.5px] font-semibold text-[#D6DDF0]">
          1. Main Menu
        </div>
        <div className="absolute left-1/2 -translate-x-1/2 top-7 px-1.5 py-0.5 rounded-[4px] bg-[#026FD3]/90 text-[8.5px] font-bold text-white shadow">
          2. Asset Selection
        </div>
        <div className="absolute right-1.5 bottom-1.5 px-1.5 py-0.5 rounded-[4px] bg-[#2B3040]/95 border border-[#46506D] text-[8.5px] font-semibold text-[#D6DDF0]">
          4. Price Chart
        </div>
      </div>
      {/* Mini Right Trade Panel */}
      <div className="w-[74px] rounded-[4px] bg-[#262B3D] border border-[#343C54] p-1.5 flex flex-col justify-between shrink-0">
        <div className="flex flex-col gap-1">
          <div className="text-[7.5px] font-bold text-[#9AA4BF] text-center">3. Trade Settings</div>
          <div className="h-[18px] rounded-[3px] bg-[#1D2230] border border-[#3C455F] flex items-center justify-center text-[8px] font-semibold text-white">
            01:00
          </div>
          <div className="h-[18px] rounded-[3px] bg-[#1D2230] border border-[#3C455F] flex items-center justify-center text-[8px] font-semibold text-white">
            10 $
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <div className="h-[22px] rounded-[4px] bg-[#0FAF59] flex items-center justify-center text-[8.5px] font-bold text-white">
            Buy ↑
          </div>
          <div className="h-[22px] rounded-[4px] bg-[#DB4635] flex items-center justify-center text-[8.5px] font-bold text-white">
            Sell ↓
          </div>
          <div className="text-[7px] font-bold text-[#9AA4BF] text-center leading-none pt-0.5">
            5. BUY / SELL
          </div>
        </div>
      </div>
    </div>
  </div>
);

/* Candlestick prediction illustration matching Analysis_output_6_1157a136.png */
const PredictionChartIllustration: React.FC = () => (
  <div className="rounded-[8px] bg-[#111521] border border-[#2C3348] p-3 mb-3.5 relative overflow-hidden">
    <svg viewBox="0 0 380 156" className="w-full h-[142px] sm:h-[156px]" fill="none" aria-hidden="true">
      {/* Subtle grid */}
      {[30, 62, 94, 126].map((y) => (
        <line key={y} x1="0" y1={y} x2="380" y2={y} stroke="#1E2436" strokeWidth="1" />
      ))}
      {[64, 128, 192, 256, 320].map((x) => (
        <line key={x} x1={x} y1="0" x2={x} y2="156" stroke="#1E2436" strokeWidth="1" />
      ))}
      {/* Horizontal dotted current line */}
      <line x1="0" y1="88" x2="380" y2="88" stroke="#4B556F" strokeWidth="1" strokeDasharray="3 3" />

      {/* Candlesticks */}
      {[
        { x: 14, o: 112, c: 96, h: 86, l: 124, up: true },
        { x: 28, o: 96, c: 82, h: 72, l: 102, up: true },
        { x: 42, o: 82, c: 118, h: 76, l: 126, up: false },
        { x: 56, o: 118, c: 104, h: 98, l: 124, up: true },
        { x: 70, o: 104, c: 122, h: 100, l: 132, up: false },
        { x: 84, o: 122, c: 108, h: 100, l: 128, up: true },
        { x: 98, o: 108, c: 118, h: 104, l: 124, up: false },
        { x: 112, o: 118, c: 92, h: 84, l: 122, up: true },
        { x: 126, o: 92, c: 114, h: 86, l: 122, up: false },
        { x: 140, o: 114, c: 98, h: 92, l: 126, up: true },
        { x: 154, o: 98, c: 76, h: 68, l: 104, up: true },
        { x: 168, o: 76, c: 62, h: 56, l: 84, up: true },
        { x: 182, o: 62, c: 72, h: 58, l: 82, up: false },
        { x: 196, o: 72, c: 58, h: 52, l: 80, up: true },
        { x: 210, o: 58, c: 88, h: 54, l: 96, up: false },
      ].map((b) => (
        <g key={b.x}>
          <line
            x1={b.x}
            y1={b.h}
            x2={b.x}
            y2={b.l}
            stroke={b.up ? '#0FAF59' : '#EC4848'}
            strokeWidth="1.5"
          />
          <rect
            x={b.x - 4}
            y={Math.min(b.o, b.c)}
            width="8"
            height={Math.max(4, Math.abs(b.o - b.c))}
            rx="1"
            fill={b.up ? '#0FAF59' : '#EC4848'}
          />
        </g>
      ))}

      {/* Dashed Green Up Prediction Arrow */}
      <line
        x1="216"
        y1="86"
        x2="294"
        y2="34"
        stroke="#0FAF59"
        strokeWidth="2.5"
        strokeDasharray="6 5"
        className="qx-tut-dash"
      />
      <polygon points="300,30 286,32 293,42" fill="#0FAF59" />
      <g transform="translate(310 18)">
        <rect width="24" height="24" rx="5" fill="#0FAF59" />
        <path d="M12 17V7M12 7L8 11M12 7L16 11" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Dashed Red Down Prediction Arrow */}
      <line
        x1="216"
        y1="90"
        x2="294"
        y2="130"
        stroke="#EC4848"
        strokeWidth="2.5"
        strokeDasharray="6 5"
        className="qx-tut-dash"
      />
      <polygon points="301,134 294,122 287,132" fill="#EC4848" />
      <g transform="translate(310 120)">
        <rect width="24" height="24" rx="5" fill="#EC4848" />
        <path d="M12 7V17M12 17L8 13M12 17L16 13" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Center Question Mark */}
      <text
        x="270"
        y="92"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="28"
        fontWeight="800"
        fontFamily="Roboto, Arial, sans-serif"
      >
        ?
      </text>
    </svg>
  </div>
);

/* Trade Successful chart preview card matching Analysis_output_10_61a1342e.png */
const TradeSuccessPreview: React.FC<{
  pair: AssetPair;
  payoutAmount: number;
  currencySymbol: string;
}> = ({ pair, payoutAmount, currencySymbol }) => (
  <div className="rounded-[10px] bg-[#131724] border border-[#2C3348] p-3 mb-4 relative overflow-hidden">
    <div className="flex items-center justify-between gap-2 mb-1 relative z-10">
      <div className="flex items-center gap-2 min-w-0">
        <img src={pair.icon} alt={pair.symbol} className="w-[22px] h-[15px] object-contain shrink-0" />
        <span className="text-[12.5px] font-bold text-white truncate">{pair.symbol}</span>
      </div>
      <span className="px-2 py-0.5 rounded-[4px] bg-[#0FAF59]/20 border border-[#0FAF59]/40 text-[9.5px] font-bold tracking-[0.04em] text-[#1FD173] shrink-0">
        DEMO SIMULATION
      </span>
    </div>

    <div className="relative h-[132px] w-full flex items-center justify-center">
      <svg viewBox="0 0 360 120" className="absolute inset-0 w-full h-full opacity-75" fill="none" aria-hidden="true">
        {[24, 52, 80, 106].map((y) => (
          <line key={y} x1="0" y1={y} x2="360" y2={y} stroke="#1F2638" strokeWidth="1" />
        ))}
        {[60, 120, 180, 240, 300].map((x) => (
          <line key={x} x1={x} y1="0" x2={x} y2="120" stroke="#1F2638" strokeWidth="1" />
        ))}
        {[
          { x: 18, o: 96, c: 84, h: 78, l: 102, up: true },
          { x: 34, o: 84, c: 90, h: 78, l: 96, up: false },
          { x: 50, o: 90, c: 76, h: 70, l: 94, up: true },
          { x: 66, o: 76, c: 68, h: 60, l: 82, up: true },
          { x: 82, o: 68, c: 78, h: 63, l: 84, up: false },
          { x: 98, o: 78, c: 86, h: 72, l: 92, up: false },
          { x: 114, o: 86, c: 70, h: 64, l: 92, up: true },
          { x: 130, o: 70, c: 78, h: 66, l: 84, up: false },
          { x: 146, o: 78, c: 88, h: 74, l: 95, up: false },
          { x: 162, o: 88, c: 76, h: 70, l: 94, up: true },
          { x: 178, o: 76, c: 84, h: 72, l: 90, up: false },
          { x: 194, o: 84, c: 62, h: 55, l: 88, up: true },
          { x: 210, o: 62, c: 54, h: 48, l: 68, up: true },
          { x: 226, o: 54, c: 64, h: 48, l: 72, up: false },
          { x: 242, o: 64, c: 42, h: 35, l: 68, up: true },
          { x: 258, o: 42, c: 30, h: 24, l: 48, up: true },
        ].map((b) => (
          <g key={b.x}>
            <line
              x1={b.x}
              y1={b.h}
              x2={b.x}
              y2={b.l}
              stroke={b.x > 210 ? '#0FAF59' : '#64708F'}
              strokeWidth="1.5"
            />
            <rect
              x={b.x - 4}
              y={Math.min(b.o, b.c)}
              width="8"
              height={Math.max(4, Math.abs(b.o - b.c))}
              rx="1"
              fill={b.x > 210 ? '#0FAF59' : '#6E7A99'}
            />
          </g>
        ))}
      </svg>

      {/* Green Result Card */}
      <div className="relative z-10 min-w-[164px] px-4 py-3 rounded-[8px] bg-[#0FAF59] shadow-[0_12px_28px_rgba(15,175,89,0.45)] flex items-center gap-3">
        <div>
          <div className="text-[9.5px] font-extrabold tracking-[0.04em] text-white/90 uppercase">
            YOUR RESULT (P/L)
          </div>
          <div className="text-[19px] font-extrabold text-white tabular-nums leading-tight mt-0.5">
            +{formatMoneyTrailing(payoutAmount, currencySymbol)}
          </div>
        </div>
        <span className="w-[26px] h-[26px] rounded-full bg-white/25 flex items-center justify-center shrink-0">
          <Check className="w-4 h-4 text-white stroke-[3]" />
        </span>
      </div>
    </div>
  </div>
);

export const TradingOnboardingTutorial: React.FC<TradingOnboardingTutorialProps> = ({
  step,
  platformName = 'QUOTEX.AI',
  demoBalance,
  liveBalance,
  currencySymbol,
  activePair,
  simulatedTrade,
  onStartTutorial,
  onLaterOrClose,
  onExploreNext,
  onOpenAssetSelector,
  onStartFirstTradeGuidance,
  onTooltipStepChange,
  onFinishEarly,
  onSimulationSuccessNext,
  onReadyStartTrading,
  onSelectRealAccount,
  onSelectDemoAccount,
}) => {
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);
  const [simNowMs, setSimNowMs] = useState<number>(() => Date.now());
  const transitionGuardRef = useRef<number>(0);

  const safeAction = useCallback((fn: () => void) => {
    const now = Date.now();
    if (now - transitionGuardRef.current < 180) return;
    transitionGuardRef.current = now;
    fn();
  }, []);

  // Track ESC key to dismiss tutorial cleanly
  useEffect(() => {
    if (step === 'idle' || step === 'select_asset' || step === 'simulating') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onLaterOrClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step, onLaterOrClose]);

  // Spotlight measurement for guided tooltips
  useEffect(() => {
    if (step !== 'tooltip_settings' && step !== 'tooltip_direction') {
      setSpotlightRect(null);
      return;
    }

    const attrName = step === 'tooltip_settings' ? 'trade-settings' : 'buy-sell-controls';
    let ro: ResizeObserver | null = null;
    let rafId: number | null = null;

    const measure = () => {
      const el = findVisibleTarget(attrName);
      if (!el) {
        setSpotlightRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setSpotlightRect({
        top: Math.max(0, r.top - 6),
        left: Math.max(0, r.left - 6),
        width: r.width + 12,
        height: r.height + 12,
      });
    };

    const scheduleMeasure = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(measure);
    };

    measure();
    const initialEl = findVisibleTarget(attrName);
    if (initialEl && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(scheduleMeasure);
      ro.observe(initialEl);
      ro.observe(document.body);
    }

    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, true);
    const poll = window.setInterval(measure, 300);

    return () => {
      if (ro) ro.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
      window.clearInterval(poll);
    };
  }, [step]);

  // Fast-forwarded countdown ticker for safe simulated trade
  useEffect(() => {
    if (step !== 'simulating' || !simulatedTrade) return;
    setSimNowMs(Date.now());
    const id = window.setInterval(() => {
      setSimNowMs(Date.now());
    }, 80);
    return () => window.clearInterval(id);
  }, [step, simulatedTrade]);

  if (step === 'idle' || step === 'select_asset') {
    return null;
  }

  /* ── PART 7: Safe Demo Trade Simulation HUD ── */
  if (step === 'simulating' && simulatedTrade) {
    const totalMs = Math.max(1, simulatedTrade.endsAtMs - simulatedTrade.startedAtMs);
    const elapsedMs = Math.max(0, Math.min(totalMs, simNowMs - simulatedTrade.startedAtMs));
    const progress = elapsedMs / totalMs;
    const simulatedRemainingSec = Math.max(0, Math.ceil((1 - progress) * simulatedTrade.durationSec));
    const countdownLabel = `00:0${simulatedRemainingSec}`;
    const isBuy = simulatedTrade.direction === 'buy';

    return (
      <div className="fixed inset-0 z-[75] pointer-events-none font-['Roboto',Arial,Helvetica,sans-serif]">
        {/* Top Floating Tutorial Mode Pill */}
        <div className="flex justify-center pt-3 px-4">
          <div className="qx-tut-toast px-4 py-1.5 rounded-full bg-[#1E2332]/95 border border-[#0095FF]/55 shadow-[0_8px_24px_rgba(0,0,0,0.45)] flex items-center gap-2 text-[12px] font-semibold text-white">
            <span className="w-2 h-2 rounded-full bg-[#0FAF59] animate-pulse" />
            <span>Tutorial mode: trades are fast-forwarded for demo.</span>
          </div>
        </div>

        {/* Center-ish Simulated Trade Entry Indicator Overlay */}
        <div className="hidden sm:flex items-center justify-center absolute inset-x-0 top-1/2 -translate-y-1/2 pointer-events-none">
          <div className="w-[min(520px,62vw)] relative flex items-center">
            <span
              className={`px-2 py-0.5 rounded-[4px] text-[10.5px] font-bold text-white tabular-nums shadow ${
                isBuy ? 'bg-[#0FAF59]' : 'bg-[#DB4635]'
              }`}
            >
              {isBuy ? 'BUY' : 'SELL'} {formatPrice(simulatedTrade.entryPrice, simulatedTrade.pair.decimals)}
            </span>
            <span
              className={`flex-1 h-[2px] border-t-2 border-dashed ${
                isBuy ? 'border-[#0FAF59]' : 'border-[#DB4635]'
              }`}
            />
            <span className="px-2.5 py-1 rounded-[5px] bg-[#23293A] border border-[#0FAF59] text-[11px] font-bold text-[#1FD173] tabular-nums shadow-lg flex items-center gap-1.5">
              <span>{countdownLabel}</span>
              <span className="text-white">+{formatMoneyTrailing(simulatedTrade.payoutAmount, currencySymbol)}</span>
            </span>
          </div>
        </div>

        {/* Bottom-Left Trade Opened Toast (matches reference video toast) */}
        <div className="absolute bottom-24 md:bottom-5 left-3 sm:left-5 max-w-[calc(100vw-24px)] sm:w-[320px]">
          <div className="qx-tut-toast rounded-[8px] bg-[#232838]/98 border border-[#0FAF59]/60 border-l-4 border-l-[#0FAF59] px-3.5 py-3 shadow-[0_14px_34px_rgba(0,0,0,0.55)]">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="text-[12px] font-bold text-[#1FD173]">
                Trade opened with price: {formatPrice(simulatedTrade.entryPrice, simulatedTrade.pair.decimals)}
              </div>
              <span className="text-[11px] font-bold text-white tabular-nums">{countdownLabel}</span>
            </div>
            <div className="text-[11.5px] text-[#C6CDE0] flex items-center justify-between gap-2">
              <span className="font-semibold text-white truncate">{simulatedTrade.pair.symbol}</span>
              <span className="tabular-nums text-[#1FD173] font-bold">
                Est. +{formatMoneyTrailing(simulatedTrade.payoutAmount, currencySymbol)}
              </span>
            </div>
            <div className="mt-2 h-[3px] w-full rounded-full bg-[#353C54] overflow-hidden">
              <div
                className="h-full bg-[#0FAF59] transition-all duration-100 ease-linear"
                style={{ width: `${Math.min(100, Math.round(progress * 100))}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ── PART 6: Interactive Spotlight Tooltip System ── */
  if (step === 'tooltip_settings' || step === 'tooltip_direction') {
    const isStep1 = step === 'tooltip_settings';
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    const isMobile = vw < 768;
    const cardW = Math.min(312, vw - 24);
    const estCardH = isStep1 ? 236 : 254;

    let cardTop = Math.max(16, vh / 2 - estCardH / 2);
    let cardLeft = Math.max(12, vw / 2 - cardW / 2);
    let arrowSide: 'right' | 'bottom' | 'none' = 'none';

    if (spotlightRect) {
      if (isMobile) {
        arrowSide = 'bottom';
        cardTop = Math.max(12, spotlightRect.top - estCardH - 14);
        cardLeft = Math.max(
          12,
          Math.min(vw - cardW - 12, spotlightRect.left + spotlightRect.width / 2 - cardW / 2)
        );
      } else {
        arrowSide = 'right';
        cardLeft = Math.max(12, spotlightRect.left - cardW - 16);
        cardTop = Math.max(
          16,
          Math.min(vh - estCardH - 16, spotlightRect.top + spotlightRect.height / 2 - estCardH / 2)
        );
      }
    }

    return (
      <div className="fixed inset-0 z-[72] pointer-events-none font-['Roboto',Arial,Helvetica,sans-serif]">
        {/* Subtle dim helper label on the chart side */}
        <div className="hidden sm:flex items-center justify-center fixed top-5 left-1/2 -translate-x-1/2 pointer-events-none z-[73]">
          <div className="px-3.5 py-1.5 rounded-full bg-[#191D2A]/90 border border-[#38405A] text-[12px] font-medium text-[#D6DDF0] shadow-lg">
            Follow the tooltip to complete this step
          </div>
        </div>

        {/* Spotlight cutout overlay */}
        {spotlightRect ? (
          <div
            className="fixed rounded-[8px] border-2 border-[#0095FF] qx-tut-pulse-ring pointer-events-none transition-all duration-200 ease-out"
            style={{
              top: spotlightRect.top,
              left: spotlightRect.left,
              width: spotlightRect.width,
              height: spotlightRect.height,
              boxShadow: '0 0 0 9999px rgba(10, 12, 20, 0.72)',
            }}
          />
        ) : (
          <div className="fixed inset-0 bg-[#0A0C14]/70 pointer-events-none" />
        )}

        {/* Guided Tooltip Card */}
        <div
          key={step}
          style={{ top: cardTop, left: cardLeft, width: cardW }}
          className="fixed pointer-events-auto z-[74] qx-tut-tooltip rounded-[10px] bg-[#2B3040] border border-[#3E4660] shadow-[0_20px_50px_rgba(0,0,0,0.65)] p-4 text-white"
        >
          {/* Directional Pointer Arrow */}
          {arrowSide === 'right' && (
            <span
              aria-hidden="true"
              className="absolute -right-[7px] top-1/2 -translate-y-1/2 w-[12px] h-[12px] bg-[#2B3040] border-r border-t border-[#3E4660] rotate-45 pointer-events-none"
            />
          )}
          {arrowSide === 'bottom' && (
            <span
              aria-hidden="true"
              className="absolute -bottom-[7px] left-1/2 -translate-x-1/2 w-[12px] h-[12px] bg-[#2B3040] border-r border-b border-[#3E4660] rotate-45 pointer-events-none"
            />
          )}

          {/* Header row */}
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <div>
              <div className="text-[10px] font-extrabold tracking-[0.06em] text-[#0095FF] uppercase mb-0.5">
                {isStep1 ? 'STEP 1 OF 2' : 'STEP 2 OF 2'}
              </div>
              <h3 className="text-[15.5px] font-bold text-white leading-snug">
                {isStep1 ? 'Set Time & Investment' : 'Choose Trade Direction'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => safeAction(onFinishEarly)}
              aria-label="Close tutorial"
              className="text-[#8E96B0] hover:text-white cursor-pointer p-0.5 -mr-1 -mt-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Copy */}
          {isStep1 ? (
            <p className="text-[12.5px] text-[#C8CFE2] leading-relaxed mb-3">
              Adjust your trade duration and demo investment amount here. Click{' '}
              <span className="font-semibold text-white">Next</span> when you&apos;re ready to
              place your prediction.
            </p>
          ) : (
            <>
              <p className="text-[12.5px] text-[#C8CFE2] leading-relaxed mb-2">
                Press the <span className="font-bold text-[#1FD173]">green Buy</span> button if
                you think the price will rise, or the{' '}
                <span className="font-bold text-[#FF6B63]">red Sell</span> button if you think it
                will fall.
              </p>
              <div className="px-2.5 py-2 rounded-[6px] bg-[#1E2333] border border-[#343C54] text-[11.5px] text-[#E6EBF7] mb-2">
                Select <span className="font-bold text-[#1FD173]">Buy</span> or{' '}
                <span className="font-bold text-[#FF6B63]">Sell</span> to continue.
              </div>
              <div className="text-[11px] italic text-[#8E96B0] mb-3">
                This is a demo — no risk involved.
              </div>
            </>
          )}

          {/* Step Dots + Controls */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#394158]">
            <div className="flex items-center gap-1.5">
              <span
                className={`h-1.5 rounded-full transition-all ${
                  isStep1 ? 'w-5 bg-[#0095FF]' : 'w-1.5 bg-[#4B5470]'
                }`}
              />
              <span
                className={`h-1.5 rounded-full transition-all ${
                  !isStep1 ? 'w-5 bg-[#0095FF]' : 'w-1.5 bg-[#4B5470]'
                }`}
              />
            </div>

            <div className="flex items-center gap-1.5">
              {!isStep1 && (
                <button
                  type="button"
                  onClick={() => safeAction(() => onTooltipStepChange('tooltip_settings'))}
                  className="h-[30px] px-2.5 rounded-[5px] bg-[#363E55] hover:bg-[#434D69] text-[11.5px] font-semibold text-white flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>Prev</span>
                </button>
              )}
              {isStep1 ? (
                <button
                  type="button"
                  onClick={() => safeAction(() => onTooltipStepChange('tooltip_direction'))}
                  className="h-[30px] px-3 rounded-[5px] bg-[#026FD3] hover:bg-[#1380E6] text-[11.5px] font-bold text-white flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>Next</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => safeAction(onFinishEarly)}
                  className="text-[11px] font-semibold text-[#8E96B0] hover:text-white cursor-pointer px-1.5"
                >
                  Finish Tutorial
                </button>
              )}
            </div>
          </div>

          {isStep1 && (
            <div className="mt-2 text-center">
              <button
                type="button"
                onClick={() => safeAction(onFinishEarly)}
                className="text-[11px] font-medium text-[#8E96B0] hover:text-white cursor-pointer"
              >
                Finish Tutorial
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ── Centered Modals (Parts 1, 2, 3, 5, 8, 9, 10) ── */
  const backdropClass =
    step === 'how_to_start'
      ? 'bg-[#0F121D]/45 backdrop-blur-[1.5px]'
      : 'bg-[#0D101A]/68 backdrop-blur-[3px]';

  const modalMaxW =
    step === 'account_select'
      ? 'max-w-[540px]'
      : step === 'explore' || step === 'first_prediction' || step === 'trade_success'
      ? 'max-w-[490px]'
      : 'max-w-[436px]';

  return (
    <div
      className={`fixed inset-0 z-[72] flex items-center justify-center p-3 sm:p-4 overflow-y-auto dark-scroll qx-tut-backdrop font-['Roboto',Arial,Helvetica,sans-serif] ${backdropClass}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && step !== 'account_select') {
          safeAction(onLaterOrClose);
        }
      }}
    >
      <div
        key={step}
        className={`relative w-full my-auto ${modalMaxW} qx-tut-modal rounded-[12px] ${
          step === 'how_to_start'
            ? 'bg-[#2B3040]/92 border border-[#3E4660]/90'
            : 'bg-[#2B3040] border border-[#384058]'
        } shadow-[0_26px_70px_rgba(0,0,0,0.65)] px-5 py-6 sm:px-7 sm:py-7 text-white`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top-Right Close Button */}
        <button
          type="button"
          onClick={() => safeAction(onLaterOrClose)}
          aria-label="Close welcome tutorial"
          className="absolute top-3.5 right-3.5 w-7 h-7 rounded-[6px] flex items-center justify-center text-[#9BA3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-[18px] h-[18px] stroke-[2.2]" />
        </button>

        {/* PART 1 — Welcome */}
        {step === 'welcome' && (
          <div className="text-center">
            <WelcomeIllustration variant="welcome" />
            <h2 className="text-[22px] sm:text-[24px] font-extrabold text-white tracking-[-0.015em] leading-tight mb-2.5">
              Welcome to {platformName}
            </h2>
            <p className="text-[13.5px] text-[#C8CFE2] leading-relaxed max-w-[360px] mx-auto mb-4">
              You&apos;re now on a demo account{' '}
              <span className="font-bold text-white">
                with {formatDemoWhole(demoBalance, currencySymbol)} in virtual funds
              </span>
              . Practice trading risk-free and get comfortable before using real money.
            </p>

            <div className="rounded-[6px] bg-[#242B3E] border border-[#343E59] px-3.5 py-2.5 mb-4 flex items-center justify-center gap-2 text-[12px] text-[#D7DDF0]">
              <span className="w-[16px] h-[16px] rounded-full bg-[#0095FF] flex items-center justify-center shrink-0">
                <Info className="w-[11px] h-[11px] text-white stroke-[2.6]" />
              </span>
              <span>80% of users start with the tutorial to trade smarter.</span>
            </div>

            <button
              type="button"
              onClick={() => safeAction(onStartTutorial)}
              className="w-full h-[44px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.985] transition-all text-[14px] font-bold text-white cursor-pointer shadow-[0_6px_18px_rgba(15,175,89,0.3)]"
            >
              Start Tutorial · 2 min
            </button>

            <button
              type="button"
              onClick={() => safeAction(onLaterOrClose)}
              className="mt-3.5 inline-block text-[13px] font-semibold text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer transition-colors"
            >
              Later
            </button>
          </div>
        )}

        {/* PART 2 — Explore the Terminal */}
        {step === 'explore' && (
          <div className="text-center">
            <h2 className="text-[20px] sm:text-[22px] font-extrabold text-white tracking-[-0.015em] leading-tight mb-1.5 pr-6 pl-6">
              Explore the Terminal
            </h2>
            <p className="text-[12.5px] sm:text-[13px] text-[#C8CFE2] leading-relaxed mb-3.5">
              Everything you need for fast, clear trading is right in front of you.
            </p>

            <ExploreTerminalIllustration />

            <div className="rounded-[6px] bg-[#242B3E] border border-[#343E59] px-3.5 py-2 mb-4 flex items-center justify-center gap-2 text-[11.5px] sm:text-[12px] text-[#D7DDF0]">
              <span className="w-[16px] h-[16px] rounded-full bg-[#0095FF] flex items-center justify-center shrink-0">
                <Info className="w-[11px] h-[11px] text-white stroke-[2.6]" />
              </span>
              <span>Next, we&apos;ll show you how to start trading — from asset to deal.</span>
            </div>

            <button
              type="button"
              onClick={() => safeAction(onExploreNext)}
              className="w-full h-[42px] rounded-[6px] bg-[#026FD3] hover:bg-[#1380E6] active:scale-[0.985] transition-all text-[13.5px] font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_6px_18px_rgba(2,111,211,0.3)]"
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4 stroke-[2.4]" />
            </button>
          </div>
        )}

        {/* PART 3 — How to Start Trading? */}
        {step === 'how_to_start' && (
          <div className="text-center">
            <h2 className="text-[21px] sm:text-[22px] font-extrabold text-white tracking-[-0.015em] leading-tight mb-2.5 pr-4 pl-4">
              How to Start Trading?
            </h2>
            <p className="text-[13px] sm:text-[13.5px] text-[#C8CFE2] leading-relaxed max-w-[360px] mx-auto mb-4">
              Choose your first trading asset from the list. Each asset has its own profit
              percentage and volatility, and you can switch anytime.
            </p>

            <div className="rounded-[6px] bg-[#202638] border border-[#343E59] px-3.5 py-2.5 mb-4 flex items-center justify-center gap-2 text-[12px] text-[#DCE3F5]">
              <Lightbulb className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
              <span>Let&apos;s pick your first asset together</span>
            </div>

            <button
              type="button"
              onClick={() => safeAction(onOpenAssetSelector)}
              className="w-full h-[42px] rounded-[6px] bg-[#026FD3] hover:bg-[#1380E6] active:scale-[0.985] transition-all text-[13.5px] font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_6px_18px_rgba(2,111,211,0.35)]"
            >
              <span>Select Asset</span>
              <ArrowRight className="w-4 h-4 stroke-[2.4]" />
            </button>
          </div>
        )}

        {/* PART 5 — Make Your First Prediction */}
        {step === 'first_prediction' && (
          <div className="text-center">
            <h2 className="text-[21px] sm:text-[22px] font-extrabold text-white tracking-[-0.015em] leading-tight mb-2 pr-5 pl-5">
              Make Your First Prediction
            </h2>
            <p className="text-[13px] sm:text-[13.5px] text-[#C8CFE2] leading-relaxed max-w-[390px] mx-auto mb-4">
              Your goal is to predict the direction of the price. Click{' '}
              <span className="font-bold text-white">BUY</span> if you think it will rise, or{' '}
              <span className="font-bold text-white">SELL</span> if you think it will fall.
            </p>

            <PredictionChartIllustration />

            <div className="rounded-[6px] bg-[#242B3E] border border-[#343E59] px-3.5 py-2 mb-4 flex items-center justify-center gap-2 text-[12px] text-[#D7DDF0]">
              <Lightbulb className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
              <span>Make your first prediction in the trade panel.</span>
            </div>

            <button
              type="button"
              onClick={() => safeAction(onStartFirstTradeGuidance)}
              className="w-full h-[42px] rounded-[6px] bg-[#026FD3] hover:bg-[#1380E6] active:scale-[0.985] transition-all text-[13.5px] font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_6px_18px_rgba(2,111,211,0.35)]"
            >
              <span>Open Your First Trade</span>
              <ArrowRight className="w-4 h-4 stroke-[2.4]" />
            </button>
          </div>
        )}

        {/* PART 8 — Trade Successful! */}
        {step === 'trade_success' && (
          <div className="text-center">
            <h2 className="text-[22px] font-extrabold text-white tracking-[-0.015em] leading-tight mb-2">
              Trade Successful!
            </h2>
            <p className="text-[13px] sm:text-[13.5px] text-[#C8CFE2] leading-relaxed mb-3.5">
              Well done — your prediction was correct. On the chart, this is shown in{' '}
              <span className="inline-flex items-center gap-1 font-bold text-white">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0FAF59] inline-block" />
                Green
              </span>
              .
            </p>

            <div className="rounded-[6px] bg-[#242B3E] border border-[#343E59] px-3.5 py-2 mb-3.5 flex items-center gap-2 text-left text-[11.5px] sm:text-[12px] text-[#D7DDF0]">
              <span className="w-[16px] h-[16px] rounded-full bg-[#0095FF] flex items-center justify-center shrink-0">
                <Info className="w-[11px] h-[11px] text-white stroke-[2.6]" />
              </span>
              <span>
                On your demo account you can place unlimited trades without risk to practice and
                gain confidence.
              </span>
            </div>

            <TradeSuccessPreview
              pair={simulatedTrade?.pair ?? activePair}
              payoutAmount={
                simulatedTrade?.payoutAmount ?? Number((1 * (1 + activePair.payout / 100)).toFixed(2))
              }
              currencySymbol={currencySymbol}
            />

            <button
              type="button"
              onClick={() => safeAction(onSimulationSuccessNext)}
              className="w-full h-[42px] rounded-[6px] bg-[#026FD3] hover:bg-[#1380E6] active:scale-[0.985] transition-all text-[13.5px] font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_6px_18px_rgba(2,111,211,0.35)]"
            >
              <span>What&apos;s Next? — Explore More Tools</span>
              <ArrowRight className="w-4 h-4 stroke-[2.4]" />
            </button>
          </div>
        )}

        {/* PART 9 — Ready to Explore */}
        {step === 'ready' && (
          <div className="text-center">
            <WelcomeIllustration variant="ready" />
            <h2 className="text-[21px] sm:text-[22px] font-extrabold text-white tracking-[-0.015em] leading-tight mb-2.5">
              You&apos;re ready to explore the platform
            </h2>
            <p className="text-[13px] sm:text-[13.5px] text-[#C8CFE2] leading-relaxed max-w-[350px] mx-auto mb-4">
              Keep practicing on demo or switch to real trading anytime from the account menu in
              the top bar.
            </p>

            <div className="rounded-[6px] bg-[#242B3E] border border-[#343E59] px-3.5 py-2.5 mb-4 flex items-center justify-center gap-2 text-[12px] text-[#D7DDF0]">
              <span className="w-[16px] h-[16px] rounded-full bg-[#0095FF] flex items-center justify-center shrink-0">
                <Info className="w-[11px] h-[11px] text-white stroke-[2.6]" />
              </span>
              <span>Need help? Go to Support in the sidebar.</span>
            </div>

            <button
              type="button"
              onClick={() => safeAction(onReadyStartTrading)}
              className="w-full h-[44px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.985] transition-all text-[14px] font-bold text-white cursor-pointer shadow-[0_6px_18px_rgba(15,175,89,0.3)]"
            >
              Start Trading
            </button>
          </div>
        )}

        {/* PART 10 — Account Selection Modal */}
        {step === 'account_select' && (
          <div>
            <h2 className="text-[16px] sm:text-[17px] font-extrabold text-white text-center mb-4 pr-6 pl-6">
              What account do you want to continue trading on?
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              {/* Real Account Card */}
              <div className="rounded-[8px] border border-[#0FAF59] bg-[#20322E]/75 p-4 flex flex-col">
                <div className="text-center mb-3">
                  <span className="inline-block px-2.5 py-0.5 rounded-[4px] bg-[#0FAF59]/20 text-[11px] font-bold text-[#1FD173] mb-2">
                    Real account
                  </span>
                  <div className="text-[24px] font-extrabold text-[#1FD173] tabular-nums leading-tight">
                    {liveBalance > 0
                      ? formatMoney(liveBalance, currencySymbol)
                      : formatMoney(10, currencySymbol)}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => safeAction(onSelectRealAccount)}
                  className="w-full h-[38px] rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.985] transition-all text-[12.5px] font-bold text-white cursor-pointer mb-2.5"
                >
                  {liveBalance > 0
                    ? 'Trade on Real account'
                    : `Top up with ${formatMoney(10, currencySymbol)}`}
                </button>

                <p className="text-[10.5px] text-[#9AA9A6] text-center leading-snug mb-3.5">
                  {liveBalance > 0
                    ? 'Continue trading live with your available real balance.'
                    : 'Top up your account with the minimum amount and start earning'}
                </p>

                <ul className="flex flex-col gap-2 text-[11.5px] text-[#E6ECEB] mt-auto">
                  {['Earn unlimited money', 'Use strategies', 'All platform features are available'].map(
                    (item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="w-[15px] h-[15px] rounded-full bg-[#0FAF59] flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                        </span>
                        <span className="leading-snug">{item}</span>
                      </li>
                    )
                  )}
                </ul>
              </div>

              {/* Demo Account Card */}
              <div className="rounded-[8px] border border-[#3E455C] bg-[#333849] p-4 flex flex-col">
                <div className="text-center mb-3">
                  <span className="inline-block px-2.5 py-0.5 rounded-[4px] bg-[#434A61] text-[11px] font-bold text-[#DCE2F0] mb-2">
                    Demo account
                  </span>
                  <div className="text-[22px] font-extrabold text-white leading-tight py-0.5">
                    Without risk
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => safeAction(onSelectDemoAccount)}
                  className="w-full h-[38px] rounded-[5px] bg-[#555D77] hover:bg-[#646D8A] active:scale-[0.985] transition-all text-[12.5px] font-bold text-white cursor-pointer mb-2.5"
                >
                  Trading on a demo
                </button>

                <p className="text-[10.5px] text-[#B8C0D6] text-center leading-snug mb-3.5 tabular-nums">
                  On your demo account
                  <br />
                  <span className="font-bold text-white">
                    {formatMoney(demoBalance, currencySymbol)}
                  </span>
                </p>

                <ul className="flex flex-col gap-2 text-[11.5px] text-[#DCE2F0] mt-auto">
                  {[
                    'Available not all instruments',
                    'Learn to trade without risk',
                    'Update your account without limit',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-[#D8DFEE] stroke-[2.6] shrink-0 mt-0.5" />
                      <span className="leading-snug">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <p className="text-[10px] text-[#9AA2B8] leading-relaxed text-left">
              Risk Warning: Trading in the financial markets carries risks and may not be suitable
              for all investors due to the high risk of losing the investment. You should only
              invest the amount you can afford to lose.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
