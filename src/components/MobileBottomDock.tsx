import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Minus, Plus, ArrowUp, ArrowDown, Loader2 } from 'lucide-react';
import { AssetPair } from '../types/trading';
import { SidebarSection } from './LeftSidebar';
import { useSettings, formatTzHm } from '../context/SettingsContext';
import { MobileBottomNav, MobileNavKey } from './MobileBottomNav';

// Exact 3x4 preset grids matching mobile TIMER & TIME screenshots
const MOBILE_TIMER_PRESETS = [
  5, 10, 15,
  30, 60, 120,
  300, 600, 900,
  1800, 3600, 7200,
];

const MOBILE_CLOCK_OFFSETS_MIN = [
  1, 2, 3,
  4, 5, 10,
  15, 30, 45,
  60, 120, 240,
];

interface MobileBottomDockProps {
  activePair: AssetPair;
  utcNowMs: number;
  tradeDurationSec: number;
  timeAsClock: boolean;
  expiryTimestampMs: number;
  investment: number;
  investPercent: number;
  investPercentMode: boolean;
  pendingTrade: boolean;
  accountBalance: number;
  currencySymbol: string;
  dailyLimitBlocked?: boolean;
  activeSection: SidebarSection;
  helpOpen?: boolean;
  onOpenPairPicker: () => void;
  onTogglePending: () => void;
  onToggleTimeMode: () => void;
  onSetDurationSec: (sec: number) => void;
  onChangeDuration: (deltaSec: number) => void;
  onChangeInvestment: (newVal: number) => void;
  onChangeInvestPercent: (newPct: number) => void;
  onToggleInvestPercentMode: () => void;
  onPlaceTrade: (direction: 'buy' | 'sell') => void;
  onSelectSection: (section: SidebarSection) => void;
  onMobileNavSelect?: (key: MobileNavKey) => void;
}

export const MobileBottomDock: React.FC<MobileBottomDockProps> = ({
  activePair,
  utcNowMs,
  tradeDurationSec,
  timeAsClock,
  expiryTimestampMs,
  investment,
  investPercent,
  investPercentMode,
  pendingTrade,
  accountBalance,
  currencySymbol,
  dailyLimitBlocked,
  activeSection,
  helpOpen = false,
  onOpenPairPicker,
  onTogglePending,
  onToggleTimeMode,
  onSetDurationSec,
  onChangeDuration,
  onChangeInvestment,
  onChangeInvestPercent,
  onToggleInvestPercentMode,
  onPlaceTrade,
  onSelectSection,
  onMobileNavSelect,
}) => {
  const { settings, t } = useSettings();
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [timeEditing, setTimeEditing] = useState(false);
  const [investEditing, setInvestEditing] = useState(false);
  const [submittingDir, setSubmittingDir] = useState<'buy' | 'sell' | null>(null);
  const submitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (submitTimerRef.current !== null) {
        window.clearTimeout(submitTimerRef.current);
      }
    };
  }, []);

  const handleTradePress = (dir: 'buy' | 'sell') => {
    if (dailyLimitBlocked || submittingDir) return;
    setSubmittingDir(dir);
    onPlaceTrade(dir);
    if (submitTimerRef.current !== null) {
      window.clearTimeout(submitTimerRef.current);
    }
    submitTimerRef.current = window.setTimeout(() => {
      setSubmittingDir(null);
      submitTimerRef.current = null;
    }, 320);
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

  const formatTimerHms = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  const formatTimerButton = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  const displayTime = timeAsClock
    ? formatTzHm(expiryTimestampMs, settings.timezoneOffsetMin)
    : formatTimerHms(tradeDurationSec);

  const investmentDisplay =
    Math.abs(investment - Math.round(investment)) < 0.005
      ? String(Math.round(investment))
      : investment.toFixed(2);
  const [timeDraft, setTimeDraft] = useState(displayTime);
  const [investDraft, setInvestDraft] = useState(
    investPercentMode ? String(investPercent) : investmentDisplay
  );
  const activeInvestText = investEditing
    ? investDraft
    : investPercentMode
    ? String(investPercent)
    : investmentDisplay;
  const timeBoxRef = useRef<HTMLDivElement>(null);
  const timeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!timeEditing) setTimeDraft(displayTime);
  }, [displayTime, timeEditing]);

  useEffect(() => {
    if (!investEditing) {
      setInvestDraft(investPercentMode ? String(investPercent) : investmentDisplay);
    }
  }, [investmentDisplay, investPercent, investPercentMode, investEditing]);

  useEffect(() => {
    if (!timePickerOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (timeBoxRef.current && !timeBoxRef.current.contains(e.target as Node)) {
        setTimePickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [timePickerOpen]);

  const commitTimeDraft = () => {
    setTimeEditing(false);
    const raw = timeDraft.trim().toLowerCase();
    if (!raw) return;
    if (timeAsClock) {
      const m = raw.match(/^(\d{1,2}):(\d{2})$/);
      if (m) {
        const hh = Math.min(23, Math.max(0, parseInt(m[1], 10)));
        const mm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
        const tzMin = settings.timezoneOffsetMin;
        const nowShifted = utcNowMs + tzMin * 60_000;
        const nowD = new Date(nowShifted);
        let targetShifted = Date.UTC(nowD.getUTCFullYear(), nowD.getUTCMonth(), nowD.getUTCDate(), hh, mm, 0);
        if (targetShifted <= nowShifted) targetShifted += 86_400_000;
        const targetMs = targetShifted - tzMin * 60_000;
        const curMinOpenNow = Math.floor(utcNowMs / 60_000) * 60_000;
        const rolloverOffsetSec = utcNowMs - curMinOpenNow >= 30_000 ? 60 : 0;
        onSetDurationSec(
          Math.max(60, Math.min(14400, Math.round((targetMs - curMinOpenNow) / 1000) - rolloverOffsetSec))
        );
        return;
      }
    }
    const hms = raw.match(/^(\d{1,2}):(\d{1,2}):(\d{1,2})$/);
    if (hms) {
      const total =
        parseInt(hms[1], 10) * 3600 +
        parseInt(hms[2], 10) * 60 +
        parseInt(hms[3], 10);
      onSetDurationSec(Math.max(5, Math.min(14400, total)));
      return;
    }
    const ms = raw.match(/^(\d+):(\d{1,2})$/);
    if (ms) {
      const total = parseInt(ms[1], 10) * 60 + parseInt(ms[2], 10);
      onSetDurationSec(Math.max(5, Math.min(14400, total)));
      return;
    }
    const num = parseFloat(raw.replace('m', ''));
    if (!Number.isNaN(num) && num > 0) {
      const sec = raw.includes('s') ? Math.round(num) : Math.round(num * 60);
      onSetDurationSec(Math.max(5, Math.min(14400, sec)));
    }
  };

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

  const curMinOpen = Math.floor(utcNowMs / 60_000) * 60_000;
  const rolloverSlot = utcNowMs - curMinOpen >= 30_000 ? 1 : 0;

  return (
    <div className="flex md:hidden flex-col w-full max-w-full bg-[#2B3040] shrink-0 select-none z-30">
      {/* Mobile Trade Ticket */}
      <div className="mob-dock-inner px-2 min-[340px]:px-3 pt-2 min-[340px]:pt-2.5 pb-2 min-[340px]:pb-2.5 flex flex-col gap-2 min-[340px]:gap-2.5">
        {/* Row 1: Pair Selector + PENDING TRADE */}
        <div className="flex flex-wrap min-[340px]:flex-nowrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
          <button
            type="button"
            onClick={onOpenPairPicker}
            className="mob-press flex items-center gap-1 min-[340px]:gap-1.5 min-w-0 flex-1 max-w-full cursor-pointer"
          >
            <img
              src={activePair.largeIcon ?? activePair.icon}
              alt={activePair.symbol}
              className="w-[18px] h-[17px] min-[340px]:w-[22px] min-[340px]:h-[20px] object-contain shrink-0"
            />
            <span className="text-[12.5px] min-[340px]:text-[14px] font-bold text-white truncate min-w-0">
              {activePair.symbol}
            </span>
            <span className="text-[12.5px] min-[340px]:text-[14px] font-bold text-[#FF8A00] tabular-nums shrink-0 ml-0.5">
              {activePair.payout}%
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#D6DBE8] shrink-0" />
          </button>

          <div className="flex items-center gap-1.5 min-[340px]:gap-2 shrink-0 ml-auto">
            <span className="text-[10.5px] min-[340px]:text-[11px] font-bold tracking-[0.02em] text-[#2B99FF] whitespace-nowrap">
              {t('pendingTrade')}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={pendingTrade}
              aria-label="Toggle pending trade"
              onClick={onTogglePending}
              className={`mob-press w-[34px] h-[21px] min-[340px]:w-[36px] min-[340px]:h-[22px] rounded-full border-[1.5px] border-[#0085FC] transition-colors duration-200 relative cursor-pointer shrink-0 ${
                pendingTrade
                  ? 'bg-[#0085FC]/20'
                  : 'bg-transparent hover:bg-[#0085FC]/10'
              }`}
            >
              <span
                className={`absolute top-1/2 -translate-y-1/2 left-[2.5px] w-[13px] h-[13px] min-[340px]:w-[14px] min-[340px]:h-[14px] rounded-full transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  pendingTrade
                    ? 'translate-x-[13px] min-[340px]:translate-x-[14px] bg-[#2B99FF]'
                    : 'translate-x-0 bg-[#0085FC]'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Row 2: Time & Investment side-by-side */}
        <div
          data-tutorial-target="trade-settings"
          className="grid grid-cols-1 min-[240px]:grid-cols-2 gap-2 min-[340px]:gap-3 min-w-0"
        >
          {/* Time Box (exact reference match) */}
          <div className="relative pt-1.5 min-w-0" ref={timeBoxRef}>
            <span className="absolute left-2.5 min-[340px]:left-3 top-[1px] px-1 min-[340px]:px-1.5 bg-[#2B3040] text-[10.5px] min-[340px]:text-[11px] font-normal text-[#6B6F7A] z-10 leading-none truncate max-w-[calc(100%-16px)] pointer-events-none">
              {timeAsClock ? t('timeLabel') : t('timerLabel')}
            </span>
            <div
              onClick={() => {
                if (!timeEditing) {
                  setTimePickerOpen((v) => !v);
                }
              }}
              className={`mob-dock-input-box mob-press border rounded-[6px] h-[40px] min-[340px]:h-[44px] px-3 flex items-center justify-start cursor-pointer min-w-0 transition-colors focus-within:border-[#2B99FF] ${
                timePickerOpen || timeEditing
                  ? 'border-[#2B99FF]'
                  : 'border-[#555966] hover:border-[#6D7282]'
              }`}
            >
              {timeEditing ? (
                <input
                  ref={timeInputRef}
                  type="text"
                  value={timeDraft}
                  onChange={(e) => setTimeDraft(e.target.value)}
                  onBlur={commitTimeDraft}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      commitTimeDraft();
                      setTimePickerOpen(false);
                      e.currentTarget.blur();
                    }
                  }}
                  aria-label="Trade time"
                  className="w-full min-w-0 bg-transparent text-left text-[15px] leading-none tracking-[0.01em] font-semibold font-['Roboto',Arial,Helvetica,sans-serif] text-white tabular-nums focus:text-white focus:outline-none cursor-text"
                />
              ) : (
                <span
                  aria-label="Trade time"
                  className="text-left text-[15px] leading-none tracking-[0.01em] font-semibold font-['Roboto',Arial,Helvetica,sans-serif] text-white tabular-nums whitespace-nowrap select-none"
                >
                  {displayTime}
                </span>
              )}
            </div>

            {timePickerOpen && (
              <div className="mob-fade-pop absolute left-0 bottom-[calc(100%+10px)] w-[198px] max-w-[calc(100vw-20px)] max-h-[min(320px,60dvh)] overflow-y-auto no-scrollbar bg-[#232836] border border-[#2F364A] rounded-[8px] shadow-[0_12px_32px_rgba(0,0,0,0.58)] p-[10px] z-50 font-['Roboto',Arial,Helvetica,sans-serif]">
                {/* Downward triangle caret pointing to Timer/Time box */}
                <span
                  aria-hidden="true"
                  className="absolute -bottom-[5px] left-[38px] w-[10px] h-[10px] bg-[#232836] border-r border-b border-[#2F364A] rotate-45 pointer-events-none"
                />

                {/* Top Segmented Tabs: TIMER | TIME */}
                <div className="flex h-[28px] rounded-[5px] overflow-hidden bg-[#32384B] mb-[10px]">
                  <button
                    type="button"
                    onClick={() => {
                      if (timeAsClock) onToggleTimeMode();
                    }}
                    className={`flex-1 h-full text-[11px] font-bold tracking-[0.04em] uppercase transition-colors cursor-pointer ${
                      !timeAsClock
                        ? 'bg-[#0277E8] text-white'
                        : 'bg-[#32384B] hover:bg-[#3B4258] text-[#D8DFEE]'
                    }`}
                  >
                    TIMER
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!timeAsClock) onToggleTimeMode();
                    }}
                    className={`flex-1 h-full text-[11px] font-bold tracking-[0.04em] uppercase transition-colors cursor-pointer ${
                      timeAsClock
                        ? 'bg-[#0277E8] text-white'
                        : 'bg-[#32384B] hover:bg-[#3B4258] text-[#D8DFEE]'
                    }`}
                  >
                    TIME
                  </button>
                </div>

                {/* 3x4 Preset Grid matching uploaded TIMER & TIME screenshots */}
                <div className="grid grid-cols-3 gap-[6px]">
                  {!timeAsClock
                    ? MOBILE_TIMER_PRESETS.map((sec) => {
                        const isSelected = tradeDurationSec === sec;
                        return (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => {
                              onSetDurationSec(sec);
                              setTimeEditing(false);
                              setTimePickerOpen(false);
                            }}
                            className={`h-[34px] rounded-[5px] text-[11px] font-semibold tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#0277E8] text-white font-bold'
                                : 'bg-[#434959] hover:bg-[#4F5669] text-[#F0F3FA]'
                            }`}
                          >
                            {formatTimerButton(sec)}
                          </button>
                        );
                      })
                    : MOBILE_CLOCK_OFFSETS_MIN.map((offsetMin) => {
                        const sec = offsetMin * 60;
                        const isSelected = Math.max(60, Math.round(tradeDurationSec / 60) * 60) === sec;
                        const clockLabel = formatTzHm(
                          curMinOpen + (offsetMin + rolloverSlot) * 60_000,
                          settings.timezoneOffsetMin
                        );
                        return (
                          <button
                            key={offsetMin}
                            type="button"
                            onClick={() => {
                              onSetDurationSec(sec);
                              setTimeEditing(false);
                              setTimePickerOpen(false);
                            }}
                            className={`h-[34px] rounded-[5px] text-[11.5px] font-semibold tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#0277E8] text-white font-bold'
                                : 'bg-[#434959] hover:bg-[#4F5669] text-[#F0F3FA]'
                            }`}
                          >
                            {clockLabel}
                          </button>
                        );
                      })}
                </div>

                {/* Full-width Set manually button */}
                <button
                  type="button"
                  onClick={() => {
                    setTimePickerOpen(false);
                    setTimeDraft(displayTime);
                    setTimeEditing(true);
                    window.requestAnimationFrame(() => {
                      timeInputRef.current?.focus();
                      timeInputRef.current?.select();
                    });
                  }}
                  className="w-full h-[34px] mt-[8px] rounded-[5px] bg-[#434959] hover:bg-[#4F5669] active:scale-[0.99] text-[12px] font-semibold text-white flex items-center justify-center transition-all cursor-pointer"
                >
                  Set manually
                </button>
              </div>
            )}
          </div>

          {/* Investment Box (exact reference match) */}
          <div className="relative pt-1.5 min-w-0">
            <span className="absolute left-2.5 min-[340px]:left-3 top-[1px] px-1 min-[340px]:px-1.5 bg-[#2B3040] text-[10.5px] min-[340px]:text-[11px] font-normal text-[#6B6F7A] z-10 leading-none truncate max-w-[calc(100%-16px)] pointer-events-none">
              {t('investment')}
            </span>
            <div className="relative">
              <div className="mob-dock-input-box border border-[#555966] hover:border-[#6D7282] focus-within:border-[#2B99FF] transition-colors rounded-[6px] h-[40px] min-[340px]:h-[44px] px-1.5 min-[340px]:px-2.5 flex items-center justify-between gap-1.5 min-w-0 overflow-hidden">
                <div className="flex items-center gap-1.5 min-[340px]:gap-2 min-w-0 flex-1 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => handleInvestStep(-1)}
                    aria-label="Decrease investment"
                    className="mob-press-strong w-[22px] h-[22px] min-[340px]:w-[24px] min-[340px]:h-[24px] rounded-full bg-[#414553] hover:bg-[#4F5464] text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                  >
                    <Minus className="w-3 h-3 min-[340px]:w-3.5 min-[340px]:h-3.5 stroke-[2.5]" />
                  </button>
                <div className="flex items-center justify-start gap-1 min-w-0 overflow-hidden">
                  <div className="inline-grid items-center min-w-0">
                    <span
                      aria-hidden="true"
                      className="col-start-1 row-start-1 invisible whitespace-pre text-[13px] min-[340px]:text-[15px] font-bold tabular-nums px-0.5"
                    >
                      {activeInvestText || '0'}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={activeInvestText}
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
                      aria-label="Mobile investment amount"
                      className="col-start-1 row-start-1 w-full min-w-0 bg-transparent text-left text-[13px] min-[340px]:text-[15px] font-bold text-white tabular-nums focus:outline-none"
                    />
                  </div>
                  <span className="text-[12.5px] min-[340px]:text-[15px] font-bold text-white shrink-0">
                    {investPercentMode ? '%' : currencySymbol}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleInvestStep(1)}
                aria-label="Increase investment"
                className="mob-press-strong w-[22px] h-[22px] min-[340px]:w-[24px] min-[340px]:h-[24px] rounded-full bg-[#414553] hover:bg-[#4F5464] text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <Plus className="w-3 h-3 min-[340px]:w-3.5 min-[340px]:h-3.5 stroke-[2.5]" />
              </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInvestEditing(false);
                  onToggleInvestPercentMode();
                }}
                className="mob-press absolute left-1/2 -translate-x-1/2 bottom-0 translate-y-1/2 px-1.5 min-[340px]:px-2 bg-[#2B3040] text-[10px] min-[340px]:text-[10.5px] font-bold tracking-[0.03em] leading-none text-[#2B99FF] hover:text-[#55AEFF] transition-colors cursor-pointer whitespace-nowrap z-10"
              >
                {t('switchLabel')}
              </button>
            </div>
          </div>
        </div>

        {/* Row 3: Payout (and Investment row directly underneath when in % mode) */}
        <div className="flex flex-col gap-1 pt-1 min-w-0">
          <div className="flex items-end justify-between text-[12px] min-[340px]:text-[13px] min-w-0 gap-1">
            <span className="text-[#95959D] font-normal shrink-0">{t('payout')}</span>
            <span className="flex-1 min-w-[8px] border-b border-dotted border-[#464A58] mx-1.5 min-[340px]:mx-2 mb-[4px]" />
            <span className="text-white font-bold tabular-nums text-[12.5px] min-[340px]:text-[13.5px] whitespace-nowrap shrink-0">
              {payoutAmount} {currencySymbol}
            </span>
          </div>
          {investPercentMode && (
            <div className="flex items-end justify-between text-[12px] min-[340px]:text-[13px] min-w-0 gap-1">
              <span className="text-[#95959D] font-normal shrink-0">{t('investment')}</span>
              <span className="flex-1 min-w-[8px] border-b border-dotted border-[#464A58] mx-1.5 min-[340px]:mx-2 mb-[4px]" />
              <span className="text-[#E6EAF2] font-semibold tabular-nums text-[12px] min-[340px]:text-[13px] whitespace-nowrap shrink-0">
                {effectiveStakeDisplay} {currencySymbol}
              </span>
            </div>
          )}
        </div>

        {/* Row 4: Side-by-side Buy & Sell (exact reference colors & proportions) */}
        <div
          data-tutorial-target="buy-sell-controls"
          className="grid grid-cols-2 gap-2 min-[340px]:gap-3 pt-0.5 min-w-0"
        >
          <button
            type="button"
            disabled={dailyLimitBlocked || submittingDir !== null}
            onClick={() => handleTradePress('buy')}
            className={`mob-dock-action-btn mob-press-strong h-[42px] min-[340px]:h-[44px] min-w-0 rounded-[6px] bg-[#0FAF59] hover:bg-[#12BD61] active:bg-[#0D9D50] disabled:cursor-not-allowed transition-all px-2.5 min-[340px]:px-3.5 flex items-center justify-between gap-1 text-white font-bold text-[13.5px] min-[340px]:text-[15px] cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.1)] ${
              dailyLimitBlocked
                ? 'opacity-50'
                : submittingDir === 'sell'
                ? 'opacity-70'
                : ''
            }`}
          >
            <span className="truncate">{t('buy')}</span>
            <span className="w-[20px] h-[20px] min-[340px]:w-[22px] min-[340px]:h-[22px] rounded-full bg-[#57C78B] flex items-center justify-center shrink-0">
              {submittingDir === 'buy' ? (
                <Loader2 className="w-3 h-3 min-[340px]:w-3.5 min-[340px]:h-3.5 animate-spin stroke-[2.7] text-white" />
              ) : (
                <ArrowUp className="w-3 h-3 min-[340px]:w-3.5 min-[340px]:h-3.5 stroke-[2.7] text-white" />
              )}
            </span>
          </button>

          <button
            type="button"
            disabled={dailyLimitBlocked || submittingDir !== null}
            onClick={() => handleTradePress('sell')}
            className={`mob-dock-action-btn mob-press-strong h-[42px] min-[340px]:h-[44px] min-w-0 rounded-[6px] bg-[#DB4635] hover:bg-[#E45140] active:bg-[#C63D2D] disabled:cursor-not-allowed transition-all px-2.5 min-[340px]:px-3.5 flex items-center justify-between gap-1 text-white font-bold text-[13.5px] min-[340px]:text-[15px] cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.1)] ${
              dailyLimitBlocked
                ? 'opacity-50'
                : submittingDir === 'buy'
                ? 'opacity-70'
                : ''
            }`}
          >
            <span className="truncate">{t('sell')}</span>
            <span className="w-[20px] h-[20px] min-[340px]:w-[22px] min-[340px]:h-[22px] rounded-full bg-[#E67E72] flex items-center justify-center shrink-0">
              {submittingDir === 'sell' ? (
                <Loader2 className="w-3 h-3 min-[340px]:w-3.5 min-[340px]:h-3.5 animate-spin stroke-[2.7] text-white" />
              ) : (
                <ArrowDown className="w-3 h-3 min-[340px]:w-3.5 min-[340px]:h-3.5 stroke-[2.7] text-white" />
              )}
            </span>
          </button>
        </div>
      </div>

      {/* Exact 5-Icon Bottom Nav Bar with badges 5 & 4 */}
      <MobileBottomNav
        activeSection={activeSection}
        helpOpen={helpOpen}
        onSelect={(key) => {
          if (onMobileNavSelect) {
            onMobileNavSelect(key);
          } else {
            onSelectSection(key === 'help' ? 'support' : key);
          }
        }}
      />
    </div>
  );
};

