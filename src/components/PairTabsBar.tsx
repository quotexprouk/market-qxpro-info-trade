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
  onToggleFavorite: (pairId: string) => void;
  onSelectPair: (pairId: string) => void;
  onCloseTab: (pairId: string) => void;
  onAddTab: (pair: AssetPair) => void;
}

export const PairTabsBar: React.FC<PairTabsBarProps> = ({
  openTabs,
  allPairs,
  activePairId,
  favoriteIds,
  openTrades = [],
  pairLivePrices = {},
  currencySymbol = '$',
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

  return (
    <div className="hidden md:flex h-[46px] bg-[#1C1F2D] items-center gap-1.5 px-2 pb-1 shrink-0 relative z-30">
      {/* Blue '+' / '×' Add Asset Button */}
      <div className="relative shrink-0" ref={pickerRef}>
        <button
          onClick={() => setPickerOpen((v) => !v)}
          aria-label={pickerOpen ? 'Close trade pair selector' : 'Select trade pair'}
          className="w-[38px] h-[38px] rounded-[6px] bg-[#0095FF] hover:bg-[#19A2FF] active:scale-[0.97] transition-all flex items-center justify-center text-white cursor-pointer"
        >
          {pickerOpen ? (
            <X className="w-4 h-4 stroke-[2.6]" />
          ) : (
            <Plus className="w-5 h-5 stroke-[2.5]" />
          )}
        </button>

        {pickerOpen && (
          <div className="absolute left-0 top-[46px] z-50">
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

      {/* Scrollable Tabs List */}
      <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 pr-2">
        {openTabs.map((pair) => {
          const isActive = pair.id === activePairId;
          const pairOpenTrades = openTrades.filter(
            (tr) => tr.pairId === pair.id && tr.status === 'open'
          );
          const hasOpenTrade = pairOpenTrades.length > 0;
          const currentPrice = pairLivePrices[pair.id] ?? pair.basePrice;

          let projectedReturn = 0;
          if (hasOpenTrade) {
            for (const tr of pairOpenTrades) {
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
          }
          const isProfit = projectedReturn > 0;

          return (
            <div
              key={pair.id}
              onClick={() => onSelectPair(pair.id)}
              className={`group relative h-[38px] ${
                hasOpenTrade ? 'min-w-[138px] max-w-[182px]' : 'min-w-[116px] max-w-[144px]'
              } px-2.5 rounded-[6px] flex items-center gap-2 shrink-0 cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[#000000] text-white'
                  : 'bg-[#2B3040] hover:bg-[#33394D] text-[#E4E7F0]'
              } ${
                hasOpenTrade
                  ? isProfit
                    ? 'border-b-2 border-[#0FAF59]'
                    : 'border-b-2 border-[#EC5543]'
                  : ''
              }`}
            >
              <img
                src={pair.icon}
                alt={pair.symbol}
                className="w-[21px] h-[21px] object-contain shrink-0"
              />
              <div className="flex flex-col min-w-0 leading-[1.15]">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="text-[11px] font-bold text-white truncate">
                    {pair.shortLabel}
                  </span>
                  {hasOpenTrade && (
                    <span
                      className={`w-[5px] h-[5px] rounded-full shrink-0 animate-pulse ${
                        isProfit ? 'bg-[#0FAF59]' : 'bg-[#EC5543]'
                      }`}
                    />
                  )}
                </div>
                {hasOpenTrade ? (
                  <div className="flex items-center gap-1.5 tabular-nums">
                    <span className="text-[10px] font-bold text-[#FF8A00]">
                      {pair.payout}%
                    </span>
                    <span
                      className={`text-[10.5px] font-extrabold whitespace-nowrap ${
                        isProfit ? 'text-[#0FAF59]' : 'text-[#EC5543]'
                      }`}
                    >
                      {isProfit
                        ? `+${projectedReturn.toFixed(2)} ${currencySymbol}`
                        : `0.00 ${currencySymbol}`}
                    </span>
                  </div>
                ) : (
                  <span className="text-[10.5px] font-bold text-[#FF8A00] tabular-nums">
                    {pair.payout}%
                  </span>
                )}
              </div>

              {isActive && (
                <ChevronDown className="w-3.5 h-3.5 text-[#C5CCDF] ml-auto shrink-0" />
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
                  className={`absolute -top-1.5 -right-1.5 w-[17px] h-[17px] rounded-full bg-[#1C1F2D] border border-[#3B4258] hover:bg-[#E54B4B] hover:border-[#E54B4B] text-white flex items-center justify-center transition-all cursor-pointer z-10 ${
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

