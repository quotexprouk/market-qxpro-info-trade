import React, { useState, useRef, useEffect } from 'react';
import { Plus, X, ChevronDown } from 'lucide-react';
import { AssetPair, TradeOrder } from '../types/trading';
import { SelectPairPanel } from './SelectPairPanel';

interface PairTabsBarProps {
  openTabs: AssetPair[];
  allPairs: AssetPair[];
  activePairId: string;
  favoriteIds: string[];
  openTrades?: TradeOrder[];
  pairLivePrices?: Record<string, number>;
  currencySymbol?: string;
  utcNowMs?: number;
  onToggleFavorite: (pairId: string) => void;
  onSelectPair: (pairId: string) => void;
  onCloseTab: (pairId: string) => void;
  onAddTab: (pair: AssetPair) => void;
}

function formatTabAmount(val: number): string {
  const abs = Math.abs(val);
  const isWhole = Math.abs(abs - Math.round(abs)) < 0.005;
  return abs.toLocaleString('en-US', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  });
}

export const PairTabsBar: React.FC<PairTabsBarProps> = ({
  openTabs,
  allPairs,
  activePairId,
  favoriteIds,
  openTrades = [],
  pairLivePrices = {},
  currencySymbol = '$',
  utcNowMs,
  onToggleFavorite,
  onSelectPair,
  onCloseTab,
  onAddTab,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const nowMs = utcNowMs ?? Date.now();

  return (
    <div className="hidden md:flex md:absolute md:top-0 md:left-0 md:right-0 h-[60px] items-center pointer-events-none z-30 font-['Roboto',Arial,Helvetica,sans-serif]">
      {/* Blue '+' / '×' Add Asset Button aligned above the 42px left sentiment column */}
      <div className="w-[42px] h-full flex items-center justify-center shrink-0 pointer-events-auto relative" ref={pickerRef}>
        <button
          onClick={() => setPickerOpen((v) => !v)}
          aria-label={pickerOpen ? 'Close trade pair selector' : 'Select trade pair'}
          className="w-[36px] h-[38px] rounded-[6px] bg-[#026FD3] hover:bg-[#1380E6] active:scale-[0.97] transition-all flex items-center justify-center text-white cursor-pointer shadow-sm"
        >
          {pickerOpen ? (
            <X className="w-[17px] h-[17px] stroke-[2.6]" />
          ) : (
            <Plus className="w-[19px] h-[19px] stroke-[2.5]" />
          )}
        </button>

        {pickerOpen && (
          <div className="absolute left-[4px] top-[54px] z-50">
            <SelectPairPanel
              allPairs={allPairs}
              openTabIds={openTabs.map((p) => p.id)}
              activePairId={activePairId}
              favoriteIds={favoriteIds}
              onToggleFavorite={onToggleFavorite}
              onSelectPair={(pair) => {
                onAddTab(pair);
                setPickerOpen(false);
              }}
              onClose={() => setPickerOpen(false)}
            />
          </div>
        )}
      </div>

      {/* Scrollable Tabs List (div.OK1xf — exact 60px height, 14px tab gap) */}
      <div className="flex-1 h-[60px] flex items-center gap-[14px] overflow-x-auto no-scrollbar pl-[6px] pr-3">
        {openTabs.map((pair) => {
          const isActive = pair.id === activePairId;
          const pairOpenTrades = openTrades.filter(
            (tr) => tr.pairId === pair.id && tr.status === 'open'
          );
          const hasOpenTrade = pairOpenTrades.length > 0;
          const currentPrice = pairLivePrices[pair.id] ?? pair.basePrice;

          let totalStake = 0;
          let projectedReturn = 0;
          let progressPct = 0;

          if (hasOpenTrade) {
            let earliestOpen = Infinity;
            let latestExpiry = 0;
            for (const tr of pairOpenTrades) {
              totalStake += tr.amount;
              if (tr.openTime < earliestOpen) earliestOpen = tr.openTime;
              if (tr.expiryTime > latestExpiry) latestExpiry = tr.expiryTime;

              const isWin =
                (tr.direction === 'buy' && currentPrice > tr.entryPrice) ||
                (tr.direction === 'sell' && currentPrice < tr.entryPrice);
              const isDraw = currentPrice === tr.entryPrice;
              if (isWin) {
                projectedReturn += tr.amount * (1 + tr.payoutRate / 100);
              } else if (isDraw) {
                projectedReturn += tr.amount;
              }
            }
            const span = Math.max(1, latestExpiry - earliestOpen);
            const rem = Math.max(0, latestExpiry - nowMs);
            progressPct = Math.max(6, Math.min(100, (rem / span) * 100));
          }

          const isDrawAll = hasOpenTrade && Math.abs(projectedReturn - totalStake) < 0.005;
          const isProfit = hasOpenTrade && projectedReturn > totalStake;
          const lossAmt = Math.max(0, totalStake - projectedReturn);

          return (
            <div
              key={pair.id}
              onClick={() => onSelectPair(pair.id)}
              className={`group pointer-events-auto relative h-[42px] min-w-[164px] pt-[5px] pr-[14px] pb-[5px] pl-[11px] rounded-[6px] flex items-center gap-[8px] shrink-0 cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[#000000] text-white'
                  : 'pair-tab-inactive bg-[#24293B]/85 hover:bg-[#2C3247]/95 border border-[#363E54]/70 text-white'
              }`}
            >
              {/* Left-edge vertical trade progress indicator */}
              {hasOpenTrade && (
                <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l-[6px] overflow-hidden bg-[#4B5368]/75 pointer-events-none">
                  <div
                    className={`absolute left-0 right-0 bottom-0 transition-all duration-300 ${
                      isProfit
                        ? 'bg-[#0FAF59]'
                        : isDrawAll
                        ? 'bg-[#8E96B0]'
                        : 'bg-[#E54B4B]'
                    }`}
                    style={{ height: `${progressPct}%` }}
                  />
                </div>
              )}

              {/* Dual Flag Icon Box (div.I7RYG — 21 x 32) */}
              <div className="w-[21px] h-[32px] flex items-center justify-center shrink-0">
                <img
                  src={pair.icon}
                  alt={pair.symbol}
                  className="w-[21px] h-[22px] object-contain shrink-0"
                />
              </div>

              {/* Text Column (16px name + 16px payout row = 32px) */}
              <div className="flex-1 min-w-[112px] flex flex-col justify-center">
                <div className="h-[16px] flex items-center text-[12px] font-bold leading-[16px] text-white whitespace-nowrap">
                  {pair.symbol}
                </div>

                {hasOpenTrade ? (
                  <div className="h-[16px] min-w-[112px] flex items-center gap-1.5 text-[12px] font-bold leading-[16px] tabular-nums">
                    <span className="text-[#FF8A00]">
                      {pair.payout}%
                    </span>
                    <span
                      className={`px-1.5 py-[0.5px] rounded-[3px] text-[10.5px] font-extrabold text-white leading-[1.2] whitespace-nowrap ${
                        isProfit
                          ? 'bg-[#0FAF59]'
                          : isDrawAll
                          ? 'bg-[#4B5368]'
                          : 'bg-[#E54B4B]'
                      }`}
                    >
                      {isProfit
                        ? `+${formatTabAmount(projectedReturn)} ${currencySymbol}`
                        : isDrawAll
                        ? `${formatTabAmount(totalStake)} ${currencySymbol}`
                        : `-${formatTabAmount(lossAmt)} ${currencySymbol}`}
                    </span>
                  </div>
                ) : (
                  <div className="h-[16px] min-w-[112px] flex items-center text-[12px] font-bold leading-[16px] text-[#FF8A00] tabular-nums">
                    {pair.payout}%
                  </div>
                )}
              </div>

              {isActive && (
                <ChevronDown className="w-[14px] h-[14px] text-white/90 ml-1 shrink-0" />
              )}

              {openTabs.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(pair.id);
                  }}
                  aria-label={`Close ${pair.symbol}`}
                  title={`Remove ${pair.symbol}`}
                  className={`absolute -top-[6px] -right-[6px] w-[16px] h-[16px] rounded-full bg-[#2B3040] border border-[#3E465E] hover:bg-[#E54B4B] hover:border-[#E54B4B] text-white flex items-center justify-center transition-all cursor-pointer z-10 ${
                    isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <X className="w-2.5 h-2.5 stroke-[2.5]" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

