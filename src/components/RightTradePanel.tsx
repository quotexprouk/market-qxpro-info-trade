import React, { useState, useRef, useEffect } from 'react';
import {
  Clock,
  Minus,
  Plus,
  ArrowUp,
  ArrowDown,
  ChevronDown,
} from 'lucide-react';
import { AssetPair, TradeOrder } from '../types/trading';
import {
  useSettings,
  formatTzHm,
  formatTzFullTimestamp,
  formatTzDateGroup,
} from '../context/SettingsContext';

interface RightTradePanelProps {
  activePair: AssetPair;
  allPairs: AssetPair[];
  currentPrice: number;
  utcNowMs: number;
  tradeDurationSec: number;
  timeAsClock: boolean;
  expiryTimestampMs: number;
  investment: number;
  investPercent: number;
  investPercentMode: boolean;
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
  onChangeInvestPercent: (newPct: number) => void;
  onToggleInvestPercentMode: () => void;
  onTogglePending: () => void;
  onPlaceTrade: (direction: 'buy' | 'sell') => void;
  onHoverTradeDirection?: (direction: 'buy' | 'sell' | null) => void;
}

// Exact 13 clock-time presets from screenshot: 1m, 2m, 3m, 4m | 5m, 10m, 15m, 30m | 45m, 1h, 2h, 3h | 4h
const TIME_PRESET_SECONDS = [
  60, 120, 180, 240,
  300, 600, 900, 1800,
  2700, 3600, 7200, 10800,
  14400,
];

// Exact 13 timer presets from screenshot: 4 | 4 | 3 (wider 01:00:00) | 2
const TIMER_PRESET_ROWS: number[][] = [
  [5, 10, 15, 30],
  [60, 120, 300, 600],
  [900, 1800, 3600],
  [7200, 14400],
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

function formatHmsDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatFullTimestamp(ms: number): string {
  const d = new Date(ms);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  const mmm = String(d.getUTCMilliseconds()).padStart(3, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}.${mmm}`;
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

const TradeMiniLineChart: React.FC<{
  trade: TradeOrder;
  currentRefPrice: number;
  isWinning: boolean;
}> = ({ trade, currentRefPrice, isWinning }) => {
  const entry = trade.entryPrice;
  const endP = trade.closePrice ?? currentRefPrice;
  const rawSeries =
    trade.priceHistory && trade.priceHistory.length >= 2
      ? trade.priceHistory
      : [
          entry,
          entry + (endP - entry) * 0.25,
          entry - (endP - entry) * 0.15,
          entry + (endP - entry) * 0.55,
          entry + (endP - entry) * 0.4,
          entry + (endP - entry) * 0.85,
          endP,
        ];

  const series =
    trade.status === 'open' && rawSeries[rawSeries.length - 1] !== currentRefPrice
      ? [...rawSeries, currentRefPrice]
      : rawSeries;

  const w = 210;
  const h = 74;
  const padX = 6;
  const padY = 8;

  let minV = entry;
  let maxV = entry;
  for (const v of series) {
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  const span = Math.max(Math.abs(entry) * 0.00012, (maxV - minV) * 1.28, 1e-6);
  const mid = (maxV + minV) / 2;
  const lo = mid - span / 2;
  const hi = mid + span / 2;

  const toX = (i: number) =>
    padX + (i / Math.max(1, series.length - 1)) * (w - padX * 2);
  const toY = (v: number) =>
    padY + ((hi - v) / Math.max(1e-9, hi - lo)) * (h - padY * 2);

  const entryY = Math.max(padY, Math.min(h - padY, toY(entry)));
  const pts = series.map((v, i) => ({ x: toX(i), y: toY(v) }));
  const linePath = pts
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${h} L ${pts[0].x.toFixed(1)} ${h} Z`;
  const gradId = `tr-grad-${trade.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const dotColor = trade.direction === 'buy' ? '#0FAF59' : '#EC5543';

  return (
    <div className="mt-2 mb-2.5 w-full overflow-hidden">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[74px] block overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Subtle horizontal chart grid */}
        <line x1="0" y1={h * 0.25} x2={w} y2={h * 0.25} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <line x1="0" y1={h * 0.5} x2={w} y2={h * 0.5} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <line x1="0" y1={h * 0.75} x2={w} y2={h * 0.75} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />

        {/* Entry baseline */}
        <line
          x1="0"
          y1={entryY}
          x2={w}
          y2={entryY}
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1"
        />

        {/* Area & Line path */}
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke="#4688F1"
          strokeWidth="1.6"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Entry point dot */}
        <circle
          cx={pts[0].x}
          cy={entryY}
          r="3.2"
          fill={dotColor}
          stroke="#2B3040"
          strokeWidth="1"
        />

        {/* End / Current dot */}
        <circle
          cx={pts[pts.length - 1].x}
          cy={pts[pts.length - 1].y}
          r="2.4"
          fill={isWinning ? '#0FAF59' : '#EC5543'}
        />
      </svg>
    </div>
  );
};

export const RightTradePanel: React.FC<RightTradePanelProps> = ({
  activePair,
  allPairs,
  currentPrice,
  utcNowMs,
  tradeDurationSec,
  timeAsClock,
  expiryTimestampMs,
  investment,
  investPercent,
  investPercentMode,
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
  onChangeInvestPercent,
  onToggleInvestPercentMode,
  onTogglePending,
  onPlaceTrade,
  onHoverTradeDirection,
}) => {
  const { settings, t } = useSettings();
  const tzOffsetMin = settings.timezoneOffsetMin;

  const [activeBottomTab, setActiveBottomTab] = useState<'trades' | 'orders'>('trades');
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [pendingConfirmDir, setPendingConfirmDir] = useState<'buy' | 'sell' | null>(null);
  const [expandedTradeIds, setExpandedTradeIds] = useState<Record<string, boolean>>({});

  // Editable drafts for smooth keyboard typing in Time & Investment boxes
  const displayTime = timeAsClock
    ? formatTzHm(expiryTimestampMs, tzOffsetMin)
    : formatHmsDuration(tradeDurationSec);

  const [timeEditing, setTimeEditing] = useState(false);
  const [timeDraft, setTimeDraft] = useState(displayTime);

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

  useEffect(() => {
    return () => {
      onHoverTradeDirection?.(null);
    };
  }, [onHoverTradeDirection]);

  const commitTimeDraft = () => {
    setTimeEditing(false);
    const raw = timeDraft.trim().toLowerCase();
    if (!raw || raw === displayTime.toLowerCase()) {
      setTimeDraft(displayTime);
      return;
    }

    if (timeAsClock) {
      // Parse HH:MM clock time in current selected timezone
      const match = raw.match(/^(\d{1,2}):(\d{2})$/);
      if (match) {
        const hh = Math.min(23, Math.max(0, parseInt(match[1], 10)));
        const mm = Math.min(59, Math.max(0, parseInt(match[2], 10)));
        const nowShifted = utcNowMs + tzOffsetMin * 60_000;
        const nowD = new Date(nowShifted);
        let targetShiftedMs = Date.UTC(
          nowD.getUTCFullYear(),
          nowD.getUTCMonth(),
          nowD.getUTCDate(),
          hh,
          mm,
          0
        );
        if (targetShiftedMs <= nowShifted) {
          targetShiftedMs += 24 * 60 * 60 * 1000;
        }
        const targetMs = targetShiftedMs - tzOffsetMin * 60_000;
        const curMinOpenNow = Math.floor(utcNowMs / 60_000) * 60_000;
        const rolloverOffsetSec = utcNowMs - curMinOpenNow >= 30_000 ? 60 : 0;
        const diffSec = Math.max(
          60,
          Math.min(14400, Math.round((targetMs - curMinOpenNow) / 1000) - rolloverOffsetSec)
        );
        onSetDurationSec(diffSec);
        return;
      }
    }

    // Parse duration (HH:MM:SS, MM:SS, Xh, Xm, Xs, or plain number = minutes)
    const minSec = timeAsClock ? 60 : 5;
    const clampDur = (s: number) => Math.max(minSec, Math.min(14400, Math.round(s)));
    const hms = raw.match(/^(\d+):(\d{1,2}):(\d{1,2})$/);
    if (hms) {
      const total =
        parseInt(hms[1], 10) * 3600 +
        parseInt(hms[2], 10) * 60 +
        parseInt(hms[3], 10);
      if (total > 0) onSetDurationSec(clampDur(total));
      return;
    }
    const msMatch = raw.match(/^(\d+):(\d{1,2})$/);
    if (msMatch) {
      const total = parseInt(msMatch[1], 10) * 60 + parseInt(msMatch[2], 10);
      if (total > 0) onSetDurationSec(clampDur(total));
      return;
    }
    if (raw.endsWith('s')) {
      const v = parseInt(raw, 10);
      if (!Number.isNaN(v) && v > 0) onSetDurationSec(clampDur(v));
      return;
    }
    if (raw.endsWith('h')) {
      const v = parseFloat(raw);
      if (!Number.isNaN(v) && v > 0) onSetDurationSec(clampDur(v * 3600));
      return;
    }
    const num = parseFloat(raw.replace('m', ''));
    if (!Number.isNaN(num) && num > 0) {
      onSetDurationSec(clampDur(num * 60));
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
      onChangeInvestPercent(clampedPct);
      setInvestDraft(String(clampedPct));
    } else {
      const clampedAmt = Math.max(1, Number(num.toFixed(2)));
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

  const executeTradeDirect = (dir: 'buy' | 'sell') => {
    setTimePickerOpen(false);
    onPlaceTrade(dir);
    setActiveBottomTab(pendingTrade ? 'orders' : 'trades');
  };

  const handlePlaceOrderClick = (dir: 'buy' | 'sell') => {
    setTimePickerOpen(false);
    if (!settings.oneClickTrade) {
      setPendingConfirmDir(dir);
      return;
    }
    executeTradeDirect(dir);
  };

  const effectiveStake = investPercentMode
    ? Number(((Math.max(0, accountBalance) * investPercent) / 100).toFixed(2))
    : investment;
  const effectiveStakeDisplay =
    Math.abs(effectiveStake - Math.round(effectiveStake)) < 0.005
      ? String(Math.round(effectiveStake))
      : effectiveStake.toFixed(2);
  const payoutRaw = effectiveStake * (1 + activePair.payout / 100);
  const payoutAmount =
    Math.abs(payoutRaw - Math.round(payoutRaw)) < 0.005
      ? String(Math.round(payoutRaw))
      : payoutRaw.toFixed(2);
  const investmentDisplay =
    Math.abs(investment - Math.round(investment)) < 0.005
      ? String(Math.round(investment))
      : investment.toFixed(2);
  const investInputText = investEditing
    ? investDraft
    : investPercentMode
    ? String(investPercent)
    : investmentDisplay;
  const openTradesCount = activeTrades.filter((t) => t.status === 'open').length;
  const displayedList = activeBottomTab === 'orders' ? orders : activeTrades;
  const curMinOpen = Math.floor(utcNowMs / 60_000) * 60_000;
  const rolloverSlot = utcNowMs - curMinOpen >= 30_000 ? 1 : 0;
  const activePresetList = timeAsClock ? TIME_PRESET_SECONDS : TIMER_PRESET_ROWS.flat();
  const selectedPresetSec = activePresetList.reduce((best, s) =>
    Math.abs(s - tradeDurationSec) < Math.abs(best - tradeDurationSec) ? s : best
  );

  // Group displayed trades/orders by timezone-adjusted date label preserving newest-first order
  const groupedByDate = React.useMemo(() => {
    const groups: Array<{ dateLabel: string; items: TradeOrder[] }> = [];
    for (const item of displayedList) {
      const label = formatTzDateGroup(item.openTime, tzOffsetMin);
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.dateLabel === label) {
        lastGroup.items.push(item);
      } else {
        groups.push({ dateLabel: label, items: [item] });
      }
    }
    return groups;
  }, [displayedList, tzOffsetMin]);

  return (
    <aside className="hidden md:flex w-[220px] bg-[#1C1F2D] font-['Roboto',Arial,Helvetica,sans-serif] flex-col shrink-0 pr-[10px] pb-[10px] gap-[10px] select-none z-20 overflow-hidden">
      {/* Top Trading Ticket Card (210 x 358.38px, 15px padding matching Screenshot 120542) */}
      <div className="w-[210px] bg-[#2B3040] rounded-[6px] p-[15px] flex flex-col shrink-0 relative">
        {/* Pair Header (180 x 18px, margin-bottom 12px) */}
        <div className="h-[18px] mb-[12px] flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-[7px] min-w-0">
            <img
              src={activePair.largeIcon ?? activePair.icon}
              alt={activePair.symbol}
              className="w-[18px] h-[18px] object-contain shrink-0"
            />
            <span className="text-[13px] font-bold text-white tracking-[-0.01em] truncate leading-none">
              {activePair.symbol}
            </span>
          </div>
          <span className="text-[13px] font-bold text-[#8E96B0] tabular-nums shrink-0 leading-none">
            {activePair.payout}%
          </span>
        </div>

        {/* PENDING TRADE Toggle Row */}
        <div className="h-[18px] mb-[15px] flex items-center justify-between">
          <div className="flex items-center gap-[6px]">
            <img
              src="/assets/icons/icon_pending_clock.png"
              alt=""
              className="w-[14px] h-[14px] object-contain shrink-0"
            />
            <span className="text-[10px] font-bold tracking-[0.03em] text-[#0095FF] leading-none">
              {t('pendingTrade')}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={pendingTrade}
            aria-label="Toggle pending trade"
            onClick={onTogglePending}
            className={`w-[34px] h-[18px] rounded-full border transition-all duration-150 relative cursor-pointer shrink-0 ${
              pendingTrade
                ? 'bg-[#0095FF]/30 border-[#0095FF]'
                : 'bg-[#1A1E2B] border-[#0095FF]/75 hover:border-[#0095FF]'
            }`}
          >
            <span
              className={`absolute top-1/2 -translate-y-1/2 w-[12px] h-[12px] rounded-full transition-all duration-150 ${
                pendingTrade
                  ? 'left-[18px] bg-[#0095FF] shadow-[0_0_6px_rgba(0,149,255,0.6)]'
                  : 'left-[2px] bg-[#455070]'
              }`}
            />
          </button>
        </div>

        {/* Time + Investment Group (div.oaD2l — exact 180 x 122.56, margin-bottom 17px matching Screenshot 120532) */}
        <div
          data-tutorial-target="trade-settings"
          className="w-[180px] mb-[17px] flex flex-col gap-[16px]"
        >
        {/* Time Box */}
        <div className="relative h-[53px]" ref={timeBoxRef}>
          <span className="absolute left-[10px] -top-[5px] px-[5px] bg-[#2B3040] text-[10.5px] font-normal text-[#848CA6] z-10 leading-none">
            {timeAsClock ? t('timeLabel') : t('timerLabel')}
          </span>
          <div
            onClick={() => setTimePickerOpen(true)}
            className={`border rounded-[6px] h-[46px] px-[10px] flex items-center justify-between transition-colors cursor-pointer ${
              timePickerOpen ? 'border-[#E4E7F0]' : 'border-[#424961] hover:border-[#555F7E]'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeDuration(
                  timeAsClock
                    ? -60
                    : tradeDurationSec > 60
                    ? -60
                    : tradeDurationSec > 15
                    ? -15
                    : -5
                );
              }}
              aria-label="Decrease time"
              className="w-[22px] h-[22px] rounded-full bg-[#3C4359] hover:bg-[#4B536E] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Minus className="w-3 h-3 stroke-[2.5]" />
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
              className="w-[92px] h-[24px] mx-[6px] px-[4px] py-[2px] bg-transparent text-left text-[14px] font-medium text-white tabular-nums focus:outline-none cursor-text"
            />

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeDuration(
                  timeAsClock
                    ? 60
                    : tradeDurationSec < 15
                    ? 5
                    : tradeDurationSec < 60
                    ? 15
                    : 60
                );
              }}
              aria-label="Increase time"
              className="w-[22px] h-[22px] rounded-full bg-[#3C4359] hover:bg-[#4B536E] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3 h-3 stroke-[2.5]" />
            </button>
          </div>

          <div className="flex justify-center -mt-[5px]">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleTimeMode();
              }}
              className="px-[6px] bg-[#2B3040] text-[9.5px] font-bold tracking-[0.04em] text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer leading-none"
            >
              {t('switchTime')}
            </button>
          </div>

          {/* Time & Timer Presets Grid Popup matching uploaded desktop screenshots */}
          {timePickerOpen && (
            <div className="absolute left-0 right-0 top-[53px] bg-[#2B3040] rounded-b-[4px] pt-[7px] pb-[6px] z-40">
              {timeAsClock ? (
                <div className="grid grid-cols-4 gap-[6px]">
                  {TIME_PRESET_SECONDS.map((sec, idx) => {
                    const isLast = idx === TIME_PRESET_SECONDS.length - 1;
                    const targetMs = curMinOpen + (Math.round(sec / 60) + rolloverSlot) * 60_000;
                    const label = formatTzHm(targetMs, tzOffsetMin);
                    const isActive =
                      selectedPresetSec === sec &&
                      Math.max(60, Math.round(tradeDurationSec / 60) * 60) === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          onSetDurationSec(sec);
                          setTimeEditing(false);
                          setTimePickerOpen(false);
                        }}
                        className={`${
                          isLast ? 'col-span-4' : ''
                        } h-[38px] rounded-[4px] border text-[11.5px] font-medium tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#434959] border-white text-white font-semibold'
                            : 'bg-[#434959] border-transparent text-[#F0F3FA] hover:bg-[#4F5669] hover:border-[#6A728A]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col gap-[6px]">
                  {TIMER_PRESET_ROWS.map((row, rowIdx) => (
                    <div key={rowIdx} className="flex gap-[6px]">
                      {row.map((sec) => {
                        const isActive = selectedPresetSec === sec && tradeDurationSec === sec;
                        const weightClass =
                          rowIdx === 2
                            ? sec >= 3600
                              ? 'flex-[1.24]'
                              : 'flex-[0.94]'
                            : 'flex-1';
                        return (
                          <button
                            key={sec}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              onSetDurationSec(sec);
                              setTimeEditing(false);
                              setTimePickerOpen(false);
                            }}
                            className={`${weightClass} h-[38px] min-w-0 rounded-[4px] border text-[11.5px] font-medium tabular-nums flex items-center justify-center whitespace-nowrap transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[#434959] border-white text-white font-semibold'
                                : 'bg-[#434959] border-transparent text-[#F0F3FA] hover:bg-[#4F5669] hover:border-[#6A728A]'
                            }`}
                          >
                            {formatTimerLabel(sec)}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Investment Box */}
        <div className="relative h-[53px]">
          <span className="absolute left-[10px] -top-[5px] px-[5px] bg-[#2B3040] text-[10.5px] font-normal text-[#848CA6] z-10 leading-none">
            {t('investment')}
          </span>
          <div className="border border-[#424961] hover:border-[#555F7E] rounded-[6px] h-[46px] px-[10px] flex items-center justify-between transition-colors">
            <button
              type="button"
              onClick={() => handleInvestStep(-1)}
              aria-label="Decrease investment"
              className="w-[22px] h-[22px] rounded-full bg-[#3C4359] hover:bg-[#4B536E] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Minus className="w-3 h-3 stroke-[2.5]" />
            </button>
            <div className="w-[92px] h-[24px] mx-[6px] px-[4px] py-[2px] flex items-center justify-start gap-1 min-w-0">
              <div className="relative inline-flex items-center min-w-[10px]">
                <span
                  aria-hidden="true"
                  className="invisible whitespace-pre text-[14px] font-medium tabular-nums px-[1px]"
                >
                  {investInputText || '0'}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={investInputText}
                  onFocus={(e) => {
                    setInvestEditing(true);
                    setInvestDraft(investPercentMode ? String(investPercent) : investmentDisplay);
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
                  aria-label="Investment amount"
                  className="absolute inset-0 w-full bg-transparent text-left text-[14px] font-medium text-white tabular-nums focus:outline-none"
                />
              </div>
              <span className="text-[14px] font-medium text-white shrink-0">
                {investPercentMode ? '%' : currencySymbol}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleInvestStep(1)}
              aria-label="Increase investment"
              className="w-[22px] h-[22px] rounded-full bg-[#3C4359] hover:bg-[#4B536E] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3 h-3 stroke-[2.5]" />
            </button>
          </div>
          <div className="flex justify-center -mt-[5px]">
            <button
              type="button"
              onClick={() => {
                setInvestEditing(false);
                onToggleInvestPercentMode();
              }}
              className="px-[6px] bg-[#2B3040] text-[9.5px] font-bold tracking-[0.04em] text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer leading-none"
            >
              {t('switchLabel')}
            </button>
          </div>
        </div>
        </div>

        {/* Payout Summary Row (matching Screenshot 120532 & 120542) */}
        <div className="mb-[13px] flex items-end justify-between text-[12px]">
          <span className="text-[#8E96B0] font-normal leading-none">{t('payout')}</span>
          <span className="flex-1 border-b border-dotted border-[#464E66] mx-2 mb-[2px]" />
          <span className="text-white font-bold tabular-nums text-[12px] leading-none">
            {payoutAmount} {currencySymbol}
          </span>
        </div>

        {dailyLimitBlocked && (
          <div className="mb-2 px-2 py-1.5 rounded-[4px] bg-[#DE4A3F]/15 border border-[#DE4A3F]/40 text-[10px] text-[#FF7B70] font-semibold text-center leading-tight">
            Live daily stop-loss limit reached
          </div>
        )}

        {/* Buy & Sell Buttons (44px height, 10px gap matching Screenshot 022041) */}
        <div data-tutorial-target="buy-sell-controls" className="flex flex-col gap-[10px]">
          <button
            type="button"
            disabled={dailyLimitBlocked}
            onMouseEnter={() => {
              if (!dailyLimitBlocked) onHoverTradeDirection?.('buy');
            }}
            onMouseLeave={() => onHoverTradeDirection?.(null)}
            onClick={() => handlePlaceOrderClick('buy')}
            className="h-[44px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.985] transition-all px-[14px] flex items-center justify-between text-white font-bold text-[14px] cursor-pointer shadow-sm"
          >
            <span>{t('buy')}</span>
            <span className="w-[20px] h-[20px] rounded-full bg-white/25 flex items-center justify-center">
              <ArrowUp className="w-3.5 h-3.5 stroke-[2.6]" />
            </span>
          </button>

          <button
            type="button"
            disabled={dailyLimitBlocked}
            onMouseEnter={() => {
              if (!dailyLimitBlocked) onHoverTradeDirection?.('sell');
            }}
            onMouseLeave={() => onHoverTradeDirection?.(null)}
            onClick={() => handlePlaceOrderClick('sell')}
            className="h-[44px] rounded-[6px] bg-[#DB4635] hover:bg-[#EC5543] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.985] transition-all px-[14px] flex items-center justify-between text-white font-bold text-[14px] cursor-pointer shadow-sm"
          >
            <span>{t('sell')}</span>
            <span className="w-[20px] h-[20px] rounded-full bg-white/25 flex items-center justify-center">
              <ArrowDown className="w-3.5 h-3.5 stroke-[2.6]" />
            </span>
          </button>
        </div>
      </div>

      {/* Bottom Trades & Orders History Panel (210px wide: 146px active + 64px collapsed x 42px height) */}
      <div className="flex-1 w-[210px] bg-[#2B3040] rounded-[6px] flex flex-col min-h-0 overflow-hidden relative">
        {/* Tabs header: Trades (manual) | Orders (pending) */}
        <div className="flex items-stretch shrink-0 h-[42px]">
          <button
            type="button"
            onClick={() => setActiveBottomTab('trades')}
            title={t('trades')}
            aria-label={t('trades')}
            className={`h-[42px] flex items-center justify-center transition-colors cursor-pointer ${
              activeBottomTab === 'trades'
                ? 'flex-1 bg-[#2B3040] border-t-[2px] border-t-[#0095FF] pt-[10px] px-[11px] pb-[12px] gap-[8px] text-white'
                : 'w-[64px] shrink-0 bg-[#303440] hover:bg-[#353A48] rounded-br-[6px] py-[12px] px-[11px] gap-[6px] text-[#DCE1EE]'
            }`}
          >
            {activeBottomTab === 'trades' ? (
              <span className="text-[13px] font-bold tracking-[0.01em] text-white leading-none truncate">
                {t('trades')}
              </span>
            ) : (
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
                className="w-[16px] h-[16px] shrink-0 text-[#DCE1EE]"
              >
                <path
                  d="M2.5 5.2H13M13 5.2L10.3 2.7M13 5.2L10.3 7.7M13.5 10.8H3M3 10.8L5.7 8.3M3 10.8L5.7 13.3"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            <span
              className={`min-w-[18px] h-[18px] px-[5px] rounded-full text-[10.5px] font-bold flex items-center justify-center tabular-nums leading-none shrink-0 ${
                activeBottomTab === 'trades'
                  ? 'bg-[#3E4558] text-[#DCE1EE]'
                  : 'bg-[#43495A] text-[#DCE1EE]'
              }`}
            >
              {openTradesCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveBottomTab('orders')}
            title={t('orders')}
            aria-label={t('orders')}
            className={`h-[42px] flex items-center justify-center transition-colors cursor-pointer ${
              activeBottomTab === 'orders'
                ? 'flex-1 bg-[#2B3040] border-t-[2px] border-t-[#0095FF] pt-[10px] px-[11px] pb-[12px] gap-[8px] text-white'
                : 'w-[64px] shrink-0 bg-[#303440] hover:bg-[#353A48] rounded-bl-[6px] py-[12px] px-[11px] gap-[6px] text-[#DCE1EE]'
            }`}
          >
            {activeBottomTab === 'orders' ? (
              <span className="text-[13px] font-bold tracking-[0.01em] text-white leading-none truncate">
                {t('orders')}
              </span>
            ) : (
              <Clock className="w-[16px] h-[16px] stroke-[2.2] text-[#DCE1EE] shrink-0" />
            )}
            <span
              className={`min-w-[18px] h-[18px] px-[5px] rounded-full text-[10.5px] font-bold flex items-center justify-center tabular-nums leading-none shrink-0 ${
                activeBottomTab === 'orders'
                  ? 'bg-[#3E4558] text-[#DCE1EE]'
                  : 'bg-[#43495A] text-[#DCE1EE]'
              }`}
            >
              {orders.length}
            </span>
          </button>
        </div>

        {/* Content body */}
        <div className="flex-1 flex flex-col overflow-y-auto dark-scroll">
          {displayedList.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center px-4 pb-5">
              <div className="w-[62px] h-[62px] rounded-full bg-[#3A4052] flex items-center justify-center shrink-0 mb-[14px]">
                <img
                  src="/assets/icons/icon_orders_empty.png"
                  alt="Empty list"
                  className="w-[28px] h-[26px] object-contain"
                />
              </div>
              <p className="text-[12.5px] font-normal text-[#8E96AF] text-center leading-[1.4] max-w-[178px]">
                {activeBottomTab === 'orders'
                  ? 'Order list is empty. Create a pending trade using the form above.'
                  : 'Trade list is empty. Click Buy or Sell above to place a trade.'}
              </p>
            </div>
          ) : (
            <div className="flex flex-col">
              {groupedByDate.map((group) => (
                <div key={group.dateLabel} className="flex flex-col">
                  {/* Compact Date Group Divider */}
                  <div className="flex items-center justify-center gap-[7px] pt-[12px] pb-[8px] border-b border-[#343A4E]/75">
                    <span className="text-[10.5px] font-bold tracking-[0.04em] text-[#8F97B0] uppercase leading-none">
                      {group.dateLabel}
                    </span>
                    <span className="min-w-[18px] h-[18px] px-[5px] rounded-full bg-[#43495A] text-[10.5px] font-bold text-[#DCE1EE] flex items-center justify-center tabular-nums leading-none">
                      {group.items.length}
                    </span>
                  </div>

                    {/* Trade Rows (186.69 x 37.94 inner block with 19px left padding, 8px row margin matching Screenshots 021938, 022000, 022019) */}
                    <div className="divide-y divide-[#343A4E]/75">
                      {group.items.map((t) => {
                        const pairObj = allPairs.find((p) => p.id === t.pairId) ?? activePair;
                        const refPrice = t.pairId === activePair.id ? currentPrice : t.entryPrice;
                        const isOpen = t.status === 'open';
                        const isWinning =
                          t.status === 'won' ||
                          (isOpen &&
                            ((t.direction === 'buy' && refPrice > t.entryPrice) ||
                              (t.direction === 'sell' && refPrice < t.entryPrice)));
                        const isDraw =
                          t.status === 'won' || t.status === 'lost'
                            ? t.profit === 0
                            : refPrice === t.entryPrice;

                        const totalReturn = (t.amount * (1 + t.payoutRate / 100)).toFixed(2);
                        const resultLabel =
                          t.status === 'won'
                            ? `+${totalReturn} ${currencySymbol}`
                            : t.status === 'lost'
                            ? t.profit === 0
                              ? `${t.amount.toFixed(2)} ${currencySymbol}`
                              : `0.00 ${currencySymbol}`
                            : isWinning
                            ? `+${totalReturn} ${currencySymbol}`
                            : isDraw
                            ? `${t.amount.toFixed(2)} ${currencySymbol}`
                            : `0.00 ${currencySymbol}`;

                        const durationSec = Math.max(
                          1,
                          Math.round((t.expiryTime - t.openTime) / 1000)
                        );
                        const remMs = Math.max(0, t.expiryTime - utcNowMs);
                        const rightTimerText = isOpen
                          ? formatCountdown(remMs)
                          : t.status === 'pending'
                          ? formatTzHm(t.expiryTime, tzOffsetMin)
                          : formatHmsDuration(durationSec);

                        const isExpanded = Boolean(expandedTradeIds[t.id]);

                        return (
                          <div key={t.id} className="px-[11.5px] py-[10px] hover:bg-[#31374A]/60 transition-colors">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedTradeIds((prev) => ({
                                  ...prev,
                                  [t.id]: !prev[t.id],
                                }))
                              }
                              className="relative w-full pl-[19px] min-h-[38px] text-left flex flex-col cursor-pointer"
                            >
                              {/* Left Chevron aligned in 19px left gutter */}
                              <ChevronDown
                                className={`w-[12px] h-[12px] text-[#8E96B0] absolute left-0 top-[2px] transition-transform ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                              />

                              {/* Top row: Asset Flag + Name + Duration/Countdown (12px Roboto, #FFFFFF) */}
                              <div className="flex items-center justify-between gap-1 h-[16px]">
                                <div className="flex items-center gap-[6px] min-w-0">
                                  <img
                                    src={pairObj.icon}
                                    alt={t.symbol}
                                    className="w-[16px] h-[16px] object-contain shrink-0"
                                  />
                                  <span className="text-[12px] font-bold text-white truncate leading-[16px]">
                                    {t.symbol}
                                  </span>
                                </div>

                                <span className="ml-auto text-[12px] font-normal tabular-nums shrink-0 leading-[16px] text-white">
                                  {rightTimerText}
                                </span>
                              </div>

                              {/* Bottom row: Direction Arrow + Invested Amount | Payout / 0.00 (167.7 x 14, margin-top 8px, 12px Roboto) */}
                              <div className="mt-[8px] h-[14px] flex items-center justify-between">
                                <div className="flex items-center gap-[6px]">
                                  <span
                                    className={`w-[14px] h-[14px] rounded-full flex items-center justify-center shrink-0 ${
                                      t.direction === 'buy' ? 'bg-[#0FAF59]/20 text-[#0FAF59]' : 'bg-[#EC5543]/20 text-[#EC5543]'
                                    }`}
                                  >
                                    {t.direction === 'buy' ? (
                                      <ArrowUp className="w-[9px] h-[9px] stroke-[2.8]" />
                                    ) : (
                                      <ArrowDown className="w-[9px] h-[9px] stroke-[2.8]" />
                                    )}
                                  </span>
                                  <span
                                    className={`text-[12px] font-medium tabular-nums leading-[14px] ${
                                      t.direction === 'buy' ? 'text-[#0FAF59]' : 'text-[#EC5543]'
                                    }`}
                                  >
                                    {t.amount} {currencySymbol}
                                  </span>
                                </div>

                                <span
                                  className={`ml-auto text-[12px] font-medium tabular-nums leading-[14px] ${
                                    settings.hideTradeResults
                                      ? 'text-[#9EA6BE]'
                                      : t.status === 'lost' || (!isWinning && !isDraw && isOpen)
                                      ? 'text-[#EC5543]'
                                      : isWinning
                                      ? 'text-[#0FAF59]'
                                      : 'text-[#9EA6BE]'
                                  }`}
                                >
                                  {settings.hideTradeResults ? '••••' : resultLabel}
                                </span>
                              </div>
                            </button>

                            {/* Expanded Line Chart + Full Trade Metadata (matching screenshot) */}
                            {isExpanded && (
                              <div className="pt-1">
                                <TradeMiniLineChart
                                  trade={t}
                                  currentRefPrice={refPrice}
                                  isWinning={isWinning}
                                />

                                <div className="space-y-1.5 text-[10.5px] leading-snug tabular-nums">
                                  <div>
                                    <div className="text-[#7D859F] text-[10px]">ID:</div>
                                    <div className="text-[#E6EAF5] font-medium break-all leading-tight">
                                      {t.id}
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-[#7D859F] text-[10px]">Trade Pair:</div>
                                    <div className="text-white font-semibold">
                                      {t.symbol} · {t.payoutRate}%
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-[#7D859F] text-[10px]">Open Price:</div>
                                    <div className="text-white font-bold font-mono-num">
                                      {t.entryPrice.toFixed(pairObj.decimals)}
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-[#7D859F] text-[10px]">
                                      {isOpen ? 'Current Price:' : 'Close Price:'}
                                    </div>
                                    <div className="text-white font-bold font-mono-num">
                                      {(t.closePrice ?? refPrice).toFixed(pairObj.decimals)}
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-[#7D859F] text-[10px]">Open time:</div>
                                    <div className="text-[#E6EAF5] font-medium font-mono-num">
                                      {formatTzFullTimestamp(t.openTime, tzOffsetMin)}
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-[#7D859F] text-[10px]">Close Time:</div>
                                    <div className="text-[#E6EAF5] font-medium font-mono-num">
                                      {formatTzFullTimestamp(t.expiryTime, tzOffsetMin)}
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-[#7D859F] text-[10px]">Duration:</div>
                                    <div className="text-[#E6EAF5] font-semibold font-mono-num">
                                      {formatHmsDuration(durationSec)}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      {/* Trade Confirmation Modal when 1-click trade is disabled */}
      {pendingConfirmDir && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-[300px] bg-[#212534] border border-[#353C54] rounded-[8px] p-4 shadow-2xl">
            <h3 className="text-[15px] font-bold text-white mb-3">
              {t('confirmTradeTitle')}
            </h3>
            <div className="space-y-2 text-[12px] mb-4">
              <div className="flex justify-between">
                <span className="text-[#8E96B0]">{t('tradePair')}</span>
                <span className="font-bold text-white">{activePair.symbol}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8E96B0]">{t('directionLabel')}:</span>
                <span
                  className={`font-bold uppercase ${
                    pendingConfirmDir === 'buy' ? 'text-[#0FAF59]' : 'text-[#EC5543]'
                  }`}
                >
                  {pendingConfirmDir === 'buy' ? t('buy') : t('sell')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8E96B0]">{t('investment')}:</span>
                <span className="font-bold text-white tabular-nums">
                  {effectiveStakeDisplay} {currencySymbol}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8E96B0]">{t('payout')}:</span>
                <span className="font-bold text-[#0FAF59] tabular-nums">
                  {payoutAmount} {currencySymbol}
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirmDir(null)}
                className="flex-1 h-[36px] rounded-[5px] bg-[#363C51] hover:bg-[#464F68] text-white text-[12.5px] font-bold cursor-pointer"
              >
                {t('cancelBtn')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const dir = pendingConfirmDir;
                  setPendingConfirmDir(null);
                  executeTradeDirect(dir);
                }}
                className={`flex-1 h-[36px] rounded-[5px] text-white text-[12.5px] font-bold cursor-pointer ${
                  pendingConfirmDir === 'buy'
                    ? 'bg-[#0FAF59] hover:bg-[#13C264]'
                    : 'bg-[#EC5543] hover:bg-[#F76452]'
                }`}
              >
                {t('confirmBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
