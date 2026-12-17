import React, { useMemo, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { AssetPair, CurrencyCode } from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';
import { useSettings } from '../context/SettingsContext';

interface PairInformationModalProps {
  pair: AssetPair;
  currentPrice: number;
  utcNowMs: number;
  accountCurrency: CurrencyCode;
  onClose: () => void;
}

type HistoryRangeTab = '5m' | '60m' | '1d';

function hashPairString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatSignedPct(val: number): string {
  const fixed = Math.abs(val).toFixed(2);
  if (val > 0.0001) return `+${fixed}%`;
  if (val < -0.0001) return `-${fixed}%`;
  return `0.00%`;
}

export const PairInformationModal: React.FC<PairInformationModalProps> = ({
  pair,
  currentPrice,
  utcNowMs,
  accountCurrency,
  onClose,
}) => {
  const { settings } = useSettings();
  const currencyCfg = getCurrencyConfig(accountCurrency);
  const [activeTab, setActiveTab] = useState<HistoryRangeTab>('1d');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const pairSeed = useMemo(() => hashPairString(pair.id + pair.symbol), [pair.id, pair.symbol]);

  const metrics = useMemo(() => {
    const rng = seededRand(pairSeed ^ 0x9e3779b9);
    const baseDelta = Number.isFinite(pair.change24h) ? pair.change24h : 0;
    const change5m = Number((((rng() - 0.48) * 0.08) + baseDelta * 0.05).toFixed(2));
    const change60m = Number((((rng() - 0.5) * 0.14) + baseDelta * 0.12).toFixed(2));
    const change1d = Number(
      (baseDelta !== 0 ? baseDelta * 0.85 + (rng() - 0.5) * 0.18 : (rng() - 0.52) * 0.45).toFixed(2)
    );
    const sessionChange = Number(
      (baseDelta !== 0 ? baseDelta * 0.72 : change1d * 0.75).toFixed(2)
    );
    const change1m = Number((((rng() - 0.48) * 2.4) + baseDelta * 0.6).toFixed(2));
    const change1y = Number(((rng() - 0.25) * 14.5).toFixed(2));
    const changeYtd = Number((change1y * (0.86 + rng() * 0.16)).toFixed(2));

    return {
      change5m,
      change60m,
      change1d,
      sessionChange,
      change1m,
      change1y,
      changeYtd,
    };
  }, [pairSeed, pair.change24h]);

  // Sentiment math: Bearish (<40% buy), Neutral (40-60% buy), Bullish (>60% buy)
  const buyPct = Math.max(5, Math.min(95, Math.round(pair.sentimentBuy || 50)));
  const sellPct = 100 - buyPct;
  const sentimentLabel =
    buyPct > 60 ? 'Bullish' : buyPct < 40 ? 'Bearish' : 'Neutral';

  // Local timezone schedule computation (matches UTC+offset daily rollover; OTC 24/7, Spot Mon-Fri)
  const scheduleInfo = useMemo(() => {
    const startMin = ((settings.timezoneOffsetMin % 1440) + 1440) % 1440;
    const endMin = (startMin + 1439) % 1440;
    const fmtHm = (mins: number) =>
      `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
    const tradingWindow = `${fmtHm(startMin)} - ${fmtHm(endMin)}`;
    const closeTimeStr = fmtHm(endMin);

    const dayMs = 86_400_000;
    const offsetMs = settings.timezoneOffsetMin * 60_000;
    const dateFmt = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    });
    const weekdayFmt = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      timeZone: 'UTC',
    });

    const rows = Array.from({ length: 7 }, (_, i) => {
      const localDate = new Date(utcNowMs + offsetMs + i * dayMs);
      const dayOfWeek = localDate.getUTCDay(); // 0 = Sun, 6 = Sat
      const isWeekendClosed = !pair.isOtc && (dayOfWeek === 0 || dayOfWeek === 6);
      return {
        dateLabel: dateFmt.format(localDate),
        weekdayLabel: weekdayFmt.format(localDate),
        tradingTime: isWeekendClosed ? 'Closed' : tradingWindow,
        isToday: i === 0,
      };
    });

    const todayOpen = rows[0]?.tradingTime !== 'Closed';
    return {
      rows,
      closeTimeStr,
      todayOpen,
    };
  }, [utcNowMs, settings.timezoneOffsetMin, pair.isOtc]);

  // Interactive historical line/area chart points anchored to currentPrice & selected tab
  const chartPoints = useMemo(() => {
    const tabSalt = activeTab === '5m' ? 11 : activeTab === '60m' ? 37 : 83;
    const targetPct =
      activeTab === '5m'
        ? metrics.change5m
        : activeTab === '60m'
        ? metrics.change60m
        : metrics.change1d;
    const rng = seededRand(pairSeed ^ (tabSalt * 2654435761));
    const count = 46;
    const endVal = currentPrice > 0 ? currentPrice : pair.basePrice;
    const startVal = endVal / (1 + targetPct / 100);
    const volScale =
      activeTab === '5m'
        ? Math.max(pair.priceStep * 4, endVal * 0.00045)
        : activeTab === '60m'
        ? Math.max(pair.priceStep * 9, endVal * 0.0011)
        : Math.max(pair.priceStep * 18, endVal * 0.0024);

    // Build random bridge so start -> end matches exact percentage movement
    const rawOffsets: number[] = [0];
    for (let i = 1; i < count; i++) {
      const wave = (rng() - 0.5) * 2 * volScale;
      rawOffsets.push(rawOffsets[i - 1] + wave);
    }
    const lastOffset = rawOffsets[count - 1];
    const pts: number[] = [];
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const bridgeOffset = rawOffsets[i] - t * lastOffset;
      const base = startVal + (endVal - startVal) * t;
      pts.push(Number((base + bridgeOffset).toFixed(pair.decimals)));
    }
    return pts;
  }, [activeTab, pairSeed, currentPrice, pair.basePrice, pair.priceStep, pair.decimals, metrics]);

  const svgGeom = useMemo(() => {
    const W = 440;
    const H = 196;
    const padTop = 18;
    const padBottom = 16;
    const minP = Math.min(...chartPoints);
    const maxP = Math.max(...chartPoints);
    const span = Math.max(pair.priceStep, maxP - minP);

    const coords = chartPoints.map((val, i) => {
      const x = (i / Math.max(1, chartPoints.length - 1)) * W;
      const normY = (val - minP) / span;
      const y = H - padBottom - normY * (H - padTop - padBottom);
      return { x, y, val };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath = `${linePath} L ${W} ${H} L 0 ${H} Z`;
    return { W, H, coords, linePath, areaPath };
  }, [chartPoints, pair.priceStep]);

  const hoveredPoint =
    hoverIdx !== null && svgGeom.coords[hoverIdx] ? svgGeom.coords[hoverIdx] : null;

  return (
    <div className="relative w-full bg-[#24293B] border border-[#32384F] rounded-[8px] shadow-[0_24px_64px_rgba(0,0,0,0.8)] text-white select-none">
      {/* Protruding Top-Left White Circular Close Button matching screenshot */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close pair information"
        className="absolute -top-[13px] -left-[13px] w-[28px] h-[28px] rounded-full bg-white hover:bg-[#EDF1F7] text-[#1D2232] shadow-[0_6px_18px_rgba(0,0,0,0.5)] flex items-center justify-center cursor-pointer transition-transform hover:scale-105 z-30"
      >
        <X className="w-[14px] h-[14px] stroke-[2.7]" />
      </button>

      <div className="max-h-[calc(100dvh-44px)] overflow-y-auto dark-scroll p-5 sm:p-6">

      {/* Header Row: Pair Flag + Symbol + Payout% | Market Open/Close Status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={pair.icon}
            alt={pair.symbol}
            className="w-[24px] h-[24px] object-contain shrink-0"
          />
          <h2 className="text-[15.5px] font-bold text-white leading-none truncate">
            {pair.symbol}
          </h2>
          <span className="text-[14px] font-bold text-[#F58D2D] tabular-nums leading-none">
            {pair.payout}%
          </span>
        </div>

        <div className="text-[12.5px] tabular-nums flex items-center gap-1.5">
          <span className={`font-semibold ${scheduleInfo.todayOpen ? 'text-white' : 'text-[#EC5543]'}`}>
            {scheduleInfo.todayOpen ? 'Open Now' : 'Closed'}
          </span>
          <span className="text-[#7D859F]">
            / {scheduleInfo.todayOpen ? `Closes today at ${scheduleInfo.closeTimeStr}` : 'Opens Monday'}
          </span>
        </div>
      </div>

      {/* Dashed Divider */}
      <div className="border-b border-dashed border-[#3B425B] my-4" />

      {/* Price Now / Session Change / Trade Now CTA Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6 sm:gap-8">
          <div>
            <div className="text-[11px] font-medium text-[#7D859F]">Price Now</div>
            <div className="text-[15px] font-bold font-mono-num text-white tabular-nums mt-0.5">
              {currentPrice.toFixed(pair.decimals)}
            </div>
          </div>

          <div className="w-[1px] h-[34px] bg-[#363E56]" />

          <div>
            <div className="text-[11px] font-medium text-[#7D859F]">Session Change</div>
            <div
              className={`text-[15px] font-bold font-mono-num tabular-nums mt-0.5 ${
                metrics.sessionChange < 0 ? 'text-[#E85042]' : 'text-[#0FAF59]'
              }`}
            >
              {formatSignedPct(metrics.sessionChange)}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="h-[40px] px-5 rounded-[5px] bg-[#026FD3] hover:bg-[#0D7FE8] active:scale-[0.99] text-white text-[13px] font-bold inline-flex items-center gap-3 cursor-pointer transition-all shrink-0 shadow-[0_4px_14px_rgba(2,111,211,0.3)]"
        >
          <span>Trade Now</span>
          <span className="w-[16px] h-[16px] rounded-full bg-white/85 flex items-center justify-center shrink-0">
            <ArrowRight className="w-[10px] h-[10px] text-[#026FD3] stroke-[3]" />
          </span>
        </button>
      </div>

      {/* Traders' Sentiment Card */}
      <div className="mt-4 rounded-[6px] bg-[#1D2232] border border-[#2C3349] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-6">
        <div className="shrink-0">
          <div className="text-[15px] font-semibold text-white leading-tight">{sentimentLabel}</div>
          <div className="text-[11.5px] text-[#7D859F] mt-0.5">Traders’ Sentiment</div>
        </div>

        <div className="flex-1 flex items-center gap-3 min-w-0">
          <span className="text-[14.5px] font-bold text-white tabular-nums shrink-0">
            {sellPct}%
          </span>
          <div className="flex-1 flex items-center gap-1.5 min-w-0">
            <div
              className="h-[3.5px] rounded-full bg-[#E84D3D] transition-all"
              style={{ width: `${sellPct}%` }}
            />
            <div
              className="h-[3.5px] rounded-full bg-[#0FAF59] transition-all"
              style={{ width: `${buyPct}%` }}
            />
          </div>
          <span className="text-[14.5px] font-bold text-white tabular-nums shrink-0">
            {buyPct}%
          </span>
        </div>
      </div>

      {/* 4-Column Spec Metrics Row */}
      <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <div className="text-[11.5px] text-[#7D859F]">Minimum investment</div>
          <div className="text-[14.5px] font-bold text-white tabular-nums mt-1">
            {currencyCfg.symbol}1
          </div>
        </div>
        <div>
          <div className="text-[11.5px] text-[#7D859F]">Profit - 1 min</div>
          <div className="text-[14.5px] font-bold text-[#0FAF59] tabular-nums mt-1">
            {pair.payout}%
          </div>
        </div>
        <div>
          <div className="text-[11.5px] text-[#7D859F]">Profit - 5+ min</div>
          <div className="text-[14.5px] font-bold text-[#0FAF59] tabular-nums mt-1">
            {pair.payout5m}%
          </div>
        </div>
        <div>
          <div className="text-[11.5px] text-[#7D859F]">Expiry time</div>
          <div className="text-[14.5px] font-bold text-white mt-1">1 min - 4 hour</div>
        </div>
      </div>

      {/* Bottom 2-Column Split: Historical Line Chart (left) + Trading Schedule (right) */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-6 items-start">
        {/* Left: Change Tabs + Area Chart + Long-Term Changes */}
        <div className="min-w-0">
          {/* 3 Clickable Range Tabs */}
          <div className="grid grid-cols-3">
            {(
              [
                { id: '5m' as const, label: '5 min change', value: metrics.change5m },
                { id: '60m' as const, label: '60 min change', value: metrics.change60m },
                { id: '1d' as const, label: '1 day change', value: metrics.change1d },
              ] as const
            ).map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2.5 text-left rounded-t-[6px] transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#2E3449]' : 'bg-transparent hover:bg-[#292F43]/70'
                  }`}
                >
                  <div className="text-[11.5px] font-bold text-white leading-tight">
                    {tab.label}
                  </div>
                  <div
                    className={`text-[14px] font-bold tabular-nums mt-0.5 ${
                      tab.value < 0 ? 'text-[#E85042]' : 'text-[#0FAF59]'
                    }`}
                  >
                    {formatSignedPct(tab.value)}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Line + Area Chart Container */}
          <div
            className="relative h-[196px] w-full bg-[#2E3449]/60 rounded-b-[6px] overflow-hidden"
            onMouseLeave={() => setHoverIdx(null)}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              if (rect.width <= 0) return;
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              const idx = Math.round(ratio * (svgGeom.coords.length - 1));
              setHoverIdx(idx);
            }}
          >
            <svg
              viewBox={`0 0 ${svgGeom.W} ${svgGeom.H}`}
              preserveAspectRatio="none"
              className="w-full h-full block"
            >
              <defs>
                <linearGradient id="pairInfoChartAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#267FE8" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#267FE8" stopOpacity="0.03" />
                </linearGradient>
              </defs>

              {/* Subtle Vertical & Horizontal Grid Lines */}
              {[1, 2, 3, 4, 5, 6].map((i) => {
                const x = (i / 7) * svgGeom.W;
                return (
                  <line
                    key={`vg-${i}`}
                    x1={x}
                    y1={0}
                    x2={x}
                    y2={svgGeom.H}
                    stroke="rgba(255,255,255,0.055)"
                    strokeWidth="1"
                  />
                );
              })}
              {[1, 2, 3, 4].map((i) => {
                const y = (i / 5) * svgGeom.H;
                return (
                  <line
                    key={`hg-${i}`}
                    x1={0}
                    y1={y}
                    x2={svgGeom.W}
                    y2={y}
                    stroke="rgba(255,255,255,0.055)"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Area Fill */}
              <path d={svgGeom.areaPath} fill="url(#pairInfoChartAreaGrad)" />

              {/* Blue Line */}
              <path
                d={svgGeom.linePath}
                fill="none"
                stroke="#2982EC"
                strokeWidth="1.8"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Hover Crosshair */}
              {hoveredPoint && (
                <>
                  <line
                    x1={hoveredPoint.x}
                    y1={0}
                    x2={hoveredPoint.x}
                    y2={svgGeom.H}
                    stroke="rgba(255,255,255,0.22)"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <circle
                    cx={hoveredPoint.x}
                    cy={hoveredPoint.y}
                    r="3.5"
                    fill="#2982EC"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                </>
              )}
            </svg>

            {hoveredPoint && (
              <div className="absolute top-2 right-2 px-2 py-1 rounded-[4px] bg-[#1A1F2E]/90 border border-[#384058] text-[11px] font-mono-num font-bold text-white tabular-nums pointer-events-none">
                {hoveredPoint.val.toFixed(pair.decimals)}
              </div>
            )}
          </div>

          {/* Bottom 3 Long-Term Change Metrics */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 text-[11.5px] tabular-nums">
            <div className="flex items-center gap-1.5">
              <span className="text-[#8E96B0]">1 month change</span>
              <span
                className={`font-bold ${
                  metrics.change1m < 0 ? 'text-[#E85042]' : 'text-[#0FAF59]'
                }`}
              >
                {formatSignedPct(metrics.change1m)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[#8E96B0]">1 year change</span>
              <span
                className={`font-bold ${
                  metrics.change1y < 0 ? 'text-[#E85042]' : 'text-[#0FAF59]'
                }`}
              >
                {formatSignedPct(metrics.change1y)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[#8E96B0]">YTD change</span>
              <span
                className={`font-bold ${
                  metrics.changeYtd < 0 ? 'text-[#E85042]' : 'text-[#0FAF59]'
                }`}
              >
                {formatSignedPct(metrics.changeYtd)}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Trading Schedule Table */}
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold text-white mb-3">Trading Schedule</h3>

          <div className="grid grid-cols-[1.15fr_1fr_0.95fr] px-3 pb-2 text-[11.5px] font-medium text-[#7D859F]">
            <span>Date</span>
            <span>Weekday</span>
            <span>Trading Time</span>
          </div>

          <div className="flex flex-col">
            {scheduleInfo.rows.map((row, idx) => (
              <div
                key={`${row.dateLabel}-${idx}`}
                className={`grid grid-cols-[1.15fr_1fr_0.95fr] items-center px-3 h-[37px] text-[12px] font-semibold tabular-nums ${
                  row.isToday
                    ? 'bg-[#2E3449] rounded-[4px] text-white'
                    : 'text-[#EBEEF5] border-b border-[#323950]/80 last:border-b-0'
                }`}
              >
                <span className="truncate pr-2">{row.dateLabel}</span>
                <span className="truncate pr-2">{row.weekdayLabel}</span>
                <span
                  className={
                    row.tradingTime === 'Closed' ? 'text-[#E85042]' : 'text-white whitespace-nowrap'
                  }
                >
                  {row.tradingTime}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};
