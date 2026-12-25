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
  { name: 'CADCHF_otc', pct: 18, color: '#0091FF' },
  { name: 'EURJPY', pct: 18, color: '#FF5E5B' },
  { name: 'USDARS_otc', pct: 17, color: '#A80729' },
  { name: 'USDBDT_otc', pct: 16, color: '#FF9800' },
];

const DISTRIBUTION_COLORS = [
  '#5B6BFF',
  '#00C853',
  '#0091FF',
  '#FF5E5B',
  '#A80729',
  '#FF9800',
  '#E5D04A',
];

function buildPieSlicePath(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const sweep = endAngle - startAngle;
  // Handle full circle safely
  if (sweep >= Math.PI * 2 - 0.0001) {
    const mid = startAngle + Math.PI;
    return [
      buildPieSlicePath(cx, cy, outerR, innerR, startAngle, mid),
      buildPieSlicePath(cx, cy, outerR, innerR, mid, endAngle),
    ].join(' ');
  }
  const largeArc = sweep > Math.PI ? 1 : 0;
  const x1 = cx + outerR * Math.cos(startAngle);
  const y1 = cy + outerR * Math.sin(startAngle);
  const x2 = cx + outerR * Math.cos(endAngle);
  const y2 = cy + outerR * Math.sin(endAngle);
  const x3 = cx + innerR * Math.cos(endAngle);
  const y3 = cy + innerR * Math.sin(endAngle);
  const x4 = cx + innerR * Math.cos(startAngle);
  const y4 = cy + innerR * Math.sin(startAngle);

  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z',
  ].join(' ');
}

/**
 * Monotone cubic Hermite spline path so smooth area charts never overshoot
 * above 100% or below flat baselines.
 */
function buildSmoothCurvePath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  if (pts.length === 2) {
    return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)} L ${pts[1].x.toFixed(2)} ${pts[1].y.toFixed(2)}`;
  }

  const n = pts.length;
  const dx: number[] = [];
  const dy: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1].x - pts[i].x || 1;
    dy[i] = pts[i + 1].y - pts[i].y;
    m[i] = dy[i] / dx[i];
  }

  const t: number[] = new Array(n).fill(0);
  t[0] = m[0];
  t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) {
      t[i] = 0;
    } else {
      t[i] = (m[i - 1] + m[i]) / 2;
    }
  }

  // Fritsch-Carlson monotonicity limiter
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
    } else {
      const a = t[i] / m[i];
      const b = t[i + 1] / m[i];
      const s = a * a + b * b;
      if (s > 9) {
        const tau = 3 / Math.sqrt(s);
        t[i] = tau * a * m[i];
        t[i + 1] = tau * b * m[i];
      }
    }
  }

  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    const c1x = pts[i].x + h;
    const c1y = pts[i].y + t[i] * h;
    const c2x = pts[i + 1].x - h;
    const c2y = pts[i + 1].y - t[i + 1] * h;
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${pts[i + 1].x.toFixed(2)} ${pts[i + 1].y.toFixed(2)}`;
  }
  return d;
}

function buildNiceTicks(minVal: number, maxVal: number, targetSteps = 5): number[] {
  const low = Math.min(0, minVal);
  const high = Math.max(0, maxVal);
  const rawSpan = Math.max(1e-6, high - low);
  const roughStep = rawSpan / targetSteps;
  const pow = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const norm = roughStep / pow;
  const niceNorm = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = niceNorm * pow;
  const tickMin = Math.floor(low / step) * step;
  const tickMax = Math.ceil(high / step) * step;
  const ticks: number[] = [];
  for (let v = tickMin; v <= tickMax + step * 0.001; v += step) {
    ticks.push(Number(v.toFixed(4)));
  }
  return ticks;
}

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
  const [hoveredTopSlice, setHoveredTopSlice] = useState<string | null>(null);
  const [hoveredDistSlice, setHoveredDistSlice] = useState<string | null>(null);
  const [hoveredPnlBar, setHoveredPnlBar] = useState<{
    symbol: string;
    pnl: number;
    idx: number;
  } | null>(null);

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
    return Array.from(map.entries())
      .map(([symbol, v]) => ({
        symbol,
        count: v.count,
        pnl: v.pnl,
        pct: Math.round((v.count / Math.max(1, settledLiveTrades.length)) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  }, [settledLiveTrades]);

  const pnlSortedInstruments = useMemo(
    () => [...instrumentStats].sort((a, b) => b.pnl - a.pnl).slice(0, 7),
    [instrumentStats]
  );

  const distInstruments = useMemo(
    () => instrumentStats.slice(0, 7),
    [instrumentStats]
  );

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

  // 4-segment horizontal bar meter matching screenshot scale (-1K–0 | 0–1K | +1K | fade)
  const renderFourSegmentBar = (value: number) => {
    let segColors = ['#383F52', '#383F52', '#383F52', '#383F52'];
    if (value <= -1000) {
      segColors = ['#E64D3D', '#383F52', '#383F52', '#383F52'];
    } else if (value <= -250) {
      segColors = ['#E64D3D', '#383F52', '#383F52', '#383F52'];
    } else if (value >= 2500) {
      segColors = ['#E64D3D', '#F5A623', '#0FAF59', '#0FAF59'];
    } else if (value >= 1000) {
      segColors = ['#383F52', '#F5A623', '#0FAF59', '#383F52'];
    } else if (value >= 500) {
      segColors = ['#383F52', '#F5A623', '#383F52', '#383F52'];
    }
    return (
      <div className="flex items-center gap-[3px] mt-[8px]">
        {segColors.map((col, idx) => (
          <span
            key={idx}
            className="h-[5px] w-[15px] rounded-[1px]"
            style={{ backgroundColor: col }}
          />
        ))}
      </div>
    );
  };

  // Top 5 pie slices with exact internal centered percentages
  const top5Slices = useMemo(() => {
    const total = TOP_5_TRADERS_INSTRUMENTS.reduce((acc, s) => acc + s.pct, 0) || 1;
    const cx = 112;
    const cy = 112;
    const innerR = 21;
    const outerR = 104;
    const labelR = 66;
    let angle = -Math.PI / 2;

    return TOP_5_TRADERS_INSTRUMENTS.map((seg) => {
      const sweep = (seg.pct / total) * Math.PI * 2;
      const startAngle = angle;
      const endAngle = angle + sweep;
      const midAngle = startAngle + sweep / 2;
      angle = endAngle;
      return {
        ...seg,
        cx,
        cy,
        innerR,
        outerR,
        startAngle,
        endAngle,
        labelX: cx + labelR * Math.cos(midAngle),
        labelY: cy + labelR * Math.sin(midAngle),
      };
    });
  }, []);

  // User distribution pie slices
  const distSlices = useMemo(() => {
    const total = distInstruments.reduce((acc, s) => acc + s.count, 0) || 1;
    const cx = 74;
    const cy = 74;
    const innerR = 14;
    const outerR = 68;
    let angle = -Math.PI / 2;

    return distInstruments.map((seg, idx) => {
      const sweep = (seg.count / total) * Math.PI * 2;
      const startAngle = angle;
      const endAngle = angle + sweep;
      angle = endAngle;
      return {
        ...seg,
        color: DISTRIBUTION_COLORS[idx % DISTRIBUTION_COLORS.length],
        cx,
        cy,
        innerR,
        outerR,
        startAngle,
        endAngle,
      };
    });
  }, [distInstruments]);

  const renderAreaChart = (
    id: string,
    values: number[],
    yTicks: number[],
    minY: number,
    maxY: number,
    formatY: (n: number) => string,
    baselineYVal: number
  ) => {
    const W = 540;
    const H = 250;
    const padL = 32;
    const padR = 10;
    const padT = 16;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const range = Math.max(1e-6, maxY - minY);

    const pts = values.map((val, i) => {
      const x = padL + (i / Math.max(1, values.length - 1)) * plotW;
      const clamped = Math.max(minY, Math.min(maxY, val));
      const y = padT + plotH - ((clamped - minY) / range) * plotH;
      return { x, y };
    });

    const linePath = buildSmoothCurvePath(pts);
    const baselineClamped = Math.max(minY, Math.min(maxY, baselineYVal));
    const baseY = padT + plotH - ((baselineClamped - minY) / range) * plotH;
    const areaPath =
      pts.length > 1
        ? `${linePath} L ${pts[pts.length - 1].x.toFixed(2)} ${baseY.toFixed(2)} L ${pts[0].x.toFixed(2)} ${baseY.toFixed(2)} Z`
        : '';

    const hasPositiveArea = values.some((v) => v > baselineYVal);

    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[250px] block">
        <defs>
          <linearGradient
            id={`ana-grad-${id}`}
            x1="0"
            y1={hasPositiveArea ? '0' : '1'}
            x2="0"
            y2={hasPositiveArea ? '1' : '0'}
          >
            <stop offset="0%" stopColor="#0FAF59" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#0FAF59" stopOpacity="0.06" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => {
          const y = padT + plotH - ((tick - minY) / range) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke="#353C50"
                strokeWidth="1"
              />
              <text
                x={padL - 10}
                y={y + 3.5}
                textAnchor="end"
                fill="#B0B7C9"
                fontSize="10.5"
                fontFamily="Roboto, Inter, sans-serif"
              >
                {formatY(tick)}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill={`url(#ana-grad-${id})`} />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#0FAF59"
            strokeWidth="1.75"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {dateLabels.map((lbl, idx) => {
          const x = padL + (idx / Math.max(1, dateLabels.length - 1)) * plotW;
          const isLast = idx === dateLabels.length - 1;
          const displayLbl =
            period === 'Month' && isLast && lbl.length > 7
              ? `${lbl.slice(0, 4)}...`
              : lbl;
          return (
            <text
              key={`${lbl}-${idx}`}
              x={x}
              y={H - 8}
              textAnchor={idx === 0 ? 'start' : isLast ? 'end' : 'middle'}
              fill="#B0B7C9"
              fontSize="9.5"
              fontFamily="Roboto, Inter, sans-serif"
            >
              {displayLbl}
            </text>
          );
        })}
      </svg>
    );
  };

  // Dynamic P/L line chart scale (falls back to clean 0..-25 grid when all 0)
  const profitMinRaw = Math.min(0, ...profitSeries);
  const profitMaxRaw = Math.max(0, ...profitSeries);
  const allProfitZero = profitMinRaw === 0 && profitMaxRaw === 0;
  const profitTicks = allProfitZero
    ? [0, -5, -10, -15, -20, -25]
    : buildNiceTicks(profitMinRaw, profitMaxRaw, 5).sort((a, b) => b - a);
  const profitMin = Math.min(...profitTicks);
  const profitMax = Math.max(...profitTicks);

  // Profit & Loss bar chart scale
  const barMinRaw = Math.min(0, ...pnlSortedInstruments.map((i) => i.pnl));
  const barMaxRaw = Math.max(0, ...pnlSortedInstruments.map((i) => i.pnl));
  const allBarsZero = pnlSortedInstruments.length === 0 || (barMinRaw === 0 && barMaxRaw === 0);
  const barTicks = allBarsZero
    ? [15, 10, 5, 0, -5]
    : buildNiceTicks(barMinRaw, barMaxRaw, 4).sort((a, b) => b - a);
  const barMin = Math.min(...barTicks);
  const barMax = Math.max(...barTicks);

  const countRingCirc = 2 * Math.PI * 24;
  const countPct = stats.count > 0 ? Math.min(100, Math.max(12, Math.round((stats.count / 150) * 100))) : 0;
  const winRingColor = stats.winRate >= 70 ? '#0FAF59' : '#F5A623';

  return (
    <div className="flex-1 min-h-0 bg-[#1C1F2D] overflow-y-auto dark-scroll select-none">
      <main className="m-[6px] md:m-[10px] p-[10px] md:p-[10px] bg-[#212634] rounded-[6px] md:rounded-[4px] min-h-[calc(100%-12px)] md:min-h-[calc(100%-20px)]">
        <SubNavHeader
          activeTab="analytics"
          accountCurrency={accountCurrency}
          currencySymbol={currencySymbol}
          liveBalance={liveBalance}
          onSelectTab={onNavigateTab}
          onOpenExchangeCurrency={onOpenExchangeCurrency}
          showRightBalances={false}
        />

        {/* Profile Summary Strip — vertical stack on mobile (IMG_0529), compact horizontal row on desktop */}
        <div className="mt-[clamp(14px,2.2svh,20px)] mb-[clamp(14px,2.2svh,20px)] md:mt-[18px] md:mb-[18px] min-h-[38px] flex flex-col md:flex-row md:flex-wrap md:items-center justify-between gap-[clamp(12px,2svh,18px)] md:gap-4">
          <div className="flex flex-col md:flex-row md:flex-wrap md:items-center gap-y-[clamp(10px,1.7svh,16px)] md:gap-x-[22px] md:gap-y-3 min-h-[38px]">
            {/* Avatar + Email + ID (+ Mobile Eye Button aligned right) */}
            <div className="flex items-center justify-between gap-3 w-full md:w-auto">
              <div className="flex items-center gap-[12px] min-w-0">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="User"
                    className="w-[38px] h-[38px] rounded-full object-cover border border-[#323A4F] shrink-0"
                  />
                ) : (
                  <div className="w-[38px] h-[38px] rounded-full bg-[#1C273A] flex items-center justify-center overflow-hidden shrink-0">
                    <svg viewBox="0 0 38 38" className="w-[38px] h-[38px]" aria-hidden="true">
                      <circle cx="19" cy="14" r="6.5" fill="#0095FF" />
                      <path
                        d="M7 35c0-6.8 5.4-11.2 12-11.2S31 28.2 31 35v3H7v-3Z"
                        fill="#0095FF"
                      />
                    </svg>
                  </div>
                )}
                <div className="flex flex-col justify-center min-w-0">
                  <div className="text-[12.5px] md:text-[11px] text-[#8E96B0] underline decoration-[#8E96B0]/60 underline-offset-2 md:no-underline leading-[1.2] truncate">
                    {accountEmail}
                  </div>
                  <div className="flex items-center gap-[6px] mt-[3px]">
                    <span className="text-[16px] md:text-[13.5px] font-bold text-white tabular-nums leading-[1.15]">
                      ID: {accountId}
                    </span>
                    <svg
                      viewBox="0 0 16 16"
                      className="w-[14px] h-[14px] md:w-[12px] md:h-[12px] text-[#0FAF59] shrink-0"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M14.7 1.3a.6.6 0 0 0-.64-.14L1.4 6.1a.6.6 0 0 0 .02 1.13l4.98 1.77 1.77 4.98a.6.6 0 0 0 1.13.02l4.94-12.66a.6.6 0 0 0-.14-.64Z" />
                    </svg>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleBalanceHidden}
                title={balanceHidden ? 'Show balances' : 'Hide balances'}
                className="flex md:hidden w-[44px] h-[38px] rounded-[6px] bg-[#2B3144] hover:bg-[#353D54] items-center justify-center text-white transition-colors cursor-pointer shrink-0"
              >
                {balanceHidden ? (
                  <EyeOff className="w-[17px] h-[17px]" />
                ) : (
                  <Eye className="w-[17px] h-[17px]" />
                )}
              </button>
            </div>

            <div className="h-[28px] w-px bg-[#30374A] hidden md:block" />

            <div className="flex flex-col justify-center pl-[50px] md:pl-0">
              <div className="text-[12.5px] md:text-[11px] text-[#7D859F] leading-[1.2]">Location</div>
              <div className="text-[16px] md:text-[13.5px] font-bold text-white mt-[4px] md:mt-[3px] leading-[1.15]">
                {locationCountry || 'Bangladesh'}
              </div>
            </div>

            <div className="h-[28px] w-px bg-[#30374A] hidden md:block" />

            <div className="flex flex-col gap-[clamp(8px,1.2svh,12px)] md:gap-0 md:flex-row md:items-center md:gap-x-[22px] pl-[50px] md:pl-0">
              <div className="flex flex-col justify-center">
                <div className="text-[12.5px] md:text-[11px] text-[#7D859F] leading-[1.2]">In the account</div>
                <div className="text-[16px] md:text-[13.5px] font-bold text-white tabular-nums mt-[4px] md:mt-[3px] leading-[1.15]">
                  {fmtBal(liveBalance)}
                </div>
              </div>

              <div className="h-[28px] w-px bg-[#30374A] hidden md:block" />

              <div className="flex flex-col justify-center">
                <div className="text-[12.5px] md:text-[11px] text-[#7D859F] leading-[1.2]">In the demo</div>
                <div className="text-[16px] md:text-[13.5px] font-bold text-white tabular-nums mt-[4px] md:mt-[3px] leading-[1.15]">
                  {fmtBal(demoBalance)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleBalanceHidden}
              title={balanceHidden ? 'Show balances' : 'Hide balances'}
              className="hidden md:flex w-[38px] h-[34px] rounded-[5px] bg-[#2B3144] hover:bg-[#353D54] items-center justify-center text-white transition-colors cursor-pointer"
            >
              {balanceHidden ? (
                <EyeOff className="w-[15px] h-[15px]" />
              ) : (
                <Eye className="w-[15px] h-[15px]" />
              )}
            </button>
          </div>

          {/* Period Selector */}
          <div className="relative w-full md:w-[190px]">
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as AnalyticsPeriod)}
              className="appearance-none w-full h-[clamp(42px,6.4svh,46px)] md:h-[38px] pl-[14px] pr-[34px] rounded-[6px] md:rounded-[5px] bg-[#212634] border border-[#343B50] text-[14.5px] md:text-[13px] font-bold md:font-semibold text-white focus:outline-none focus:border-[#0095FF] cursor-pointer"
            >
              <option value="Month">Month</option>
              <option value="Week">Week</option>
              <option value="Today">Today</option>
            </select>
            <ChevronDown className="w-[15px] h-[15px] md:w-[14px] md:h-[14px] text-[#9AA3BD] pointer-events-none absolute right-[12px] top-1/2 -translate-y-1/2" />
          </div>
        </div>

        {/* Two-Column Analytics Body (equal 50/50 split with exact 20px column gap) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[20px] items-stretch">
          {/* LEFT COLUMN */}
          <div className="flex flex-col gap-[20px] min-w-0">
            {/* Card 1: General data */}
            <section className="bg-[#272C3B] rounded-[6px] md:rounded-[4px] border border-[#2F3548] overflow-hidden">
              <div className="px-[18px] md:px-[20px] py-[clamp(14px,2.2svh,18px)] md:py-[16px] border-b border-[#343B4F]">
                <h2 className="text-[17px] md:text-[15.5px] font-bold text-white leading-tight">
                  General data
                </h2>
              </div>

              {/* div.analytics__profile-statistics__container */}
              <div className="px-[18px] py-[clamp(16px,2.4svh,22px)] md:p-[20px]">
                {/* Row 1 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-y-[22px] md:gap-x-[16px] md:mt-[8px] mb-[26px] md:mb-[34px] pb-[26px] md:pb-[34px] border-b border-[#343B4F] items-start">
                  {/* Trades count green ring — horizontal on mobile matching IMG_0529 */}
                  <div className="flex flex-row-reverse md:flex-col items-center md:items-start justify-end md:justify-start gap-6 md:gap-0 py-[clamp(8px,1.5svh,14px)] md:py-0">
                    <div className="relative w-[58px] h-[58px] md:w-[56px] md:h-[56px] flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 56 56" className="w-[58px] h-[58px] md:w-[56px] md:h-[56px] -rotate-90">
                        <circle
                          cx="28"
                          cy="28"
                          r="24"
                          fill="none"
                          stroke="#383F52"
                          strokeWidth="6"
                        />
                        <circle
                          cx="28"
                          cy="28"
                          r="24"
                          fill="none"
                          stroke="#0FAF59"
                          strokeWidth="6"
                          strokeDasharray={`${(countPct / 100) * countRingCirc} ${countRingCirc}`}
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="absolute text-[17.5px] md:text-[16.5px] font-bold text-white tabular-nums">
                        {stats.count}
                      </span>
                    </div>
                    <div className="text-[13.5px] md:text-[12.5px] text-[#8E96B0] md:mt-[12px] leading-snug w-[42%] md:w-auto">
                      Trades count
                    </div>
                  </div>

                  {/* Trades profit */}
                  <div className="flex flex-row-reverse md:flex-col items-center md:items-start justify-end md:justify-start gap-6 md:gap-0 pt-[2px]">
                    <div>
                      <div className="text-[18px] font-bold text-white tabular-nums leading-[1.2]">
                        {fmtVal(stats.profit)}
                      </div>
                      {renderFourSegmentBar(stats.profit)}
                    </div>
                    <div className="text-[13.5px] md:text-[12.5px] text-[#8E96B0] md:mt-[14px] leading-snug w-[42%] md:w-auto">
                      Trades profit
                    </div>
                  </div>

                  {/* Profitable trades amber ring */}
                  <div className="flex flex-row-reverse md:flex-col items-center md:items-start justify-end md:justify-start gap-6 md:gap-0">
                    <div className="relative w-[56px] h-[56px] flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 56 56" className="w-[56px] h-[56px] -rotate-90">
                        <circle
                          cx="28"
                          cy="28"
                          r="24"
                          fill="none"
                          stroke="#383F52"
                          strokeWidth="6"
                        />
                        <circle
                          cx="28"
                          cy="28"
                          r="24"
                          fill="none"
                          stroke={winRingColor}
                          strokeWidth="6"
                          strokeDasharray={`${(stats.winRate / 100) * countRingCirc} ${countRingCirc}`}
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="absolute flex flex-col items-center leading-none">
                        <span className="text-[15px] font-bold text-white tabular-nums">
                          {stats.profitableCount}
                        </span>
                        <span className="text-[10px] font-normal text-[#A2AAC0] mt-[2px] tabular-nums">
                          {stats.winRate}%
                        </span>
                      </div>
                    </div>
                    <div className="text-[13.5px] md:text-[12.5px] text-[#8E96B0] md:mt-[12px] leading-snug w-[42%] md:w-auto">
                      Profitable trades
                    </div>
                  </div>
                </div>

                {/* Row 2 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-y-[22px] md:gap-x-[16px] mb-[26px] md:mb-[34px] pb-[26px] md:pb-[34px] border-b border-[#343B4F] items-start">
                  <div className="flex flex-row-reverse md:flex-col items-center md:items-start justify-end md:justify-start gap-6 md:gap-0">
                    <div>
                      <div className="text-[18px] font-bold text-white tabular-nums leading-[1.2]">
                        {fmtVal(stats.avgProfit)}
                      </div>
                      {renderFourSegmentBar(stats.avgProfit)}
                    </div>
                    <div className="text-[13.5px] md:text-[12.5px] text-[#8E96B0] md:mt-[14px] leading-snug w-[42%] md:w-auto">
                      Average profit
                    </div>
                  </div>
                  <div className="flex flex-row-reverse md:flex-col items-center md:items-start justify-end md:justify-start gap-6 md:gap-0">
                    <div>
                      <div className="text-[18px] font-bold text-white tabular-nums leading-[1.2]">
                        {fmtVal(stats.netTurnover)}
                      </div>
                      {renderFourSegmentBar(stats.netTurnover)}
                    </div>
                    <div className="text-[13.5px] md:text-[12.5px] text-[#8E96B0] md:mt-[14px] leading-snug w-[42%] md:w-auto">
                      Net turnover
                    </div>
                  </div>
                  <div className="flex flex-row-reverse md:flex-col items-center md:items-start justify-end md:justify-start gap-6 md:gap-0">
                    <div>
                      <div className="text-[18px] font-bold text-white tabular-nums leading-[1.2]">
                        {fmtVal(stats.hedgedTrades)}
                      </div>
                      {renderFourSegmentBar(stats.hedgedTrades)}
                    </div>
                    <div className="text-[13.5px] md:text-[12.5px] text-[#8E96B0] md:mt-[14px] leading-snug w-[42%] md:w-auto">
                      Hedged trades
                    </div>
                  </div>
                </div>

                {/* Row 3 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-y-[22px] md:gap-x-[16px] pb-[8px] items-start">
                  <div className="flex flex-row-reverse md:flex-col items-center md:items-start justify-end md:justify-start gap-6 md:gap-0">
                    <div>
                      <div className="text-[18px] font-bold text-white tabular-nums leading-[1.2]">
                        {fmtVal(stats.minAmount)}
                      </div>
                      {renderFourSegmentBar(stats.minAmount)}
                    </div>
                    <div className="text-[13.5px] md:text-[12.5px] text-[#8E96B0] md:mt-[14px] leading-snug w-[42%] md:w-auto">
                      Min trade amount
                    </div>
                  </div>
                  <div className="flex flex-row-reverse md:flex-col items-center md:items-start justify-end md:justify-start gap-6 md:gap-0">
                    <div>
                      <div className="text-[18px] font-bold text-white tabular-nums leading-[1.2]">
                        {fmtVal(stats.maxAmount)}
                      </div>
                      {renderFourSegmentBar(stats.maxAmount)}
                    </div>
                    <div className="text-[13.5px] md:text-[12.5px] text-[#8E96B0] md:mt-[14px] leading-snug w-[42%] md:w-auto">
                      Max trade amount
                    </div>
                  </div>
                  <div className="flex flex-row-reverse md:flex-col items-center md:items-start justify-end md:justify-start gap-6 md:gap-0">
                    <div>
                      <div className="text-[18px] font-bold text-white tabular-nums leading-[1.2]">
                        {fmtVal(stats.maxProfit)}
                      </div>
                      {renderFourSegmentBar(stats.maxProfit)}
                    </div>
                    <div className="text-[13.5px] md:text-[12.5px] text-[#8E96B0] md:mt-[14px] leading-snug w-[42%] md:w-auto">
                      Max trade profit
                    </div>
                  </div>
                </div>
              </div>

              {/* div.analytics__profile-statistics__navigation */}
              <div className="px-[20px] pb-[20px]">
                <div className="inline-flex flex-col gap-[6px] bg-[#2E3446] border border-[#384056] rounded-[4px] px-[10px] py-[8px]">
                  <div className="flex items-center gap-[4px]">
                    <span className="h-[7px] w-[32px] rounded-[1px] bg-[#E64D3D]" />
                    <span className="h-[7px] w-[32px] rounded-[1px] bg-[#F5A623]" />
                    <span className="h-[7px] w-[32px] rounded-[1px] bg-[#0FAF59]" />
                    <span
                      className="h-[7px] w-[32px] rounded-[1px]"
                      style={{
                        background:
                          'linear-gradient(to right, #0FAF59 0%, rgba(15, 175, 89, 0.08) 100%)',
                      }}
                    />
                  </div>
                  <div className="flex items-center gap-[4px] text-[10.5px] text-[#9AA3BD] tabular-nums leading-none">
                    <span className="w-[32px] whitespace-nowrap">-1K–0</span>
                    <span className="w-[32px] whitespace-nowrap">0–1K</span>
                    <span className="w-[32px] whitespace-nowrap">+1K</span>
                    <span className="w-[32px]" />
                  </div>
                </div>
              </div>
            </section>

            {/* Card 2: Top 5 most profitable instruments among traders */}
            <section className="bg-[#272C3B] rounded-[4px] border border-[#2F3548] overflow-hidden flex-1 flex flex-col">
              <div className="px-[20px] py-[16px] border-b border-[#343B4F]">
                <h2 className="text-[15.5px] font-bold text-white leading-tight">
                  Top 5 most profitable instruments among traders
                </h2>
              </div>

              <div className="flex-1 px-[24px] py-[34px] min-h-[360px] flex flex-col sm:flex-row items-center justify-center gap-[32px] sm:gap-[40px]">
                {/* Thick Pie Chart with small dark center hole */}
                <div className="w-[224px] h-[224px] shrink-0">
                  <svg viewBox="0 0 224 224" className="w-full h-full">
                    {top5Slices.map((seg) => {
                      const isHovered = hoveredTopSlice === seg.name;
                      const outerR = isHovered ? seg.outerR + 4 : seg.outerR;
                      return (
                        <g
                          key={seg.name}
                          onMouseEnter={() => setHoveredTopSlice(seg.name)}
                          onMouseLeave={() => setHoveredTopSlice(null)}
                          className="cursor-pointer"
                        >
                          <path
                            d={buildPieSlicePath(
                              seg.cx,
                              seg.cy,
                              outerR,
                              seg.innerR,
                              seg.startAngle,
                              seg.endAngle
                            )}
                            fill={seg.color}
                            opacity={hoveredTopSlice && !isHovered ? 0.78 : 1}
                            className="transition-all duration-150"
                          />
                          <text
                            x={seg.labelX}
                            y={seg.labelY}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="#FFFFFF"
                            fontSize="11"
                            fontWeight="600"
                            fontFamily="Roboto, Inter, sans-serif"
                            className="pointer-events-none"
                          >
                            {seg.pct}%
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Right-aligned Legend */}
                <div className="flex flex-col gap-[14px]">
                  {TOP_5_TRADERS_INSTRUMENTS.map((seg) => (
                    <div
                      key={seg.name}
                      onMouseEnter={() => setHoveredTopSlice(seg.name)}
                      onMouseLeave={() => setHoveredTopSlice(null)}
                      className={`flex items-center gap-[10px] text-[12.5px] font-bold text-white cursor-pointer transition-opacity whitespace-nowrap ${
                        hoveredTopSlice && hoveredTopSlice !== seg.name
                          ? 'opacity-55'
                          : 'opacity-100'
                      }`}
                    >
                      <span
                        className="w-[10px] h-[10px] rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span>
                        {seg.name} {seg.pct}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN */}
          <div className="flex flex-col gap-[20px] min-w-0">
            {/* Card 1: Statistics of profitable trades */}
            <section className="bg-[#272C3B] rounded-[4px] border border-[#2F3548] overflow-hidden">
              <div className="px-[20px] py-[16px] border-b border-[#343B4F]">
                <h2 className="text-[15.5px] font-bold text-white leading-tight">
                  Statistics of profitable trades
                </h2>
              </div>
              <div className="px-[18px] py-[20px]">
                {renderAreaChart(
                  'profit',
                  profitSeries,
                  profitTicks,
                  profitMin,
                  profitMax,
                  (n) => `${n}`,
                  0
                )}
              </div>
            </section>

            {/* Card 2: Percentage % of profitable trades */}
            <section className="bg-[#272C3B] rounded-[4px] border border-[#2F3548] overflow-hidden">
              <div className="px-[20px] py-[16px] border-b border-[#343B4F]">
                <h2 className="text-[15.5px] font-bold text-white leading-tight">
                  Percentage % of profitable trades
                </h2>
              </div>
              <div className="px-[18px] py-[20px]">
                {renderAreaChart(
                  'winrate',
                  winRateSeries,
                  [100, 75, 50, 25, 0],
                  0,
                  100,
                  (n) => `${n}`,
                  0
                )}
              </div>
            </section>

            {/* Bottom 2-Column Split Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-[20px] flex-1">
              {/* Left: Statistics Profit & Loss by instruments */}
              <section className="bg-[#272C3B] rounded-[4px] border border-[#2F3548] overflow-hidden flex flex-col min-h-[340px]">
                <div className="px-[18px] py-[16px] border-b border-[#343B4F]">
                  <h3 className="text-[14.5px] font-bold text-white leading-tight">
                    Statistics Profit &amp; Loss by instruments
                  </h3>
                </div>

                <div className="relative flex-1 px-[14px] pt-[20px] pb-[18px] flex flex-col justify-center">
                  {(() => {
                    const W = 280;
                    const H = 260;
                    const padL = 28;
                    const padR = 8;
                    const padT = 12;
                    const padB = 64;
                    const plotW = W - padL - padR;
                    const plotH = H - padT - padB;
                    const range = Math.max(1e-6, barMax - barMin);
                    const zeroY = padT + plotH - ((0 - barMin) / range) * plotH;
                    const count = pnlSortedInstruments.length;
                    const slotW = count > 0 ? plotW / count : plotW;
                    const barW = Math.min(18, Math.max(10, slotW * 0.44));

                    return (
                      <>
                        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[260px] block">
                          {barTicks.map((tick) => {
                            const y = padT + plotH - ((tick - barMin) / range) * plotH;
                            return (
                              <g key={tick}>
                                <line
                                  x1={padL}
                                  y1={y}
                                  x2={W - padR}
                                  y2={y}
                                  stroke="#353C50"
                                  strokeWidth="1"
                                />
                                <text
                                  x={padL - 8}
                                  y={y + 3.5}
                                  textAnchor="end"
                                  fill="#B0B7C9"
                                  fontSize="10.5"
                                  fontFamily="Roboto, Inter, sans-serif"
                                >
                                  {tick}
                                </text>
                              </g>
                            );
                          })}

                          {pnlSortedInstruments.map((item, idx) => {
                            const cx = padL + slotW * (idx + 0.5);
                            const valY = padT + plotH - ((item.pnl - barMin) / range) * plotH;
                            const isPos = item.pnl >= 0;
                            const topY = isPos ? valY : zeroY;
                            const barH = Math.max(2, Math.abs(valY - zeroY));
                            return (
                              <g
                                key={item.symbol}
                                onMouseEnter={() =>
                                  setHoveredPnlBar({
                                    symbol: item.symbol,
                                    pnl: item.pnl,
                                    idx,
                                  })
                                }
                                onMouseLeave={() => setHoveredPnlBar(null)}
                                className="cursor-pointer"
                              >
                                <rect
                                  x={cx - barW / 2}
                                  y={topY}
                                  width={barW}
                                  height={barH}
                                  fill={isPos ? '#0FAF59' : '#C93B32'}
                                  opacity={
                                    hoveredPnlBar && hoveredPnlBar.symbol !== item.symbol
                                      ? 0.65
                                      : 1
                                  }
                                />
                                <text
                                  x={cx}
                                  y={H - padB + 14}
                                  textAnchor="end"
                                  fill="#B0B7C9"
                                  fontSize="9.5"
                                  fontFamily="Roboto, Inter, sans-serif"
                                  transform={`rotate(-45 ${cx} ${H - padB + 14})`}
                                >
                                  {item.symbol}
                                </text>
                              </g>
                            );
                          })}
                        </svg>

                        {pnlSortedInstruments.length === 0 && (
                          <div className="pointer-events-none absolute inset-x-0 top-[44%] -translate-y-1/2 text-center text-[11.5px] text-[#7D859F] px-4">
                            No live trades recorded for this period yet
                          </div>
                        )}

                        {hoveredPnlBar && (
                          <div className="pointer-events-none absolute top-[14px] right-[14px] bg-[#1C212E] border border-[#384056] rounded-[4px] px-[8px] py-[4px] text-[11px] font-bold text-white shadow-md">
                            {hoveredPnlBar.symbol}:{' '}
                            <span
                              className={
                                hoveredPnlBar.pnl >= 0
                                  ? 'text-[#0FAF59]'
                                  : 'text-[#E64D3D]'
                              }
                            >
                              {hoveredPnlBar.pnl >= 0 ? '+' : ''}
                              {fmtVal(hoveredPnlBar.pnl)}
                            </span>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </section>

              {/* Right: Distribution of trades by instruments, % */}
              <section className="bg-[#272C3B] rounded-[4px] border border-[#2F3548] overflow-hidden flex flex-col min-h-[340px]">
                <div className="px-[18px] py-[16px] border-b border-[#343B4F]">
                  <h3 className="text-[14.5px] font-bold text-white leading-tight">
                    Distribution of trades by instruments, %
                  </h3>
                </div>

                {distSlices.length === 0 ? (
                  <div className="flex-1 px-[20px] py-[24px] flex flex-col items-center justify-center gap-[14px]">
                    <div className="w-[128px] h-[128px] rounded-full border-[38px] border-[#32384B]" />
                    <div className="text-[11.5px] text-[#7D859F] text-center">
                      No live trades recorded for this period yet
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 px-[16px] py-[24px] flex flex-col sm:flex-row items-center justify-center gap-[18px]">
                    <div className="w-[144px] h-[144px] shrink-0">
                      <svg viewBox="0 0 148 148" className="w-full h-full">
                        {distSlices.map((seg) => {
                          const isHovered = hoveredDistSlice === seg.symbol;
                          return (
                            <path
                              key={seg.symbol}
                              d={buildPieSlicePath(
                                seg.cx,
                                seg.cy,
                                isHovered ? seg.outerR + 3 : seg.outerR,
                                seg.innerR,
                                seg.startAngle,
                                seg.endAngle
                              )}
                              fill={seg.color}
                              opacity={hoveredDistSlice && !isHovered ? 0.72 : 1}
                              onMouseEnter={() => setHoveredDistSlice(seg.symbol)}
                              onMouseLeave={() => setHoveredDistSlice(null)}
                              className="cursor-pointer transition-all duration-150"
                            />
                          );
                        })}
                      </svg>
                    </div>

                    <div className="flex flex-col gap-[10px]">
                      {distSlices.map((seg) => (
                        <div
                          key={seg.symbol}
                          onMouseEnter={() => setHoveredDistSlice(seg.symbol)}
                          onMouseLeave={() => setHoveredDistSlice(null)}
                          className={`flex items-center gap-[8px] text-[11.5px] font-bold text-white whitespace-nowrap cursor-pointer transition-opacity ${
                            hoveredDistSlice && hoveredDistSlice !== seg.symbol
                              ? 'opacity-55'
                              : 'opacity-100'
                          }`}
                        >
                          <span
                            className="w-[8px] h-[8px] rounded-full shrink-0"
                            style={{ backgroundColor: seg.color }}
                          />
                          <span>
                            {seg.symbol} {seg.pct}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
