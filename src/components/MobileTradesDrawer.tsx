import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Clock } from 'lucide-react';
import { AssetPair, TradeOrder } from '../types/trading';
import {
  formatTzDateGroup,
  formatTzFullTimestamp,
  formatTzHm,
  useSettings,
} from '../context/SettingsContext';

interface MobileTradesDrawerProps {
  activePair: AssetPair;
  allPairs: AssetPair[];
  currentPrice: number;
  utcNowMs: number;
  orders: TradeOrder[];
  activeTrades: TradeOrder[];
  currencySymbol: string;
}

function formatHmsDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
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

const MobileTradeMiniChart: React.FC<{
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

  const w = 260;
  const h = 72;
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

  const toX = (i: number) => padX + (i / Math.max(1, series.length - 1)) * (w - padX * 2);
  const toY = (v: number) => padY + ((hi - v) / Math.max(1e-9, hi - lo)) * (h - padY * 2);

  const entryY = Math.max(padY, Math.min(h - padY, toY(entry)));
  const pts = series.map((v, i) => ({ x: toX(i), y: toY(v) }));
  const linePath = pts
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${h} L ${pts[0].x.toFixed(1)} ${h} Z`;
  const gradId = `mob-tr-grad-${trade.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const dotColor = trade.direction === 'buy' ? '#0FAF59' : '#EC5543';

  return (
    <div className="mt-2 mb-2.5 w-full overflow-hidden">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[72px] block overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1="0" y1={h * 0.25} x2={w} y2={h * 0.25} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <line x1="0" y1={h * 0.5} x2={w} y2={h * 0.5} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <line x1="0" y1={h * 0.75} x2={w} y2={h * 0.75} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <line x1="0" y1={entryY} x2={w} y2={entryY} stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke="#4688F1"
          strokeWidth="1.6"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle cx={pts[0].x} cy={entryY} r="3.2" fill={dotColor} stroke="#222634" strokeWidth="1" />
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

export const MobileTradesDrawer: React.FC<MobileTradesDrawerProps> = ({
  activePair,
  allPairs,
  currentPrice,
  utcNowMs,
  orders,
  activeTrades,
  currencySymbol,
}) => {
  const { settings, t } = useSettings();
  const tzOffsetMin = settings.timezoneOffsetMin;
  const [activeTab, setActiveTab] = useState<'trades' | 'orders'>('trades');
  const [expandedTradeIds, setExpandedTradeIds] = useState<Record<string, boolean>>({});

  const openTradesCount = activeTrades.filter((tr) => tr.status === 'open').length;
  const displayedList = activeTab === 'orders' ? orders : activeTrades;

  const groupedByDate = useMemo(() => {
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
    <div
      className="mob-drawer-up flex md:hidden flex-col w-full h-[46dvh] min-h-[260px] max-h-[430px] bg-[#222634] border-t border-[#2E3447] rounded-t-[10px] shrink-0 select-none z-30 overflow-hidden shadow-[0_-12px_32px_rgba(0,0,0,0.45)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {/* Top Tabs */}
      <div className="flex items-stretch shrink-0 h-[44px] bg-[#2C3142]">
        <button
          type="button"
          onClick={() => setActiveTab('trades')}
          aria-label={t('trades')}
          className={`mob-press flex-1 flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'trades'
              ? 'bg-[#222634] border-t-[2px] border-t-[#0095FF] text-white'
              : 'bg-[#2C3142] text-[#DCE1EE] rounded-br-[8px]'
          }`}
        >
          {activeTab === 'trades' ? (
            <span className="text-[14px] font-bold text-white leading-none">
              {t('trades')}
            </span>
          ) : (
            <svg
              width="17"
              height="17"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="w-[17px] h-[17px] shrink-0 text-[#DCE1EE]"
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
          <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-[#3E4558] text-[#DCE1EE] text-[11px] font-bold flex items-center justify-center tabular-nums leading-none">
            {openTradesCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          aria-label={t('orders')}
          className={`mob-press flex-1 flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'orders'
              ? 'bg-[#222634] border-t-[2px] border-t-[#0095FF] text-white'
              : 'bg-[#2C3142] text-[#DCE1EE] rounded-bl-[8px]'
          }`}
        >
          {activeTab === 'orders' ? (
            <span className="text-[14px] font-bold text-white leading-none">
              {t('orders')}
            </span>
          ) : (
            <Clock className="w-[17px] h-[17px] stroke-[2.2] text-[#DCE1EE] shrink-0" />
          )}
          <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-[#3E4558] text-[#DCE1EE] text-[11px] font-bold flex items-center justify-center tabular-nums leading-none">
            {orders.length}
          </span>
        </button>
      </div>

      {/* Drawer Content */}
      <div className="flex-1 flex flex-col overflow-y-auto dark-scroll">
        {displayedList.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-6 py-8">
            <div className="w-[68px] h-[68px] rounded-full bg-[#3A4052] flex items-center justify-center shrink-0 mb-4">
              <img
                src="/assets/icons/icon_orders_empty.png"
                alt="Empty list"
                className="w-[30px] h-[28px] object-contain"
              />
            </div>
            <p className="text-[14px] font-normal text-[#8E96AF] text-center leading-[1.45] max-w-[270px]">
              {activeTab === 'orders'
                ? 'Order list is empty. Create a pending trade using the form above.'
                : 'Trade list is empty. Click Buy or Sell above to place a trade.'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col pb-3">
            {groupedByDate.map((group) => (
              <div key={group.dateLabel} className="flex flex-col">
                {/* Date Group Header matching IMG_0300 */}
                <div className="flex items-center justify-center gap-2 pt-3.5 pb-2.5">
                  <span className="text-[12.5px] font-bold tracking-[0.04em] text-[#8F97B0] uppercase leading-none">
                    {group.dateLabel}
                  </span>
                  <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#43495A] text-[12px] font-bold text-[#DCE1EE] flex items-center justify-center tabular-nums leading-none">
                    {group.items.length}
                  </span>
                </div>

                {/* Trade Rows matching IMG_0300 */}
                <div className="divide-y divide-[#2E3447]/80">
                  {group.items.map((tr) => {
                    const pairObj = allPairs.find((p) => p.id === tr.pairId) ?? activePair;
                    const refPrice = tr.pairId === activePair.id ? currentPrice : tr.entryPrice;
                    const isOpen = tr.status === 'open';
                    const isWinning =
                      tr.status === 'won' ||
                      (isOpen &&
                        ((tr.direction === 'buy' && refPrice > tr.entryPrice) ||
                          (tr.direction === 'sell' && refPrice < tr.entryPrice)));
                    const isDraw =
                      tr.status === 'won' || tr.status === 'lost'
                        ? tr.profit === 0
                        : refPrice === tr.entryPrice;

                    const totalReturn = (tr.amount * (1 + tr.payoutRate / 100)).toFixed(2);
                    const resultLabel =
                      tr.status === 'won'
                        ? `+${totalReturn} ${currencySymbol}`
                        : tr.status === 'lost'
                        ? tr.profit === 0
                          ? `${tr.amount.toFixed(2)} ${currencySymbol}`
                          : `0.00 ${currencySymbol}`
                        : isWinning
                        ? `+${totalReturn} ${currencySymbol}`
                        : isDraw
                        ? `${tr.amount.toFixed(2)} ${currencySymbol}`
                        : `0.00 ${currencySymbol}`;

                    const formattedStake = tr.amount.toLocaleString('en-US', {
                      minimumFractionDigits: Math.abs(tr.amount - Math.round(tr.amount)) < 0.005 ? 0 : 2,
                      maximumFractionDigits: 2,
                    });

                    const durationSec = Math.max(1, Math.round((tr.expiryTime - tr.openTime) / 1000));
                    const remMs = Math.max(0, tr.expiryTime - utcNowMs);
                    const rightTimerText = isOpen
                      ? formatCountdown(remMs)
                      : tr.status === 'pending'
                      ? formatTzHm(tr.expiryTime, tzOffsetMin)
                      : formatHmsDuration(durationSec);

                    const isExpanded = Boolean(expandedTradeIds[tr.id]);

                    return (
                      <div key={tr.id} className="px-3.5 py-3 hover:bg-[#2A2F40]/60 transition-colors">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedTradeIds((prev) => ({
                              ...prev,
                              [tr.id]: !prev[tr.id],
                            }))
                          }
                          className="mob-press relative w-full pl-6 text-left flex flex-col cursor-pointer"
                        >
                          <ChevronDown
                            className={`w-[15px] h-[15px] text-[#9BA3BC] absolute left-0 top-[2px] transition-transform ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />

                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <img
                                src={pairObj.largeIcon ?? pairObj.icon}
                                alt={tr.symbol}
                                className="w-[22px] h-[20px] object-contain shrink-0"
                              />
                              <span className="text-[14.5px] font-bold text-white truncate">
                                {tr.symbol}
                              </span>
                            </div>
                            <span className="text-[14.5px] font-normal tabular-nums text-[#D8DFEE] shrink-0">
                              {rightTimerText}
                            </span>
                          </div>

                          <div className="mt-2 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0 ${
                                  tr.direction === 'buy'
                                    ? 'bg-[#0FAF59]/20 text-[#0FAF59]'
                                    : 'bg-[#EC5543]/20 text-[#EC5543]'
                                }`}
                              >
                                {tr.direction === 'buy' ? (
                                  <ArrowUp className="w-[11px] h-[11px] stroke-[2.8]" />
                                ) : (
                                  <ArrowDown className="w-[11px] h-[11px] stroke-[2.8]" />
                                )}
                              </span>
                              <span className="text-[14.5px] font-semibold tabular-nums text-[#0FAF59]">
                                {formattedStake} {currencySymbol}
                              </span>
                            </div>

                            <span
                              className={`text-[14.5px] font-semibold tabular-nums ${
                                settings.hideTradeResults
                                  ? 'text-[#9EA6BE]'
                                  : tr.status === 'lost' || (!isWinning && !isDraw && isOpen)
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

                        {isExpanded && (
                          <div className="mob-fade-pop pt-1.5 pl-6">
                            <MobileTradeMiniChart
                              trade={tr}
                              currentRefPrice={refPrice}
                              isWinning={isWinning}
                            />
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11.5px] leading-snug tabular-nums">
                              <div className="col-span-2">
                                <span className="text-[#7D859F]">ID: </span>
                                <span className="text-[#E6EAF5] font-medium break-all">{tr.id}</span>
                              </div>
                              <div>
                                <div className="text-[#7D859F] text-[10.5px]">Open Price</div>
                                <div className="text-white font-bold font-mono-num">
                                  {tr.entryPrice.toFixed(pairObj.decimals)}
                                </div>
                              </div>
                              <div>
                                <div className="text-[#7D859F] text-[10.5px]">
                                  {isOpen ? 'Current Price' : 'Close Price'}
                                </div>
                                <div className="text-white font-bold font-mono-num">
                                  {(tr.closePrice ?? refPrice).toFixed(pairObj.decimals)}
                                </div>
                              </div>
                              <div className="col-span-2">
                                <div className="text-[#7D859F] text-[10.5px]">Open Time</div>
                                <div className="text-[#C6CDE0] font-medium">
                                  {formatTzFullTimestamp(tr.openTime, tzOffsetMin)}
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
  );
};
