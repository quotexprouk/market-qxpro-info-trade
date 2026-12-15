import React, { useState, useRef, useEffect } from 'react';
import { Plus, X, ChevronDown } from 'lucide-react';
import { AssetPair } from '../types/trading';
import { SelectPairPanel } from './SelectPairPanel';

interface PairTabsBarProps {
  openTabs: AssetPair[];
  allPairs: AssetPair[];
  activePairId: string;
  favoriteIds: string[];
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
          return (
            <div
              key={pair.id}
              onClick={() => onSelectPair(pair.id)}
              className={`relative h-[38px] min-w-[118px] max-w-[144px] px-2.5 rounded-[6px] flex items-center gap-2 shrink-0 cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[#040508] text-white'
                  : 'bg-[#262B3D] hover:bg-[#2D3348] text-[#E4E7F0]'
              }`}
            >
              <img
                src={pair.icon}
                alt={pair.symbol}
                className="w-[21px] h-[21px] object-contain shrink-0"
              />
              <div className="flex flex-col min-w-0 leading-[1.15]">
                <span className="text-[11px] font-bold text-white truncate">
                  {pair.shortLabel}
                </span>
                <span className="text-[10.5px] font-bold text-[#F5A623] tabular-nums">
                  {pair.payout}%
                </span>
              </div>

              {isActive && (
                <ChevronDown className="w-3.5 h-3.5 text-[#A5AEC7] ml-auto shrink-0" />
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
                  className="absolute -top-1.5 -right-1.5 w-[17px] h-[17px] rounded-full bg-[#242836] border border-[#444C66] hover:bg-[#E54B4B] hover:border-[#E54B4B] text-white flex items-center justify-center transition-colors cursor-pointer z-10"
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
