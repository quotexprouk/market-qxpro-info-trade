import React, { useMemo, useState } from 'react';
import { ChevronDown, Eye, EyeOff } from 'lucide-react';
import { CurrencyCode, TradeOrder } from '../types/trading';
import { SubNavHeader, WorkspaceSubTab } from './WorkspacePages';

interface AnalyticsPageProps {
  accountEmail: string;
  accountId: string;
  accountCurrency: CurrencyCode;
  currencySymbol: string;
  liveBalance: number;
  demoBalance: number;
  balanceHidden: boolean;
  locationCountry: string;
  liveTrades: TradeOrder[];
  utcNowMs: number;
  avatarUrl?: string | null;
  onToggleBalanceHidden: () => void;
  onNavigateTab: (tab: WorkspaceSubTab) => void;
  onOpenExchangeCurrency: () => void;
}

type AnalyticsPeriod = 'Month' | 'Week' | 'Today';

const TOP_5_TRADERS_INSTRUMENTS = [
  { name: 'BRLUSD_otc', pct: 32, color: '#00C853' },
  { name: 'EURJPY', pct: 19, color: '#0088FF' },
  { name: 'CADCHF_otc', pct: 18, color: '#C9184A' },
  { name: 'USDNGN_otc', pct: 16, color: '#F59E0B' },
  { name: 'USDARS_otc', pct: 15, color: '#8B5CF6' },
];

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({
  accountEmail,
  accountId,
  accountCurrency,
  currencySymbol,
  liveBalance,
  demoBalance,
  balanceHidden,
  locationCountry,
  liveTrades,
  utcNowMs,
  avatarUrl,
  onToggleBalanceHidden,
  onNavigateTab,
  onOpenExchangeCurrency,
}) => {
  const [period, setPeriod] = useState<AnalyticsPeriod>('Month');
  const [hoveredSlice, setHoveredSlice] = useState<string | null>(null);

  const periodStartMs = useMemo(() => {
    if (period === 'Today') return utcNowMs - 86_400_000;
    if (period === 'Week') return utcNowMs - 7 * 86_400_000;
    return utcNowMs - 30 * 86_400_000;
  }, [period, utcNowMs]);

  const settledLiveTrades = useMemo(
    () =>
      liveTrades.filter(
        (t) =>
          (t.status === 'won' || t.status === 'lost') &&
          t.openTime >= periodStartMs
      ),
    [liveTrades, periodStartMs]
  );

  const stats = useMemo(() => {
    const count = settledLiveTrades.length;
    if (count === 0) {
      return {
        count: 0,
        profit: 0,
        profitableCount: 0,
        winRate: 0,
        avgProfit: 0,
        netTurnover: 0,
        hedgedTrades: 0,
        minAmount: 0,
        maxAmount: 0,
        maxProfit: 0,
      };
    }

    let profit = 0;
    let profitableCount = 0;
    let netTurnover = 0;
    let minAmount = Infinity;
    let maxAmount = 0;
    let maxProfit = 0;

    for (const tr of settledLiveTrades) {
      const p = tr.profit ?? 0;
      profit += p;
      if (p > 0) {
        profitableCount += 1;
        if (p > maxProfit) maxProfit = p;
      }
      netTurnover += tr.amount;
      if (tr.amount < minAmount) minAmount = tr.amount;
      if (tr.amount > maxAmount) maxAmount = tr.amount;
    }

    return {
      count,
      profit: Number(profit.toFixed(2)),
      profitableCount,
      winRate: Math.round((profitableCount / count) * 100),
      avgProfit: Number((profit / count).toFixed(2)),
      netTurnover: Number(netTurnover.toFixed(2)),
      hedgedTrades: 0,
      minAmount: Number(minAmount.toFixed(2)),
      maxAmount: Number(maxAmount.toFixed(2)),
      maxProfit: Number(maxProfit.toFixed(2)),
    };
  }, [settledLiveTrades]);

  const dateLabels = useMemo(() => {
    if (period === 'Today') {
      return ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'];
    }
    if (period === 'Week') {
      const arr: string[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(utcNowMs - i * 86_400_000);
        arr.push(
          `${d.getUTCDate()}. ${d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })}`
        );
      }
      return arr;
    }
    const arr: string[] = [];
    for (let i = 30; i >= 0; i -= 2) {
      const d = new Date(utcNowMs - i * 86_400_000);
      arr.push(
        `${d.getUTCDate()}. ${d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })}`
      );
    }
    return arr;
  }, [period, utcNowMs]);

  const profitSeries = useMemo(() => {
    const len = dateLabels.length;
    const pts = new Array<number>(len).fill(0);
    if (settledLiveTrades.length > 0) {
      const span = Math.max(1, utcNowMs - periodStartMs);
      for (const tr of settledLiveTrades) {
        const idx = Math.min(
          len - 1,
          Math.max(0, Math.floor(((tr.openTime - periodStartMs) / span) * (len - 1)))
        );
        pts[idx] = Number((pts[idx] + (tr.profit ?? 0)).toFixed(2));
      }
    }
    return pts;
  }, [dateLabels.length, settledLiveTrades, utcNowMs, periodStartMs]);

  const winRateSeries = useMemo(() => {
    const len = dateLabels.length;
    const wins = new Array<number>(len).fill(0);
    const totals = new Array<number>(len).fill(0);
    if (settledLiveTrades.length > 0) {
      const span = Math.max(1, utcNowMs - periodStartMs);
      for (const tr of settledLiveTrades) {
        const idx = Math.min(
          len - 1,
          Math.max(0, Math.floor(((tr.openTime - periodStartMs) / span) * (len - 1)))
        );
        totals[idx] += 1;
        if ((tr.profit ?? 0) > 0) wins[idx] += 1;
      }
    }
    return totals.map((tot, i) => (tot === 0 ? 0 : Math.round((wins[i] / tot) * 100)));
  }, [dateLabels.length, settledLiveTrades, utcNowMs, periodStartMs]);

  const instrumentStats = useMemo(() => {
    const map = new Map<string, { count: number; pnl: number }>();
    for (const tr of settledLiveTrades) {
      const cur = map.get(tr.symbol) ?? { count: 0, pnl: 0 };
      cur.count += 1;
      cur.pnl = Number((cur.pnl + (tr.profit ?? 0)).toFixed(2));
      map.set(tr.symbol, cur);
    }
    return Array.from(map.entries()).map(([symbol, v]) => ({
      symbol,
      count: v.count,
      pnl: v.pnl,
      pct: Math.round((v.count / Math.max(1, settledLiveTrades.length)) * 100),
    }));
  }, [settledLiveTrades]);

  const fmtVal = (v: number) =>
    `${v < 0 ? '-' : ''}${Math.abs(v).toLocaleString('en-US', {
      minimumFractionDigits: v % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })} ${currencySymbol}`;

  const fmtBal = (v: number) =>
    balanceHidden
      ? '••••••'
      : `${currencySymbol}${v.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`;

  const renderFiveSegmentBar = (value: number) => {
    const abs = Math.abs(value);
    const activeBars =
      abs === 0 ? 0 : abs < 50 ? 1 : abs < 250 ? 2 : abs < 750 ? 3 : abs < 1500 ? 4 : 5;
    const isNeg = value < 0;
    return (
      <div className="flex items-center gap-[3px] mt-1.5">
        {[0, 1, 2, 3, 4].map((idx) => (
          <span
            key={idx}
            className={`h-[4px] w-[9px] rounded-[1px] ${
              idx < activeBars
                ? isNeg
                  ? 'bg-[#E64D3D]'
                  : 'bg-[#0FAF59]'
                : 'bg-[#363D52]'
            }`}
          />
        ))}
      </div>
    );
  };

  // Build SVG Donut arcs
  const donutSegments = useMemo(() => {
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return TOP_5_TRADERS_INSTRUMENTS.map((seg) => {
      const len = (seg.pct / 100) * circumference;
      const item = {
        ...seg,
        dashArray: `${len} ${circumference - len}`,
        dashOffset: -offset,
      };
      offset += len;
      return item;
    });
  }, []);

  // Build SVG polyline helper
  const renderLineSvg = (
    values: number[],
    yTicks: number[],
    minY: number,
    maxY: number,
    formatY: (n: number) => string
  ) => {
    const W = 720;
    const H = 190;
    const padL = 34;
    const padR = 16;
    const padT = 14;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const range = Math.max(1, maxY - minY);

    const points = values.map((val, i) => {
      const x = padL + (i / Math.max(1, values.length - 1)) * plotW;
      const clamped = Math.max(minY, Math.min(maxY, val));
      const y = padT + plotH - ((clamped - minY) / range) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[200px] overflow-visible">
        {yTicks.map((tick) => {
          const y = padT + plotH - ((tick - minY) / range) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke="#2E3448"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="#8E96B0"
                fontSize="10.5"
                fontFamily="Inter, sans-serif"
              >
                {formatY(tick)}
              </text>
            </g>
          );
        })}

        <polyline
          fill="none"
          stroke="#0FAF59"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={points.join(' ')}
        />

        {dateLabels.map((lbl, idx) => {
          const step = dateLabels.length > 10 ? 1 : 1;
          if (idx % step !== 0) return null;
          const x = padL + (idx / Math.max(1, dateLabels.length - 1)) * plotW;
          return (
            <text
              key={`${lbl}-${idx}`}
              x={x}
              y={H - 6}
              textAnchor="middle"
              fill="#8E96B0"
              fontSize="10"
              fontFamily="Inter, sans-serif"
            >
              {lbl}
            </text>
          );
        })}
      </svg>
    );
  };

  const maxAbsProfit = Math.max(0, ...profitSeries.map((v) => Math.abs(v)));
  const profitTicks =
    maxAbsProfit === 0
      ? [0]
      : [-Math.ceil(maxAbsProfit), 0, Math.ceil(maxAbsProfit)];
  const profitMin = maxAbsProfit === 0 ? -1 : -Math.ceil(maxAbsProfit);
  const profitMax = maxAbsProfit === 0 ? 1 : Math.ceil(maxAbsProfit);

  const countPct = stats.count > 0 ? Math.min(100, stats.count * 10) : 0;

  return (
    <div className="flex-1 bg-[#1C1F2D] overflow-y-auto dark-scroll p-4 sm:p-6 select-none">
      <div className="max-w-[1440px] mx-auto">
        <SubNavHeader
          activeTab="analytics"
          accountCurrency={accountCurrency}
          currencySymbol={currencySymbol}
          liveBalance={liveBalance}
          onSelectTab={onNavigateTab}
          onOpenExchangeCurrency={onOpenExchangeCurrency}
          showRightBalances={false}
        />

        {/* Profile / Account Balance Summary Bar matching Screenshot 013558 */}
        <div className="py-4 flex flex-wrap items-center justify-between gap-4 border-b border-[#252A3B]">
          <div className="flex flex-wrap items-center gap-5 sm:gap-7">
            <div className="flex items-center gap-3">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="User"
                  className="w-[38px] h-[38px] rounded-full object-cover border border-[#3E4661]"
                />
              ) : (
                <img
                  src="/assets/icons/acc_avatar.png"
                  alt="User"
                  className="w-[38px] h-[38px] object-contain"
                />
              )}
              <div>
                <div className="text-[11px] text-[#8E96B0] leading-tight">
                  {accountEmail}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[13px] font-bold text-white tabular-nums">
                    ID: {accountId}
                  </span>
                  <img
                    src="/assets/icons/more/ana_id_badge.png"
                    alt="Verified Badge"
                    className="w-[14px] h-[11px] object-contain"
                  />
                </div>
              </div>
            </div>

            <div className="h-[26px] w-px bg-[#2A3042] hidden sm:block" />

            <div>
              <div className="text-[11px] text-[#7D859F]">Location</div>
              <div className="text-[13px] font-bold text-white mt-0.5">
                {locationCountry || 'Bangladesh'}
              </div>
            </div>

            <div className="h-[26px] w-px bg-[#2A3042] hidden sm:block" />

            <div>
              <div className="text-[11px] text-[#7D859F]">In the account</div>
              <div className="text-[13.5px] font-bold text-white tabular-nums mt-0.5">
                {fmtBal(liveBalance)}
              </div>
            </div>

            <div className="h-[26px] w-px bg-[#2A3042] hidden sm:block" />

            <div>
              <div className="text-[11px] text-[#7D859F]">In the demo</div>
              <div className="text-[13.5px] font-bold text-white tabular-nums mt-0.5">
                {fmtBal(demoBalance)}
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleBalanceHidden}
              title={balanceHidden ? 'Show balances' : 'Hide balances'}
              className="w-[34px] h-[34px] rounded-[5px] bg-[#252A3C] hover:bg-[#2F364C] flex items-center justify-center text-[#9EA6BE] hover:text-white transition-colors cursor-pointer"
            >
              {balanceHidden ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Right Period Dropdown */}
          <div className="relative">
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as AnalyticsPeriod)}
              className="appearance-none h-[36px] pl-3.5 pr-9 rounded-[5px] bg-[#242939] border border-[#32384F] text-[12.5px] font-semibold text-white focus:outline-none focus:border-[#0095FF] cursor-pointer"
            >
              <option value="Month">Month</option>
              <option value="Week">Week</option>
              <option value="Today">Today</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#8E96B0] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        {/* Main 2-Column Analytics Dashboard */}
        <div className="grid grid-cols-1 lg:grid-cols-[370px_1fr] xl:grid-cols-[410px_1fr] gap-5 pt-5">
          {/* LEFT COLUMN */}
          <div className="flex flex-col gap-5">
            {/* General data card */}
            <div className="bg-[#232838] rounded-[6px] p-5 border border-[#2C3144]">
              <h2 className="text-[14px] font-bold text-white mb-5">General data</h2>

              {/* Top Row: Ring + Trades profit + Ring */}
              <div className="grid grid-cols-3 gap-3 pb-5 border-b border-[#2D3347] items-start">
                {/* Trades count ring */}
                <div className="flex flex-col items-start">
                  <div className="relative w-[54px] h-[54px] flex items-center justify-center">
                    <svg viewBox="0 0 44 44" className="w-full h-full -rotate-90">
                      <circle
                        cx="22"
                        cy="22"
                        r="18"
                        fill="none"
                        stroke="#363D52"
                        strokeWidth="4"
                      />
                      <circle
                        cx="22"
                        cy="22"
                        r="18"
                        fill="none"
                        stroke="#0095FF"
                        strokeWidth="4"
                        strokeDasharray={`${(countPct / 100) * 113.1} 113.1`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="absolute text-[15px] font-extrabold text-white tabular-nums">
                      {stats.count}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-2">Trades count</div>
                </div>

                {/* Trades profit */}
                <div className="pt-1">
                  <div
                    className={`text-[17px] font-extrabold tabular-nums leading-tight ${
                      stats.profit > 0
                        ? 'text-[#0FAF59]'
                        : stats.profit < 0
                        ? 'text-[#E64D3D]'
                        : 'text-white'
                    }`}
                  >
                    {fmtVal(stats.profit)}
                  </div>
                  {renderFiveSegmentBar(stats.profit)}
                  <div className="text-[11px] text-[#7D859F] mt-3">Trades profit</div>
                </div>

                {/* Profitable trades ring */}
                <div className="flex flex-col items-start">
                  <div className="relative w-[54px] h-[54px] flex items-center justify-center">
                    <svg viewBox="0 0 44 44" className="w-full h-full -rotate-90">
                      <circle
                        cx="22"
                        cy="22"
                        r="18"
                        fill="none"
                        stroke="#363D52"
                        strokeWidth="4"
                      />
                      <circle
                        cx="22"
                        cy="22"
                        r="18"
                        fill="none"
                        stroke="#0FAF59"
                        strokeWidth="4"
                        strokeDasharray={`${(stats.winRate / 100) * 113.1} 113.1`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute flex flex-col items-center leading-none">
                      <span className="text-[14px] font-extrabold text-white tabular-nums">
                        {stats.profitableCount}
                      </span>
                      <span className="text-[8.5px] font-semibold text-[#8E96B0] mt-0.5">
                        {stats.winRate}%
                      </span>
                    </div>
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-2">Profitable trades</div>
                </div>
              </div>

              {/* Middle Row */}
              <div className="grid grid-cols-3 gap-3 py-5 border-b border-[#2D3347]">
                <div>
                  <div className="text-[16px] font-extrabold text-white tabular-nums">
                    {fmtVal(stats.avgProfit)}
                  </div>
                  {renderFiveSegmentBar(stats.avgProfit)}
                  <div className="text-[11px] text-[#7D859F] mt-2.5">Average profit</div>
                </div>
                <div>
                  <div className="text-[16px] font-extrabold text-white tabular-nums">
                    {fmtVal(stats.netTurnover)}
                  </div>
                  {renderFiveSegmentBar(stats.netTurnover)}
                  <div className="text-[11px] text-[#7D859F] mt-2.5">Net turnover</div>
                </div>
                <div>
                  <div className="text-[16px] font-extrabold text-white tabular-nums">
                    {fmtVal(stats.hedgedTrades)}
                  </div>
                  {renderFiveSegmentBar(stats.hedgedTrades)}
                  <div className="text-[11px] text-[#7D859F] mt-2.5">Hedged trades</div>
                </div>
              </div>

              {/* Bottom Row */}
              <div className="grid grid-cols-3 gap-3 pt-5 pb-4">
                <div>
                  <div className="text-[16px] font-extrabold text-white tabular-nums">
                    {fmtVal(stats.minAmount)}
                  </div>
                  {renderFiveSegmentBar(stats.minAmount)}
                  <div className="text-[11px] text-[#7D859F] mt-2.5 leading-snug">
                    Min trade amount
                  </div>
                </div>
                <div>
                  <div className="text-[16px] font-extrabold text-white tabular-nums">
                    {fmtVal(stats.maxAmount)}
                  </div>
                  {renderFiveSegmentBar(stats.maxAmount)}
                  <div className="text-[11px] text-[#7D859F] mt-2.5 leading-snug">
                    Max trade amount
                  </div>
                </div>
                <div>
                  <div className="text-[16px] font-extrabold text-white tabular-nums">
                    {fmtVal(stats.maxProfit)}
                  </div>
                  {renderFiveSegmentBar(stats.maxProfit)}
                  <div className="text-[11px] text-[#7D859F] mt-2.5 leading-snug">
                    Max trade profit
                  </div>
                </div>
              </div>

              {/* Color Scale Legend matching Screenshot */}
              <div className="inline-flex flex-col gap-1.5 bg-[#1D2230] border border-[#2B3145] rounded-[5px] p-2.5 mt-1">
                <div className="flex items-center gap-1">
                  <span className="h-[6px] w-[26px] rounded-[1px] bg-[#E64D3D]" />
                  <span className="h-[6px] w-[26px] rounded-[1px] bg-[#F59E0B]" />
                  <span className="h-[6px] w-[26px] rounded-[1px] bg-[#0FAF59]" />
                  <span className="h-[6px] w-[26px] rounded-[1px] bg-[#1F5445]" />
                </div>
                <div className="flex items-center gap-3 text-[10px] font-semibold text-[#8E96B0] tabular-nums">
                  <span>-1K–0</span>
                  <span>0–1K</span>
                  <span>+1K</span>
                </div>
              </div>
            </div>

            {/* Top 5 most profitable instruments among traders */}
            <div className="bg-[#232838] rounded-[6px] p-5 border border-[#2C3144]">
              <h2 className="text-[14px] font-bold text-white mb-5">
                Top 5 most profitable instruments among traders
              </h2>

              <div className="flex flex-col sm:flex-row items-center gap-6">
                {/* Donut Chart */}
                <div className="relative w-[170px] h-[170px] shrink-0">
                  <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                    {donutSegments.map((seg) => {
                      const isHovered = hoveredSlice === seg.name;
                      return (
                        <circle
                          key={seg.name}
                          cx="80"
                          cy="80"
                          r="56"
                          fill="none"
                          stroke={seg.color}
                          strokeWidth={isHovered ? 38 : 34}
                          strokeDasharray={seg.dashArray}
                          strokeDashoffset={seg.dashOffset}
                          onMouseEnter={() => setHoveredSlice(seg.name)}
                          onMouseLeave={() => setHoveredSlice(null)}
                          className="transition-all duration-150 cursor-pointer"
                        />
                      );
                    })}
                    <circle cx="80" cy="80" r="32" fill="#232838" />
                  </svg>
                  {/* Percentage labels centered around donut */}
                  <span className="absolute top-[36px] right-[26px] text-[10.5px] font-bold text-white pointer-events-none">
                    32%
                  </span>
                  <span className="absolute bottom-[30px] right-[44px] text-[10.5px] font-bold text-white pointer-events-none">
                    19%
                  </span>
                  <span className="absolute bottom-[28px] left-[36px] text-[10.5px] font-bold text-white pointer-events-none">
                    18%
                  </span>
                  <span className="absolute top-[60px] left-[16px] text-[10.5px] font-bold text-white pointer-events-none">
                    16%
                  </span>
                  <span className="absolute top-[22px] left-[40px] text-[10.5px] font-bold text-white pointer-events-none">
                    15%
                  </span>
                </div>

                {/* Legend */}
                <div className="flex flex-col gap-2.5 w-full">
                  {TOP_5_TRADERS_INSTRUMENTS.map((seg) => (
                    <div
                      key={seg.name}
                      onMouseEnter={() => setHoveredSlice(seg.name)}
                      onMouseLeave={() => setHoveredSlice(null)}
                      className={`flex items-center gap-2 text-[11.5px] font-bold cursor-pointer transition-opacity ${
                        hoveredSlice && hoveredSlice !== seg.name
                          ? 'opacity-55'
                          : 'opacity-100'
                      }`}
                    >
                      <span
                        className="w-[8px] h-[8px] rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="text-white">{seg.name}</span>
                      <span className="text-[#8E96B0]">{seg.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN */}
          <div className="flex flex-col gap-5 min-w-0">
            {/* Statistics of profitable trades */}
            <div className="bg-[#232838] rounded-[6px] p-5 border border-[#2C3144]">
              <h2 className="text-[14px] font-bold text-white mb-4">
                Statistics of profitable trades
              </h2>
              {renderLineSvg(profitSeries, profitTicks, profitMin, profitMax, (n) =>
                `${n}`
              )}
            </div>

            {/* Percentage % of profitable trades */}
            <div className="bg-[#232838] rounded-[6px] p-5 border border-[#2C3144]">
              <h2 className="text-[14px] font-bold text-white mb-4">
                Percentage % of profitable trades
              </h2>
              {renderLineSvg(winRateSeries, [0, 25, 50, 75, 100], 0, 100, (n) =>
                `${n}`
              )}
            </div>

            {/* Bottom 2 Side-by-Side Instrument Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-[#232838] rounded-[6px] p-5 border border-[#2C3144] min-h-[150px] flex flex-col justify-between">
                <h3 className="text-[13.5px] font-bold text-white mb-3">
                  Statistics Profit &amp; Loss by instruments
                </h3>
                {instrumentStats.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-[12px] text-[#7D859F] py-5">
                    No live trades recorded for this period yet
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {instrumentStats.slice(0, 5).map((item) => (
                      <div key={item.symbol} className="flex items-center justify-between text-[12px]">
                        <span className="font-semibold text-[#D6DBE8]">{item.symbol}</span>
                        <span
                          className={`font-bold tabular-nums ${
                            item.pnl >= 0 ? 'text-[#0FAF59]' : 'text-[#E64D3D]'
                          }`}
                        >
                          {item.pnl >= 0 ? '+' : ''}
                          {fmtVal(item.pnl)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-[#232838] rounded-[6px] p-5 border border-[#2C3144] min-h-[150px] flex flex-col justify-between">
                <h3 className="text-[13.5px] font-bold text-white mb-3">
                  Distribution of trades by instruments, %
                </h3>
                {instrumentStats.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-[12px] text-[#7D859F] py-5">
                    No live trades recorded for this period yet
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {instrumentStats.slice(0, 5).map((item) => (
                      <div key={item.symbol} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-[11.5px]">
                          <span className="font-semibold text-[#D6DBE8]">{item.symbol}</span>
                          <span className="font-bold text-white">{item.pct}%</span>
                        </div>
                        <div className="h-[5px] rounded-full bg-[#1B1F2C] overflow-hidden">
                          <div
                            className="h-full bg-[#0095FF] rounded-full"
                            style={{ width: `${item.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
