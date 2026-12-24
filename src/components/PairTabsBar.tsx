import React, { useState, useRef, useEffect } from 'react';
import { Plus, X, ChevronDown } from 'lucide-react';
import { AssetPair, TradeOrder } from '../types/trading';
import { SelectPairPanel } from './SelectPairPanel';

interface PairTabsBarProps {
  openTabs: AssetPair[];
  allPairs: AssetPair[];
  activePairId: string;
  favoriteIds: string[];
  pinnedPairIds?: string[];
  openTrades?: TradeOrder[];
  pairLivePrices?: Record<string, number>;
  currencySymbol?: string;
  utcNowMs?: number;
  onToggleFavorite: (pairId: string) => void;
  onTogglePin?: (pairId: string) => void;
  onSelectPair: (pairId: string) => void;
  onCloseTab: (pairId: string) => void;
  onAddTab: (pair: AssetPair) => void;
  onReplaceTab?: (oldPairId: string, newPair: AssetPair) => void;
  tutorialOpenAddSeq?: number;
  tutorialBannerText?: string;
  onTutorialPickerClosedWithoutSelect?: () => void;
}

type PickerAnchorState =
  | null
  | { mode: 'add'; leftPx: number }
  | { mode: 'replace'; tabPairId: string; leftPx: number };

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
  pinnedPairIds = [],
  openTrades = [],
  pairLivePrices = {},
  currencySymbol = '$',
  utcNowMs,
  onToggleFavorite,
  onTogglePin,
  onSelectPair,
  onCloseTab,
  onAddTab,
  onReplaceTab,
  tutorialOpenAddSeq = 0,
  tutorialBannerText,
  onTutorialPickerClosedWithoutSelect,
}) => {
  const [pickerAnchor, setPickerAnchor] = useState<PickerAnchorState>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const lastTutorialSeqRef = useRef<number>(tutorialOpenAddSeq);
  const tutorialOpenedRef = useRef<boolean>(false);

  useEffect(() => {
    if (tutorialOpenAddSeq > lastTutorialSeqRef.current) {
      lastTutorialSeqRef.current = tutorialOpenAddSeq;
      tutorialOpenedRef.current = true;
      setPickerAnchor({ mode: 'add', leftPx: 4 });
    }
  }, [tutorialOpenAddSeq]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        dropdownRef.current?.contains(target) ||
        (target instanceof Element && target.closest('[data-pair-picker-trigger="true"]'))
      ) {
        return;
      }
      setPickerAnchor((prev) => {
        if (prev && tutorialOpenedRef.current) {
          tutorialOpenedRef.current = false;
          onTutorialPickerClosedWithoutSelect?.();
        }
        return null;
      });
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [onTutorialPickerClosedWithoutSelect]);

  const nowMs = utcNowMs ?? Date.now();
  const isAddOpen = pickerAnchor?.mode === 'add';

  const computeLeftOffset = (anchorEl: HTMLElement | null): number => {
    const barRect = barRef.current?.getBoundingClientRect();
    if (!barRect || !anchorEl) return 4;
    const elRect = anchorEl.getBoundingClientRect();
    const rawLeft = elRect.left - barRect.left;
    const panelMaxW = Math.min(558, Math.max(280, barRect.width - 16));
    const maxLeft = Math.max(4, barRect.width - panelMaxW - 8);
    return Math.max(4, Math.min(maxLeft, Math.round(rawLeft)));
  };

  return (
    <div
      ref={barRef}
      className="hidden md:flex md:absolute md:top-0 md:left-0 md:right-0 h-[60px] items-center pointer-events-none z-30 font-['Roboto',Arial,Helvetica,sans-serif]"
    >
      {/* Blue '+' / '×' Add Asset Button aligned above the 42px left sentiment column */}
      <div className="w-[42px] h-full flex items-center justify-center shrink-0 pointer-events-auto relative">
        <button
          type="button"
          data-pair-picker-trigger="true"
          onClick={() =>
            setPickerAnchor((prev) =>
              prev?.mode === 'add' ? null : { mode: 'add', leftPx: 4 }
            )
          }
          aria-label={isAddOpen ? 'Close trade pair selector' : 'Select trade pair'}
          className="w-[36px] h-[38px] rounded-[6px] bg-[#026FD3] hover:bg-[#1380E6] active:scale-[0.97] transition-all flex items-center justify-center text-white cursor-pointer shadow-sm"
        >
          {isAddOpen ? (
            <X className="w-[17px] h-[17px] stroke-[2.6]" />
          ) : (
            <Plus className="w-[19px] h-[19px] stroke-[2.5]" />
          )}
        </button>
      </div>

      {/* Scrollable Tabs List (div.OK1xf — exact 60px height, 14px tab gap) */}
      <div className="flex-1 h-[60px] flex items-center gap-[14px] overflow-x-auto no-scrollbar pl-[6px] pr-3">
        {openTabs.map((pair) => {
          const isActive = pair.id === activePairId;
          const isPinned = pinnedPairIds.includes(pair.id);
          const isThisTabDropdownOpen =
            pickerAnchor?.mode === 'replace' && pickerAnchor.tabPairId === pair.id;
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
            const elapsed = Math.max(0, nowMs - earliestOpen);
            progressPct = Math.max(4, Math.min(100, (elapsed / span) * 100));
          }

          const isDrawAll = hasOpenTrade && Math.abs(projectedReturn - totalStake) < 0.005;
          const isProfit = hasOpenTrade && projectedReturn > totalStake;

          return (
            <div
              key={pair.id}
              data-pair-tab-card="true"
              onClick={() => onSelectPair(pair.id)}
              className={`group pointer-events-auto relative h-[42px] min-w-[183px] pt-[5px] pr-[12px] pb-[5px] pl-[10px] rounded-[4px] flex items-center gap-[8px] shrink-0 cursor-pointer transition-all duration-150 ease-out ${
                isActive
                  ? 'bg-[#000000] text-white'
                  : 'pair-tab-inactive bg-[#2B3040] hover:bg-[#4F566D] border border-[#394054] hover:border-[#5E6680] text-white'
              }`}
            >
              {/* Left-edge vertical trade progress indicator (fills upward as trade elapses) */}
              {hasOpenTrade && (
                <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l-[4px] overflow-hidden bg-[#4A5168] pointer-events-none">
                  <div
                    className={`absolute left-0 right-0 bottom-0 transition-all duration-300 ${
                      isProfit
                        ? 'bg-[#0FAF59]'
                        : isDrawAll
                        ? 'bg-[#8E96B0]'
                        : 'bg-[#EC5543]'
                    }`}
                    style={{ height: `${progressPct}%` }}
                  />
                </div>
              )}

              {/* Dual Flag Icon Box */}
              <div className="w-[22px] h-[32px] flex items-center justify-center shrink-0">
                <img
                  src={pair.icon}
                  alt={pair.symbol}
                  className="w-[22px] h-[22px] object-contain shrink-0"
                />
              </div>

              {/* Text Column (16px name + 16px payout row = 32px) */}
              <div className="flex-1 min-w-[114px] flex flex-col justify-center">
                <div className="h-[16px] flex items-center text-[12px] font-bold leading-[16px] text-white whitespace-nowrap tracking-[0.005em]">
                  {pair.symbol}
                </div>

                {hasOpenTrade ? (
                  <div className="h-[16px] min-w-[114px] flex items-center gap-[6px] text-[12px] font-bold leading-[16px] tabular-nums">
                    <span className="text-[#FF8A00]">
                      {pair.payout}%
                    </span>
                    <span
                      className={`inline-flex items-center justify-center h-[16px] px-[8px] min-w-[52px] rounded-[3px] text-[10.5px] font-bold text-white leading-none whitespace-nowrap tabular-nums ${
                        isProfit
                          ? 'bg-[#0FAF59]'
                          : isDrawAll
                          ? 'bg-[#4B5368]'
                          : 'bg-[#EC5543]'
                      }`}
                    >
                      {isProfit
                        ? `+${projectedReturn.toFixed(2)} ${currencySymbol}`
                        : isDrawAll
                        ? `${formatTabAmount(totalStake)} ${currencySymbol}`
                        : `${formatTabAmount(projectedReturn)} ${currencySymbol}`}
                    </span>
                  </div>
                ) : (
                  <div className="h-[16px] min-w-[114px] flex items-center text-[12px] font-bold leading-[16px] text-[#FF8A00] tabular-nums">
                    {pair.payout}%
                  </div>
                )}
              </div>

              <button
                type="button"
                data-pair-picker-trigger="true"
                onClick={(e) => {
                  e.stopPropagation();
                  const tabEl = e.currentTarget.closest('[data-pair-tab-card="true"]') as HTMLElement | null;
                  const anchorTarget = tabEl ?? e.currentTarget.parentElement;
                  setPickerAnchor((prev) =>
                    prev?.mode === 'replace' && prev.tabPairId === pair.id
                      ? null
                      : {
                          mode: 'replace',
                          tabPairId: pair.id,
                          leftPx: computeLeftOffset(anchorTarget),
                        }
                  );
                }}
                aria-label={`Change pair for ${pair.symbol}`}
                title="Change trade pair"
                className={`w-[18px] h-[20px] rounded-[4px] hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer transition-all duration-150 ${
                  isActive ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}
              >
                <ChevronDown
                  className={`w-[14px] h-[14px] text-white/95 transition-transform duration-150 ${
                    isThisTabDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openTabs.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (
                      pickerAnchor?.mode === 'replace' &&
                      pickerAnchor.tabPairId === pair.id
                    ) {
                      setPickerAnchor(null);
                    }
                    onCloseTab(pair.id);
                  }}
                  aria-label={`Close ${pair.symbol}`}
                  title={`Remove ${pair.symbol}`}
                  className={`absolute -top-[7px] -right-[7px] w-[19px] h-[19px] rounded-full border-[1.5px] text-white flex items-center justify-center transition-all duration-150 ease-out cursor-pointer z-10 shadow-[0_1px_4px_rgba(0,0,0,0.45)] ${
                    isActive
                      ? 'bg-[#000000] border-[#313749] hover:bg-[#1E2230] hover:border-[#4A5168] opacity-100 scale-100'
                      : 'bg-[#4F566D] border-[#393F52] hover:bg-[#5E6680] hover:border-[#707894] opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-100 group-hover:pointer-events-auto'
                  }`}
                >
                  <X className="w-[9.5px] h-[9.5px] stroke-[2.8]" />
                </button>
              )}

              {onTogglePin && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTogglePin(pair.id);
                  }}
                  aria-label={isPinned ? `Unpin ${pair.symbol}` : `Pin ${pair.symbol}`}
                  title={isPinned ? `Unpin ${pair.symbol}` : `Pin ${pair.symbol}`}
                  className={`absolute top-[15px] -right-[7px] w-[19px] h-[19px] rounded-full border-[1.5px] text-white flex items-center justify-center transition-all duration-150 ease-out cursor-pointer z-10 shadow-[0_1px_4px_rgba(0,0,0,0.45)] ${
                    isPinned
                      ? 'bg-[#026FD3] border-[#3DB1FF] hover:bg-[#0D7FE8] opacity-100 scale-100 pointer-events-auto'
                      : isActive
                      ? 'bg-[#000000] border-[#313749] hover:bg-[#026FD3] hover:border-[#026FD3] opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-100 group-hover:pointer-events-auto'
                      : 'bg-[#4F566D] border-[#393F52] hover:bg-[#026FD3] hover:border-[#026FD3] opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-100 group-hover:pointer-events-auto'
                  }`}
                >
                  <svg
                    viewBox="0 0 16 16"
                    className="w-[9.5px] h-[9.5px] block"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M9.828.722a.5.5 0 0 1 .354.146l4.95 4.95a.5.5 0 0 1 0 .707c-.48.48-1.072.588-1.503.588-.177 0-.335-.018-.46-.039l-3.134 3.134a6 6 0 0 1 .16 1.013c.046.702-.032 1.687-.72 2.375a.5.5 0 0 1-.707 0l-2.829-2.828-3.182 3.182c-.195.195-1.219.902-1.414.707s.512-1.22.707-1.414l3.182-3.182-2.828-2.829a.5.5 0 0 1 0-.707c.688-.688 1.673-.767 2.375-.72a6 6 0 0 1 1.013.16l3.134-3.133a3 3 0 0 1-.04-.461c0-.43.108-1.022.589-1.503a.5.5 0 0 1 .353-.146" />
                  </svg>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Anchored All-Pairs Dropdown (works from '+' button AND every pair tab's arrow) */}
      {pickerAnchor && (
        <div
          ref={dropdownRef}
          style={{ left: `${pickerAnchor.leftPx}px` }}
          className="modal-pop-120fps pointer-events-auto absolute top-[54px] z-50"
        >
          <SelectPairPanel
            allPairs={allPairs}
            openTabIds={openTabs.map((p) => p.id)}
            activePairId={
              pickerAnchor.mode === 'replace' ? pickerAnchor.tabPairId : activePairId
            }
            favoriteIds={favoriteIds}
            onToggleFavorite={onToggleFavorite}
            onSelectPair={(selectedPair) => {
              tutorialOpenedRef.current = false;
              if (pickerAnchor.mode === 'replace' && onReplaceTab) {
                onReplaceTab(pickerAnchor.tabPairId, selectedPair);
              } else {
                onAddTab(selectedPair);
              }
              setPickerAnchor(null);
            }}
            onClose={() => {
              if (tutorialOpenedRef.current) {
                tutorialOpenedRef.current = false;
                onTutorialPickerClosedWithoutSelect?.();
              }
              setPickerAnchor(null);
            }}
            tutorialHint={tutorialBannerText}
          />
        </div>
      )}
    </div>
  );
};

