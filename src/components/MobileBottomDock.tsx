import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Clock, Minus, Plus, ArrowUp, ArrowDown } from 'lucide-react';
import { AssetPair } from '../types/trading';
import { SidebarSection } from './LeftSidebar';
import { useSettings, formatTzHm } from '../context/SettingsContext';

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
  pendingTrade: boolean;
  accountBalance: number;
  currencySymbol: string;
  dailyLimitBlocked?: boolean;
  activeSection: SidebarSection;
  onOpenPairPicker: () => void;
  onTogglePending: () => void;
  onToggleTimeMode: () => void;
  onSetDurationSec: (sec: number) => void;
  onChangeDuration: (deltaSec: number) => void;
  onChangeInvestment: (newVal: number) => void;
  onPlaceTrade: (direction: 'buy' | 'sell') => void;
  onSelectSection: (section: SidebarSection) => void;
}

export const MobileBottomDock: React.FC<MobileBottomDockProps> = ({
  activePair,
  utcNowMs,
  tradeDurationSec,
  timeAsClock,
  expiryTimestampMs,
  investment,
  pendingTrade,
  accountBalance,
  currencySymbol,
  dailyLimitBlocked,
  activeSection,
  onOpenPairPicker,
  onTogglePending,
  onToggleTimeMode,
  onSetDurationSec,
  onChangeDuration,
  onChangeInvestment,
  onPlaceTrade,
  onSelectSection,
}) => {
  const { settings, t } = useSettings();
  const [investPercentMode, setInvestPercentMode] = useState(false);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [timeEditing, setTimeEditing] = useState(false);
  const [investEditing, setInvestEditing] = useState(false);

  const payoutAmount = (investment * (1 + activePair.payout / 100)).toFixed(
    investment % 1 === 0 && (investment * activePair.payout) % 100 === 0 ? 0 : 2
  );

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

  const investPercent =
    accountBalance > 0
      ? Math.max(1, Math.min(100, Math.round((investment / accountBalance) * 100)))
      : 5;

  const [timeDraft, setTimeDraft] = useState(displayTime);
  const [investDraft, setInvestDraft] = useState(
    investPercentMode ? String(investPercent) : String(investment)
  );
  const timeBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!timeEditing) setTimeDraft(displayTime);
  }, [displayTime, timeEditing]);

  useEffect(() => {
    if (!investEditing) {
      setInvestDraft(investPercentMode ? String(investPercent) : String(investment));
    }
  }, [investment, investPercent, investPercentMode, investEditing]);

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

  const handleInvestStep = (dir: -1 | 1) => {
    if (investPercentMode) {
      const nextPct = Math.max(1, Math.min(100, investPercent + dir));
      const nextAmt = Math.max(1, Math.min(3000, Math.round((accountBalance * nextPct) / 100)));
      onChangeInvestment(nextAmt);
    } else {
      const step = investment >= 100 ? 10 : investment >= 20 ? 5 : 1;
      onChangeInvestment(Math.max(1, Math.min(3000, investment + dir * step)));
    }
  };

  const curMinOpen = Math.floor(utcNowMs / 60_000) * 60_000;
  const rolloverSlot = utcNowMs - curMinOpen >= 30_000 ? 1 : 0;

  return (
    <div className="flex md:hidden flex-col bg-[#1C1F2D] shrink-0 select-none z-30 border-t border-[#262B3D]">
      {/* Mobile Trade Ticket matching IMG_0167_54ef884d.PNG */}
      <div className="px-3 pt-2 pb-2 flex flex-col gap-2">
        {/* Row 1: Pair Selector + PENDING TRADE */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenPairPicker}
            className="flex items-center gap-1.5 min-w-0 cursor-pointer"
          >
            <img
              src={activePair.largeIcon ?? activePair.icon}
              alt={activePair.symbol}
              className="w-[21px] h-[20px] object-contain shrink-0"
            />
            <span className="text-[13px] font-bold text-white truncate max-w-[116px]">
              {activePair.symbol}
            </span>
            <span className="text-[13px] font-bold text-[#F5A623] tabular-nums shrink-0">
              {activePair.payout}%
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#C6CDE0] shrink-0" />
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[10.5px] font-bold tracking-[0.04em] text-[#0095FF]">
              {t('pendingTrade')}
            </span>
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
        </div>

        {/* Row 2: Time & Investment side-by-side */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* Time Box */}
          <div className="relative pt-1.5" ref={timeBoxRef}>
            <span className="absolute left-3 top-0 px-1.5 bg-[#1C1F2D] text-[10.5px] font-semibold text-[#7A829C] z-10 leading-none">
              {timeAsClock ? t('timeLabel') : t('timerLabel')}
            </span>
            <div
              onClick={() => setTimePickerOpen(true)}
              className="border border-[#383F56] rounded-[6px] h-[40px] px-2 flex items-center justify-between cursor-pointer"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChangeDuration(timeAsClock ? -60 : tradeDurationSec > 60 ? -60 : -15);
                }}
                aria-label="Decrease time"
                className="w-[21px] h-[21px] rounded-full bg-[#2E3449] text-[#A4ACC4] flex items-center justify-center cursor-pointer shrink-0"
              >
                <Minus className="w-3 h-3 stroke-[2.4]" />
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
                  }
                }}
                aria-label="Trade time"
                className="w-[66px] bg-transparent text-center text-[13.5px] font-bold text-[#D6DBE8] tabular-nums focus:outline-none"
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChangeDuration(timeAsClock ? 60 : tradeDurationSec >= 60 ? 60 : 15);
                }}
                aria-label="Increase time"
                className="w-[21px] h-[21px] rounded-full bg-[#2E3449] text-[#A4ACC4] flex items-center justify-center cursor-pointer shrink-0"
              >
                <Plus className="w-3 h-3 stroke-[2.4]" />
              </button>
            </div>
            <div className="flex justify-center -mt-[6px]">
              <button
                type="button"
                onClick={onToggleTimeMode}
                className="px-1.5 bg-[#1C1F2D] text-[9px] font-bold tracking-[0.04em] text-[#0095FF] flex items-center gap-0.5 cursor-pointer"
              >
                <Clock className="w-2.5 h-2.5" />
                <span>{t('switchLabel')}</span>
              </button>
            </div>

            {timePickerOpen && (
              <div className="absolute left-0 bottom-[52px] w-[248px] bg-[#282D41] border border-[#3C435B] rounded-[6px] shadow-2xl p-2 z-50">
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
                        className={`${isLast ? 'col-span-4' : ''} h-[28px] rounded-[4px] border text-[11px] font-semibold tabular-nums flex items-center justify-center cursor-pointer ${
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

          {/* Investment Box */}
          <div className="relative pt-1.5">
            <span className="absolute left-3 top-0 px-1.5 bg-[#1C1F2D] text-[10.5px] font-semibold text-[#7A829C] z-10 leading-none">
              {t('investment')}
            </span>
            <div className="border border-[#383F56] rounded-[6px] h-[40px] px-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleInvestStep(-1)}
                aria-label="Decrease investment"
                className="w-[21px] h-[21px] rounded-full bg-[#363D54] text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <Minus className="w-3 h-3 stroke-[2.5]" />
              </button>
              <div className="flex items-center justify-center gap-0.5 min-w-0">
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
                        onChangeInvestment(
                          Math.max(1, Math.min(3000, Math.round((accountBalance * pct) / 100)))
                        );
                      } else {
                        onChangeInvestment(Math.max(1, Math.min(3000, n)));
                      }
                    }
                  }}
                  onBlur={() => {
                    setInvestEditing(false);
                    const n = parseFloat(investDraft);
                    if (Number.isNaN(n) || n <= 0) {
                      setInvestDraft(investPercentMode ? String(investPercent) : String(investment));
                    } else if (!investPercentMode) {
                      const clamped = Math.max(1, Math.min(3000, Number(n.toFixed(2))));
                      onChangeInvestment(clamped);
                      setInvestDraft(String(clamped));
                    }
                  }}
                  aria-label="Mobile investment amount"
                  className="w-[46px] bg-transparent text-right text-[13.5px] font-bold text-white tabular-nums focus:outline-none"
                />
                <span className="text-[13.5px] font-bold text-white shrink-0">
                  {investPercentMode ? '%' : currencySymbol}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleInvestStep(1)}
                aria-label="Increase investment"
                className="w-[21px] h-[21px] rounded-full bg-[#363D54] text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <Plus className="w-3 h-3 stroke-[2.5]" />
              </button>
            </div>
            <div className="flex justify-center -mt-[6px]">
              <button
                type="button"
                onClick={() => setInvestPercentMode((v) => !v)}
                className="px-2 bg-[#1C1F2D] text-[9.5px] font-bold tracking-[0.04em] text-[#0095FF] cursor-pointer"
              >
                {t('switchLabel')}
              </button>
            </div>
          </div>
        </div>

        {/* Row 3: Payout & Investment */}
        <div className="flex flex-col gap-1">
          <div className="flex items-end justify-between text-[12px]">
            <span className="text-[#8E96B0] font-medium">{t('payout')}</span>
            <span className="flex-1 border-b border-dotted border-[#3E455C] mx-2 mb-[4px]" />
            <span className="text-white font-bold tabular-nums text-[12px]">
              {payoutAmount} {currencySymbol}
            </span>
          </div>
          <div className="flex items-end justify-between text-[12px]">
            <span className="text-[#8E96B0] font-medium">{t('investment')}</span>
            <span className="flex-1 border-b border-dotted border-[#3E455C] mx-2 mb-[4px]" />
            <span className="text-white font-bold tabular-nums text-[12px]">
              {Math.abs(investment - Math.round(investment)) < 0.005
                ? Math.round(investment)
                : investment.toFixed(2)}{' '}
              {currencySymbol}
            </span>
          </div>
        </div>

        {/* Row 4: Side-by-side Buy & Sell */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={dailyLimitBlocked}
            onClick={() => onPlaceTrade('buy')}
            className="h-[40px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98] transition-all px-3.5 flex items-center justify-between text-white font-bold text-[14.5px] cursor-pointer"
          >
            <span>{t('buy')}</span>
            <span className="w-[21px] h-[21px] rounded-full bg-white/30 flex items-center justify-center">
              <ArrowUp className="w-3.5 h-3.5 stroke-[2.8]" />
            </span>
          </button>

          <button
            type="button"
            disabled={dailyLimitBlocked}
            onClick={() => onPlaceTrade('sell')}
            className="h-[40px] rounded-[6px] bg-[#DB4635] hover:bg-[#EC5543] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98] transition-all px-3.5 flex items-center justify-between text-white font-bold text-[14.5px] cursor-pointer"
          >
            <span>{t('sell')}</span>
            <span className="w-[21px] h-[21px] rounded-full bg-white/30 flex items-center justify-center">
              <ArrowDown className="w-3.5 h-3.5 stroke-[2.8]" />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Bottom 5-Icon Navigation Bar matching IMG_0167_54ef884d.PNG */}
      <nav className="h-[46px] bg-[#1C1F2D] border-t border-[#262B3D] grid grid-cols-5 items-center px-2">
        <button
          type="button"
          onClick={() => onSelectSection('trade')}
          aria-label="Trade"
          className={`h-full flex items-center justify-center cursor-pointer ${
            activeSection === 'trade' ? 'opacity-100' : 'opacity-45'
          }`}
        >
          <img src="/assets/icons/icon_trade.png" alt="Trade" className="w-[20px] h-[18px] object-contain theme-invert-icon" />
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('support')}
          aria-label="Support"
          className={`h-full flex items-center justify-center cursor-pointer ${
            activeSection === 'support' ? 'opacity-100' : 'opacity-45'
          }`}
        >
          <img src="/assets/icons/icon_support.png" alt="Support" className="w-[19px] h-[19px] object-contain theme-invert-icon" />
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('account')}
          aria-label="Account"
          className={`h-full flex items-center justify-center cursor-pointer ${
            activeSection === 'account' ? 'opacity-100' : 'opacity-45'
          }`}
        >
          <img src="/assets/icons/icon_account.png" alt="Account" className="w-[19px] h-[19px] object-contain theme-invert-icon" />
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('tournaments')}
          aria-label="Tournaments"
          className={`relative h-full flex items-center justify-center cursor-pointer ${
            activeSection === 'tournaments' ? 'opacity-100' : 'opacity-45'
          }`}
        >
          <span className="relative flex items-center justify-center">
            <img
              src="/assets/icons/icon_tournaments.png"
              alt="Tournaments"
              className="w-[20px] h-[19px] object-contain theme-invert-icon"
            />
            <span className="absolute -top-2 -right-2.5 w-[16px] h-[16px] rounded-full bg-[#0095FF] text-white text-[9.5px] font-bold flex items-center justify-center leading-none">
              4
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('more')}
          aria-label="More"
          className={`relative h-full flex items-center justify-center cursor-pointer ${
            activeSection === 'more' ? 'opacity-100' : 'opacity-45'
          }`}
        >
          <span className="relative flex items-center justify-center">
            <img
              src="/assets/icons/icon_market.png"
              alt="More"
              className="w-[20px] h-[20px] object-contain theme-invert-icon"
            />
            <span className="absolute -top-2 -right-2.5 w-[16px] h-[16px] rounded-full bg-[#0095FF] text-white text-[9.5px] font-bold flex items-center justify-center leading-none">
              4
            </span>
          </span>
        </button>
      </nav>
    </div>
  );
};
