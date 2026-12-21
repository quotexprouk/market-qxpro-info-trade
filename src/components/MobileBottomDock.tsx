import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Clock, Minus, Plus, ArrowUp, ArrowDown } from 'lucide-react';
import { AssetPair } from '../types/trading';
import { SidebarSection } from './LeftSidebar';
import { useSettings, formatTzHm } from '../context/SettingsContext';
import { MobileBottomNav, MobileNavKey } from './MobileBottomNav';

const MOBILE_TIME_PRESETS = [
  60, 120, 180, 240,
  300, 600, 900, 1800,
  2700, 3600, 7200, 10800,
  14400,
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

  const effectiveStake = investPercentMode
    ? Number(((Math.max(0, accountBalance) * investPercent) / 100).toFixed(2))
    : investment;
  const payoutRaw = effectiveStake * (1 + activePair.payout / 100);
  const payoutAmount =
    Math.abs(payoutRaw - Math.round(payoutRaw)) < 0.005
      ? String(Math.round(payoutRaw))
      : payoutRaw.toFixed(2);

  const formatDuration = (sec: number) => {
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
    : formatDuration(tradeDurationSec);

  const investmentDisplay =
    Math.abs(investment - Math.round(investment)) < 0.005
      ? String(Math.round(investment))
      : investment.toFixed(2);

  const [timeDraft, setTimeDraft] = useState(displayTime);
  const [investDraft, setInvestDraft] = useState(
    investPercentMode ? String(investPercent) : investmentDisplay
  );
  const timeBoxRef = useRef<HTMLDivElement>(null);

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
    const ms = raw.match(/^(\d+):(\d{1,2})$/);
    if (ms) {
      const total = parseInt(ms[1], 10) * 60 + parseInt(ms[2], 10);
      if (total >= 5) onSetDurationSec(total);
      return;
    }
    const num = parseFloat(raw.replace('m', ''));
    if (!Number.isNaN(num) && num > 0) {
      onSetDurationSec(Math.round(num * 60));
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
    <div className="flex md:hidden flex-col w-full max-w-full overflow-hidden bg-[#2B3040] shrink-0 select-none z-30 border-t border-[#32384B]">
      {/* Mobile Trade Ticket matching IMG_0290_8abcec74.PNG */}
      <div className="px-2 min-[340px]:px-3 pt-2 min-[340px]:pt-2.5 pb-2 min-[340px]:pb-2.5 flex flex-col gap-2 min-[340px]:gap-2.5">
        {/* Row 1: Pair Selector + PENDING TRADE */}
        <div className="flex flex-wrap min-[340px]:flex-nowrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
          <button
            type="button"
            onClick={onOpenPairPicker}
            className="flex items-center gap-1 min-[340px]:gap-1.5 min-w-0 flex-1 max-w-full cursor-pointer"
          >
            <img
              src={activePair.largeIcon ?? activePair.icon}
              alt={activePair.symbol}
              className="w-[18px] h-[17px] min-[340px]:w-[22px] min-[340px]:h-[20px] object-contain shrink-0"
            />
            <span className="text-[12.5px] min-[340px]:text-[14px] font-bold text-white truncate min-w-0">
              {activePair.symbol}
            </span>
            <span className="text-[12.5px] min-[340px]:text-[14px] font-bold text-[#F5A623] tabular-nums shrink-0 ml-0.5">
              {activePair.payout}%
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#D6DBE8] shrink-0" />
          </button>

          <div className="flex items-center gap-1.5 min-[340px]:gap-2 shrink-0 ml-auto">
            <span className="text-[10px] min-[340px]:text-[11px] font-bold tracking-[0.03em] text-[#0095FF] whitespace-nowrap">
              {t('pendingTrade')}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={pendingTrade}
              aria-label="Toggle pending trade"
              onClick={onTogglePending}
              className={`w-[36px] h-[20px] rounded-full border transition-all duration-150 relative cursor-pointer shrink-0 ${
                pendingTrade
                  ? 'bg-[#0095FF]/30 border-[#0095FF]'
                  : 'bg-[#1A1E2B] border-[#0095FF]/75 hover:border-[#0095FF]'
              }`}
            >
              <span
                className={`absolute top-1/2 -translate-y-1/2 w-[14px] h-[14px] rounded-full transition-all duration-150 ${
                  pendingTrade
                    ? 'left-[18px] bg-[#0095FF] shadow-[0_0_6px_rgba(0,149,255,0.6)]'
                    : 'left-[2px] bg-[#455070]'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Row 2: Time & Investment side-by-side */}
        <div className="grid grid-cols-1 min-[240px]:grid-cols-2 gap-2 min-[340px]:gap-3 min-w-0">
          {/* Time Box (clean matching IMG_0290) */}
          <div className="relative pt-1.5 min-w-0" ref={timeBoxRef}>
            <span className="absolute left-2.5 min-[340px]:left-3 top-0 px-1 min-[340px]:px-1.5 bg-[#2B3040] text-[10px] min-[340px]:text-[11px] font-medium text-[#7F879F] z-10 leading-none truncate max-w-[calc(100%-16px)]">
              {timeAsClock ? t('timeLabel') : t('timerLabel')}
            </span>
            <div
              onClick={() => setTimePickerOpen((v) => !v)}
              className="border border-[#464C61] rounded-[6px] h-[40px] min-[340px]:h-[44px] px-2 min-[340px]:px-3 flex items-center justify-start cursor-pointer min-w-0"
            >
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
                  }
                }}
                aria-label="Trade time"
                className="w-full min-w-0 bg-transparent text-left text-[13.5px] min-[340px]:text-[15px] font-semibold text-[#8A91A8] tabular-nums focus:text-white focus:outline-none"
              />
            </div>

            {timePickerOpen && (
              <div className="modal-pop-120fps absolute left-0 bottom-[56px] w-[256px] max-w-[calc(100vw-24px)] bg-[#282D41] border border-[#3C435B] rounded-[8px] shadow-2xl p-2.5 z-50">
                <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#3A4159]">
                  <button
                    type="button"
                    onClick={() => onChangeDuration(timeAsClock ? -60 : tradeDurationSec > 60 ? -60 : -15)}
                    aria-label="Decrease time"
                    className="w-[26px] h-[26px] rounded-full bg-[#363D54] text-white flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5 stroke-[2.4]" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleTimeMode}
                    className="flex items-center gap-1 px-2.5 h-[26px] rounded-[4px] bg-[#1F2538] border border-[#3B4666] text-[10.5px] font-bold tracking-[0.04em] text-[#0095FF] cursor-pointer"
                  >
                    <Clock className="w-3 h-3" />
                    <span>{t('switchLabel')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDuration(timeAsClock ? 60 : tradeDurationSec >= 60 ? 60 : 15)}
                    aria-label="Increase time"
                    className="w-[26px] h-[26px] rounded-full bg-[#363D54] text-white flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {MOBILE_TIME_PRESETS.map((sec, idx) => {
                    const isLast = idx === MOBILE_TIME_PRESETS.length - 1;
                    const label = timeAsClock
                      ? formatTzHm(
                          curMinOpen + (Math.round(sec / 60) + rolloverSlot) * 60_000,
                          settings.timezoneOffsetMin
                        )
                      : formatDuration(sec);
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => {
                          onSetDurationSec(sec);
                          setTimeEditing(false);
                          setTimePickerOpen(false);
                        }}
                        className={`${isLast ? 'col-span-4' : ''} h-[30px] rounded-[4px] border text-[11px] font-semibold tabular-nums flex items-center justify-center cursor-pointer ${
                          tradeDurationSec === sec
                            ? 'bg-[#38405A] border-[#0095FF] text-white'
                            : 'bg-[#2C3246] border-[#424963] text-[#D8DFEE]'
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

          {/* Investment Box (matching IMG_0290) */}
          <div className="relative pt-1.5 min-w-0">
            <span className="absolute left-2.5 min-[340px]:left-3 top-0 px-1 min-[340px]:px-1.5 bg-[#2B3040] text-[10px] min-[340px]:text-[11px] font-medium text-[#7F879F] z-10 leading-none truncate max-w-[calc(100%-16px)]">
              {t('investment')}
            </span>
            <div className="border border-[#464C61] rounded-[6px] h-[40px] min-[340px]:h-[44px] px-1.5 min-[340px]:px-2.5 flex items-center justify-between gap-0.5 min-[340px]:gap-1 min-w-0 overflow-hidden">
              <button
                type="button"
                onClick={() => handleInvestStep(-1)}
                aria-label="Decrease investment"
                className="w-[20px] h-[20px] min-[340px]:w-[24px] min-[340px]:h-[24px] rounded-full bg-[#3A4054] text-[#D6DBE8] flex items-center justify-center cursor-pointer shrink-0 active:scale-95"
              >
                <Minus className="w-3 h-3 min-[340px]:w-3.5 min-[340px]:h-3.5 stroke-[2.5]" />
              </button>
              <div className="flex items-center justify-center gap-0.5 min-w-0 flex-1 overflow-hidden">
                <input
                  type="text"
                  inputMode="decimal"
                  value={investEditing ? investDraft : investPercentMode ? String(investPercent) : investmentDisplay}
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
                  className="w-full min-w-0 flex-1 bg-transparent text-right text-[13px] min-[340px]:text-[15px] font-bold text-white tabular-nums focus:outline-none"
                />
                <span className="text-[12.5px] min-[340px]:text-[15px] font-bold text-white shrink-0">
                  {investPercentMode ? '%' : currencySymbol}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleInvestStep(1)}
                aria-label="Increase investment"
                className="w-[20px] h-[20px] min-[340px]:w-[24px] min-[340px]:h-[24px] rounded-full bg-[#3A4054] text-[#D6DBE8] flex items-center justify-center cursor-pointer shrink-0 active:scale-95"
              >
                <Plus className="w-3 h-3 min-[340px]:w-3.5 min-[340px]:h-3.5 stroke-[2.5]" />
              </button>
            </div>
            <div className="flex justify-center -mt-[7px]">
              <button
                type="button"
                onClick={() => {
                  setInvestEditing(false);
                  onToggleInvestPercentMode();
                }}
                className="px-1.5 min-[340px]:px-2 bg-[#2B3040] text-[9.5px] min-[340px]:text-[10.5px] font-bold tracking-[0.04em] text-[#0095FF] cursor-pointer whitespace-nowrap"
              >
                {t('switchLabel')}
              </button>
            </div>
          </div>
        </div>

        {/* Row 3: Payout dotted leader line (matching IMG_0290) */}
        <div className="flex items-end justify-between text-[12px] min-[340px]:text-[13px] pt-0.5 min-w-0 gap-1">
          <span className="text-[#8E96B0] font-medium shrink-0">{t('payout')}</span>
          <span className="flex-1 min-w-[8px] border-b border-dotted border-[#454B60] mx-1.5 min-[340px]:mx-2.5 mb-[4px]" />
          <span className="text-white font-bold tabular-nums text-[12.5px] min-[340px]:text-[13.5px] whitespace-nowrap shrink-0">
            {payoutAmount} {currencySymbol}
          </span>
        </div>

        {/* Row 4: Side-by-side Buy & Sell (matching IMG_0290) */}
        <div className="grid grid-cols-2 gap-2 min-[340px]:gap-3 pt-0.5 min-w-0">
          <button
            type="button"
            disabled={dailyLimitBlocked}
            onClick={() => onPlaceTrade('buy')}
            className="h-[42px] min-[340px]:h-[44px] min-w-0 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98] transition-all px-2 min-[340px]:px-3.5 flex items-center justify-between gap-1 text-white font-bold text-[13.5px] min-[340px]:text-[15px] cursor-pointer"
          >
            <span className="truncate">{t('buy')}</span>
            <span className="w-[19px] h-[19px] min-[340px]:w-[22px] min-[340px]:h-[22px] rounded-full bg-white/30 flex items-center justify-center shrink-0">
              <ArrowUp className="w-3 h-3 min-[340px]:w-3.5 min-[340px]:h-3.5 stroke-[2.8]" />
            </span>
          </button>

          <button
            type="button"
            disabled={dailyLimitBlocked}
            onClick={() => onPlaceTrade('sell')}
            className="h-[42px] min-[340px]:h-[44px] min-w-0 rounded-[6px] bg-[#E05246] hover:bg-[#EC5D50] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98] transition-all px-2 min-[340px]:px-3.5 flex items-center justify-between gap-1 text-white font-bold text-[13.5px] min-[340px]:text-[15px] cursor-pointer"
          >
            <span className="truncate">{t('sell')}</span>
            <span className="w-[19px] h-[19px] min-[340px]:w-[22px] min-[340px]:h-[22px] rounded-full bg-white/30 flex items-center justify-center shrink-0">
              <ArrowDown className="w-3 h-3 min-[340px]:w-3.5 min-[340px]:h-3.5 stroke-[2.8]" />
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

