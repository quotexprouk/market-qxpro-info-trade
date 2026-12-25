import React, { useState, useRef, useEffect } from 'react';
import { X, Clock, Minus, Plus, ArrowUp, ArrowDown, ChevronDown } from 'lucide-react';
import { AssetPair } from '../types/trading';
import { useSettings, formatTzHm } from '../context/SettingsContext';

const PERIOD_OPTIONS: Array<{ label: string; sec: number }> = [
  { label: 'M1', sec: 60 },
  { label: 'M2', sec: 120 },
  { label: 'M3', sec: 180 },
  { label: 'M4', sec: 240 },
  { label: 'M5', sec: 300 },
  { label: 'M10', sec: 600 },
  { label: 'M15', sec: 900 },
  { label: 'M30', sec: 1800 },
  { label: 'M45', sec: 2700 },
  { label: 'H1', sec: 3600 },
  { label: 'H2', sec: 7200 },
  { label: 'H3', sec: 10800 },
  { label: 'H4', sec: 14400 },
];

function formatPeriodLabel(sec: number): string {
  const exact = PERIOD_OPTIONS.find((p) => p.sec === sec);
  if (exact) return exact.label;
  if (sec >= 3600) {
    const hrs = Math.round(sec / 3600);
    return `H${hrs}`;
  }
  const mins = Math.max(1, Math.round(sec / 60));
  return `M${mins}`;
}

export interface PendingOrderSubmitParams {
  direction: 'buy' | 'sell';
  mode: 'quote' | 'time';
  triggerPrice?: number;
  triggerTimeMs?: number;
  durationSec: number;
}

interface PendingOrderModalProps {
  activePair: AssetPair;
  currentPrice: number;
  utcNowMs: number;
  tradeDurationSec: number;
  investment: number;
  investPercent: number;
  investPercentMode: boolean;
  accountBalance: number;
  currencySymbol: string;
  dailyLimitBlocked?: boolean;
  onChangeInvestment: (newVal: number) => void;
  onChangeInvestPercent: (newPct: number) => void;
  onToggleInvestPercentMode: () => void;
  onSetDurationSec: (sec: number) => void;
  onPlacePendingOrder: (params: PendingOrderSubmitParams) => void;
  onClose: () => void;
}

export const PendingOrderModal: React.FC<PendingOrderModalProps> = ({
  activePair,
  currentPrice,
  utcNowMs,
  tradeDurationSec,
  investment,
  investPercent,
  investPercentMode,
  accountBalance,
  currencySymbol,
  dailyLimitBlocked,
  onChangeInvestment,
  onChangeInvestPercent,
  onToggleInvestPercentMode,
  onSetDurationSec,
  onPlacePendingOrder,
  onClose,
}) => {
  const { settings } = useSettings();
  const [mode, setMode] = useState<'quote' | 'time'>('quote');
  const [quoteDraft, setQuoteDraft] = useState(() =>
    currentPrice.toFixed(activePair.decimals)
  );
  const [timeDraft, setTimeDraft] = useState(() =>
    formatTzHm(utcNowMs + 5 * 60_000, settings.timezoneOffsetMin)
  );
  const [periodSec, setPeriodSec] = useState<number>(() =>
    Math.max(60, tradeDurationSec)
  );
  const [periodOpen, setPeriodOpen] = useState(false);
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);
  const [investEditing, setInvestEditing] = useState(false);

  const investmentDisplay =
    Math.abs(investment - Math.round(investment)) < 0.005
      ? String(Math.round(investment))
      : investment.toFixed(2);
  const [investDraft, setInvestDraft] = useState(
    investPercentMode ? String(investPercent) : investmentDisplay
  );
  const periodRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuoteDraft(currentPrice.toFixed(activePair.decimals));
  }, [activePair.id, activePair.decimals]);

  useEffect(() => {
    if (!investEditing) {
      setInvestDraft(investPercentMode ? String(investPercent) : investmentDisplay);
    }
  }, [investmentDisplay, investPercent, investPercentMode, investEditing]);

  useEffect(() => {
    if (!periodOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (periodRef.current && !periodRef.current.contains(e.target as Node)) {
        setPeriodOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [periodOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const commitInvestDraft = (valStr: string) => {
    const n = parseFloat(valStr);
    if (Number.isNaN(n) || n <= 0) {
      setInvestDraft(investPercentMode ? String(investPercent) : investmentDisplay);
      return;
    }
    if (investPercentMode) {
      const clampedPct = Math.max(1, Math.min(100, Math.round(n)));
      onChangeInvestPercent(clampedPct);
      setInvestDraft(String(clampedPct));
    } else {
      const clampedAmt = Math.max(1, Number(n.toFixed(2)));
      onChangeInvestment(clampedAmt);
      setInvestDraft(
        Math.abs(clampedAmt - Math.round(clampedAmt)) < 0.005
          ? String(Math.round(clampedAmt))
          : clampedAmt.toFixed(2)
      );
    }
  };

  const handleInvestStep = (dir: -1 | 1) => {
    if (investPercentMode) {
      const nextPct = Math.max(1, Math.min(100, investPercent + dir));
      onChangeInvestPercent(nextPct);
    } else {
      const nextAmt =
        dir > 0
          ? investment < 3000
            ? Math.min(3000, Number((investment + 1).toFixed(2)))
            : investment
          : Math.max(1, Number((investment - 1).toFixed(2)));
      onChangeInvestment(nextAmt);
    }
  };

  const handleSubmit = (direction: 'buy' | 'sell') => {
    if (dailyLimitBlocked) return;
    if (mode === 'quote') {
      const parsed = parseFloat(quoteDraft);
      const triggerPrice = Number.isFinite(parsed) && parsed > 0 ? parsed : currentPrice;
      onPlacePendingOrder({
        direction,
        mode: 'quote',
        triggerPrice: Number(triggerPrice.toFixed(activePair.decimals)),
        durationSec: periodSec,
      });
      return;
    }

    let triggerTimeMs = utcNowMs + 5 * 60_000;
    const match = timeDraft.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (match) {
      const hh = Math.min(23, Math.max(0, parseInt(match[1], 10)));
      const mm = Math.min(59, Math.max(0, parseInt(match[2], 10)));
      const tzMin = settings.timezoneOffsetMin;
      const nowShifted = utcNowMs + tzMin * 60_000;
      const nowD = new Date(nowShifted);
      let targetShifted = Date.UTC(
        nowD.getUTCFullYear(),
        nowD.getUTCMonth(),
        nowD.getUTCDate(),
        hh,
        mm,
        0
      );
      if (targetShifted <= nowShifted) targetShifted += 86_400_000;
      triggerTimeMs = targetShifted - tzMin * 60_000;
    }
    onPlacePendingOrder({
      direction,
      mode: 'time',
      triggerTimeMs,
      durationSec: periodSec,
    });
  };

  const currentStakePreview = investPercentMode
    ? Number(((Math.max(0, accountBalance) * investPercent) / 100).toFixed(2))
    : investment;

  return (
    <div
      className="backdrop-fade-120fps fixed inset-0 z-[70] bg-[#0D1018]/70 backdrop-blur-[5px] flex items-center justify-center p-3 overflow-y-auto"
      style={{
        paddingTop: 'max(12px, env(safe-area-inset-top, 12px))',
        paddingBottom: 'max(12px, env(safe-area-inset-bottom, 12px))',
      }}
      onClick={onClose}
    >
      <div
        className="mob-slide-up md:modal-pop-120fps w-full max-w-[360px] max-h-[calc(100dvh-24px)] overflow-y-auto dark-scroll my-auto bg-[#2B3040] rounded-[10px] shadow-[0_24px_64px_rgba(0,0,0,0.65)] border border-[#383F55]/70 px-4 pt-4 pb-5 text-white select-none font-['Roboto',Arial,Helvetica,sans-serif]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-3.5">
          <h2 className="text-[17px] font-bold text-white leading-tight">
            Pending order
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pending order"
            className="mob-press text-[#9BA3BC] hover:text-white transition-colors p-1 -mr-1 cursor-pointer"
          >
            <X className="w-[18px] h-[18px] stroke-[2.1]" />
          </button>
        </div>

        {/* Pair Row */}
        <div className="flex items-center gap-2 mb-3.5">
          <img
            src={activePair.largeIcon ?? activePair.icon}
            alt={activePair.symbol}
            className="w-[24px] h-[18px] object-contain shrink-0"
          />
          <span className="text-[15px] font-bold text-white truncate">
            {activePair.symbol}
          </span>
        </div>

        {/* QUOTE / TIME Segmented Tabs */}
        <div className="grid grid-cols-2 bg-[#373D50] rounded-[6px] mb-5 overflow-hidden">
          <button
            type="button"
            onClick={() => setMode('quote')}
            className={`mob-press h-[30px] text-[12px] font-bold tracking-[0.03em] transition-colors cursor-pointer ${
              mode === 'quote'
                ? 'bg-[#0095FF] text-white'
                : 'text-[#DCE1EE] hover:text-white'
            }`}
          >
            QUOTE
          </button>
          <button
            type="button"
            onClick={() => setMode('time')}
            className={`mob-press h-[30px] text-[12px] font-bold tracking-[0.03em] transition-colors cursor-pointer ${
              mode === 'time'
                ? 'bg-[#0095FF] text-white'
                : 'text-[#DCE1EE] hover:text-white'
            }`}
          >
            TIME
          </button>
        </div>

        {/* Field 1: Quote or Time */}
        {mode === 'quote' ? (
          <div className="mb-4">
            <div className="relative pt-1.5">
              <span className="absolute left-3 top-0 px-1.5 bg-[#2B3040] text-[11px] text-[#8E96B0] leading-none z-10">
                Quote:
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={quoteDraft}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9.]/g, '');
                  const dotIdx = raw.indexOf('.');
                  const cleaned =
                    dotIdx === -1
                      ? raw
                      : `${raw.slice(0, dotIdx + 1)}${raw.slice(dotIdx + 1).replace(/\./g, '')}`;
                  setQuoteDraft(cleaned);
                }}
                aria-label="Target quote price"
                className="w-full h-[46px] rounded-[6px] bg-transparent border border-[#565E78] focus:border-[#0095FF] focus:outline-none px-3.5 text-[16px] font-medium text-white tabular-nums"
              />
            </div>
            <p className="mt-1.5 text-[12px] text-[#9AA2BA] tabular-nums">
              Current quote: {currentPrice.toFixed(activePair.decimals)}
            </p>
          </div>
        ) : (
          <div className="mb-4">
            <div className="relative pt-1.5">
              <span className="absolute left-3 top-0 px-1.5 bg-[#2B3040] text-[11px] text-[#8E96B0] leading-none z-10">
                Time:
              </span>
              <input
                type="text"
                value={timeDraft}
                onChange={(e) => setTimeDraft(e.target.value)}
                placeholder="HH:MM"
                aria-label="Target execution time"
                className="w-full h-[46px] rounded-[6px] bg-transparent border border-[#565E78] focus:border-[#0095FF] focus:outline-none px-3.5 text-[16px] font-medium text-white tabular-nums"
              />
            </div>
            <p className="mt-1.5 text-[12px] text-[#9AA2BA] tabular-nums">
              Current time: {formatTzHm(utcNowMs, settings.timezoneOffsetMin)}
            </p>
          </div>
        )}

        {/* Field 2: Period */}
        <div className="relative pt-1.5 mb-5" ref={periodRef}>
          <span className="absolute left-3 top-0 px-1.5 bg-[#2B3040] text-[11px] text-[#8E96B0] leading-none z-10">
            Period:
          </span>
          <button
            type="button"
            onClick={() => setPeriodOpen((v) => !v)}
            className="mob-press w-full h-[46px] rounded-[6px] bg-transparent border border-[#565E78] hover:border-[#7B85A3] px-3.5 flex items-center justify-between text-[16px] font-medium text-white cursor-pointer transition-colors"
          >
            <span>{formatPeriodLabel(periodSec)}</span>
            <ChevronDown
              className={`w-4 h-4 text-[#8E96B0] transition-transform ${
                periodOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {periodOpen && (
            <div className="modal-pop-120fps absolute left-0 right-0 top-[54px] z-30 bg-[#232838] border border-[#444C66] rounded-[8px] shadow-2xl p-2 grid grid-cols-4 gap-1.5">
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => {
                    setPeriodSec(opt.sec);
                    onSetDurationSec(opt.sec);
                    setPeriodOpen(false);
                  }}
                  className={`h-[32px] rounded-[5px] text-[12px] font-semibold transition-colors cursor-pointer ${
                    periodSec === opt.sec
                      ? 'bg-[#0095FF] text-white'
                      : 'bg-[#2E3449] text-[#DCE1EE] hover:bg-[#3A4159]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Field 3: Investment */}
        <div className="relative pt-1.5 mb-6">
          <span className="absolute left-3 top-0 px-1.5 bg-[#2B3040] text-[11px] text-[#8E96B0] leading-none z-10">
            Investment
          </span>
          <div className="h-[46px] rounded-[6px] border border-[#565E78] focus-within:border-[#0095FF] px-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleInvestStep(-1)}
              aria-label="Decrease investment"
              className="mob-press-strong w-[26px] h-[26px] rounded-full bg-[#434A61] hover:bg-[#525A75] text-[#D8DFEE] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>

            <div className="flex items-center justify-start flex-1 min-w-0 gap-1">
              <input
                type="text"
                inputMode="decimal"
                value={
                  investEditing
                    ? investDraft
                    : investPercentMode
                    ? String(investPercent)
                    : investmentDisplay
                }
                onFocus={(e) => {
                  setInvestEditing(true);
                  setInvestDraft(
                    investPercentMode ? String(investPercent) : investmentDisplay
                  );
                  e.currentTarget.select();
                }}
                onChange={(e) => {
                  if (investPercentMode) {
                    const cleaned = e.target.value.replace(/[^0-9]/g, '');
                    if (!cleaned) {
                      setInvestDraft('');
                      return;
                    }
                    const n = parseInt(cleaned, 10);
                    if (Number.isNaN(n)) return;
                    if (n > 100) {
                      setInvestDraft('100');
                      onChangeInvestPercent(100);
                    } else {
                      setInvestDraft(cleaned);
                      if (n >= 1) onChangeInvestPercent(n);
                    }
                  } else {
                    const raw = e.target.value.replace(/[^0-9.]/g, '');
                    const dotIdx = raw.indexOf('.');
                    const cleaned =
                      dotIdx === -1
                        ? raw
                        : `${raw.slice(0, dotIdx + 1)}${raw.slice(dotIdx + 1).replace(/\./g, '')}`;
                    setInvestDraft(cleaned);
                    const n = parseFloat(cleaned);
                    if (!Number.isNaN(n) && n >= 1) {
                      onChangeInvestment(Number(n.toFixed(2)));
                    }
                  }
                }}
                onBlur={() => {
                  setInvestEditing(false);
                  commitInvestDraft(investDraft);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setInvestEditing(false);
                    commitInvestDraft(investDraft);
                    e.currentTarget.blur();
                  }
                }}
                aria-label="Pending order investment"
                style={{ width: `${Math.max(1, (investEditing ? investDraft : investPercentMode ? String(investPercent) : investmentDisplay).length) * 0.68}em` }}
                className="min-w-[16px] max-w-full bg-transparent text-right text-[16px] font-medium text-white tabular-nums focus:outline-none"
              />
              <span className="text-[16px] font-medium text-white shrink-0">
                {investPercentMode ? '%' : currencySymbol}
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleInvestStep(1)}
              aria-label="Increase investment"
              className="mob-press-strong w-[26px] h-[26px] rounded-full bg-[#434A61] hover:bg-[#525A75] text-[#D8DFEE] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          </div>

          <div className="flex justify-center -mt-[8px]">
            <button
              type="button"
              onClick={() => {
                setInvestEditing(false);
                onToggleInvestPercentMode();
              }}
              className="px-2 bg-[#2B3040] text-[10.5px] font-bold tracking-[0.04em] text-[#0095FF] hover:text-[#33ABFF] cursor-pointer"
            >
              SWITCH
            </button>
          </div>
          {investPercentMode && (
            <p className="mt-1 text-center text-[11px] text-[#8E96B0] tabular-nums">
              ≈ {currencySymbol}{currentStakePreview.toFixed(2)}
            </p>
          )}
        </div>

        {/* Buy / Sell Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={dailyLimitBlocked}
            onClick={() => handleSubmit('buy')}
            className="mob-press-strong h-[44px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-45 disabled:cursor-not-allowed transition-all px-3 flex items-center justify-between text-white font-bold text-[15px] cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Clock className="w-[16px] h-[16px] stroke-[2.2] shrink-0" />
              <span>Buy</span>
            </span>
            <span className="w-[22px] h-[22px] rounded-full bg-white/30 flex items-center justify-center shrink-0">
              <ArrowUp className="w-3.5 h-3.5 stroke-[2.8]" />
            </span>
          </button>

          <button
            type="button"
            disabled={dailyLimitBlocked}
            onClick={() => handleSubmit('sell')}
            className="mob-press-strong h-[44px] rounded-[6px] bg-[#FF6251] hover:bg-[#FF7363] disabled:opacity-45 disabled:cursor-not-allowed transition-all px-3 flex items-center justify-between text-white font-bold text-[15px] cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Clock className="w-[16px] h-[16px] stroke-[2.2] shrink-0" />
              <span>Sell</span>
            </span>
            <span className="w-[22px] h-[22px] rounded-full bg-white/30 flex items-center justify-center shrink-0">
              <ArrowDown className="w-3.5 h-3.5 stroke-[2.8]" />
            </span>
          </button>
        </div>

        {/* HOW IT WORKS? */}
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setHowItWorksOpen((v) => !v)}
            className="text-[11.5px] font-bold tracking-[0.04em] text-[#0095FF] hover:text-[#33ABFF] cursor-pointer"
          >
            HOW IT WORKS?
          </button>

          {howItWorksOpen && (
            <div className="mob-fade-pop mt-2.5 p-2.5 rounded-[6px] bg-[#222634] border border-[#3C4359] text-left text-[11.5px] leading-[1.45] text-[#B4BDD4]">
              A pending order automatically queues your trade in the Orders tab and opens it at your selected target quote price or scheduled time for the chosen period.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
