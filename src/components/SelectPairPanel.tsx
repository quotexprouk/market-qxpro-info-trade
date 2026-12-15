import React, { useState, useMemo } from 'react';
import { X, Star, Search, ArrowUp, ArrowDown, Check, ChevronDown } from 'lucide-react';
import { AssetPair, PairCategory } from '../types/trading';

interface SelectPairPanelProps {
  allPairs: AssetPair[];
  openTabIds: string[];
  activePairId: string;
  favoriteIds: string[];
  onToggleFavorite: (pairId: string) => void;
  onSelectPair: (pair: AssetPair) => void;
  onClose: () => void;
  mobileModal?: boolean;
}

const CATEGORIES: Array<{ key: PairCategory; label: string }> = [
  { key: 'currencies', label: 'CURRENCIES' },
  { key: 'crypto', label: 'CRYPTO' },
  { key: 'commodities', label: 'COMMODITIES' },
  { key: 'stocks', label: 'STOCKS' },
];

export const SelectPairPanel: React.FC<SelectPairPanelProps> = ({
  allPairs,
  openTabIds,
  activePairId,
  favoriteIds,
  onToggleFavorite,
  onSelectPair,
  onClose,
  mobileModal = false,
}) => {
  const [category, setCategory] = useState<PairCategory>('currencies');
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortDesc, setSortDesc] = useState(true);

  const visiblePairs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = allPairs.filter((p) => {
      if (favoritesOnly && !favoriteIds.includes(p.id)) return false;
      if (!q && !favoritesOnly && p.category !== category) return false;
      if (q && !p.symbol.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => (sortDesc ? b.payout - a.payout : a.payout - b.payout));
  }, [allPairs, category, query, favoritesOnly, favoriteIds, sortDesc]);

  return (
    <div
      className={`bg-[#1B1E2B] border border-[#2A2F42] rounded-[6px] shadow-2xl flex flex-col select-none ${
        mobileModal
          ? 'w-full max-h-[82vh]'
          : 'w-[656px] max-w-[calc(100vw-96px)] h-[calc(100vh-114px)] max-h-[880px]'
      }`}
    >
      {/* Header */}
      <div className="px-4 sm:px-5 pt-3.5 pb-2.5 flex items-center justify-between shrink-0">
        <h2 className="text-[15.5px] font-bold text-white tracking-[0.01em]">
          Select trade pair
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close select trade pair"
          className="text-[#8E96B0] hover:text-white transition-colors cursor-pointer p-1"
        >
          <X className="w-4 h-4 stroke-[2.2]" />
        </button>
      </div>

      {/* Category Tabs */}
      <div className="px-4 sm:px-5 pb-3 flex items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar shrink-0">
        {CATEGORIES.map((cat) => {
          const active = !favoritesOnly && category === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => {
                setFavoritesOnly(false);
                setCategory(cat.key);
              }}
              className={`px-2.5 py-1 rounded-[4px] text-[10.5px] font-extrabold tracking-[0.04em] whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0095FF] text-white'
                  : 'text-[#DCE1EE] hover:text-white hover:bg-[#262B3D]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Favorites Filter + Search Input */}
      <div className="px-4 sm:px-5 pb-3 flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => setFavoritesOnly((v) => !v)}
          title="Filter favorites"
          className={`h-[36px] px-3 rounded-[5px] flex items-center gap-2 text-[12.5px] font-bold tabular-nums transition-colors cursor-pointer shrink-0 ${
            favoritesOnly
              ? 'bg-[#0095FF]/20 border border-[#0095FF] text-white'
              : 'bg-[#282D3F] hover:bg-[#32384E] text-[#D6DBE8]'
          }`}
        >
          <Star
            className={`w-3.5 h-3.5 ${
              favoritesOnly || favoriteIds.length > 0
                ? 'fill-[#F5A623] text-[#F5A623]'
                : 'text-[#9BA3BC]'
            }`}
          />
          <span>{favoriteIds.length}</span>
        </button>

        <div className="flex-1 h-[36px] rounded-[5px] bg-[#303649] flex items-center px-3 gap-2 border border-transparent focus-within:border-[#0095FF]">
          <Search className="w-4 h-4 text-[#9BA3BC] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="w-full bg-transparent text-[13px] text-white placeholder-[#9BA3BC] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-[#9BA3BC] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Table Column Headers */}
      <div className="px-4 sm:px-5 py-1.5 grid grid-cols-[minmax(145px,1.65fr)_92px_86px_54px] sm:grid-cols-[minmax(220px,1.7fr)_124px_110px_68px] items-center text-[11px] font-medium text-[#7D859E] border-b border-[#252A3B] shrink-0">
        <span>Name</span>
        <span>24h changing</span>
        <button
          type="button"
          onClick={() => setSortDesc((s) => !s)}
          className="flex items-center justify-center gap-1 hover:text-white transition-colors cursor-pointer"
        >
          <span>Profit 1+ min</span>
          <ChevronDown
            className={`w-3 h-3 transition-transform ${sortDesc ? '' : 'rotate-180'}`}
          />
        </button>
        <span className="text-right">5+ min</span>
      </div>

      {/* Scrollable Pairs List */}
      <div className="flex-1 overflow-y-auto dark-scroll px-2 sm:px-3 pb-2">
        {visiblePairs.length === 0 ? (
          <div className="py-12 text-center text-[13px] text-[#7D859E]">
            {favoritesOnly
              ? 'No favorite pairs yet. Click the star icon on any pair.'
              : 'No matching pairs found.'}
          </div>
        ) : (
          visiblePairs.map((pair) => {
            const isOpen = openTabIds.includes(pair.id);
            const isActive = pair.id === activePairId;
            const isFav = favoriteIds.includes(pair.id);
            const isUp = pair.change24h >= 0;

            return (
              <div
                key={pair.id}
                onClick={() => onSelectPair(pair)}
                className={`h-[50px] px-2 grid grid-cols-[minmax(145px,1.65fr)_92px_86px_54px] sm:grid-cols-[minmax(220px,1.7fr)_124px_110px_68px] items-center border-b border-[#23273A] rounded-[4px] transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#252A3D]'
                    : 'hover:bg-[#23283A]'
                }`}
              >
                {/* Col 1: Star + Dual Icon + Name + Open Checkmark */}
                <div className="flex items-center gap-2.5 min-w-0 pr-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(pair.id);
                    }}
                    aria-label={`Favorite ${pair.symbol}`}
                    className="p-0.5 text-[#7D859E] hover:text-[#F5A623] transition-colors cursor-pointer shrink-0"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        isFav ? 'fill-[#F5A623] text-[#F5A623]' : 'text-[#8E96B0]'
                      }`}
                    />
                  </button>

                  <img
                    src={pair.icon}
                    alt={pair.symbol}
                    className={`w-[28px] h-[20px] object-contain shrink-0 ${
                      isOpen ? 'opacity-60' : ''
                    }`}
                  />

                  <span
                    className={`text-[12.5px] sm:text-[13px] font-bold truncate ${
                      isOpen ? 'text-[#8C94AD]' : 'text-white'
                    }`}
                  >
                    {pair.symbol}
                  </span>

                  {isOpen && (
                    <span className="ml-auto w-[16px] h-[16px] rounded-full bg-[#2C3246] flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 text-[#9EA6BE] stroke-[3]" />
                    </span>
                  )}
                </div>

                {/* Col 2: 24h changing */}
                <div className="flex items-center gap-1.5 tabular-nums">
                  <span
                    className={`w-[15px] h-[15px] rounded-full flex items-center justify-center shrink-0 ${
                      isUp ? 'bg-[#0FAF59]' : 'bg-[#E64D3D]'
                    }`}
                  >
                    {isUp ? (
                      <ArrowUp className="w-2.5 h-2.5 text-white stroke-[3]" />
                    ) : (
                      <ArrowDown className="w-2.5 h-2.5 text-white stroke-[3]" />
                    )}
                  </span>
                  <span
                    className={`text-[12px] font-bold ${
                      isUp ? 'text-[#0FAF59]' : 'text-[#E64D3D]'
                    }`}
                  >
                    {pair.change24h === 0 ? '0%' : `${pair.change24h}%`}
                  </span>
                </div>

                {/* Col 3: Profit 1+ min */}
                <div className="text-center text-[13px] font-bold text-[#F5A623] tabular-nums">
                  {pair.payout}%
                </div>

                {/* Col 4: 5+ min */}
                <div className="text-right text-[13px] font-bold text-[#F5A623] tabular-nums pr-1">
                  {pair.payout5m}%
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
