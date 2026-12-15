import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Bell, ChevronUp, Info, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  AccountMode,
  AssetPair,
  Candle,
  ChartDrawing,
  ChartStyle,
  DrawingTool,
  IndicatorSettings,
  TimeframeKey,
  TradeOrder,
} from '../types/trading';

interface CandlestickChartProps {
  accountMode: AccountMode;
  pair: AssetPair;
  candles: Candle[];
  liveCandle: Candle;
  displayPrice: number;
  utcNowMs: number;
  expiryTimestampMs: number;
  timeframe: TimeframeKey;
  chartStyle: ChartStyle;
  drawingTool: DrawingTool;
  drawings: ChartDrawing[];
  indicators: IndicatorSettings;
  activeTrades: TradeOrder[];
  mobileTradesCount: number;
  onChangeTimeframe: (tf: TimeframeKey) => void;
  onChangeChartStyle: (style: ChartStyle) => void;
  onSelectDrawingTool: (tool: DrawingTool) => void;
  onAddDrawing: (d: ChartDrawing) => void;
  onClearDrawings: () => void;
  onToggleIndicator: (key: keyof IndicatorSettings) => void;
  onOpenPairInfo: () => void;
  onAddAlert: (price: number) => void;
  onOpenMobileOrders: () => void;
  onOpenTrader2026: () => void;
}

const TIMEFRAME_MS: Record<TimeframeKey, number> = {
  '5s': 5_000,
  '15s': 15_000,
  '1m': 60_000,
  '5m': 300_000,
  '15m': 900_000,
};

function formatUtcHms(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatUtcHm(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatAxisTimeLabel(ms: number, nowMs: number): { text: string; isDayBoundary: boolean } {
  const d = new Date(ms);
  const hh = d.getUTCHours();
  const mm = d.getUTCMinutes();
  if (hh === 0 && mm === 0) {
    return {
      text: `${d.getUTCDate()} ${MONTH_SHORT[d.getUTCMonth()]}`,
      isDayBoundary: true,
    };
  }
  const nowD = new Date(nowMs);
  const sameDay =
    d.getUTCFullYear() === nowD.getUTCFullYear() &&
    d.getUTCMonth() === nowD.getUTCMonth() &&
    d.getUTCDate() === nowD.getUTCDate();
  if (!sameDay && hh % 4 === 0 && mm === 0) {
    return {
      text: `${d.getUTCDate()} ${MONTH_SHORT[d.getUTCMonth()]} ${String(hh).padStart(2, '0')}:00`,
      isDayBoundary: false,
    };
  }
  return {
    text: formatUtcHm(ms),
    isDayBoundary: false,
  };
}

function lowerBoundTime(candles: Candle[], targetTime: number): number {
  let lo = 0;
  let hi = candles.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (candles[mid].time < targetTime) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

function formatMmSs(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export const CandlestickChart: React.FC<CandlestickChartProps> = ({
  accountMode,
  pair,
  candles,
  liveCandle,
  displayPrice,
  utcNowMs,
  expiryTimestampMs,
  timeframe,
  chartStyle,
  drawingTool,
  drawings,
  indicators,
  activeTrades,
  mobileTradesCount,
  onChangeTimeframe,
  onChangeChartStyle,
  onSelectDrawingTool,
  onAddDrawing,
  onClearDrawings,
  onToggleIndicator,
  onOpenPairInfo,
  onAddAlert,
  onOpenMobileOrders,
  onOpenTrader2026,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Floating tool popovers
  const [openMenu, setOpenMenu] = useState<'draw' | 'tf' | 'style' | 'ind' | 'mobile' | null>(null);
  const [mobileStackCollapsed, setMobileStackCollapsed] = useState(false);
  const [isPannedAway, setIsPannedAway] = useState(false);

  // Smooth camera state (all refs for 60fps zero-lag canvas animation)
  const intervalMs = TIMEFRAME_MS[timeframe];
  const cameraRef = useRef({
    // Right edge timestamp of viewport (gives ~45% future breathing space on the right like screenshot)
    rightTimeMs: liveCandle.time + intervalMs * 24,
    targetRightTimeMs: liveCandle.time + intervalMs * 24,
    // Center price & visible price span
    centerPrice: pair.id === 'usd-bdt' ? 131.430 : pair.basePrice,
    targetCenterPrice: pair.id === 'usd-bdt' ? 131.430 : pair.basePrice,
    priceRange: pair.id === 'usd-bdt' ? 0.275 : pair.priceStep * 13.5,
    targetPriceRange: pair.id === 'usd-bdt' ? 0.275 : pair.priceStep * 13.5,
    // Candle horizontal pitch in CSS pixels
    pitch: 21,
    targetPitch: 21,
    // Smooth momentum velocities for 4-direction panning
    vxMs: 0,
    vyPrice: 0,
    autoFollow: true,
    lastLiveTimeMs: liveCandle.time,
  });

  // Pointer & gesture refs
  const pointerRef = useRef({
    dragging: false,
    scalingY: false,
    lastX: 0,
    lastY: 0,
    hoverX: -1,
    hoverY: -1,
    inside: false,
    pinchDist: 0,
    pendingTrendStart: null as { t: number; p: number } | null,
  });

  const cameraInitializedForRef = useRef<string>('');

  // Reset camera cleanly whenever asset pair or timeframe changes (and re-snap once lazy candles populate)
  useEffect(() => {
    const key = `${pair.id}:${timeframe}`;
    const hasHistory = candles.length > 0;
    if (cameraInitializedForRef.current === key && hasHistory) return;

    const step = TIMEFRAME_MS[timeframe];
    const all = [...candles, liveCandle];
    const recent = all.slice(-40);
    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of recent) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    }
    const span = Math.max(pair.priceStep * 12, (maxP - minP) * 1.65);
    const center = pair.id === 'usd-bdt' && timeframe === '1m' ? 131.430 : (minP + maxP) / 2;
    const range = pair.id === 'usd-bdt' && timeframe === '1m' ? 0.275 : span;

    cameraRef.current = {
      rightTimeMs: liveCandle.time + step * 24,
      targetRightTimeMs: liveCandle.time + step * 24,
      centerPrice: center,
      targetCenterPrice: center,
      priceRange: range,
      targetPriceRange: range,
      pitch: 21,
      targetPitch: 21,
      vxMs: 0,
      vyPrice: 0,
      autoFollow: true,
      lastLiveTimeMs: liveCandle.time,
    };
    setIsPannedAway(false);
    if (hasHistory) {
      cameraInitializedForRef.current = key;
    }
  }, [pair.id, timeframe, candles.length]);

  // Whenever a new 1m candle opens, smoothly glide camera right if autoFollow is active
  useEffect(() => {
    const cam = cameraRef.current;
    if (liveCandle.time !== cam.lastLiveTimeMs) {
      const diff = liveCandle.time - cam.lastLiveTimeMs;
      cam.lastLiveTimeMs = liveCandle.time;
      if (cam.autoFollow && diff > 0 && diff < intervalMs * 5) {
        cam.targetRightTimeMs += diff;
      }
    }
  }, [liveCandle.time, intervalMs]);

  // Keep fresh props accessible inside rAF loop
  const latestRef = useRef({
    accountMode,
    pair,
    candles,
    liveCandle,
    displayPrice,
    utcNowMs,
    expiryTimestampMs,
    intervalMs,
    chartStyle,
    drawingTool,
    drawings,
    indicators,
    activeTrades,
  });
  latestRef.current = {
    accountMode,
    pair,
    candles,
    liveCandle,
    displayPrice,
    utcNowMs,
    expiryTimestampMs,
    intervalMs,
    chartStyle,
    drawingTool,
    drawings,
    indicators,
    activeTrades,
  };

  // Helper: map screen coords <-> time/price
  const screenToData = useCallback((sx: number, sy: number, width: number, height: number) => {
    const cam = cameraRef.current;
    const { intervalMs: ivMs } = latestRef.current;
    const msPerPx = ivMs / cam.pitch;
    const timeMs = cam.rightTimeMs - (width - sx) * msPerPx;
    const topPrice = cam.centerPrice + cam.priceRange / 2;
    const price = topPrice - (sy / height) * cam.priceRange;
    return { timeMs, price };
  }, []);

  const resetCameraToLive = useCallback(() => {
    const { candles: hist, liveCandle: live, pair: p, intervalMs: iv } = latestRef.current;
    const cam = cameraRef.current;
    const recent = [...hist, live].slice(-36);
    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of recent) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    }
    const span = Math.max(p.priceStep * 10, (maxP - minP) * 1.55);
    cam.targetRightTimeMs = live.time + iv * 24;
    cam.targetCenterPrice = (minP + maxP) / 2;
    cam.targetPriceRange = span;
    cam.targetPitch = 21;
    cam.vxMs = 0;
    cam.vyPrice = 0;
    cam.autoFollow = true;
    setIsPannedAway(false);
  }, []);

  // Zoom controls (- / +)
  const zoomBy = useCallback((factor: number, anchorXRatio = 0.52) => {
    const cam = cameraRef.current;
    const canvas = canvasRef.current;
    const width = canvas ? canvas.clientWidth : 1000;
    const anchorX = width * anchorXRatio;
    const oldPitch = cam.targetPitch;
    const nextPitch = Math.max(5.5, Math.min(48, oldPitch * factor));
    const { intervalMs: iv } = latestRef.current;

    // Keep anchorX pinned to the same timestamp during smooth zoom
    const anchorTime = cam.targetRightTimeMs - (width - anchorX) * (iv / oldPitch);
    cam.targetPitch = nextPitch;
    cam.targetRightTimeMs = anchorTime + (width - anchorX) * (iv / nextPitch);
  }, []);

  // Main 60fps Canvas Render & Physics Loop
  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dpr = window.devicePixelRatio || 1;
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width === 0 || height === 0) {
        rafId = requestAnimationFrame(render);
        return;
      }

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const {
        accountMode: accMode,
        pair: p,
        candles: hist,
        liveCandle: live,
        displayPrice: curPrice,
        utcNowMs: nowMs,
        expiryTimestampMs: expiryMs,
        intervalMs: ivMs,
        chartStyle: style,
        drawings: userDrawings,
        indicators: ind,
        activeTrades: trades,
      } = latestRef.current;

      const cam = cameraRef.current;
      const ptr = pointerRef.current;

      // Apply smooth momentum inertia when not actively dragging
      if (!ptr.dragging && !ptr.scalingY) {
        if (Math.abs(cam.vxMs) > 0.5 || Math.abs(cam.vyPrice) > 1e-9) {
          cam.targetRightTimeMs += cam.vxMs;
          cam.targetCenterPrice += cam.vyPrice;
          cam.vxMs *= 0.9;
          cam.vyPrice *= 0.9;
        } else {
          cam.vxMs = 0;
          cam.vyPrice = 0;
        }
      }

      // Smooth 60fps lerp for panning & zooming
      const lerpFactor = 0.22;
      cam.pitch += (cam.targetPitch - cam.pitch) * lerpFactor;
      cam.rightTimeMs += (cam.targetRightTimeMs - cam.rightTimeMs) * lerpFactor;
      cam.centerPrice += (cam.targetCenterPrice - cam.centerPrice) * lerpFactor;
      cam.priceRange += (cam.targetPriceRange - cam.priceRange) * lerpFactor;

      const pxPerMs = cam.pitch / ivMs;
      const timeToX = (t: number) => width - (cam.rightTimeMs - t) * pxPerMs;
      const topPrice = cam.centerPrice + cam.priceRange / 2;
      const bottomPrice = cam.centerPrice - cam.priceRange / 2;
      const priceToY = (pr: number) => ((topPrice - pr) / cam.priceRange) * height;

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Background
      ctx.fillStyle = '#1C202E';
      ctx.fillRect(0, 0, width, height);

      // Compute clean price grid step dynamically based on current zoom
      const targetGridRows = Math.max(6, Math.min(16, Math.round(height / 66)));
      const rawStep = cam.priceRange / targetGridRows;
      const pow10 = Math.pow(10, Math.floor(Math.log10(rawStep)));
      const niceSteps = [1, 2, 2.5, 5, 10];
      let priceGridStep = pow10;
      for (const ns of niceSteps) {
        if (ns * pow10 >= rawStep) {
          priceGridStep = ns * pow10;
          break;
        }
      }
      // Keep default Quotex 0.020 spacing when close to USD/BDT initial zoom
      if (p.id === 'usd-bdt' && Math.abs(cam.priceRange - 0.275) < 0.06) {
        priceGridStep = 0.02;
      }

      // Compute clean time grid step dynamically based on horizontal pitch
      const minTimeGapPx = 88;
      const minStepCandles = Math.ceil(minTimeGapPx / cam.pitch);
      const niceCandleMultiples = [1, 2, 4, 5, 10, 15, 30, 60];
      let timeGridMultiple = 4;
      for (const m of niceCandleMultiples) {
        if (m >= minStepCandles) {
          timeGridMultiple = m;
          break;
        }
      }
      const timeGridMs = ivMs * timeGridMultiple;

      const leftTimeMs = cam.rightTimeMs - width / pxPerMs;
      const firstGridTime = Math.floor(leftTimeMs / timeGridMs) * timeGridMs;
      const firstGridPrice = Math.floor(bottomPrice / priceGridStep) * priceGridStep;

      // 2. Grid lines (full width & full height, behind candles)
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.beginPath();
      for (let t = firstGridTime; t <= cam.rightTimeMs + timeGridMs; t += timeGridMs) {
        const gx = Math.round(timeToX(t)) + 0.5;
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }
      for (let pr = firstGridPrice; pr <= topPrice + priceGridStep; pr += priceGridStep) {
        const gy = Math.round(priceToY(pr)) + 0.5;
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
      }
      ctx.stroke();

      // 2b. Subtle centered "DEMO" chart watermark when trading in Demo mode
      if (accMode === 'demo') {
        ctx.save();
        const wmSize = Math.max(48, Math.min(132, Math.round(width * 0.125)));
        ctx.font = `800 ${wmSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1.5;
        ctx.fillText('DEMO', width * 0.45, height * 0.56);
        ctx.strokeText('DEMO', width * 0.45, height * 0.56);
        ctx.restore();
      }

      // Build unified candle list (historical + live) & slice visible range via O(log N) binary search
      const allCandles = [...hist, live];
      const candleWidth = Math.max(2, Math.min(34, cam.pitch * 0.64));
      const visStartIdx = Math.max(0, lowerBoundTime(allCandles, leftTimeMs - ivMs * 3) - 1);
      const visEndIdx = Math.min(
        allCandles.length - 1,
        lowerBoundTime(allCandles, cam.rightTimeMs + ivMs * 3) + 1
      );

      // 3. Optional Technical Indicators (behind candles, computed only for visible window)
      if (ind.sma || ind.ema || ind.bollinger) {
        const drawLineSeries = (pts: Array<{ x: number; y: number }>, color: string, lineW = 1.5) => {
          if (pts.length < 2) return;
          ctx.beginPath();
          ctx.strokeStyle = color;
          ctx.lineWidth = lineW;
          pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();
        };

        if (ind.sma) {
          const period = 14;
          const pts: Array<{ x: number; y: number }> = [];
          const startI = Math.max(period - 1, visStartIdx);
          for (let i = startI; i <= visEndIdx; i++) {
            let sum = 0;
            for (let k = 0; k < period; k++) sum += allCandles[i - k].close;
            pts.push({ x: timeToX(allCandles[i].time), y: priceToY(sum / period) });
          }
          drawLineSeries(pts, '#0095FF', 1.6);
        }

        if (ind.ema) {
          const period = 9;
          const k = 2 / (period + 1);
          const pts: Array<{ x: number; y: number }> = [];
          const warmupStart = Math.max(0, visStartIdx - 45);
          let emaVal = allCandles[warmupStart]?.close ?? 0;
          for (let i = warmupStart; i <= visEndIdx; i++) {
            emaVal =
              i === warmupStart
                ? allCandles[i].close
                : allCandles[i].close * k + emaVal * (1 - k);
            if (i >= visStartIdx) {
              pts.push({ x: timeToX(allCandles[i].time), y: priceToY(emaVal) });
            }
          }
          drawLineSeries(pts, '#F5A623', 1.5);
        }

        if (ind.bollinger) {
          const period = 20;
          const upper: Array<{ x: number; y: number }> = [];
          const lower: Array<{ x: number; y: number }> = [];
          const startI = Math.max(period - 1, visStartIdx);
          for (let i = startI; i <= visEndIdx; i++) {
            let sum = 0;
            for (let j = 0; j < period; j++) sum += allCandles[i - j].close;
            const mean = sum / period;
            let sq = 0;
            for (let j = 0; j < period; j++) sq += Math.pow(allCandles[i - j].close - mean, 2);
            const sd = Math.sqrt(sq / period);
            const x = timeToX(allCandles[i].time);
            upper.push({ x, y: priceToY(mean + 2 * sd) });
            lower.push({ x, y: priceToY(mean - 2 * sd) });
          }
          drawLineSeries(upper, 'rgba(168, 85, 247, 0.75)', 1.2);
          drawLineSeries(lower, 'rgba(168, 85, 247, 0.75)', 1.2);
        }
      }

      // 4. Draw Visible Candlesticks across the FULL canvas width & height
      // (Intentionally NOT clipped at price/time labels so candles pass BEHIND round numbers!)
      let visibleMinLow = Infinity;
      let visibleMinLowX = 0;
      let visibleMinLowY = 0;

      if (style === 'area') {
        const pts: Array<{ x: number; y: number }> = [];
        for (let i = visStartIdx; i <= visEndIdx; i++) {
          const c = allCandles[i];
          const cx = timeToX(c.time);
          if (cx < -50 || cx > width + 50) continue;
          pts.push({ x: cx, y: priceToY(c.close) });
        }
        if (pts.length > 1) {
          const grad = ctx.createLinearGradient(0, 0, 0, height);
          grad.addColorStop(0, 'rgba(0, 149, 255, 0.35)');
          grad.addColorStop(1, 'rgba(0, 149, 255, 0.02)');
          ctx.beginPath();
          ctx.moveTo(pts[0].x, height);
          pts.forEach((pt) => ctx.lineTo(pt.x, pt.y));
          ctx.lineTo(pts[pts.length - 1].x, height);
          ctx.closePath();
          ctx.fillStyle = grad;
          ctx.fill();

          ctx.beginPath();
          pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.strokeStyle = '#0095FF';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      } else {
        for (let i = visStartIdx; i <= visEndIdx; i++) {
          const c = allCandles[i];
          const cx = timeToX(c.time);
          if (cx < -candleWidth - 10 || cx > width + candleWidth + 10) continue;

          const isBull = c.close >= c.open;
          const color = isBull ? '#0FAF59' : '#D9463B';
          const yHigh = priceToY(c.high);
          const yLow = priceToY(c.low);
          const yOpen = priceToY(c.open);
          const yClose = priceToY(c.close);

          if (cx < width - 70 && c.low < visibleMinLow) {
            visibleMinLow = c.low;
            visibleMinLowX = cx;
            visibleMinLowY = yLow;
          }

          if (style === 'bars') {
            ctx.strokeStyle = color;
            ctx.lineWidth = Math.max(1.4, candleWidth * 0.16);
            ctx.beginPath();
            ctx.moveTo(cx, yHigh);
            ctx.lineTo(cx, yLow);
            ctx.moveTo(cx - candleWidth * 0.45, yOpen);
            ctx.lineTo(cx, yOpen);
            ctx.moveTo(cx, yClose);
            ctx.lineTo(cx + candleWidth * 0.45, yClose);
            ctx.stroke();
          } else {
            // Wick
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(Math.round(cx) + 0.5, yHigh);
            ctx.lineTo(Math.round(cx) + 0.5, yLow);
            ctx.stroke();

            // Body
            const topY = Math.min(yOpen, yClose);
            const bodyH = Math.max(2, Math.abs(yClose - yOpen));
            const leftX = cx - candleWidth / 2;

            if (style === 'hollow' && isBull) {
              ctx.fillStyle = '#1C202E';
              ctx.fillRect(leftX, topY, candleWidth, bodyH);
              ctx.strokeStyle = color;
              ctx.lineWidth = 1.5;
              ctx.strokeRect(leftX, topY, candleWidth, bodyH);
            } else {
              ctx.fillStyle = color;
              ctx.fillRect(leftX, topY, candleWidth, bodyH);
            }
          }
        }
      }

      // 5. User Drawings (Trendlines & Horizontals)
      for (const d of userDrawings) {
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        if (d.type === 'horizontal') {
          const hy = priceToY(d.p1);
          ctx.moveTo(0, hy);
          ctx.lineTo(width, hy);
        } else if (d.type === 'trendline' && d.t2 !== undefined && d.p2 !== undefined) {
          ctx.moveTo(timeToX(d.t1), priceToY(d.p1));
          ctx.lineTo(timeToX(d.t2), priceToY(d.p2));
        }
        ctx.stroke();
      }
      if (ptr.pendingTrendStart && ptr.inside) {
        const s = ptr.pendingTrendStart;
        ctx.strokeStyle = 'rgba(0, 149, 255, 0.75)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(timeToX(s.t), priceToY(s.p));
        ctx.lineTo(ptr.hoverX, ptr.hoverY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 6. Active Trades Entry Lines on Chart
      for (const tr of trades) {
        if (tr.pairId !== p.id || tr.status !== 'open') continue;
        const ty = priceToY(tr.entryPrice);
        const tx = timeToX(tr.openTime);
        const isBuy = tr.direction === 'buy';
        const trColor = isBuy ? '#0FAF59' : '#EC5543';

        ctx.save();
        ctx.strokeStyle = trColor;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(Math.max(0, tx), ty);
        ctx.lineTo(width, ty);
        ctx.stroke();

        // Entry dot
        if (tx >= 0 && tx <= width) {
          ctx.fillStyle = trColor;
          ctx.beginPath();
          ctx.arc(tx, ty, 4, 0, Math.PI * 2);
          ctx.fill();
        }

        // Badge showing trade amount & direction
        const label = `${isBuy ? '▲' : '▼'} $${tr.amount}`;
        ctx.font = '700 10.5px "JetBrains Mono", monospace';
        const tw = ctx.measureText(label).width + 14;
        const bx = Math.max(8, Math.min(width - 140, tx - tw - 8));
        drawRoundedRect(ctx, bx, ty - 10, tw, 20, 4);
        ctx.fillStyle = trColor;
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + tw / 2, ty + 0.5);
        ctx.restore();
      }

      // 7. Vertical "Beginning of trade" (at live candle open/center) & "End of trade" (at expiry)
      const liveX = timeToX(live.time);
      const expiryX = timeToX(expiryMs);

      // Beginning of trade dashed vertical line
      ctx.save();
      ctx.strokeStyle = 'rgba(220, 226, 240, 0.52)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(Math.round(liveX) + 0.5, 0);
      ctx.lineTo(Math.round(liveX) + 0.5, height);
      ctx.stroke();
      ctx.setLineDash([]);

      // "Beginning of trade" label + right arrow marker (moves automatically with liveX!)
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#6D7691';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('Beginning of trade', liveX - 10, 22);
      // Small triangle pointer
      ctx.beginPath();
      ctx.moveTo(liveX - 6, 18);
      ctx.lineTo(liveX - 1, 22);
      ctx.lineTo(liveX - 6, 26);
      ctx.closePath();
      ctx.fillStyle = '#7E87A3';
      ctx.fill();
      ctx.restore();

      // End of trade solid vertical line + countdown timer (moves with expiryX!)
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(expiryX) + 0.5, 0);
      ctx.lineTo(Math.round(expiryX) + 0.5, height);
      ctx.stroke();

      // Small left triangle pointer
      ctx.beginPath();
      ctx.moveTo(expiryX + 6, 18);
      ctx.lineTo(expiryX + 1, 22);
      ctx.lineTo(expiryX + 6, 26);
      ctx.closePath();
      ctx.fillStyle = '#7E87A3';
      ctx.fill();

      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#7A839E';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('End of trade', expiryX + 11, 22);

      const remainingTradeSec = Math.max(0, Math.ceil((expiryMs - nowMs) / 1000));
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#9BA4BF';
      ctx.fillText(formatMmSs(remainingTradeSec), expiryX + 11, 38);
      ctx.restore();

      // 8. Horizontal Current Price Dashed Line
      const currentY = priceToY(curPrice);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, Math.round(currentY) + 0.5);
      ctx.lineTo(width, Math.round(currentY) + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 9. Hover Crosshair lines (drawn behind axis round numbers too!)
      if (ptr.inside && ptr.hoverX >= 0 && ptr.hoverY >= 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, Math.round(ptr.hoverY) + 0.5);
        ctx.lineTo(width, Math.round(ptr.hoverY) + 0.5);
        ctx.moveTo(Math.round(ptr.hoverX) + 0.5, 0);
        ctx.lineTo(Math.round(ptr.hoverX) + 0.5, height);
        ctx.stroke();
        ctx.restore();
      }

      // =========================================================================
      // 10. ROUND NUMBERS OVERLAY ON TOP OF CANDLES (Right Price & Bottom Time)
      // Candles cleanly pass BEHIND these round numbers!
      // =========================================================================
      // Subtle feathered backdrop so candles remain visible behind numbers while numbers stay ultra-crisp
      const rightGrad = ctx.createLinearGradient(width - 78, 0, width, 0);
      rightGrad.addColorStop(0, 'rgba(28, 32, 46, 0)');
      rightGrad.addColorStop(0.35, 'rgba(28, 32, 46, 0.42)');
      rightGrad.addColorStop(1, 'rgba(28, 32, 46, 0.62)');
      ctx.fillStyle = rightGrad;
      ctx.fillRect(width - 78, 0, 78, height);

      const bottomGrad = ctx.createLinearGradient(0, height - 30, 0, height);
      bottomGrad.addColorStop(0, 'rgba(28, 32, 46, 0)');
      bottomGrad.addColorStop(0.4, 'rgba(28, 32, 46, 0.48)');
      bottomGrad.addColorStop(1, 'rgba(28, 32, 46, 0.70)');
      ctx.fillStyle = bottomGrad;
      ctx.fillRect(0, height - 30, width, 30);

      // Right price round numbers
      ctx.save();
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(14, 17, 26, 0.9)';
      ctx.shadowBlur = 4;
      ctx.fillStyle = '#AEB6CC';
      for (let pr = firstGridPrice; pr <= topPrice + priceGridStep; pr += priceGridStep) {
        const gy = priceToY(pr);
        if (gy < 14 || gy > height - 32) continue;
        ctx.fillText(pr.toFixed(p.decimals), width - 10, gy);
      }
      ctx.restore();

      // Bottom time round numbers (supports multi-day midnight markers when panning back 2-3 days)
      ctx.save();
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(14, 17, 26, 0.9)';
      ctx.shadowBlur = 4;
      for (let t = firstGridTime; t <= cam.rightTimeMs + timeGridMs; t += timeGridMs) {
        const gx = timeToX(t);
        if (gx < 26 || gx > width - 66) continue;
        const lbl = formatAxisTimeLabel(t, nowMs);
        ctx.fillStyle = lbl.isDayBoundary ? '#E2E8F5' : '#AEB6CC';
        ctx.fillText(lbl.text, gx, height - 12);
      }
      ctx.restore();

      // 11. Floating Badges (Rendered crisp on top)
      // 11a. Lowest visible price dark pill (matching 131.356 in screenshot)
      if (visibleMinLow < Infinity && visibleMinLowY > 30 && visibleMinLowY < height - 44) {
        const lowStr = visibleMinLow.toFixed(p.decimals);
        ctx.save();
        ctx.font = '600 10.5px "JetBrains Mono", monospace';
        const lw = ctx.measureText(lowStr).width + 12;
        drawRoundedRect(ctx, visibleMinLowX - lw / 2, visibleMinLowY + 8, lw, 19, 3);
        ctx.fillStyle = 'rgba(42, 47, 65, 0.94)';
        ctx.fill();
        ctx.fillStyle = '#9EA6BE';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lowStr, visibleMinLowX, visibleMinLowY + 17.5);
        ctx.restore();
      }

      // 11b. Live 1-minute candle closing timer pill (e.g., 00:27) moving with live candle X & Y!
      const candleElapsedMs = Math.max(0, nowMs - live.time);
      const candleRemSec = Math.max(0, Math.ceil((ivMs - (candleElapsedMs % ivMs)) / 1000));
      const candleTimerText = formatMmSs(candleRemSec);
      const timerX = liveX + candleWidth / 2 + 12;
      const timerY = Math.max(20, Math.min(height - 36, currentY));
      if (timerX > 10 && timerX < width - 70) {
        ctx.save();
        ctx.font = '600 10.5px "JetBrains Mono", monospace';
        const tw = ctx.measureText(candleTimerText).width + 12;
        drawRoundedRect(ctx, timerX, timerY - 9.5, tw, 19, 3);
        ctx.fillStyle = '#383E54';
        ctx.fill();
        ctx.fillStyle = '#E6EAF5';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(candleTimerText, timerX + tw / 2, timerY);
        ctx.restore();
      }

      // 11c. Blue Right Current Price Tag (e.g., 131.396)
      if (currentY > 10 && currentY < height - 24) {
        const priceLabel = curPrice.toFixed(p.decimals);
        ctx.save();
        ctx.font = '700 11px "JetBrains Mono", monospace';
        const pw = ctx.measureText(priceLabel).width + 14;
        const px = width - pw - 4;
        drawRoundedRect(ctx, px, currentY - 10, pw, 20, 4);
        ctx.fillStyle = '#0095FF';
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(priceLabel, px + pw / 2, currentY + 0.5);
        ctx.restore();
      }

      // 11d. Hover Crosshair White Price Tag (+ Bell Icon) & Bottom White Time Tag
      if (ptr.inside && ptr.hoverX >= 0 && ptr.hoverY >= 0) {
        const hoverData = screenToData(ptr.hoverX, ptr.hoverY, width, height);
        const hPriceStr = hoverData.price.toFixed(p.decimals);
        const hTimeStr = formatUtcHms(hoverData.timeMs);

        // Right white price pill + bell button box
        ctx.save();
        ctx.font = '700 11px "JetBrains Mono", monospace';
        const hpw = ctx.measureText(hPriceStr).width + 14;
        const hpx = width - hpw - 4;
        const hy = Math.max(12, Math.min(height - 30, ptr.hoverY));

        // White price pill
        drawRoundedRect(ctx, hpx, hy - 10, hpw, 20, 3);
        ctx.fillStyle = '#F2F4F8';
        ctx.fill();
        ctx.fillStyle = '#1C1F2D';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(hPriceStr, hpx + hpw / 2, hy + 0.5);

        // White bell square next to price pill (like 131.486 bell in screenshot!)
        const bellX = hpx - 23;
        drawRoundedRect(ctx, bellX, hy - 10, 20, 20, 3);
        ctx.fillStyle = '#F2F4F8';
        ctx.fill();
        // Draw tiny bell icon inside
        ctx.strokeStyle = '#1C1F2D';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bellX + 10, hy - 1, 3.5, Math.PI, 0, false);
        ctx.lineTo(bellX + 14.5, hy + 3.5);
        ctx.lineTo(bellX + 5.5, hy + 3.5);
        ctx.closePath();
        ctx.stroke();

        // Bottom white time pill
        const htw = ctx.measureText(hTimeStr).width + 14;
        const htx = Math.max(htw / 2 + 4, Math.min(width - htw / 2 - 4, ptr.hoverX));
        drawRoundedRect(ctx, htx - htw / 2, height - 22, htw, 19, 3);
        ctx.fillStyle = '#F2F4F8';
        ctx.fill();
        ctx.fillStyle = '#1C1F2D';
        ctx.fillText(hTimeStr, htx, height - 12);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [screenToData]);

  // Pointer handlers for 4-way smooth panning, Y-axis scaling, drawing, and pinch zoom
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Check if clicking hover bell button near right edge to set a quick price alert
    if (x > rect.width - 96 && x < rect.width - 58 && pointerRef.current.inside) {
      const { price } = screenToData(x, y, rect.width, rect.height);
      onAddAlert(price);
      return;
    }

    // Handle active drawing tool clicks
    if (drawingTool === 'horizontal') {
      const { timeMs, price } = screenToData(x, y, rect.width, rect.height);
      onAddDrawing({
        id: `drw-${Date.now()}`,
        type: 'horizontal',
        t1: timeMs,
        p1: price,
        color: '#0095FF',
      });
      onSelectDrawingTool('none');
      return;
    }

    if (drawingTool === 'trendline') {
      const { timeMs, price } = screenToData(x, y, rect.width, rect.height);
      if (!pointerRef.current.pendingTrendStart) {
        pointerRef.current.pendingTrendStart = { t: timeMs, p: price };
      } else {
        const s = pointerRef.current.pendingTrendStart;
        onAddDrawing({
          id: `drw-${Date.now()}`,
          type: 'trendline',
          t1: s.t,
          p1: s.p,
          t2: timeMs,
          p2: price,
          color: '#F5A623',
        });
        pointerRef.current.pendingTrendStart = null;
        onSelectDrawingTool('none');
      }
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    pointerRef.current.lastX = x;
    pointerRef.current.lastY = y;
    cameraRef.current.vxMs = 0;
    cameraRef.current.vyPrice = 0;

    if (x >= rect.width - 66) {
      pointerRef.current.scalingY = true;
      canvas.style.cursor = 'ns-resize';
    } else {
      pointerRef.current.dragging = true;
      canvas.style.cursor = 'grabbing';
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    pointerRef.current.hoverX = x;
    pointerRef.current.hoverY = y;
    pointerRef.current.inside = true;

    if (!pointerRef.current.dragging && !pointerRef.current.scalingY) {
      canvas.style.cursor = x >= rect.width - 66 ? 'ns-resize' : 'crosshair';
    }

    const cam = cameraRef.current;
    const dx = x - pointerRef.current.lastX;
    const dy = y - pointerRef.current.lastY;
    pointerRef.current.lastX = x;
    pointerRef.current.lastY = y;

    if (pointerRef.current.scalingY) {
      const factor = Math.exp(dy * 0.006);
      const minSpan = latestRef.current.pair.priceStep * 2.5;
      const maxSpan = latestRef.current.pair.priceStep * 80;
      cam.targetPriceRange = Math.max(minSpan, Math.min(maxSpan, cam.targetPriceRange * factor));
      return;
    }

    if (pointerRef.current.dragging) {
      const { intervalMs: ivMs, liveCandle: live } = latestRef.current;
      const msPerPx = ivMs / cam.pitch;
      const dTimeMs = -dx * msPerPx;
      const dPrice = (dy / rect.height) * cam.priceRange;

      cam.targetRightTimeMs += dTimeMs;
      cam.targetCenterPrice += dPrice;
      cam.vxMs = dTimeMs * 0.55;
      cam.vyPrice = dPrice * 0.55;

      // Detect if user panned noticeably away from live view
      const expectedRight = live.time + ivMs * 24;
      const panned = Math.abs(cam.targetRightTimeMs - expectedRight) > ivMs * 4;
      cam.autoFollow = !panned;
      if (panned) setIsPannedAway(true);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    if (canvas) {
      canvas.style.cursor = 'crosshair';
    }
    pointerRef.current.dragging = false;
    pointerRef.current.scalingY = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const ratio = x / Math.max(1, rect.width);

    if (e.shiftKey) {
      // Shift + wheel pans horizontally smoothly
      const cam = cameraRef.current;
      const { intervalMs: ivMs } = latestRef.current;
      const dTime = (e.deltaY / cam.pitch) * ivMs;
      cam.targetRightTimeMs += dTime;
      cam.autoFollow = false;
      setIsPannedAway(true);
      return;
    }

    // Smooth zoom around mouse cursor
    const zoomFactor = e.deltaY < 0 ? 1.12 : 0.89;
    zoomBy(zoomFactor, ratio);
  };

  // Multi-touch 2-finger pinch zoom for mobile screens
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pointerRef.current.pinchDist = Math.hypot(dx, dy);
      pointerRef.current.dragging = false;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2 && pointerRef.current.pinchDist > 0) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / pointerRef.current.pinchDist;
      pointerRef.current.pinchDist = dist;
      const canvas = canvasRef.current;
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const anchorRatio = canvas ? midX / Math.max(1, canvas.clientWidth) : 0.5;
      zoomBy(ratio, anchorRatio);
    }
  };

  const handleTouchEnd = () => {
    pointerRef.current.pinchDist = 0;
  };

  const sentimentRed = 100 - pair.sentimentBuy;
  const sentimentGreen = pair.sentimentBuy;

  return (
    <div className="flex-1 flex min-h-0 min-w-0 bg-[#1C202E] relative overflow-hidden select-none">
      {/* Left Market Sentiment Vertical Bar (Desktop / Windows only) */}
      <div className="hidden md:flex w-[34px] shrink-0 flex-col items-center py-1.5 z-20 bg-[#1C202E]">
        <span className="text-[10.5px] font-bold text-[#DCE1EE] tabular-nums mb-1.5">
          {sentimentRed}%
        </span>
        <div className="w-[3px] flex-1 flex flex-col gap-[3px] rounded-full overflow-hidden">
          <div
            className="w-full bg-[#E64D3D] rounded-full transition-all duration-500"
            style={{ height: `${sentimentRed}%` }}
          />
          <div
            className="w-full bg-[#0FAF59] rounded-full transition-all duration-500"
            style={{ height: `${sentimentGreen}%` }}
          />
        </div>
        <span className="text-[10.5px] font-bold text-[#DCE1EE] tabular-nums mt-1.5">
          {sentimentGreen}%
        </span>
      </div>

      {/* Main Chart Viewport */}
      <div ref={containerRef} className="flex-1 relative min-w-0 h-full overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => {
            pointerRef.current.inside = false;
            pointerRef.current.dragging = false;
            pointerRef.current.scalingY = false;
          }}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onWheel={handleWheel}
          onDoubleClick={resetCameraToLive}
          className={`w-full h-full block touch-none ${
            drawingTool !== 'none'
              ? 'cursor-crosshair'
              : pointerRef.current.dragging
              ? 'cursor-grabbing'
              : 'cursor-crosshair'
          }`}
        />

        {/* MOBILE TOP-LEFT FLOATING STACK (< 768px) — Exact match to IMG_0167_54ef884d.PNG */}
        <div className="flex md:hidden absolute top-2 left-2.5 items-start gap-2.5 z-20 pointer-events-none">
          <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
            {/* '...' Mobile Chart Tools Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'mobile' ? null : 'mobile'))}
                aria-label="Chart tools"
                className="w-[36px] h-[34px] rounded-[7px] bg-[#2D3346]/95 hover:bg-[#383F56] flex items-center justify-center cursor-pointer shadow"
              >
                <img
                  src="/assets/icons/icon_more.png"
                  alt="Tools"
                  className="w-[16px] h-[6px] object-contain"
                />
              </button>
              {openMenu === 'mobile' && (
                <div className="absolute left-0 top-[40px] w-[205px] bg-[#24293B] border border-[#383F56] rounded-[8px] shadow-2xl p-2 flex flex-col gap-2 z-40">
                  <div className="text-[10px] font-bold text-[#8E96B0] uppercase px-1">Timeframe</div>
                  <div className="grid grid-cols-5 gap-1">
                    {(['5s', '15s', '1m', '5m', '15m'] as TimeframeKey[]).map((tf) => (
                      <button
                        key={tf}
                        type="button"
                        onClick={() => {
                          onChangeTimeframe(tf);
                          setOpenMenu(null);
                        }}
                        className={`py-1 rounded-[4px] text-[11px] font-bold cursor-pointer ${
                          timeframe === tf ? 'bg-[#0095FF] text-white' : 'bg-[#1C1F2D] text-[#D6DBE8]'
                        }`}
                      >
                        {tf}
                      </button>
                    ))}
                  </div>
                  <div className="text-[10px] font-bold text-[#8E96B0] uppercase px-1">Chart Type</div>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        ['candles', 'Candles'],
                        ['hollow', 'Hollow'],
                        ['bars', 'Bars'],
                        ['area', 'Area'],
                      ] as Array<[ChartStyle, string]>
                    ).map(([st, label]) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          onChangeChartStyle(st);
                          setOpenMenu(null);
                        }}
                        className={`py-1 px-2 rounded-[4px] text-[11px] font-semibold cursor-pointer ${
                          chartStyle === st ? 'bg-[#0095FF] text-white' : 'bg-[#1C1F2D] text-[#D6DBE8]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="text-[10px] font-bold text-[#8E96B0] uppercase px-1">Zoom & View</div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => zoomBy(0.84)}
                      className="flex-1 py-1 rounded-[4px] bg-[#1C1F2D] text-[12px] font-bold"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => zoomBy(1.18)}
                      className="flex-1 py-1 rounded-[4px] bg-[#1C1F2D] text-[12px] font-bold"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetCameraToLive();
                        setOpenMenu(null);
                      }}
                      className="flex-1 py-1 rounded-[4px] bg-[#0095FF] text-[11px] font-bold"
                    >
                      Live
                    </button>
                  </div>
                </div>
              )}
            </div>

            {!mobileStackCollapsed && (
              <>
                {/* Briefcase Orders / Trades Button */}
                <button
                  type="button"
                  onClick={onOpenMobileOrders}
                  aria-label="Trades and orders"
                  className="relative w-[36px] h-[34px] rounded-[7px] bg-[#2D3346]/95 hover:bg-[#383F56] flex items-center justify-center cursor-pointer shadow"
                >
                  <span className="absolute -top-1 -right-1 w-[16px] h-[16px] rounded-full bg-[#0095FF] text-white text-[9.5px] font-bold flex items-center justify-center leading-none">
                    {mobileTradesCount}
                  </span>
                  <img
                    src="/assets/icons/icon_briefcase.png"
                    alt="Orders"
                    className="w-[15px] h-[14px] object-contain"
                  />
                </button>

                {/* Trader of the Year 2026 Mini Card + Collapse Caret */}
                <div className="flex flex-col items-center">
                  <button
                    type="button"
                    onClick={onOpenTrader2026}
                    className="w-[38px] h-[44px] rounded-t-[7px] overflow-hidden border border-[#3B4258] cursor-pointer block"
                  >
                    <img
                      src="/assets/icons/trader_2026.png"
                      alt="Trader of the Year 2026"
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileStackCollapsed(true)}
                    aria-label="Collapse quick tools"
                    className="w-[38px] h-[16px] rounded-b-[6px] bg-[#282E40]/95 flex items-center justify-center text-[#9EA6BE] cursor-pointer"
                  >
                    <ChevronUp className="w-3 h-3" />
                  </button>
                </div>
              </>
            )}

            {mobileStackCollapsed && (
              <button
                type="button"
                onClick={() => setMobileStackCollapsed(false)}
                aria-label="Expand quick tools"
                className="w-[36px] h-[18px] rounded-[6px] bg-[#282E40]/95 flex items-center justify-center text-[#9EA6BE] cursor-pointer"
              >
                <ChevronUp className="w-3 h-3 rotate-180" />
              </button>
            )}
          </div>

          {/* Mobile Clock + Blue 'i' Circle next to floating stack */}
          <div className="flex items-start gap-2 pt-0.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#AEB6CC] tabular-nums">
              <span className="w-[6px] h-[6px] rounded-full bg-[#0FAF59] inline-block" />
              <div className="flex flex-col leading-[1.2]">
                <span className="font-mono-num">{formatUtcHms(utcNowMs)}</span>
                <span className="text-[#7D859E] text-[10px] font-semibold">UTC</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenPairInfo}
              aria-label="Pair information"
              className="pointer-events-auto w-[22px] h-[22px] rounded-full bg-[#1D2D48]/95 border border-[#244372]/70 flex items-center justify-center cursor-pointer"
            >
              <Info className="w-4 h-4 fill-[#0095FF] text-[#1D2D48]" />
            </button>
          </div>
        </div>

        {/* DESKTOP TOP-LEFT UTC Live Clock & Pair Information Badge (>= 768px) */}
        <div className="hidden md:flex absolute top-2.5 left-3 flex-col items-start gap-2 pointer-events-none z-20">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#AEB6CC] tabular-nums">
            <span className="w-[6px] h-[6px] rounded-full bg-[#0FAF59] inline-block" />
            <span className="font-mono-num">{formatUtcHms(utcNowMs)}</span>
            <span className="text-[#7D859E] text-[10px] font-semibold">UTC</span>
          </div>

          <button
            type="button"
            onClick={onOpenPairInfo}
            className="pointer-events-auto h-[26px] px-2.5 rounded-[5px] bg-[#1D2D48]/95 hover:bg-[#233759] border border-[#244372]/60 text-[#269BFF] text-[10px] font-bold tracking-[0.04em] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Info className="w-3.5 h-3.5 fill-[#269BFF] text-[#1D2D48]" />
            <span>PAIR INFORMATION</span>
          </button>
        </div>

        {/* Bottom-Left Chart Tool Stack (Desktop / Windows >= 768px) */}
        <div className="hidden md:flex absolute left-3 bottom-9 flex-col gap-2.5 z-20">
          {/* 1. Drawing Tool */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'draw' ? null : 'draw'))}
              title="Drawing tools"
              className={`w-[34px] h-[34px] rounded-[5px] flex items-center justify-center transition-colors cursor-pointer ${
                drawingTool !== 'none' || openMenu === 'draw'
                  ? 'bg-[#0095FF]'
                  : 'bg-[#282D3F]/95 hover:bg-[#343B52]'
              }`}
            >
              <img
                src="/assets/icons/icon_tool_draw.png"
                alt="Draw"
                className="w-[15px] h-[15px] object-contain"
              />
            </button>
            {openMenu === 'draw' && (
              <div className="absolute left-[42px] bottom-0 w-[160px] bg-[#24293B] border border-[#383F56] rounded-[6px] shadow-xl p-1.5 flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelectDrawingTool('trendline');
                    setOpenMenu(null);
                  }}
                  className={`px-2.5 py-1.5 rounded-[4px] text-left text-[11.5px] font-semibold cursor-pointer ${
                    drawingTool === 'trendline'
                      ? 'bg-[#0095FF] text-white'
                      : 'text-[#D6DBE8] hover:bg-[#2F364D]'
                  }`}
                >
                  Trend Line (2 clicks)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectDrawingTool('horizontal');
                    setOpenMenu(null);
                  }}
                  className={`px-2.5 py-1.5 rounded-[4px] text-left text-[11.5px] font-semibold cursor-pointer ${
                    drawingTool === 'horizontal'
                      ? 'bg-[#0095FF] text-white'
                      : 'text-[#D6DBE8] hover:bg-[#2F364D]'
                  }`}
                >
                  Horizontal Line
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearDrawings();
                    onSelectDrawingTool('none');
                    setOpenMenu(null);
                  }}
                  className="px-2.5 py-1.5 rounded-[4px] text-left text-[11.5px] font-semibold text-[#EC5543] hover:bg-[#2F364D] cursor-pointer"
                >
                  Clear All ({drawings.length})
                </button>
              </div>
            )}
          </div>

          {/* 2. Timeframe (1m) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'tf' ? null : 'tf'))}
              title="Timeframe"
              className={`w-[34px] h-[34px] rounded-[5px] flex items-center justify-center text-[12px] font-bold text-white transition-colors cursor-pointer ${
                openMenu === 'tf'
                  ? 'bg-[#0095FF]'
                  : 'bg-[#282D3F]/95 hover:bg-[#343B52]'
              }`}
            >
              {timeframe}
            </button>
            {openMenu === 'tf' && (
              <div className="absolute left-[42px] bottom-0 bg-[#24293B] border border-[#383F56] rounded-[6px] shadow-xl p-1.5 flex gap-1">
                {(['5s', '15s', '1m', '5m', '15m'] as TimeframeKey[]).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => {
                      onChangeTimeframe(tf);
                      setOpenMenu(null);
                    }}
                    className={`px-2.5 py-1.5 rounded-[4px] text-[11.5px] font-bold cursor-pointer ${
                      timeframe === tf
                        ? 'bg-[#0095FF] text-white'
                        : 'text-[#D6DBE8] hover:bg-[#2F364D]'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 3. Chart Type (Candles / Hollow / Bars / Area) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'style' ? null : 'style'))}
              title="Chart style"
              className={`w-[34px] h-[34px] rounded-[5px] flex items-center justify-center transition-colors cursor-pointer ${
                openMenu === 'style'
                  ? 'bg-[#0095FF]'
                  : 'bg-[#282D3F]/95 hover:bg-[#343B52]'
              }`}
            >
              <img
                src="/assets/icons/icon_tool_candle.png"
                alt="Chart style"
                className="w-[15px] h-[16px] object-contain"
              />
            </button>
            {openMenu === 'style' && (
              <div className="absolute left-[42px] bottom-0 w-[136px] bg-[#24293B] border border-[#383F56] rounded-[6px] shadow-xl p-1.5 flex flex-col gap-1">
                {(
                  [
                    ['candles', 'Candles'],
                    ['hollow', 'Hollow Candles'],
                    ['bars', 'Bars'],
                    ['area', 'Area'],
                  ] as Array<[ChartStyle, string]>
                ).map(([st, label]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      onChangeChartStyle(st);
                      setOpenMenu(null);
                    }}
                    className={`px-2.5 py-1.5 rounded-[4px] text-left text-[11.5px] font-semibold cursor-pointer ${
                      chartStyle === st
                        ? 'bg-[#0095FF] text-white'
                        : 'text-[#D6DBE8] hover:bg-[#2F364D]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 4. Indicators */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'ind' ? null : 'ind'))}
              title="Indicators"
              className={`w-[34px] h-[34px] rounded-[5px] flex items-center justify-center transition-colors cursor-pointer ${
                indicators.sma || indicators.ema || indicators.bollinger || openMenu === 'ind'
                  ? 'bg-[#0095FF]'
                  : 'bg-[#282D3F]/95 hover:bg-[#343B52]'
              }`}
            >
              <img
                src="/assets/icons/icon_tool_indicators.png"
                alt="Indicators"
                className="w-[16px] h-[15px] object-contain"
              />
            </button>
            {openMenu === 'ind' && (
              <div className="absolute left-[42px] bottom-0 w-[176px] bg-[#24293B] border border-[#383F56] rounded-[6px] shadow-xl p-1.5 flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => onToggleIndicator('sma')}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-[4px] text-[11.5px] font-semibold text-[#D6DBE8] hover:bg-[#2F364D] cursor-pointer"
                >
                  <span>SMA (14)</span>
                  <span className={indicators.sma ? 'text-[#0FAF59]' : 'text-[#6D7590]'}>
                    {indicators.sma ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleIndicator('ema')}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-[4px] text-[11.5px] font-semibold text-[#D6DBE8] hover:bg-[#2F364D] cursor-pointer"
                >
                  <span>EMA (9)</span>
                  <span className={indicators.ema ? 'text-[#F5A623]' : 'text-[#6D7590]'}>
                    {indicators.ema ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleIndicator('bollinger')}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-[4px] text-[11.5px] font-semibold text-[#D6DBE8] hover:bg-[#2F364D] cursor-pointer"
                >
                  <span>Bollinger Bands</span>
                  <span className={indicators.bollinger ? 'text-[#A855F7]' : 'text-[#6D7590]'}>
                    {indicators.bollinger ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom-Center Zoom Controls (- / +) matching screenshot (Desktop / Windows >= 768px) */}
        <div className="hidden md:flex absolute bottom-[32px] left-1/2 -translate-x-1/2 items-center gap-1 z-20">
          <button
            type="button"
            onClick={() => zoomBy(0.84)}
            title="Zoom out"
            className="w-[22px] h-[22px] rounded-[3px] bg-[#262B3D]/95 hover:bg-[#353C54] border border-[#363D54] text-[#9EA6BE] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <Minus className="w-3 h-3 stroke-[2.5]" />
          </button>
          <button
            type="button"
            onClick={() => zoomBy(1.18)}
            title="Zoom in"
            className="w-[22px] h-[22px] rounded-[3px] bg-[#262B3D]/95 hover:bg-[#353C54] border border-[#363D54] text-[#9EA6BE] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3 stroke-[2.5]" />
          </button>
          {isPannedAway && (
            <button
              type="button"
              onClick={resetCameraToLive}
              title="Return to live candle"
              className="ml-1 h-[22px] px-2 rounded-[3px] bg-[#0095FF]/90 hover:bg-[#0095FF] text-white text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Live</span>
            </button>
          )}
        </div>

        {/* Subtle Bell Tooltip Hint when hovering price */}
        <button
          type="button"
          onClick={() => onAddAlert(displayPrice)}
          title="Set alert at current price"
          className="sr-only"
        >
          <Bell />
        </button>
      </div>
    </div>
  );
};
