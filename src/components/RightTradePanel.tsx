import React, { useState, useRef, useEffect } from 'react';
import {
  Clock,
  Minus,
  Plus,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { AssetPair, TradeOrder } from '../types/trading';

interface RightTradePanelProps {
  activePair: AssetPair;
  allPairs: AssetPair[];
  currentPrice: number;
  utcNowMs: number;
  tradeDurationSec: number;
  timeAsClock: boolean;
  expiryTimestampMs: number;
  investment: number;
  pendingTrade: boolean;
  orders: TradeOrder[];
  activeTrades: TradeOrder[];
  accountBalance: number;
  currencySymbol: string;
  dailyLimitBlocked?: boolean;
  onToggleTimeMode: () => void;
  onSetDurationSec: (sec: number) => void;
  onChangeDuration: (deltaSec: number) => void;
  onChangeInvestment: (newVal: number) => void;
  onTogglePending: () => void;
  onPlaceTrade: (direction: 'buy' | 'sell') => void;
}

// Exact 13 presets from screenshot: 1m, 2m, 3m, 4m | 5m, 10m, 15m, 30m | 45m, 1h, 2h, 3h | 4h
const TIME_PRESET_SECONDS = [
  60, 120, 180, 240,
  300, 600, 900, 1800,
  2700, 3600, 7200, 10800,
  14400,
];

const MONTH_NAMES = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
];

function formatUtcClockHm(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatTimerLabel(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatCountdown(remMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remMs / 1000));
  if (totalSec < 60) {
    return `00:${String(totalSec).padStart(2, '0')}`;
  }
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatDateGroup(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]}`;
}

export const RightTradePanel: React.FC<RightTradePanelProps> = ({
  activePair,
  allPairs,
  currentPrice,
  utcNowMs,
  tradeDurationSec,
  timeAsClock,
  expiryTimestampMs,
  investment,
  pendingTrade,
  orders,
  activeTrades,
  accountBalance,
  currencySymbol,
  dailyLimitBlocked,
  onToggleTimeMode,
  onSetDurationSec,
  onChangeDuration,
  onChangeInvestment,
  onTogglePending,
  onPlaceTrade,
}) => {
  const [investPercentMode, setInvestPercentMode] = useState(false);
  const [activeBottomTab, setActiveBottomTab] = useState<'trades' | 'orders'>('trades');
  const [ordersExpanded, setOrdersExpanded] = useState(true);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [expandedTradeIds, setExpandedTradeIds] = useState<Record<string, boolean>>({});

  // Editable drafts for smooth keyboard typing in Time & Investment boxes
  const displayTime = timeAsClock
    ? formatUtcClockHm(expiryTimestampMs)
    : formatTimerLabel(tradeDurationSec);

  const [timeEditing, setTimeEditing] = useState(false);
  const [timeDraft, setTimeDraft] = useState(displayTime);

  const investPercent =
    accountBalance > 0
      ? Math.max(1, Math.min(100, Math.round((investment / accountBalance) * 100)))
      : 5;

  const [investEditing, setInvestEditing] = useState(false);
  const [investDraft, setInvestDraft] = useState(
    investPercentMode ? String(investPercent) : String(investment)
  );

  const timeBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!timeEditing) {
      setTimeDraft(displayTime);
    }
  }, [displayTime, timeEditing]);

  useEffect(() => {
    if (!investEditing) {
      setInvestDraft(investPercentMode ? String(investPercent) : String(investment));
    }
  }, [investment, investPercent, investPercentMode, investEditing]);

  useEffect(() => {
    if (!timePickerOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (timeBoxRef.current && !timeBoxRef.current.contains(e.target as Node)) {
        setTimePickerOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTimePickerOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [timePickerOpen]);

  const commitTimeDraft = () => {
    setTimeEditing(false);
    const raw = timeDraft.trim().toLowerCase();
    if (!raw) {
      setTimeDraft(displayTime);
      return;
    }

    if (timeAsClock) {
      // Parse HH:MM clock time
      const match = raw.match(/^(\d{1,2}):(\d{2})$/);
      if (match) {
        const hh = Math.min(23, Math.max(0, parseInt(match[1], 10)));
        const mm = Math.min(59, Math.max(0, parseInt(match[2], 10)));
        const nowD = new Date(utcNowMs);
        let targetMs = Date.UTC(
          nowD.getUTCFullYear(),
          nowD.getUTCMonth(),
          nowD.getUTCDate(),
          hh,
          mm,
          0
        );
        if (targetMs <= utcNowMs + 4_000) {
          targetMs += 24 * 60 * 60 * 1000;
        }
        const curMinOpen = Math.floor(utcNowMs / 60_000) * 60_000;
        const diffSec = Math.max(60, Math.min(14400, Math.round((targetMs - curMinOpen) / 1000)));
        onSetDurationSec(diffSec);
        return;
      }
    }

    // Parse duration (HH:MM:SS, MM:SS, Xh, Xm, Xs, or plain number = minutes)
    const hms = raw.match(/^(\d+):(\d{1,2}):(\d{1,2})$/);
    if (hms) {
      const total =
        parseInt(hms[1], 10) * 3600 +
        parseInt(hms[2], 10) * 60 +
        parseInt(hms[3], 10);
      if (total >= 5) onSetDurationSec(total);
      return;
    }
    const msMatch = raw.match(/^(\d+):(\d{1,2})$/);
    if (msMatch) {
      const total = parseInt(msMatch[1], 10) * 60 + parseInt(msMatch[2], 10);
      if (total >= 5) onSetDurationSec(total);
      return;
    }
    if (raw.endsWith('s')) {
      const v = parseInt(raw, 10);
      if (!Number.isNaN(v) && v >= 5) onSetDurationSec(v);
      return;
    }
    if (raw.endsWith('h')) {
      const v = parseFloat(raw);
      if (!Number.isNaN(v) && v > 0) onSetDurationSec(Math.round(v * 3600));
      return;
    }
    const num = parseFloat(raw.replace('m', ''));
    if (!Number.isNaN(num) && num > 0) {
      onSetDurationSec(Math.round(num * 60));
    } else {
      setTimeDraft(displayTime);
    }
  };

  const commitInvestDraft = (valStr: string) => {
    const num = parseFloat(valStr);
    if (Number.isNaN(num) || num <= 0) {
      setInvestDraft(investPercentMode ? String(investPercent) : String(investment));
      return;
    }
    if (investPercentMode) {
      const clampedPct = Math.max(1, Math.min(100, Math.round(num)));
      onChangeInvestment(Math.max(1, Math.round((accountBalance * clampedPct) / 100)));
    } else {
      onChangeInvestment(Math.max(1, Math.min(100000, Number(num.toFixed(2)))));
    }
  };

  const handleInvestStep = (dir: -1 | 1) => {
    if (investPercentMode) {
      const nextPct = Math.max(1, Math.min(100, investPercent + dir));
      const nextAmt = Math.max(1, Math.round((accountBalance * nextPct) / 100));
      onChangeInvestment(nextAmt);
    } else {
      const step = investment >= 100 ? 10 : investment >= 20 ? 5 : 1;
      onChangeInvestment(Math.max(1, investment + dir * step));
    }
  };

  const handlePlaceOrderClick = (dir: 'buy' | 'sell') => {
    setTimePickerOpen(false);
    onPlaceTrade(dir);
    setActiveBottomTab(pendingTrade ? 'orders' : 'trades');
    setOrdersExpanded(true);
  };

  const payoutAmount = (investment * (1 + activePair.payout / 100)).toFixed(2);
  const displayedList = activeBottomTab === 'orders' ? orders : activeTrades;
  const curMinOpen = Math.floor(utcNowMs / 60_000) * 60_000;
  const selectedPresetSec = TIME_PRESET_SECONDS.reduce((best, s) =>
    Math.abs(s - tradeDurationSec) < Math.abs(best - tradeDurationSec) ? s : best
  );

  return (
    <aside className="hidden md:flex w-[224px] xl:w-[244px] bg-[#1C1F2D] flex-col shrink-0 px-2 pb-2 gap-2 select-none z-20 overflow-hidden">
      {/* Top Trading Ticket Card */}
      <div className="bg-[#23273A] rounded-[6px] p-2.5 sm:p-3 flex flex-col gap-2 [@media(min-height:860px)]:gap-2.5 shrink-0 relative">
        {/* Pair Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={activePair.largeIcon ?? activePair.icon}
              alt={activePair.symbol}
              className="w-[22px] h-[20px] sm:w-[24px] sm:h-[22px] object-contain shrink-0"
            />
            <span className="text-[12.5px] sm:text-[13px] font-bold text-white truncate">
              {activePair.symbol}
            </span>
          </div>
          <span className="text-[12.5px] sm:text-[13px] font-bold text-[#8E96B0] tabular-nums shrink-0">
            {activePair.payout}%
          </span>
        </div>

        {/* PENDING TRADE Toggle Row */}
        <div className="flex items-center justify-between pt-0.5">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#0095FF]" />
            <span className="text-[10px] sm:text-[10.5px] font-bold tracking-[0.04em] text-[#0095FF]">
              PENDING TRADE
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={pendingTrade}
            onClick={onTogglePending}
            className={`w-[34px] h-[18px] rounded-full border transition-colors relative cursor-pointer ${
              pendingTrade
                ? 'bg-[#0095FF]/25 border-[#0095FF]'
                : 'bg-[#1B1F2E] border-[#0095FF]'
            }`}
          >
            <span
              className={`absolute top-[2px] w-[12px] h-[12px] rounded-full transition-transform ${
                pendingTrade
                  ? 'translate-x-[17px] bg-[#0095FF]'
                  : 'translate-x-[2px] bg-[#3B4461]'
              }`}
            />
          </button>
        </div>

        {/* Time Box + Clickable Presets Grid Popup + Keyboard Input */}
        <div className="relative pt-1.5" ref={timeBoxRef}>
          <span className="absolute left-3 top-0 px-1.5 bg-[#23273A] text-[10.5px] font-semibold text-[#7A829C] z-10 leading-none">
            Time
          </span>
          <div
            onClick={() => setTimePickerOpen(true)}
            className={`border rounded-[6px] h-[40px] [@media(min-height:860px)]:h-[44px] px-2.5 flex items-center justify-between transition-colors cursor-pointer ${
              timePickerOpen ? 'border-[#8D95AE]' : 'border-[#383F56] hover:border-[#4B5472]'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeDuration(timeAsClock ? -60 : tradeDurationSec > 60 ? -60 : -15);
              }}
              aria-label="Decrease time"
              className="w-[23px] h-[23px] rounded-full bg-[#363D54] hover:bg-[#464F6C] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>

            <input
              type="text"
              value={timeEditing ? timeDraft : displayTime}
              onFocus={(e) => {
                setTimeEditing(true);
                setTimeDraft(displayTime);
                setTimePickerOpen(true);
                e.currentTarget.select();
              }}
              onChange={(e) => setTimeDraft(e.target.value)}
              onBlur={commitTimeDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitTimeDraft();
                  setTimePickerOpen(false);
                  e.currentTarget.blur();
                } else if (e.key === 'Escape') {
                  setTimeEditing(false);
                  setTimeDraft(displayTime);
                  setTimePickerOpen(false);
                  e.currentTarget.blur();
                }
              }}
              aria-label="Set trade time"
              className="w-[82px] bg-transparent text-center text-[14px] sm:text-[14.5px] font-bold text-white tabular-nums focus:outline-none cursor-text"
            />

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeDuration(timeAsClock ? 60 : tradeDurationSec >= 60 ? 60 : 15);
              }}
              aria-label="Increase time"
              className="w-[23px] h-[23px] rounded-full bg-[#363D54] hover:bg-[#464F6C] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          </div>

          <div className="flex justify-center -mt-[7px]">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleTimeMode();
              }}
              className="px-2 bg-[#23273A] text-[9.5px] font-bold tracking-[0.04em] text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer"
            >
              SWITCH TIME
            </button>
          </div>

          {/* Time Presets Grid Popup (exact replica of uploaded screenshot) */}
          {timePickerOpen && (
            <div className="absolute left-0 right-0 top-[56px] bg-[#282D41] border border-[#3C435B] rounded-[6px] shadow-[0_14px_34px_rgba(0,0,0,0.65)] p-2 z-40">
              <div className="grid grid-cols-4 gap-1.5">
                {TIME_PRESET_SECONDS.map((sec, idx) => {
                  const isLast = idx === TIME_PRESET_SECONDS.length - 1;
                  const targetMs = curMinOpen + Math.round(sec / 60) * 60_000;
                  const label = timeAsClock
                    ? formatUtcClockHm(targetMs)
                    : formatTimerLabel(sec);
                  const isActive = Math.abs(selectedPresetSec - sec) < 15 && tradeDurationSec === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        onSetDurationSec(sec);
                        setTimeEditing(false);
                        setTimePickerOpen(false);
                      }}
                      className={`${
                        isLast ? 'col-span-4' : ''
                      } h-[30px] rounded-[4px] border text-[11.5px] font-semibold tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#38405A] border-[#0095FF] text-white'
                          : 'bg-[#2C3246] border-[#424963] text-[#D8DFEE] hover:bg-[#373E56] hover:border-[#5D6687]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Investment Box (Keyboard Editable + Stepper + SWITCH) */}
        <div className="relative pt-1.5">
          <span className="absolute left-3 top-0 px-1.5 bg-[#23273A] text-[10.5px] font-semibold text-[#7A829C] z-10 leading-none">
            Investment
          </span>
          <div className="border border-[#383F56] rounded-[6px] h-[40px] [@media(min-height:860px)]:h-[44px] px-2.5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => handleInvestStep(-1)}
              aria-label="Decrease investment"
              className="w-[23px] h-[23px] rounded-full bg-[#363D54] hover:bg-[#464F6C] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
            <div className="flex items-center justify-center gap-1 min-w-0">
              <input
                type="text"
                inputMode="decimal"
                value={investEditing ? investDraft : investPercentMode ? String(investPercent) : String(investment)}
                onFocus={(e) => {
                  setInvestEditing(true);
                  setInvestDraft(investPercentMode ? String(investPercent) : String(investment));
                  e.currentTarget.select();
                }}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^0-9.]/g, '');
                  setInvestDraft(cleaned);
                  const n = parseFloat(cleaned);
                  if (!Number.isNaN(n) && n > 0) {
                    if (investPercentMode) {
                      const pct = Math.max(1, Math.min(100, Math.round(n)));
                      onChangeInvestment(Math.max(1, Math.round((accountBalance * pct) / 100)));
                    } else {
                      onChangeInvestment(Math.min(100000, n));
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
                aria-label="Investment amount"
                className="w-[54px] bg-transparent text-right text-[14px] sm:text-[14.5px] font-bold text-white tabular-nums focus:outline-none"
              />
              <span className="text-[14px] sm:text-[14.5px] font-bold text-white shrink-0">
                {investPercentMode ? '%' : currencySymbol}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleInvestStep(1)}
              aria-label="Increase investment"
              className="w-[23px] h-[23px] rounded-full bg-[#363D54] hover:bg-[#464F6C] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          </div>
          <div className="flex justify-center -mt-[7px]">
            <button
              type="button"
              onClick={() => setInvestPercentMode((v) => !v)}
              className="px-2 bg-[#23273A] text-[9.5px] font-bold tracking-[0.04em] text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer"
            >
              SWITCH
            </button>
          </div>
        </div>

        {/* Payout row */}
        <div className="flex items-end justify-between text-[12px] pt-0.5">
          <span className="text-[#8E96B0] font-medium">Payout</span>
          <span className="flex-1 border-b border-dotted border-[#3E455C] mx-2 mb-[4px]" />
          <span className="text-white font-bold tabular-nums text-[12.5px]">
            {payoutAmount} {currencySymbol}
          </span>
        </div>

        {dailyLimitBlocked && (
          <div className="px-2 py-1.5 rounded-[4px] bg-[#DE4A3F]/15 border border-[#DE4A3F]/40 text-[10.5px] text-[#FF7B70] font-semibold text-center leading-tight">
            Live daily stop-loss limit reached
          </div>
        )}

        {/* Buy & Sell Buttons */}
        <div className="flex flex-col gap-2 pt-0.5">
          <button
            type="button"
            disabled={dailyLimitBlocked}
            onClick={() => handlePlaceOrderClick('buy')}
            className="h-[42px] [@media(min-height:860px)]:h-[46px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.985] transition-all px-4 flex items-center justify-between text-white font-bold text-[14.5px] sm:text-[15px] cursor-pointer shadow-sm"
          >
            <span>Buy</span>
            <span className="w-[23px] h-[23px] rounded-full bg-white/25 flex items-center justify-center">
              <ArrowUp className="w-3.5 h-3.5 stroke-[2.8]" />
            </span>
          </button>

          <button
            type="button"
            disabled={dailyLimitBlocked}
            onClick={() => handlePlaceOrderClick('sell')}
            className="h-[42px] [@media(min-height:860px)]:h-[46px] rounded-[6px] bg-[#EC5543] hover:bg-[#F76452] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.985] transition-all px-4 flex items-center justify-between text-white font-bold text-[14.5px] sm:text-[15px] cursor-pointer shadow-sm"
          >
            <span>Sell</span>
            <span className="w-[23px] h-[23px] rounded-full bg-white/25 flex items-center justify-center">
              <ArrowDown className="w-3.5 h-3.5 stroke-[2.8]" />
            </span>
          </button>
        </div>
      </div>

      {/* Bottom Trades & Orders History Panel (matching uploaded screenshot) */}
      <div className="flex-1 bg-[#23273A] rounded-[6px] flex flex-col min-h-0 overflow-hidden relative">
        {/* Tabs header: "Trades <count>" | "<Clock icon> <count>" */}
        <div className="flex items-stretch border-b border-[#2C3246] shrink-0">
          <button
            type="button"
            onClick={() => setActiveBottomTab('trades')}
            title="Trade History"
            className={`flex-1 h-[40px] flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              activeBottomTab === 'trades'
                ? 'bg-[#292F44] border-t-2 border-t-[#0095FF] text-white'
                : 'bg-[#23273A] hover:bg-[#282D42] text-[#9EA6BE]'
            }`}
          >
            <span className="text-[12px] font-bold">Trades</span>
            <span className="min-w-[20px] h-[18px] px-1.5 rounded-full bg-[#3A415A] text-[10.5px] font-bold text-[#D6DBE8] flex items-center justify-center tabular-nums">
              {activeTrades.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveBottomTab('orders')}
            title="Pending Orders"
            className={`w-[78px] h-[40px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              activeBottomTab === 'orders'
                ? 'bg-[#292F44] border-t-2 border-t-[#0095FF] text-white'
                : 'bg-[#23273A] hover:bg-[#282D42] text-[#9EA6BE]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span className="min-w-[20px] h-[18px] px-1.5 rounded-full bg-[#353C54] text-[10.5px] font-bold text-[#D6DBE8] flex items-center justify-center tabular-nums">
              {orders.length}
            </span>
          </button>
        </div>

        {/* Content body */}
        {ordersExpanded && (
          <div className="flex-1 flex flex-col overflow-y-auto dark-scroll">
            {displayedList.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-2.5 p-3">
                <div className="w-[48px] h-[48px] [@media(min-height:860px)]:w-[54px] [@media(min-height:860px)]:h-[54px] rounded-full bg-[#353C52] flex items-center justify-center shrink-0">
                  <img
                    src="/assets/icons/icon_orders_empty.png"
                    alt="Empty orders"
                    className="w-[24px] h-[22px] object-contain"
                  />
                </div>
                <p className="text-[11px] sm:text-[11.5px] text-[#838BA5] text-center leading-snug max-w-[168px]">
                  {activeBottomTab === 'orders'
                    ? 'Order list is empty. Create a pending trade using the form above.'
                    : 'No trades yet. Click Buy or Sell above to place a trade.'}
                </p>
              </div>
            ) : (
              <div className="flex flex-col">
                {/* Date Group Pill Header (e.g. "14 DECEMBER  7") */}
                <div className="flex items-center justify-center gap-2 py-2.5 border-b border-[#2C3246]/70">
                  <span className="text-[10.5px] font-bold tracking-[0.04em] text-[#7D859F] uppercase">
                    {formatDateGroup(displayedList[0].openTime)}
                  </span>
                  <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#323950] text-[10px] font-bold text-[#9DA6C0] flex items-center justify-center tabular-nums">
                    {displayedList.length}
                  </span>
                </div>

                {/* Trade Rows matching screenshot */}
                <div className="divide-y divide-[#2C3246]/65">
                  {displayedList.map((t) => {
                    const pairObj = allPairs.find((p) => p.id === t.pairId) ?? activePair;
                    const refPrice = t.pairId === activePair.id ? currentPrice : t.entryPrice;
                    const isOpen = t.status === 'open';
                    const isWinning =
                      t.status === 'won' ||
                      (isOpen &&
                        ((t.direction === 'buy' && refPrice > t.entryPrice) ||
                          (t.direction === 'sell' && refPrice < t.entryPrice)));
                    const isDraw =
                      (t.status === 'won' || t.status === 'lost' ? t.profit === 0 : refPrice === t.entryPrice);

                    const totalReturn = (t.amount * (1 + t.payoutRate / 100)).toFixed(2);
                    const resultLabel =
                      t.status === 'won'
                        ? `+${totalReturn} ${currencySymbol}`
                        : t.status === 'lost'
                        ? t.profit === 0
                          ? `${t.amount.toFixed(2)} ${currencySymbol}`
                          : `-${t.amount.toFixed(2)} ${currencySymbol}`
                        : isWinning
                        ? `+${totalReturn} ${currencySymbol}`
                        : isDraw
                        ? `${t.amount.toFixed(2)} ${currencySymbol}`
                        : `-${t.amount.toFixed(2)} ${currencySymbol}`;

                    const remMs = Math.max(0, t.expiryTime - utcNowMs);
                    const rightTimerText = isOpen
                      ? formatCountdown(remMs)
                      : t.status === 'pending'
                      ? formatUtcClockHm(t.expiryTime)
                      : '00:00';

                    const isExpanded = Boolean(expandedTradeIds[t.id]);

                    return (
                      <div key={t.id} className="px-2.5 py-2 hover:bg-[#272C42] transition-colors">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedTradeIds((prev) => ({
                              ...prev,
                              [t.id]: !prev[t.id],
                            }))
                          }
                          className="w-full text-left flex flex-col gap-1.5 cursor-pointer"
                        >
                          {/* Top row: Chevron + Asset Flag + Name + Live Countdown */}
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <ChevronDown
                                className={`w-3 h-3 text-[#7D859E] shrink-0 transition-transform ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                              />
                              <img
                                src={pairObj.icon}
                                alt={t.symbol}
                                className="w-[17px] h-[16px] object-contain shrink-0"
                              />
                              <span className="text-[11.5px] font-bold text-white truncate">
                                {t.symbol}
                              </span>
                            </div>

                            <span
                              className={`text-[11.5px] font-semibold font-mono-num tabular-nums shrink-0 ${
                                isOpen ? 'text-white' : 'text-[#838BA5]'
                              }`}
                            >
                              {rightTimerText}
                            </span>
                          </div>

                          {/* Bottom row: Direction Arrow + Invested Amount | Payout / Profit-Loss */}
                          <div className="flex items-center justify-between pl-4">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`w-[15px] h-[15px] rounded-full flex items-center justify-center shrink-0 ${
                                  t.direction === 'buy' ? 'bg-[#0FAF59]' : 'bg-[#EC5543]'
                                }`}
                              >
                                {t.direction === 'buy' ? (
                                  <ArrowUp className="w-2.5 h-2.5 text-white stroke-[2.8]" />
                                ) : (
                                  <ArrowDown className="w-2.5 h-2.5 text-white stroke-[2.8]" />
                                )}
                              </span>
                              <span className="text-[11.5px] font-bold text-white tabular-nums">
                                {t.amount} {currencySymbol}
                              </span>
                            </div>

                            <span
                              className={`text-[11.5px] font-bold tabular-nums ${
                                t.status === 'lost' || (!isWinning && !isDraw && isOpen)
                                  ? 'text-[#EC5543]'
                                  : isWinning
                                  ? 'text-[#0FAF59]'
                                  : 'text-[#9EA6BE]'
                              }`}
                            >
                              {resultLabel}
                            </span>
                          </div>
                        </button>

                        {/* Expanded Trade Details */}
                        {isExpanded && (
                          <div className="mt-2 ml-4 p-2 rounded-[5px] bg-[#1C1F2D] border border-[#2F364C] text-[10.5px] text-[#9EA6BE] space-y-1 tabular-nums">
                            <div className="flex justify-between">
                              <span>Open price</span>
                              <span className="text-white font-mono-num">
                                {t.entryPrice.toFixed(pairObj.decimals)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>{isOpen ? 'Current price' : 'Close price'}</span>
                              <span className="text-white font-mono-num">
                                {(t.closePrice ?? refPrice).toFixed(pairObj.decimals)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Result</span>
                              <span
                                className={`font-bold uppercase ${
                                  t.status === 'won'
                                    ? 'text-[#0FAF59]'
                                    : t.status === 'lost'
                                    ? 'text-[#EC5543]'
                                    : 'text-[#0095FF]'
                                }`}
                              >
                                {isOpen ? 'Running' : t.status}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bottom tiny collapse caret */}
        <button
          type="button"
          onClick={() => setOrdersExpanded((v) => !v)}
          aria-label="Toggle orders panel"
          className="h-[16px] w-full flex items-center justify-center text-[#8E96B0] hover:text-white transition-colors cursor-pointer shrink-0 border-t border-[#2C3246]/60"
        >
          <ChevronUp
            className={`w-3 h-3 transition-transform ${
              ordersExpanded ? '' : 'rotate-180'
            }`}
          />
        </button>
      </div>
    </aside>
  );
};
