import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ArrowRight, Bell, ChevronDown, ChevronUp, Minus, Plus, X } from 'lucide-react';
import {
  AccountMode,
  AssetPair,
  Candle,
  CandleSignal,
  ChartDrawing,
  ChartIndicator,
  ChartStyle,
  DrawingLineStyle,
  DrawingTool,
  DrawingToolType,
  TimeframeKey,
  TradeOrder,
  VipIndicatorConfig,
} from '../types/trading';
import {
  ALL_TIMEFRAMES,
  DRAWING_TOOLS_LIST,
  TIMEFRAME_MOTION_PROFILE,
  TIMEFRAME_MS,
  TOOL_COLOR_SWATCHES,
  getDrawingLabel,
} from '../data/chartTools';
import {
  IndicatorHitSeries,
  drawRoundedBox,
  drawSingleDrawing,
  getDrawingAnchorCoords,
  hitTestDrawings,
  hitTestIndicators,
  renderOscillatorPane,
  renderTrendIndicators,
  toHeikenAshiCandles,
} from '../utils/chartRenderHelpers';
import {
  useSettings,
  formatTzHms,
  formatTzHm,
  getTzLabel,
} from '../context/SettingsContext';

interface CandlestickChartProps {
  accountMode: AccountMode;
  pair: AssetPair;
  allPairs?: AssetPair[];
  currencySymbol?: string;
  candles: Candle[];
  liveCandle: Candle;
  displayPrice: number;
  utcNowMs: number;
  expiryTimestampMs: number;
  timeframe: TimeframeKey;
  chartStyle: ChartStyle;
  drawingTool: DrawingTool;
  drawings: ChartDrawing[];
  indicatorsList: ChartIndicator[];
  selectedDrawingId: string | null;
  selectedIndicatorId: string | null;
  drawingsPanelOpen: boolean;
  indicatorsPanelOpen: boolean;
  placementRequest: { type: DrawingToolType; seq: number } | null;
  activeTrades: TradeOrder[];
  mobileTradesCount: number;
  onChangeTimeframe: (tf: TimeframeKey) => void;
  onChangeChartStyle: (style: ChartStyle) => void;
  onSelectDrawingTool: (tool: DrawingTool) => void;
  onAddDrawing: (d: ChartDrawing, openEditor?: boolean) => void;
  onUpdateDrawing: (id: string, patch: Partial<ChartDrawing>) => void;
  onDeleteDrawing: (id: string) => void;
  onCloneDrawing: (id: string) => void;
  onSelectDrawing: (id: string | null, openEditor?: boolean) => void;
  onUpdateIndicator: (id: string, patch: Partial<ChartIndicator>) => void;
  onDeleteIndicator: (id: string) => void;
  onCloneIndicator: (id: string) => void;
  onSelectIndicator: (id: string | null, openEditor?: boolean) => void;
  onToggleDrawingsPanel: () => void;
  onToggleIndicatorsPanel: () => void;
  onOpenPairInfo: () => void;
  onAddAlert: (price: number) => void;
  onOpenMobileOrders: () => void;
  onOpenTrader2026: () => void;
  liveTargetPriceRef?: React.MutableRefObject<number>;
  vipIndicatorConfig?: VipIndicatorConfig;
  candleSignals?: CandleSignal[];
  hoveredTradeDirection?: 'buy' | 'sell' | null;
}

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatAxisTimeLabel(
  ms: number,
  nowMs: number,
  tzOffsetMin: number
): { text: string; isDayBoundary: boolean } {
  const d = new Date(ms + tzOffsetMin * 60_000);
  const hh = d.getUTCHours();
  const mm = d.getUTCMinutes();
  if (hh === 0 && mm === 0) {
    return {
      text: `${d.getUTCDate()} ${MONTH_SHORT[d.getUTCMonth()]}`,
      isDayBoundary: true,
    };
  }
  const nowD = new Date(nowMs + tzOffsetMin * 60_000);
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
    text: formatTzHm(ms, tzOffsetMin),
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
  if (s >= 3600) {
    const hh = String(Math.floor(s / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

type DragTargetState =
  | null
  | { kind: 'pan' }
  | { kind: 'scaleY' }
  | { kind: 'oscDivider'; startY: number; startH: number }
  | {
      kind: 'drawing';
      id: string;
      handleIndex: number | null;
      startTimeMs: number;
      startPrice: number;
      orig: ChartDrawing;
    }
  | {
      kind: 'indicator';
      id: string;
      category: 'trend' | 'oscillator';
      startX: number;
      startY: number;
      startTimeMs: number;
      startPrice: number;
      origPriceOffset: number;
      origBarOffset: number;
    };

export const CandlestickChart: React.FC<CandlestickChartProps> = ({
  accountMode,
  pair,
  allPairs = [],
  currencySymbol = '$',
  candles,
  liveCandle,
  displayPrice,
  utcNowMs,
  expiryTimestampMs,
  timeframe,
  chartStyle,
  drawingTool,
  drawings,
  indicatorsList,
  selectedDrawingId,
  selectedIndicatorId,
  drawingsPanelOpen,
  indicatorsPanelOpen,
  placementRequest,
  activeTrades,
  mobileTradesCount,
  onChangeTimeframe,
  onChangeChartStyle,
  onSelectDrawingTool,
  onAddDrawing,
  onUpdateDrawing,
  onDeleteDrawing,
  onCloneDrawing,
  onSelectDrawing,
  onUpdateIndicator,
  onDeleteIndicator,
  onCloneIndicator,
  onSelectIndicator,
  onToggleDrawingsPanel,
  onToggleIndicatorsPanel,
  onOpenPairInfo,
  onAddAlert,
  onOpenMobileOrders,
  onOpenTrader2026,
  liveTargetPriceRef,
  vipIndicatorConfig,
  candleSignals = [],
  hoveredTradeDirection = null,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const { settings, t } = useSettings();
  const bgImgRef = useRef<{ src: string | null; img: HTMLImageElement | null; ready: boolean }>({
    src: null,
    img: null,
    ready: false,
  });

  useEffect(() => {
    const src = settings.chartBackgroundImage;
    if (!src) {
      bgImgRef.current = { src: null, img: null, ready: false };
      return;
    }
    if (bgImgRef.current.src === src && bgImgRef.current.img) return;
    const img = new Image();
    img.onload = () => {
      bgImgRef.current = { src, img, ready: true };
    };
    img.src = src;
  }, [settings.chartBackgroundImage]);

  // Popovers & UI toggles
  const [openMenu, setOpenMenu] = useState<'tf' | 'style' | 'mobile' | null>(null);
  const [toolbarSubMenu, setToolbarSubMenu] = useState<'color' | 'width' | null>(null);
  const [mobileStackCollapsed, setMobileStackCollapsed] = useState(false);
  const [isPannedAway, setIsPannedAway] = useState(false);
  const [jumpBtnActive, setJumpBtnActive] = useState(false);
  const jumpResetTimerRef = useRef<number | null>(null);
  const wasHiddenRightRef = useRef(false);
  const [chipsCollapsed, setChipsCollapsed] = useState(false);

  const [openedToast, setOpenedToast] = useState<{
    id: string;
    priceText: string;
    symbol: string;
    phase: 'entering' | 'exiting';
  } | null>(null);
  const seenOpenIdsRef = useRef<Set<string> | null>(null);
  const toastFadeTimerRef = useRef<number | null>(null);
  const toastRemoveTimerRef = useRef<number | null>(null);

  const clearToastTimers = useCallback(() => {
    if (toastFadeTimerRef.current !== null) {
      window.clearTimeout(toastFadeTimerRef.current);
      toastFadeTimerRef.current = null;
    }
    if (toastRemoveTimerRef.current !== null) {
      window.clearTimeout(toastRemoveTimerRef.current);
      toastRemoveTimerRef.current = null;
    }
  }, []);

  const dismissOpenedToast = useCallback(() => {
    clearToastTimers();
    setOpenedToast((prev) => (prev ? { ...prev, phase: 'exiting' } : null));
    toastRemoveTimerRef.current = window.setTimeout(() => {
      setOpenedToast(null);
      toastRemoveTimerRef.current = null;
    }, 280);
  }, [clearToastTimers]);

  const prevOpenAccountModeRef = useRef<AccountMode>(accountMode);

  useEffect(() => {
    const openTrades = activeTrades.filter(
      (t) => t.status === 'open' && (t.accountMode ?? 'live') === accountMode
    );
    if (prevOpenAccountModeRef.current !== accountMode) {
      prevOpenAccountModeRef.current = accountMode;
      clearToastTimers();
      setOpenedToast(null);
      seenOpenIdsRef.current = new Set(openTrades.map((t) => t.id));
      return;
    }

    if (seenOpenIdsRef.current === null) {
      seenOpenIdsRef.current = new Set(openTrades.map((t) => t.id));
      return;
    }

    const newlyOpened = openTrades.filter((t) => !seenOpenIdsRef.current!.has(t.id));
    if (newlyOpened.length === 0) return;

    for (const tr of newlyOpened) {
      seenOpenIdsRef.current.add(tr.id);
    }

    const latest = newlyOpened[0];
    const trPair = allPairs.find((x) => x.id === latest.pairId) ?? pair;
    const priceText = latest.entryPrice.toFixed(trPair.decimals);

    clearToastTimers();
    setOpenedToast({
      id: latest.id,
      priceText,
      symbol: latest.symbol,
      phase: 'entering',
    });

    toastFadeTimerRef.current = window.setTimeout(() => {
      setOpenedToast((cur) => (cur && cur.id === latest.id ? { ...cur, phase: 'exiting' } : cur));
      toastFadeTimerRef.current = null;
    }, 2300);

    toastRemoveTimerRef.current = window.setTimeout(() => {
      setOpenedToast((cur) => (cur && cur.id === latest.id ? null : cur));
      toastRemoveTimerRef.current = null;
    }, 2650);
  }, [activeTrades, accountMode, allPairs, pair, clearToastTimers]);

  useEffect(() => {
    return () => {
      if (jumpResetTimerRef.current !== null) {
        window.clearTimeout(jumpResetTimerRef.current);
      }
      clearToastTimers();
    };
  }, [clearToastTimers]);
  const [allOverlaysVisible, setAllOverlaysVisible] = useState(true);
  const [tfReloading, setTfReloading] = useState(false);
  const prevTimeframeRef = useRef<TimeframeKey>(timeframe);
  const [toolbarManualOffset, setToolbarManualOffset] = useState<{ x: number; y: number } | null>(
    null
  );

  useEffect(() => {
    if (prevTimeframeRef.current === timeframe) return;
    prevTimeframeRef.current = timeframe;
    setTfReloading(true);
    const tid = window.setTimeout(() => {
      setTfReloading(false);
    }, 300);
    return () => window.clearTimeout(tid);
  }, [timeframe]);

  useEffect(() => {
    setToolbarSubMenu(null);
    setToolbarManualOffset(null);
  }, [selectedDrawingId, selectedIndicatorId]);

  const getScreenshotPitch = (w: number) =>
    Math.max(20, Math.min(34, Math.round((w || 1200) / 40)));

  const getMaxChartPitch = (w: number) =>
    Math.max(26, Math.min(54, Math.round((w || 1200) / 28)));

  // Smooth camera state
  const intervalMs = TIMEFRAME_MS[timeframe];
  const cameraRef = useRef({
    rightTimeMs: liveCandle.time + intervalMs * 12,
    targetRightTimeMs: liveCandle.time + intervalMs * 12,
    centerPrice: pair.id === 'usd-pkr' ? 289.626 : pair.id === 'usd-bdt' ? 131.430 : pair.basePrice,
    targetCenterPrice: pair.id === 'usd-pkr' ? 289.626 : pair.id === 'usd-bdt' ? 131.430 : pair.basePrice,
    priceRange: pair.id === 'usd-pkr' ? 0.130 : pair.id === 'usd-bdt' ? 0.275 : pair.priceStep * 11,
    targetPriceRange: pair.id === 'usd-pkr' ? 0.130 : pair.id === 'usd-bdt' ? 0.275 : pair.priceStep * 11,
    pitch: 28,
    targetPitch: 28,
    vxMs: 0,
    vyPrice: 0,
    autoFollow: true,
    lastLiveTimeMs: liveCandle.time,
  });

  const oscPaneHeightRef = useRef<number>(130);
  const lastContainerSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });

  // 120fps smooth live candle state
  const smoothLiveRef = useRef({
    candleTime: liveCandle.time,
    price: displayPrice,
    lastPerfMs: performance.now(),
  });

  // 120fps live market sentiment synced directly with candle movement
  const sentimentRedTextRef = useRef<HTMLSpanElement>(null);
  const sentimentGreenTextRef = useRef<HTMLSpanElement>(null);
  const sentimentRedBarRef = useRef<HTMLDivElement>(null);
  const sentimentGreenBarRef = useRef<HTMLDivElement>(null);
  const sentimentStateRef = useRef({
    lastPairId: pair.id,
    greenPct: Math.max(4, Math.min(96, pair.sentimentBuy)),
    velocity: 0,
    lastIntGreen: -1,
  });

  // Live mutable refs for 120fps zero-lag dragging of drawings & indicators
  const liveDrawingsRef = useRef<ChartDrawing[]>(drawings);
  const liveIndicatorsRef = useRef<ChartIndicator[]>(indicatorsList);
  const dragStateRef = useRef<DragTargetState>(null);
  const indicatorHitsRef = useRef<IndicatorHitSeries[]>([]);
  const pendingPointsRef = useRef<Array<{ t: number; p: number }>>([]);
  const lastSeqHandledRef = useRef<number>(0);

  useEffect(() => {
    if (!dragStateRef.current || dragStateRef.current.kind !== 'drawing') {
      liveDrawingsRef.current = drawings;
    }
  }, [drawings]);

  useEffect(() => {
    if (!dragStateRef.current || dragStateRef.current.kind !== 'indicator') {
      liveIndicatorsRef.current = indicatorsList;
    }
  }, [indicatorsList]);

  useEffect(() => {
    pendingPointsRef.current = [];
  }, [drawingTool]);

  // Track newly closed trades for on-chart RESULT (P/L) bubble & bottom-left toast card
  const [toastResults, setToastResults] = useState<
    Array<{ trade: TradeOrder; expiresAtMs: number }>
  >([]);
  const prevTradeStatusRef = useRef<Map<string, TradeOrder['status']>>(new Map());
  const statusInitRef = useRef(false);
  const settledOverlaysRef = useRef<Array<{ trade: TradeOrder; settledPerfMs: number }>>([]);
  const dismissedResultIdsRef = useRef<Set<string>>(new Set());
  const resultCloseHitboxesRef = useRef<
    Array<{ tradeId: string; x: number; y: number; w: number; h: number }>
  >([]);

  const prevResultAccountModeRef = useRef<AccountMode>(accountMode);

  useEffect(() => {
    const prevMap = prevTradeStatusRef.current;
    const modeTrades = activeTrades.filter((tr) => (tr.accountMode ?? 'live') === accountMode);

    if (prevResultAccountModeRef.current !== accountMode) {
      prevResultAccountModeRef.current = accountMode;
      settledOverlaysRef.current = [];
      setToastResults([]);
      prevMap.clear();
      statusInitRef.current = true;
      for (const tr of modeTrades) {
        prevMap.set(tr.id, tr.status);
      }
      return;
    }

    if (!statusInitRef.current) {
      statusInitRef.current = true;
      for (const tr of modeTrades) {
        prevMap.set(tr.id, tr.status);
      }
      return;
    }

    const newlySettled: TradeOrder[] = [];
    for (const tr of modeTrades) {
      const prevSt = prevMap.get(tr.id);
      if (
        (tr.status === 'won' || tr.status === 'lost') &&
        (prevSt === 'open' || prevSt === undefined)
      ) {
        newlySettled.push(tr);
      }
      prevMap.set(tr.id, tr.status);
    }

    if (newlySettled.length > 0) {
      const nowPerf = performance.now();
      const nowWall = Date.now();
      settledOverlaysRef.current = [
        ...settledOverlaysRef.current.filter((x) => nowPerf - x.settledPerfMs < 9500),
        ...newlySettled.map((trade) => ({ trade, settledPerfMs: nowPerf })),
      ].slice(-6);

      setToastResults((prev) => [
        ...prev.filter((x) => x.expiresAtMs > nowWall),
        ...newlySettled.map((trade) => ({ trade, expiresAtMs: nowWall + 9500 })),
      ].slice(-4));
    }
  }, [activeTrades, accountMode]);

  useEffect(() => {
    if (toastResults.length === 0) return;
    const timer = setInterval(() => {
      const nowWall = Date.now();
      setToastResults((prev) => {
        const filtered = prev.filter((x) => x.expiresAtMs > nowWall);
        return filtered.length === prev.length ? prev : filtered;
      });
    }, 500);
    return () => clearInterval(timer);
  }, [toastResults.length]);

  // Pointer & hover refs
  const pointerRef = useRef({
    hoverX: -1,
    hoverY: -1,
    inside: false,
    lastX: 0,
    lastY: 0,
    pinchDist: 0,
    pinchMidX: 0,
  });

  // Auto-place cleanly centered drawing when clicked from DrawingsSlidePanel
  useEffect(() => {
    if (!placementRequest || placementRequest.seq === lastSeqHandledRef.current) return;
    lastSeqHandledRef.current = placementRequest.seq;

    const cam = cameraRef.current;
    const width = containerRef.current?.clientWidth || 1000;
    const iv = TIMEFRAME_MS[timeframe];
    const centerT = cam.rightTimeMs - (width * 0.56) * (iv / cam.pitch);
    const sameCount = liveDrawingsRef.current.filter((d) => d.type === placementRequest.type).length;
    const pShift = (sameCount % 4 - 1) * cam.priceRange * 0.075;
    const centerP = cam.centerPrice + pShift;
    const spanT = iv * 5;
    const spanP = cam.priceRange * 0.16;

    const def = DRAWING_TOOLS_LIST.find((x) => x.type === placementRequest.type);
    const newD: ChartDrawing = {
      id: `drw-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type: placementRequest.type,
      t1: def?.anchorCount === 1 ? centerT : centerT - spanT,
      p1: def?.anchorCount === 1 ? centerP : centerP - spanP * 0.45,
      t2: def?.anchorCount && def.anchorCount >= 2 ? centerT + spanT : undefined,
      p2: def?.anchorCount && def.anchorCount >= 2 ? centerP + spanP * 0.55 : undefined,
      t3: def?.anchorCount === 3 ? centerT - spanT * 0.15 : undefined,
      p3: def?.anchorCount === 3 ? centerP + spanP * 0.95 : undefined,
      color: '#26CA00',
      lineWidth: 1,
      lineStyle: 'solid',
      visible: true,
      locked: false,
    };
    onAddDrawing(newD, true);
  }, [placementRequest, timeframe, onAddDrawing]);

  const cameraInitializedForRef = useRef<string>('');

  // Reset camera cleanly to full Screenshot Max Zoom whenever asset pair or timeframe changes
  useEffect(() => {
    const key = `${pair.id}:${timeframe}`;
    const hasHistory = candles.length > 0;
    if (cameraInitializedForRef.current === key && hasHistory) return;

    const step = TIMEFRAME_MS[timeframe];
    const width = containerRef.current?.clientWidth || 1200;
    const defaultPitch = getScreenshotPitch(width);
    const futureCandles = Math.max(8, Math.round((width * 0.395) / defaultPitch));
    const visHistCount = Math.max(10, Math.round((width * 0.605) / defaultPitch));

    const all = [...candles, liveCandle];
    const recent = all.slice(-visHistCount);
    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of recent) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    }
    const span = Math.max(pair.priceStep * 6, (maxP - minP) * 1.18);
    const center = (minP + maxP) / 2;

    cameraRef.current = {
      rightTimeMs: liveCandle.time + step * futureCandles,
      targetRightTimeMs: liveCandle.time + step * futureCandles,
      centerPrice: center,
      targetCenterPrice: center,
      priceRange: span,
      targetPriceRange: span,
      pitch: defaultPitch,
      targetPitch: defaultPitch,
      vxMs: 0,
      vyPrice: 0,
      autoFollow: true,
      lastLiveTimeMs: liveCandle.time,
    };
    smoothLiveRef.current = {
      candleTime: liveCandle.time,
      price: liveCandle.close,
      lastPerfMs: performance.now(),
    };
    sentimentStateRef.current = {
      lastPairId: pair.id,
      greenPct: Math.max(4, Math.min(96, pair.sentimentBuy)),
      velocity: 0,
      lastIntGreen: -1,
    };
    wasHiddenRightRef.current = false;
    setIsPannedAway(false);
    if (hasHistory) {
      cameraInitializedForRef.current = key;
    }
  }, [pair.id, timeframe, candles.length]);

  useEffect(() => {
    const cam = cameraRef.current;
    if (liveCandle.time !== cam.lastLiveTimeMs) {
      const diff = liveCandle.time - cam.lastLiveTimeMs;
      cam.lastLiveTimeMs = liveCandle.time;
      if (settings.autoScrolling && cam.autoFollow && diff > 0 && diff < intervalMs * 5) {
        cam.targetRightTimeMs += diff;
      }
    }
  }, [liveCandle.time, intervalMs, settings.autoScrolling]);

  const utcSyncRef = useRef({ utcMs: utcNowMs, perfMs: performance.now() });
  useEffect(() => {
    utcSyncRef.current = { utcMs: utcNowMs, perfMs: performance.now() };
  }, [utcNowMs]);

  const hoverZoneAnimRef = useRef<{ buyAlpha: number; sellAlpha: number }>({
    buyAlpha: 0,
    sellAlpha: 0,
  });

  const latestRef = useRef({
    accountMode,
    pair,
    currencySymbol,
    candles,
    liveCandle,
    displayPrice,
    utcNowMs,
    expiryTimestampMs,
    timeframe,
    intervalMs,
    chartStyle,
    drawingTool,
    selectedDrawingId,
    selectedIndicatorId,
    allOverlaysVisible,
    activeTrades,
    liveTargetPriceRef,
    vipIndicatorConfig,
    candleSignals,
    hoveredTradeDirection,
    settings,
    t,
  });
  latestRef.current = {
    accountMode,
    pair,
    currencySymbol,
    candles,
    liveCandle,
    displayPrice,
    utcNowMs,
    expiryTimestampMs,
    timeframe,
    intervalMs,
    chartStyle,
    drawingTool,
    selectedDrawingId,
    selectedIndicatorId,
    allOverlaysVisible,
    activeTrades,
    liveTargetPriceRef,
    vipIndicatorConfig,
    candleSignals,
    hoveredTradeDirection,
    settings,
    t,
  };

  const getMainHeight = useCallback((totalHeight: number) => {
    const hasOsc =
      latestRef.current.allOverlaysVisible &&
      liveIndicatorsRef.current.some((x) => x.category === 'oscillator' && x.visible);
    if (!hasOsc) return totalHeight;
    const clampedOsc = Math.max(75, Math.min(totalHeight * 0.45, oscPaneHeightRef.current));
    return Math.max(140, totalHeight - clampedOsc);
  }, []);

  const screenToData = useCallback(
    (sx: number, sy: number, width: number, totalHeight: number) => {
      const cam = cameraRef.current;
      const mainH = getMainHeight(totalHeight);
      const { intervalMs: ivMs } = latestRef.current;
      const msPerPx = ivMs / cam.pitch;
      const timeMs = cam.rightTimeMs - (width - sx) * msPerPx;
      const topPrice = cam.centerPrice + cam.priceRange / 2;
      const price = topPrice - (sy / Math.max(1, mainH)) * cam.priceRange;
      return { timeMs, price };
    },
    [getMainHeight]
  );

  const clampCameraTargets = useCallback(
    (
      width: number,
      totalHeight: number,
      options?: { isScaleY?: boolean; clampLive?: boolean }
    ) => {
      const cam = cameraRef.current;
      const { candles: hist, liveCandle: live, pair: p, intervalMs: iv } = latestRef.current;
      const safeW = Math.max(240, width || 1000);
      const mainH = Math.max(140, getMainHeight(totalHeight || 600));
      const oscH = Math.max(0, (totalHeight || 600) - mainH);
      const all = [...hist, live];
      if (all.length === 0) return;

      // 1. Clamp horizontal zoom pitch so max zoom stops cleanly at 28-candle screenshot density
      const maxPitch = getMaxChartPitch(safeW);
      const minPitch = Math.max(7, Math.min(maxPitch, (safeW * 0.85) / Math.max(10, all.length)));
      cam.targetPitch = Math.max(minPitch, Math.min(maxPitch, cam.targetPitch));

      const pxPerMs = cam.targetPitch / iv;
      const earliestTime = all[0].time;
      // Left-drag limit: keep live candle + >= 40% of chart width populated on the left
      const maxRightTimeMs =
        live.time + (safeW - Math.max(130, safeW * 0.40)) / pxPerMs;
      // Right-drag limit: keep oldest candle anchored at <= 12px from left edge so chart stays 100% filled
      const spanLimitMs = (safeW - 12) / pxPerMs;
      const minRightTimeMs = Math.min(
        maxRightTimeMs,
        earliestTime + Math.min(live.time - earliestTime + iv * 10, spanLimitMs)
      );

      const prevTargetRight = cam.targetRightTimeMs;
      cam.targetRightTimeMs = Math.max(
        minRightTimeMs,
        Math.min(maxRightTimeMs, cam.targetRightTimeMs)
      );
      if (cam.targetRightTimeMs !== prevTargetRight) {
        cam.vxMs = 0;
      }

      // 2. Find min/max prices of candles visible inside the main chart region
      const visLeftTime = cam.targetRightTimeMs - (safeW - 4) / pxPerMs - iv * 0.5;
      const visRightTime = cam.targetRightTimeMs - 70 / pxPerMs + iv * 0.5;
      let visMinP = Infinity;
      let visMaxP = -Infinity;
      let visCount = 0;
      for (let i = all.length - 1; i >= 0; i--) {
        const c = all[i];
        if (c.time > visRightTime) continue;
        if (c.time < visLeftTime) break;
        if (c.low < visMinP) visMinP = c.low;
        if (c.high > visMaxP) visMaxP = c.high;
        visCount++;
      }
      if (visCount === 0) {
        for (let i = all.length - 1; i >= 0; i--) {
          const c = all[i];
          if (c.time > cam.targetRightTimeMs) continue;
          if (c.time < visLeftTime) break;
          if (c.low < visMinP) visMinP = c.low;
          if (c.high > visMaxP) visMaxP = c.high;
          visCount++;
        }
      }
      if (visCount === 0 || visMinP === Infinity || visMaxP === -Infinity) {
        visMinP = live.low;
        visMaxP = live.high;
      }

      // 3. Keep candles inside [topPadPx, mainH - bottomPadPx] (never behind top tabs or bottom time bar)
      const topPadPx = 30;
      const bottomPadPx = oscH > 20 ? 22 : 48;
      const usableFrac = Math.max(0.45, (mainH - topPadPx - bottomPadPx) / mainH);
      const topFrac = topPadPx / mainH;
      const bottomFrac = bottomPadPx / mainH;

      const visSpan = Math.max(p.priceStep * 2, visMaxP - visMinP);
      const minAllowedRange = options?.isScaleY
        ? Math.max(p.priceStep * 2.5, visSpan * 0.55)
        : Math.max(p.priceStep * 6, visSpan / usableFrac);
      const maxAllowedRange = Math.max(minAllowedRange * 1.1, visSpan / 0.26);

      cam.targetPriceRange = Math.max(
        minAllowedRange,
        Math.min(maxAllowedRange, cam.targetPriceRange)
      );

      const halfR = cam.targetPriceRange / 2;
      const minCenter = visMaxP - halfR + topFrac * cam.targetPriceRange;
      const maxCenter = visMinP + halfR - bottomFrac * cam.targetPriceRange;
      const prevTargetCenter = cam.targetCenterPrice;
      if (minCenter <= maxCenter) {
        cam.targetCenterPrice = Math.max(minCenter, Math.min(maxCenter, cam.targetCenterPrice));
      } else {
        const lo = Math.min(minCenter, maxCenter);
        const hi = Math.max(minCenter, maxCenter);
        cam.targetCenterPrice = Math.max(lo, Math.min(hi, cam.targetCenterPrice));
      }
      if (cam.targetCenterPrice !== prevTargetCenter) {
        cam.vyPrice = 0;
      }

      if (options?.clampLive) {
        cam.pitch = Math.max(minPitch, Math.min(maxPitch, cam.pitch));
        cam.rightTimeMs = Math.max(minRightTimeMs, Math.min(maxRightTimeMs, cam.rightTimeMs));
        cam.priceRange = Math.max(minAllowedRange, Math.min(maxAllowedRange, cam.priceRange));
        const liveHalfR = cam.priceRange / 2;
        const liveMinC = visMaxP - liveHalfR + topFrac * cam.priceRange;
        const liveMaxC = visMinP + liveHalfR - bottomFrac * cam.priceRange;
        if (liveMinC <= liveMaxC) {
          cam.centerPrice = Math.max(liveMinC, Math.min(liveMaxC, cam.centerPrice));
        } else {
          const lo = Math.min(liveMinC, liveMaxC);
          const hi = Math.max(liveMinC, liveMaxC);
          cam.centerPrice = Math.max(lo, Math.min(hi, cam.centerPrice));
        }
      }
    },
    [getMainHeight]
  );

  const checkIsPannedAway = useCallback(
    (
      targetRightTimeMs: number,
      pitch: number,
      width: number,
      liveTime: number,
      ivMs: number
    ) => {
      const safeW = Math.max(240, width || 1000);
      const safePitch = Math.max(1, pitch);
      const pxPerMs = safePitch / ivMs;
      const liveX = safeW - (targetRightTimeMs - liveTime) * pxPerMs;
      return liveX >= safeW - 4;
    },
    []
  );

  const checkShouldAutoFollow = useCallback(
    (
      targetRightTimeMs: number,
      pitch: number,
      width: number,
      liveTime: number,
      ivMs: number
    ) => {
      const safeW = Math.max(240, width || 1000);
      const safePitch = Math.max(1, pitch);
      const futureCandles = Math.max(8, Math.round((safeW * 0.395) / safePitch));
      const expectedRight = liveTime + ivMs * futureCandles;
      return Math.abs(targetRightTimeMs - expectedRight) <= ivMs * 1.25;
    },
    []
  );

  const applyLiveCameraReset = useCallback(() => {
    const { candles: hist, liveCandle: live, pair: p, intervalMs: iv } = latestRef.current;
    const cam = cameraRef.current;
    const width = containerRef.current?.clientWidth || 1200;
    const height = containerRef.current?.clientHeight || 700;
    const defaultPitch = getScreenshotPitch(width);
    const futureCandles = Math.max(8, Math.round((width * 0.395) / defaultPitch));
    const visHistCount = Math.max(10, Math.round((width * 0.605) / defaultPitch));
    const recent = [...hist, live].slice(-visHistCount);
    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of recent) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    }
    const span = Math.max(p.priceStep * 6, (maxP - minP) * 1.18);
    cam.targetRightTimeMs = live.time + iv * futureCandles;
    cam.targetCenterPrice = (minP + maxP) / 2;
    cam.targetPriceRange = span;
    cam.targetPitch = defaultPitch;
    cam.vxMs = 0;
    cam.vyPrice = 0;
    cam.autoFollow = true;
    clampCameraTargets(width, height);
  }, [clampCameraTargets]);

  const resetCameraToLive = useCallback(() => {
    if (jumpResetTimerRef.current !== null) {
      window.clearTimeout(jumpResetTimerRef.current);
      jumpResetTimerRef.current = null;
    }
    applyLiveCameraReset();
    wasHiddenRightRef.current = false;
    setJumpBtnActive(false);
    setIsPannedAway(false);
  }, [applyLiveCameraReset]);

  const handleJumpToLive = useCallback(
    (e?: React.SyntheticEvent) => {
      e?.stopPropagation();
      if (jumpResetTimerRef.current !== null) {
        window.clearTimeout(jumpResetTimerRef.current);
      }
      setJumpBtnActive(true);
      applyLiveCameraReset();
      jumpResetTimerRef.current = window.setTimeout(() => {
        wasHiddenRightRef.current = false;
        setJumpBtnActive(false);
        setIsPannedAway(false);
        jumpResetTimerRef.current = null;
      }, 260);
    },
    [applyLiveCameraReset]
  );

  const zoomBy = useCallback(
    (factor: number, anchorXRatio = 0.55) => {
      const cam = cameraRef.current;
      const canvas = canvasRef.current;
      const width = canvas ? canvas.clientWidth : 1000;
      const totalHeight = canvas ? canvas.clientHeight : 650;
      const anchorX = width * anchorXRatio;
      const oldPitch = cam.targetPitch;
      const { intervalMs: iv, candles: hist, liveCandle: live, pair: p } = latestRef.current;
      const all = [...hist, live];
      const maxPitch = getMaxChartPitch(width);
      const minPitch = Math.max(7, Math.min(maxPitch, (width * 0.85) / Math.max(10, all.length)));
      const nextPitch = Math.max(minPitch, Math.min(maxPitch, oldPitch * factor));

      const anchorTime = cam.targetRightTimeMs - (width - anchorX) * (iv / oldPitch);
      const nextRightTimeMs = anchorTime + (width - anchorX) * (iv / nextPitch);
      cam.targetPitch = nextPitch;
      cam.targetRightTimeMs = nextRightTimeMs;

      // Temporarily clamp X before computing visible Y bounds
      clampCameraTargets(width, totalHeight);

      // Bidirectional Max Zoom: fit vertical price range cleanly to visible candles on both X & Y axes
      const pxPerMs = cam.targetPitch / iv;
      const leftEdgeTimeMs = cam.targetRightTimeMs - width / pxPerMs;
      let minP = Infinity;
      let maxP = -Infinity;
      let found = 0;
      for (let i = all.length - 1; i >= 0; i--) {
        const c = all[i];
        if (c.time > cam.targetRightTimeMs) continue;
        if (c.time < leftEdgeTimeMs - iv * 0.5) break;
        if (c.low < minP) minP = c.low;
        if (c.high > maxP) maxP = c.high;
        found++;
      }
      if (found >= 2 && minP < Infinity && maxP > -Infinity) {
        const targetSpan = Math.max(p.priceStep * 6, (maxP - minP) * 1.18);
        cam.targetPriceRange = targetSpan;
        cam.targetCenterPrice = (minP + maxP) / 2;
      } else {
        const minSpan = p.priceStep * 6;
        const maxSpan = p.priceStep * 90;
        const nextRatio = oldPitch / cam.targetPitch;
        cam.targetPriceRange = Math.max(minSpan, Math.min(maxSpan, cam.targetPriceRange * nextRatio));
      }

      clampCameraTargets(width, totalHeight);
    },
    [clampCameraTargets]
  );

  // Main 120fps Canvas Render Loop + Direct Floating Toolbar DOM Tracking
  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const rawDpr = window.devicePixelRatio || 1;
      const dpr = latestRef.current.settings.performanceMode ? Math.min(rawDpr, 2) : rawDpr;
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
        currencySymbol: curSymbol,
        candles: hist,
        liveCandle: rawLive,
        displayPrice: propDisplayPrice,
        utcNowMs: nowMs,
        expiryTimestampMs: expiryMs,
        intervalMs: ivMs,
        chartStyle: style,
        selectedDrawingId: selDrawId,
        selectedIndicatorId: selIndId,
        allOverlaysVisible: overlaysVisible,
        activeTrades: trades,
        liveTargetPriceRef: targetRef,
        vipIndicatorConfig: vipCfg,
        candleSignals: sigList,
        hoveredTradeDirection: hoveredDir,
        settings: cfg,
        t: trText,
      } = latestRef.current;

      const userDrawings = liveDrawingsRef.current;
      const userIndicators = liveIndicatorsRef.current;

      const nowPerf = performance.now();
      const liveNowMs = utcSyncRef.current.utcMs + (nowPerf - utcSyncRef.current.perfMs);
      const sm = smoothLiveRef.current;
      const dt = Math.min(0.05, Math.max(0.001, (nowPerf - sm.lastPerfMs) / 1000));
      sm.lastPerfMs = nowPerf;
      const tSec = nowPerf * 0.001;

      const hz = hoverZoneAnimRef.current;
      const hzStep = 1 - Math.exp(-15 * dt);
      hz.buyAlpha += ((hoveredDir === 'buy' ? 1 : 0) - hz.buyAlpha) * hzStep;
      hz.sellAlpha += ((hoveredDir === 'sell' ? 1 : 0) - hz.sellAlpha) * hzStep;
      if (hz.buyAlpha < 0.002 && hoveredDir !== 'buy') hz.buyAlpha = 0;
      if (hz.sellAlpha < 0.002 && hoveredDir !== 'sell') hz.sellAlpha = 0;

      // Silky 120fps candle open & close glide matching real Quotex feed (no artificial jitter)
      if (rawLive.time !== sm.candleTime) {
        sm.candleTime = rawLive.time;
        sm.price = rawLive.open;
      }
      const prevSmoothPrice = sm.price;
      const targetPrice = targetRef ? targetRef.current : propDisplayPrice;
      const lerpRate = (
        TIMEFRAME_MOTION_PROFILE[latestRef.current.timeframe] ?? TIMEFRAME_MOTION_PROFILE['1m']
      ).followLerpRate;
      const followAlpha = 1 - Math.exp(-lerpRate * dt);
      sm.price += (targetPrice - sm.price) * followAlpha;

      const smoothClose = sm.price;
      const curPrice = Number(smoothClose.toFixed(p.decimals));

      const live: Candle = {
        time: rawLive.time,
        open: rawLive.open,
        high: Math.max(rawLive.high, smoothClose),
        low: Math.min(rawLive.low, smoothClose),
        close: smoothClose,
      };

      // Sync Left Red/Green Sentiment Bar smoothly at 120fps with exact live candle movement
      const sent = sentimentStateRef.current;
      if (sent.lastPairId !== p.id) {
        sent.lastPairId = p.id;
        sent.greenPct = Math.max(4, Math.min(96, p.sentimentBuy));
        sent.velocity = 0;
        sent.lastIntGreen = -1;
      }
      let rHigh = live.high;
      let rLow = live.low;
      let sumRange = Math.max(p.priceStep, live.high - live.low);
      const recentStart = Math.max(0, hist.length - 14);
      for (let ri = recentStart; ri < hist.length; ri++) {
        const rc = hist[ri];
        if (rc.high > rHigh) rHigh = rc.high;
        if (rc.low < rLow) rLow = rc.low;
        sumRange += Math.max(p.priceStep, rc.high - rc.low);
      }
      const recentCount = hist.length - recentStart + 1;
      const avgBodyRange = Math.max(p.priceStep * 1.5, sumRange / Math.max(1, recentCount));
      const totalSpan = Math.max(p.priceStep * 4, rHigh - rLow);
      const rangePos = Math.max(0, Math.min(1, (smoothClose - rLow) / totalSpan));
      const candleDelta = Math.max(-2.2, Math.min(2.2, (smoothClose - rawLive.open) / avgBodyRange));
      const frameMove = (smoothClose - prevSmoothPrice) / Math.max(p.priceStep * 0.25, avgBodyRange);
      const instVel = Math.max(-3, Math.min(3, (frameMove / Math.max(0.008, dt)) * 0.14));
      sent.velocity += (instVel - sent.velocity) * (1 - Math.exp(-10 * dt));
      const pairBias = (p.sentimentBuy - 50) * 0.28;
      const targetGreenPct = Math.max(
        4,
        Math.min(96, 16 + rangePos * 68 + candleDelta * 15 + sent.velocity * 9 + pairBias)
      );
      const sentAlpha = 1 - Math.exp(-9.0 * dt);
      sent.greenPct += (targetGreenPct - sent.greenPct) * sentAlpha;

      const greenFloat = Math.max(3, Math.min(97, sent.greenPct));
      const redFloat = 100 - greenFloat;
      if (sentimentRedBarRef.current) {
        sentimentRedBarRef.current.style.height = `${redFloat.toFixed(2)}%`;
      }
      if (sentimentGreenBarRef.current) {
        sentimentGreenBarRef.current.style.height = `${greenFloat.toFixed(2)}%`;
      }
      const greenInt = Math.max(1, Math.min(99, Math.round(greenFloat)));
      if (greenInt !== sent.lastIntGreen) {
        sent.lastIntGreen = greenInt;
        const redInt = 100 - greenInt;
        if (sentimentRedTextRef.current) {
          sentimentRedTextRef.current.textContent = `${redInt}%`;
        }
        if (sentimentGreenTextRef.current) {
          sentimentGreenTextRef.current.textContent = `${greenInt}%`;
        }
      }

      const cam = cameraRef.current;
      const dragSt = dragStateRef.current;
      const ptr = pointerRef.current;

      const prevSize = lastContainerSizeRef.current;
      if (prevSize.w > 0 && Math.abs(width - prevSize.w) > 8 && !dragSt) {
        const ratio = width / prevSize.w;
        const maxPitch = getMaxChartPitch(width);
        const minPitch = Math.max(
          7,
          Math.min(maxPitch, (width * 0.85) / Math.max(10, hist.length + 1))
        );
        const scaledTargetPitch = Math.max(minPitch, Math.min(maxPitch, cam.targetPitch * ratio));
        cam.targetPitch = scaledTargetPitch;
        cam.pitch = Math.max(minPitch, Math.min(maxPitch, cam.pitch * ratio));
        if (cam.autoFollow) {
          const futureCandles = Math.max(8, (width * 0.395) / scaledTargetPitch);
          cam.targetRightTimeMs = rawLive.time + ivMs * futureCandles;
          cam.rightTimeMs = cam.targetRightTimeMs;
        }
      }
      if (prevSize.w !== width || prevSize.h !== height) {
        lastContainerSizeRef.current = { w: width, h: height };
      }

      if (!dragSt) {
        if (Math.abs(cam.vxMs) > 0.5 || Math.abs(cam.vyPrice) > 1e-9) {
          cam.targetRightTimeMs += cam.vxMs;
          cam.targetCenterPrice += cam.vyPrice;
          const damp = Math.pow(0.9, dt * 60);
          cam.vxMs *= damp;
          cam.vyPrice *= damp;
        } else {
          cam.vxMs = 0;
          cam.vyPrice = 0;
        }
      }

      clampCameraTargets(width, height, {
        isScaleY: dragSt?.kind === 'scaleY',
        clampLive: false,
      });

      const lerpFactor = 1 - Math.exp(-15 * dt);
      cam.pitch += (cam.targetPitch - cam.pitch) * lerpFactor;
      cam.rightTimeMs += (cam.targetRightTimeMs - cam.rightTimeMs) * lerpFactor;
      cam.centerPrice += (cam.targetCenterPrice - cam.centerPrice) * lerpFactor;
      cam.priceRange += (cam.targetPriceRange - cam.priceRange) * lerpFactor;

      clampCameraTargets(width, height, {
        isScaleY: dragSt?.kind === 'scaleY',
        clampLive: true,
      });

      const mainHeight = getMainHeight(height);
      const oscHeight = height - mainHeight;

      const pxPerMs = cam.pitch / ivMs;
      const timeToX = (t: number) => width - (cam.rightTimeMs - t) * pxPerMs;
      const topPrice = cam.centerPrice + cam.priceRange / 2;
      const bottomPrice = cam.centerPrice - cam.priceRange / 2;
      const priceToY = (pr: number) => ((topPrice - pr) / cam.priceRange) * mainHeight;

      if (jumpResetTimerRef.current === null) {
        const liveScreenX = timeToX(rawLive.time);
        const hiddenRight = liveScreenX >= width - 4;
        if (hiddenRight !== wasHiddenRightRef.current) {
          wasHiddenRightRef.current = hiddenRight;
          setIsPannedAway(hiddenRight);
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const isLightTheme = cfg.theme === 'light';
      const isTwilightTheme = cfg.theme === 'twilight';
      const chartBgHex = isLightTheme
        ? '#F7F9FC'
        : isTwilightTheme
        ? '#242B40'
        : '#1C1F2D';

      // 1. Background
      ctx.fillStyle = chartBgHex;
      ctx.fillRect(0, 0, width, height);

      if (bgImgRef.current.ready && bgImgRef.current.img) {
        const bgImg = bgImgRef.current.img;
        const imgAspect = bgImg.width / Math.max(1, bgImg.height);
        const boxAspect = width / Math.max(1, height);
        let drawW = width;
        let drawH = height;
        let drawX = 0;
        let drawY = 0;
        if (imgAspect > boxAspect) {
          drawH = height;
          drawW = height * imgAspect;
          drawX = (width - drawW) / 2;
        } else {
          drawW = width;
          drawH = width / imgAspect;
          drawY = (height - drawH) / 2;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0.01, Math.min(1, cfg.chartBackgroundOpacity / 100));
        ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);
        ctx.restore();
      }

      // Grid steps matching screenshot (~8 vertical price rows, 2-candle horizontal intervals at max zoom)
      const targetGridRows = Math.max(6, Math.min(12, Math.round(mainHeight / 85)));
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
      if (p.id === 'usd-pkr' && cam.priceRange >= 0.06 && cam.priceRange <= 0.16) {
        priceGridStep = 0.01;
      } else if (p.id === 'usd-bdt' && cam.priceRange >= 0.12 && cam.priceRange <= 0.32) {
        priceGridStep = 0.02;
      }

      const minTimeGapPx = Math.max(52, Math.min(68, width * 0.056));
      const minStepCandles = Math.ceil(minTimeGapPx / cam.pitch);
      const niceCandleMultiples = [1, 2, 4, 5, 10, 15, 30, 60];
      let timeGridMultiple = 2;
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

      // 2. Grid lines
      const gridAlpha =
        cfg.gridOpacity <= 0 ? 0 : Math.min(0.45, (cfg.gridOpacity / 100) * 0.6);
      if (gridAlpha > 0) {
        ctx.lineWidth = 1;
        ctx.strokeStyle = isLightTheme
          ? `rgba(28, 31, 45, ${gridAlpha})`
          : `rgba(255, 255, 255, ${gridAlpha})`;
        ctx.beginPath();
        for (let t = firstGridTime; t <= cam.rightTimeMs + timeGridMs; t += timeGridMs) {
          const gx = Math.round(timeToX(t)) + 0.5;
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, height);
        }
        for (let pr = firstGridPrice; pr <= topPrice + priceGridStep; pr += priceGridStep) {
          const gy = Math.round(priceToY(pr)) + 0.5;
          if (gy > mainHeight) continue;
          ctx.moveTo(0, gy);
          ctx.lineTo(width, gy);
        }
        ctx.stroke();
      }

      // 2b. 120 FPS Smooth Animated "DEMO" Chart Watermark
      if (accMode === 'demo') {
        ctx.save();
        const wmSize = Math.max(72, Math.min(250, Math.round(width * 0.205)));
        const wmX =
          width * 0.48 +
          Math.sin(tSec * 0.31) * (width * 0.13) +
          Math.sin(tSec * 0.14) * (width * 0.05);
        const wmY =
          mainHeight * 0.50 +
          Math.sin(tSec * 0.58) * (mainHeight * 0.22) +
          Math.cos(tSec * 0.26) * (mainHeight * 0.06);
        ctx.font = `800 ${wmSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isLightTheme
          ? 'rgba(28, 31, 45, 0.018)'
          : 'rgba(255, 255, 255, 0.008)';
        ctx.strokeStyle = isLightTheme
          ? 'rgba(28, 31, 45, 0.06)'
          : 'rgba(255, 255, 255, 0.042)';
        ctx.lineWidth = 1.6;
        ctx.fillText('DEMO', wmX, wmY);
        ctx.strokeText('DEMO', wmX, wmY);
        ctx.restore();
      }

      const rawAll = [...hist, live];
      const allCandles = style === 'heiken' ? toHeikenAshiCandles(rawAll) : rawAll;
      const candleGap =
        cam.pitch >= 20
          ? Math.max(2, Math.min(4, cam.pitch * 0.085))
          : cam.pitch >= 10
          ? Math.max(1.2, cam.pitch * 0.12)
          : Math.max(0.8, cam.pitch * 0.16);
      const candleWidth = Math.max(2, cam.pitch - candleGap);
      const visStartIdx = Math.max(0, lowerBoundTime(allCandles, leftTimeMs - ivMs * 3) - 1);
      const visEndIdx = Math.min(
        allCandles.length - 1,
        lowerBoundTime(allCandles, cam.rightTimeMs + ivMs * 3) + 1
      );

      // Clip main chart region when oscillator sub-pane is active
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, mainHeight);
      ctx.clip();

      // 3. Trend Overlay Indicators
      const collectedHits: IndicatorHitSeries[] = [];
      if (overlaysVisible && userIndicators.length > 0) {
        renderTrendIndicators(
          ctx,
          userIndicators,
          selIndId,
          allCandles,
          visStartIdx,
          visEndIdx,
          timeToX,
          priceToY,
          ivMs,
          collectedHits
        );
      }

      // 3b. Vertical Beginning/End of Trade Lines & Horizontal Current Price Dashed Line (BEHIND candles)
      const liveX = timeToX(live.time);
      const expiryX = timeToX(expiryMs);
      const exactCloseY = priceToY(smoothClose);

      // 3c. Buy / Sell Button Hover Directional Profit-Zone Gradient Overlay anchored to live market price
      if (hz.buyAlpha > 0.002 || hz.sellAlpha > 0.002) {
        const zoneLineY = Math.max(0, Math.min(mainHeight, exactCloseY));
        ctx.save();
        if (hz.buyAlpha > 0.002 && zoneLineY > 0) {
          const buyGrad = ctx.createLinearGradient(0, zoneLineY, 0, 0);
          buyGrad.addColorStop(0, `rgba(15, 175, 89, ${(0.24 * hz.buyAlpha).toFixed(4)})`);
          buyGrad.addColorStop(0.45, `rgba(15, 175, 89, ${(0.11 * hz.buyAlpha).toFixed(4)})`);
          buyGrad.addColorStop(1, `rgba(15, 175, 89, ${(0.025 * hz.buyAlpha).toFixed(4)})`);
          ctx.fillStyle = buyGrad;
          ctx.fillRect(0, 0, width, zoneLineY);

          ctx.strokeStyle = `rgba(15, 175, 89, ${(0.55 * hz.buyAlpha).toFixed(4)})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, zoneLineY);
          ctx.lineTo(width, zoneLineY);
          ctx.stroke();
        }
        if (hz.sellAlpha > 0.002 && zoneLineY < mainHeight) {
          const sellGrad = ctx.createLinearGradient(0, zoneLineY, 0, mainHeight);
          sellGrad.addColorStop(0, `rgba(236, 85, 67, ${(0.26 * hz.sellAlpha).toFixed(4)})`);
          sellGrad.addColorStop(0.45, `rgba(236, 85, 67, ${(0.12 * hz.sellAlpha).toFixed(4)})`);
          sellGrad.addColorStop(1, `rgba(236, 85, 67, ${(0.03 * hz.sellAlpha).toFixed(4)})`);
          ctx.fillStyle = sellGrad;
          ctx.fillRect(0, zoneLineY, width, mainHeight - zoneLineY);

          ctx.strokeStyle = `rgba(236, 85, 67, ${(0.55 * hz.sellAlpha).toFixed(4)})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, zoneLineY);
          ctx.lineTo(width, zoneLineY);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.strokeStyle = isLightTheme
        ? 'rgba(28, 31, 45, 0.29)'
        : 'rgba(220, 226, 240, 0.42)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(Math.round(liveX) + 0.5, 0);
      ctx.lineTo(Math.round(liveX) + 0.5, mainHeight);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = isLightTheme
        ? 'rgba(28, 31, 45, 0.14)'
        : 'rgba(255, 255, 255, 0.19)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(expiryX) + 0.5, 0);
      ctx.lineTo(Math.round(expiryX) + 0.5, mainHeight);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = isLightTheme
        ? 'rgba(28, 31, 45, 0.55)'
        : 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, exactCloseY);
      ctx.lineTo(width, exactCloseY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 4. Candlesticks / Bars / Area
      let visibleMaxHigh = -Infinity;
      let visibleMaxHighX = 0;
      let visibleMaxHighY = 0;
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
          const grad = ctx.createLinearGradient(0, 0, 0, mainHeight);
          grad.addColorStop(0, 'rgba(0, 149, 255, 0.35)');
          grad.addColorStop(1, 'rgba(0, 149, 255, 0.02)');
          ctx.beginPath();
          ctx.moveTo(pts[0].x, mainHeight);
          pts.forEach((pt) => ctx.lineTo(pt.x, pt.y));
          ctx.lineTo(pts[pts.length - 1].x, mainHeight);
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
          const color = isBull ? cfg.upCandleColor : cfg.downCandleColor;
          const yHigh = priceToY(c.high);
          const yLow = priceToY(c.low);
          const yOpen = priceToY(c.open);
          const yClose = priceToY(c.close);

          if (cx > 24 && cx < width - 70) {
            if (c.high > visibleMaxHigh) {
              visibleMaxHigh = c.high;
              visibleMaxHighX = cx;
              visibleMaxHighY = yHigh;
            }
            if (c.low < visibleMinLow) {
              visibleMinLow = c.low;
              visibleMinLowX = cx;
              visibleMinLowY = yLow;
            }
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
            ctx.strokeStyle = color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(Math.round(cx) + 0.5, yHigh);
            ctx.lineTo(Math.round(cx) + 0.5, yLow);
            ctx.stroke();

            const topY = Math.min(yOpen, yClose);
            const bodyH = Math.max(1, Math.abs(yClose - yOpen));
            const leftX = cx - candleWidth / 2;

            if (style === 'hollow' && isBull) {
              ctx.fillStyle = chartBgHex;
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

      // 4b. VIP Candlestick BUY / SELL Signals (100% Locked to Candle Coordinates — pans/zooms & clips smoothly)
      if (vipCfg?.enabled && sigList && sigList.length > 0) {
        const sigByCandleTime = new Map<number, CandleSignal>();
        for (const sg of sigList) {
          if (sg.pairId !== p.id) continue;
          if (liveNowMs < sg.triggerAtMs) continue;
          if (!vipCfg.showHistoricalSignals && sg.isHistorical) continue;
          sigByCandleTime.set(sg.signalCandleTime, sg);
        }

        if (sigByCandleTime.size > 0) {
          for (let i = visStartIdx; i <= visEndIdx; i++) {
            const c = allCandles[i];
            const sg = sigByCandleTime.get(c.time);
            if (!sg) continue;

            const sx = timeToX(c.time);
            if (sx < -80 || sx > width + 80) continue;

            const isBuySig = sg.direction === 'buy';
            const isLiveSignal = sg.signalCandleTime === live.time;
            const sigColor = isBuySig ? '#0FAF59' : '#EC5543';
            const badgeH = 19;
            const showLabel = vipCfg.showDirectionText;
            const labelText = isBuySig ? 'BUY' : 'SELL';

            const anchorY = isBuySig ? priceToY(c.low) + 18 : priceToY(c.high) - 18;
            if (anchorY < -40 || anchorY > mainHeight + 40) continue;

            ctx.save();
            ctx.font = '800 9.5px "Roboto", "Plus Jakarta Sans", sans-serif';
            const textW = showLabel ? ctx.measureText(labelText).width : 0;
            const badgeW = showLabel ? Math.ceil(22 + textW + 7) : 20;

            const bx = sx - badgeW / 2;
            const by = anchorY - badgeH / 2;

            // Subtle pulsing glow when signal is active on the running candle
            if (isLiveSignal) {
              const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(tSec * 5.2));
              ctx.shadowColor = isBuySig
                ? `rgba(15, 175, 89, ${(0.35 * pulse).toFixed(2)})`
                : `rgba(236, 85, 67, ${(0.35 * pulse).toFixed(2)})`;
              ctx.shadowBlur = 10;
            } else {
              ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
              ctx.shadowBlur = 5;
              ctx.shadowOffsetY = 1.5;
            }

            // Connector pointer triangle toward the candle
            ctx.fillStyle = sigColor;
            ctx.beginPath();
            if (isBuySig) {
              ctx.moveTo(sx - 4, by + 1);
              ctx.lineTo(sx, by - 5);
              ctx.lineTo(sx + 4, by + 1);
            } else {
              ctx.moveTo(sx - 4, by + badgeH - 1);
              ctx.lineTo(sx, by + badgeH + 5);
              ctx.lineTo(sx + 4, by + badgeH - 1);
            }
            ctx.closePath();
            ctx.fill();

            // Pill background
            drawRoundedBox(ctx, bx, by, badgeW, badgeH, showLabel ? 4.5 : 9.5);
            ctx.fillStyle = sigColor;
            ctx.fill();

            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
            ctx.shadowOffsetY = 0;

            if (isLiveSignal) {
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
              ctx.lineWidth = 1.1;
              ctx.stroke();
            }

            // Inner white circle icon + direction arrow
            const iconCx = showLabel ? bx + 10.5 : bx + badgeW / 2;
            const iconCy = anchorY;
            ctx.beginPath();
            ctx.arc(iconCx, iconCy, 6.2, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
            ctx.fill();

            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.45;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            if (isBuySig) {
              ctx.moveTo(iconCx, iconCy + 3);
              ctx.lineTo(iconCx, iconCy - 3);
              ctx.moveTo(iconCx - 2.4, iconCy - 0.6);
              ctx.lineTo(iconCx, iconCy - 3);
              ctx.lineTo(iconCx + 2.4, iconCy - 0.6);
            } else {
              ctx.moveTo(iconCx, iconCy - 3);
              ctx.lineTo(iconCx, iconCy + 3);
              ctx.moveTo(iconCx - 2.4, iconCy + 0.6);
              ctx.lineTo(iconCx, iconCy + 3);
              ctx.lineTo(iconCx + 2.4, iconCy + 0.6);
            }
            ctx.stroke();

            // Bold BUY / SELL text
            if (showLabel) {
              ctx.fillStyle = '#FFFFFF';
              ctx.textAlign = 'left';
              ctx.textBaseline = 'middle';
              ctx.fillText(labelText, bx + 19.5, anchorY + 0.5);
            }
            ctx.restore();
          }
        }
      }

      // 5. All 23 User Drawings + Live Rubber-Band Preview
      if (overlaysVisible) {
        for (const d of userDrawings) {
          drawSingleDrawing(
            ctx,
            d,
            d.id === selDrawId,
            timeToX,
            priceToY,
            width,
            mainHeight,
            p.decimals,
            ivMs
          );
        }
      }

      const pending = pendingPointsRef.current;
      if (pending.length > 0 && ptr.inside) {
        const hoverData = screenToData(ptr.hoverX, ptr.hoverY, width, height);
        const previewD: ChartDrawing = {
          id: 'preview',
          type: latestRef.current.drawingTool === 'none' ? 'trendline' : latestRef.current.drawingTool,
          t1: pending[0].t,
          p1: pending[0].p,
          t2: pending[1]?.t ?? hoverData.timeMs,
          p2: pending[1]?.p ?? hoverData.price,
          t3: pending.length >= 2 ? hoverData.timeMs : undefined,
          p3: pending.length >= 2 ? hoverData.price : undefined,
          color: '#26CA00',
          lineWidth: 1.5,
          lineStyle: 'dashed',
        };
        drawSingleDrawing(
          ctx,
          previewD,
          true,
          timeToX,
          priceToY,
          width,
          mainHeight,
          p.decimals,
          ivMs
        );
      }

      // 6. Beginning / End of trade top labels (below 60px floating pair tabs on desktop)
      const isDesktopChart = typeof window !== 'undefined' ? window.innerWidth >= 768 : width >= 700;
      const tradeLabelY = isDesktopChart ? 72 : 20;
      ctx.save();
      ctx.globalAlpha = 0.8;
      ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = isLightTheme ? '#5A647E' : '#6D7691';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(trText('beginningOfTrade'), liveX - 8, tradeLabelY);
      ctx.beginPath();
      ctx.moveTo(liveX - 5, tradeLabelY - 3);
      ctx.lineTo(liveX - 1, tradeLabelY);
      ctx.lineTo(liveX - 5, tradeLabelY + 3);
      ctx.closePath();
      ctx.fillStyle = isLightTheme ? '#677391' : '#7E87A3';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(expiryX + 5, tradeLabelY - 3);
      ctx.lineTo(expiryX + 1, tradeLabelY);
      ctx.lineTo(expiryX + 5, tradeLabelY + 3);
      ctx.closePath();
      ctx.fillStyle = isLightTheme ? '#677391' : '#7E87A3';
      ctx.fill();

      ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = isLightTheme ? '#5A647E' : '#7A839E';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(trText('endOfTrade'), expiryX + 9, tradeLabelY);

      const remainingTradeSec = Math.max(0, Math.ceil((expiryMs - liveNowMs) / 1000));
      ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = isLightTheme ? '#3E4760' : '#9BA4BF';
      ctx.fillText(formatMmSs(remainingTradeSec), expiryX + 9, tradeLabelY + 13);
      ctx.restore();

      // 8. Active Open Trades — Short Order Icon (candle middle -> next candle opening) or 40%-Compact Capsule Pill
      for (const tr of trades) {
        if (tr.pairId !== p.id || tr.status !== 'open') continue;
        const ty = priceToY(tr.entryPrice);
        if (ty < -30 || ty > mainHeight + 30) continue;

        const candleOpenMs = Math.floor(tr.openTime / ivMs) * ivMs;
        const tx = timeToX(candleOpenMs);
        const nextCandleX = timeToX(candleOpenMs + ivMs);
        const dot2X = nextCandleX;
        const lineEndX = Math.max(dot2X, width);

        const isBuy = tr.direction === 'buy';
        const trColor = isBuy ? '#0FAF59' : '#EC5543';
        const trFadeColor = isBuy ? 'rgba(15, 175, 89, 0.42)' : 'rgba(236, 85, 67, 0.42)';
        const isShortMode = Boolean(cfg.shortOrderLabel);

        ctx.save();
        if (isShortMode) {
          const iconR = 5.25;
          // Subtle thin line stub to the left of the icon & continuation ray right of Dot 2
          ctx.strokeStyle = trFadeColor;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(Math.max(0, tx - iconR - 3.5), ty);
          ctx.lineTo(Math.max(0, tx), ty);
          if (lineEndX > dot2X) {
            ctx.moveTo(Math.max(0, dot2X), ty);
            ctx.lineTo(lineEndX, ty);
          }
          ctx.stroke();

          // Solid 1.5px line from trade icon (candle middle) to next candle opening line
          ctx.strokeStyle = trColor;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(Math.max(0, tx), ty);
          ctx.lineTo(Math.max(0, dot2X), ty);
          ctx.stroke();

          // Dot 2 on next candle opening line — White core + colored ring
          if (dot2X >= -6 && dot2X <= width + 6) {
            ctx.beginPath();
            ctx.arc(dot2X, ty, 2.4, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
            ctx.lineWidth = 1.4;
            ctx.strokeStyle = trColor;
            ctx.stroke();
          }

          // Circular Up/Down trade icon centered right in the middle of the candle (30% smaller)
          if (tx >= -16 && tx <= width + 16) {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
            ctx.shadowBlur = 4.2;
            ctx.shadowOffsetY = 1.1;
            ctx.beginPath();
            ctx.arc(tx, ty, iconR, 0, Math.PI * 2);
            ctx.fillStyle = trColor;
            ctx.fill();

            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
            ctx.shadowOffsetY = 0;

            const arrowStem = 2.45;
            const arrowWingX = 1.9;
            const arrowWingY = 0.5;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.25;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            if (isBuy) {
              ctx.moveTo(tx, ty + arrowStem);
              ctx.lineTo(tx, ty - arrowStem);
              ctx.moveTo(tx - arrowWingX, ty - arrowWingY);
              ctx.lineTo(tx, ty - arrowStem);
              ctx.lineTo(tx + arrowWingX, ty - arrowWingY);
            } else {
              ctx.moveTo(tx, ty - arrowStem);
              ctx.lineTo(tx, ty + arrowStem);
              ctx.moveTo(tx - arrowWingX, ty + arrowWingY);
              ctx.lineTo(tx, ty + arrowStem);
              ctx.lineTo(tx + arrowWingX, ty + arrowWingY);
            }
            ctx.stroke();
          }
        } else {
          // Thin continuation line from Dot 2 rightward
          if (lineEndX > dot2X) {
            ctx.strokeStyle = trFadeColor;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(Math.max(0, dot2X), ty);
            ctx.lineTo(lineEndX, ty);
            ctx.stroke();
          }

          // Solid bridge between entry Dot 1 (candle middle) and Dot 2 (next candle opening line)
          ctx.strokeStyle = trColor;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(Math.max(0, tx), ty);
          ctx.lineTo(Math.max(0, dot2X), ty);
          ctx.stroke();

          // Dot 1 (Candle Middle) & Dot 2 (Next Candle Opening) — 40% reduced white core + colored ring
          const dotR = 2.4;
          const dotStrokeW = 1.4;
          for (const dx of [tx, dot2X]) {
            if (dx >= -6 && dx <= width + 6) {
              ctx.beginPath();
              ctx.arc(dx, ty, dotR, 0, Math.PI * 2);
              ctx.fillStyle = '#FFFFFF';
              ctx.fill();
              ctx.lineWidth = dotStrokeW;
              ctx.strokeStyle = trColor;
              ctx.stroke();
            }
          }

          // Existing capsule pill scaled down by 40% (with arrow + amount + live countdown)
          const remSec = Math.max(0, Math.ceil((tr.expiryTime - liveNowMs) / 1000));
          const formattedAmt = Number.isInteger(tr.amount)
            ? tr.amount.toLocaleString('en-US')
            : tr.amount.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              });
          const amtText = `${formattedAmt} ${curSymbol}`;
          const timerText = formatMmSs(remSec);

          const amtFont = '700 7.5px "Plus Jakarta Sans", sans-serif';
          const timerFont = '600 6.8px "Plus Jakarta Sans", sans-serif';

          ctx.font = amtFont;
          const amtW = ctx.measureText(amtText).width;
          ctx.font = timerFont;
          const timerW = ctx.measureText(timerText).width;

          const pillH = 14.5;
          const iconR = 4.5;
          const leftPad = 2.8;
          const rightPad = 5.2;
          const gapAfterIcon = 3.4;
          const gapBeforeTimer = 2.8;
          const dotGap = 4.2;
          const pillW =
            leftPad + iconR * 2 + gapAfterIcon + amtW + gapBeforeTimer + timerW + rightPad;
          const pillX = Math.max(6, Math.min(width - pillW - 86, tx - pillW - dotGap));
          const pillY = ty - pillH / 2;

          ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
          ctx.shadowBlur = 5;
          ctx.shadowOffsetY = 1.2;
          drawRoundedBox(ctx, pillX, pillY, pillW, pillH, pillH / 2);
          ctx.fillStyle = trColor;
          ctx.fill();

          ctx.shadowColor = 'transparent';
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;

          // Translucent white circular arrow badge inside left of pill
          const icx = pillX + leftPad + iconR;
          const icy = ty;
          ctx.beginPath();
          ctx.arc(icx, icy, iconR, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.fill();

          const arrowStem = 2.1;
          const arrowWingX = 1.6;
          const arrowWingY = 0.5;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.1;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          if (isBuy) {
            ctx.moveTo(icx, icy + arrowStem);
            ctx.lineTo(icx, icy - arrowStem);
            ctx.moveTo(icx - arrowWingX, icy - arrowWingY);
            ctx.lineTo(icx, icy - arrowStem);
            ctx.lineTo(icx + arrowWingX, icy - arrowWingY);
          } else {
            ctx.moveTo(icx, icy - arrowStem);
            ctx.lineTo(icx, icy + arrowStem);
            ctx.moveTo(icx - arrowWingX, icy + arrowWingY);
            ctx.lineTo(icx, icy + arrowStem);
            ctx.lineTo(icx + arrowWingX, icy + arrowWingY);
          }
          ctx.stroke();

          // Bold white Amount + Currency
          const amtX = pillX + leftPad + iconR * 2 + gapAfterIcon;
          ctx.font = amtFont;
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(amtText, amtX, ty + 0.4);

          // Live countdown timer inside pill
          ctx.font = timerFont;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
          ctx.fillText(timerText, amtX + amtW + gapBeforeTimer, ty + 0.4);
        }
        ctx.restore();
      }

      // 8b. Recently Settled Trade Vertical Line & "RESULT (P/L)" Speech Bubble (Screenshot 093716)
      const hitboxes: Array<{ tradeId: string; x: number; y: number; w: number; h: number }> = [];
      if (!cfg.hideTradeResults && settledOverlaysRef.current.length > 0) {
        settledOverlaysRef.current = settledOverlaysRef.current.filter(
          (item) => nowPerf - item.settledPerfMs < 9500
        );
        for (const item of settledOverlaysRef.current) {
          const tr = item.trade;
          if (
            tr.pairId !== p.id ||
            (tr.accountMode ?? 'live') !== accMode ||
            dismissedResultIdsRef.current.has(tr.id)
          )
            continue;

          const closeX = timeToX(tr.expiryTime);
          if (closeX < -40 || closeX > width + 40) continue;

          const rawCloseY = priceToY(tr.closePrice ?? tr.entryPrice);
          const closeY = Math.max(24, Math.min(mainHeight - 24, rawCloseY));
          const isWon = tr.status === 'won';
          const resColor = isWon ? '#0FAF59' : '#EC5543';
          const isDraw = tr.profit === 0 && tr.closePrice === tr.entryPrice;
          const returnAmt = isWon ? tr.amount + (tr.profit ?? 0) : isDraw ? tr.amount : 0;
          const valStr = isWon
            ? `+${returnAmt.toFixed(2)} ${curSymbol}`
            : `${returnAmt.toFixed(2)} ${curSymbol}`;

          ctx.save();
          // Vertical colored result line across chart height
          ctx.strokeStyle = resColor;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(Math.round(closeX) + 0.5, 0);
          ctx.lineTo(Math.round(closeX) + 0.5, mainHeight);
          ctx.stroke();

          // Speech-bubble box dimensions
          ctx.font = '700 14.5px "JetBrains Mono", "Plus Jakarta Sans", sans-serif';
          const valW = ctx.measureText(valStr).width;
          const boxW = Math.max(128, valW + 34);
          const boxH = 50;
          const placeLeft = closeX - boxW - 14 >= 8;
          const boxX = placeLeft ? closeX - boxW - 12 : closeX + 12;
          const boxY = Math.max(10, Math.min(mainHeight - boxH - 12, closeY - 14));

          ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 3;
          drawRoundedBox(ctx, boxX, boxY, boxW, boxH, 5);
          ctx.fillStyle = resColor;
          ctx.fill();

          // Pointer triangle toward close dot
          const tipY = Math.max(boxY + 10, Math.min(boxY + boxH - 10, closeY));
          ctx.beginPath();
          if (placeLeft) {
            ctx.moveTo(boxX + boxW - 1, tipY - 5);
            ctx.lineTo(boxX + boxW + 6, tipY);
            ctx.lineTo(boxX + boxW - 1, tipY + 5);
          } else {
            ctx.moveTo(boxX + 1, tipY - 5);
            ctx.lineTo(boxX - 6, tipY);
            ctx.lineTo(boxX + 1, tipY + 5);
          }
          ctx.closePath();
          ctx.fill();

          ctx.shadowColor = 'transparent';
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;

          // "RESULT (P/L)" header
          ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText('RESULT (P/L)', boxX + 10, boxY + 8);

          // Top-right '×' dismiss icon
          const xCx = boxX + boxW - 13;
          const xCy = boxY + 13;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(xCx - 3.2, xCy - 3.2);
          ctx.lineTo(xCx + 3.2, xCy + 3.2);
          ctx.moveTo(xCx + 3.2, xCy - 3.2);
          ctx.lineTo(xCx - 3.2, xCy + 3.2);
          ctx.stroke();

          hitboxes.push({
            tradeId: tr.id,
            x: boxX + boxW - 24,
            y: boxY,
            w: 24,
            h: 24,
          });

          // Bold result payout
          ctx.font = '700 14.5px "JetBrains Mono", "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'bottom';
          ctx.fillText(valStr, boxX + 10, boxY + boxH - 8);

          // Close dot on vertical line
          ctx.beginPath();
          ctx.arc(closeX, closeY, 3.6, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = resColor;
          ctx.stroke();

          ctx.restore();
        }
      }
      resultCloseHitboxesRef.current = hitboxes;

      // 9. Hover Crosshair lines
      if (ptr.inside && ptr.hoverX >= 0 && ptr.hoverY >= 0) {
        ctx.save();
        ctx.strokeStyle = isLightTheme
          ? 'rgba(28, 31, 45, 0.25)'
          : 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, Math.round(ptr.hoverY) + 0.5);
        ctx.lineTo(width, Math.round(ptr.hoverY) + 0.5);
        ctx.moveTo(Math.round(ptr.hoverX) + 0.5, 0);
        ctx.lineTo(Math.round(ptr.hoverX) + 0.5, mainHeight);
        ctx.stroke();
        ctx.restore();
      }

      // End main chart clip
      ctx.restore();

      // 9b. Oscillator Sub-Pane (bottom)
      if (overlaysVisible && oscHeight > 20) {
        renderOscillatorPane(
          ctx,
          userIndicators,
          selIndId,
          allCandles,
          visStartIdx,
          visEndIdx,
          timeToX,
          width,
          mainHeight,
          oscHeight,
          ivMs,
          isLightTheme,
          collectedHits
        );
      }
      indicatorHitsRef.current = collectedHits;

      // 10. Right Price & Bottom Time Round Numbers Overlay
      const gradRgb = isLightTheme ? '247, 249, 252' : isTwilightTheme ? '36, 43, 64' : '28, 31, 45';
      const rightGrad = ctx.createLinearGradient(width - 78, 0, width, 0);
      rightGrad.addColorStop(0, `rgba(${gradRgb}, 0)`);
      rightGrad.addColorStop(0.35, `rgba(${gradRgb}, 0.42)`);
      rightGrad.addColorStop(1, `rgba(${gradRgb}, 0.68)`);
      ctx.fillStyle = rightGrad;
      ctx.fillRect(width - 78, 0, 78, mainHeight);

      const bottomGrad = ctx.createLinearGradient(0, height - 30, 0, height);
      bottomGrad.addColorStop(0, `rgba(${gradRgb}, 0)`);
      bottomGrad.addColorStop(0.4, `rgba(${gradRgb}, 0.48)`);
      bottomGrad.addColorStop(1, `rgba(${gradRgb}, 0.75)`);
      ctx.fillStyle = bottomGrad;
      ctx.fillRect(0, height - 30, width, 30);

      ctx.save();
      ctx.globalAlpha = 0.86;
      ctx.font = '500 11px "Roboto", Arial, Helvetica, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      if (!cfg.performanceMode && !isLightTheme) {
        ctx.shadowColor = 'rgba(14, 17, 26, 0.9)';
        ctx.shadowBlur = 4;
      }
      ctx.fillStyle = isLightTheme ? '#4A546E' : '#C4CCDC';
      for (let pr = firstGridPrice; pr <= topPrice + priceGridStep; pr += priceGridStep) {
        const gy = priceToY(pr);
        if (gy < 14 || gy > mainHeight - 16) continue;
        ctx.fillText(pr.toFixed(p.decimals), width - 10, gy);
      }
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.86;
      ctx.font = '500 11px "Roboto", Arial, Helvetica, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (!cfg.performanceMode && !isLightTheme) {
        ctx.shadowColor = 'rgba(14, 17, 26, 0.9)';
        ctx.shadowBlur = 4;
      }
      for (let t = firstGridTime; t <= cam.rightTimeMs + timeGridMs; t += timeGridMs) {
        const gx = timeToX(t);
        if (gx < 26 || gx > width - 66) continue;
        const lbl = formatAxisTimeLabel(t, nowMs, cfg.timezoneOffsetMin);
        ctx.fillStyle = lbl.isDayBoundary
          ? isLightTheme
            ? '#1C1F2D'
            : '#E2E8F5'
          : isLightTheme
          ? '#4A546E'
          : '#C4CCDC';
        ctx.fillText(lbl.text, gx, height - 12);
      }
      ctx.restore();

      // 11. Floating Badges (Highest High & Lowest Low visible candle badges — compact & 30% reduced opacity)
      if (visibleMaxHigh > -Infinity && visibleMaxHighY > (isDesktopChart ? 72 : 24) && visibleMaxHighY < mainHeight - 24) {
        const highStr = visibleMaxHigh.toFixed(p.decimals);
        ctx.save();
        ctx.globalAlpha = 0.7;
        ctx.font = '500 9.5px "Roboto", Arial, Helvetica, sans-serif';
        const hw = ctx.measureText(highStr).width + 10;
        drawRoundedBox(ctx, visibleMaxHighX - hw / 2, visibleMaxHighY - 20, hw, 15, 3);
        ctx.fillStyle = 'rgba(45, 51, 70, 0.94)';
        ctx.fill();
        ctx.fillStyle = '#A8B0C6';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(highStr, visibleMaxHighX, visibleMaxHighY - 12.5);
        ctx.restore();
      }

      if (visibleMinLow < Infinity && visibleMinLowY > 24 && visibleMinLowY < mainHeight - 24) {
        const lowStr = visibleMinLow.toFixed(p.decimals);
        ctx.save();
        ctx.globalAlpha = 0.7;
        ctx.font = '500 9.5px "Roboto", Arial, Helvetica, sans-serif';
        const lw = ctx.measureText(lowStr).width + 10;
        drawRoundedBox(ctx, visibleMinLowX - lw / 2, visibleMinLowY + 5, lw, 15, 3);
        ctx.fillStyle = 'rgba(45, 51, 70, 0.94)';
        ctx.fill();
        ctx.fillStyle = '#A8B0C6';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lowStr, visibleMinLowX, visibleMinLowY + 12.5);
        ctx.restore();
      }

      // Live Candle Countdown Pill matching uploaded MP4 video (clean oval numerals, exact 1s tick, rides on price line)
      const candleElapsedMs = Math.max(0, liveNowMs - live.time);
      const candleRemSec = Math.max(
        0,
        Math.floor((ivMs - 1 - (candleElapsedMs % ivMs)) / 1000)
      );
      const candleTimerText = formatMmSs(candleRemSec);
      const timerX = liveX + candleWidth / 2 + Math.max(14, Math.round(candleWidth * 0.42));
      const timerY = Math.max(14, Math.min(mainHeight - 14, exactCloseY));
      if (timerX > 10 && timerX < width - 70 && exactCloseY > 6 && exactCloseY < mainHeight - 6) {
        ctx.save();
        ctx.font = '600 9.5px "Plus Jakarta Sans", -apple-system, sans-serif';
        const tw = Math.ceil(ctx.measureText('00:00').width) + 10;
        const th = 16;
        drawRoundedBox(ctx, timerX, timerY - th / 2, tw, th, 3);
        ctx.fillStyle = isLightTheme ? '#E3E8F2' : '#30364A';
        ctx.fill();
        ctx.fillStyle = isLightTheme ? '#1C1F2D' : '#DCE2F0';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(candleTimerText, timerX + tw / 2, timerY + 0.5);
        ctx.restore();
      }

      if (exactCloseY > 10 && exactCloseY < mainHeight - 10) {
        const priceLabel = curPrice.toFixed(p.decimals);
        ctx.save();
        ctx.font = '700 11px "Roboto", Arial, Helvetica, sans-serif';
        const pw = ctx.measureText(priceLabel).width + 14;
        const px = width - pw - 4;
        drawRoundedBox(ctx, px, exactCloseY - 10, pw, 20, 4);
        ctx.fillStyle = '#0095FF';
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(priceLabel, px + pw / 2, exactCloseY + 0.5);
        ctx.restore();
      }

      if (ptr.inside && ptr.hoverX >= 0 && ptr.hoverY >= 0 && ptr.hoverY <= mainHeight) {
        const hoverData = screenToData(ptr.hoverX, ptr.hoverY, width, height);
        const hPriceStr = hoverData.price.toFixed(p.decimals);
        const hTimeStr = formatTzHms(hoverData.timeMs, cfg.timezoneOffsetMin);

        ctx.save();
        ctx.font = '700 11px "Roboto", Arial, Helvetica, sans-serif';
        const hpw = ctx.measureText(hPriceStr).width + 14;
        const hpx = width - hpw - 4;
        const hy = Math.max(12, Math.min(mainHeight - 12, ptr.hoverY));

        drawRoundedBox(ctx, hpx, hy - 10, hpw, 20, 3);
        ctx.fillStyle = '#F2F4F8';
        ctx.fill();
        ctx.fillStyle = '#1C1F2D';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(hPriceStr, hpx + hpw / 2, hy + 0.5);

        const bellX = hpx - 23;
        drawRoundedBox(ctx, bellX, hy - 10, 20, 20, 3);
        ctx.fillStyle = '#F2F4F8';
        ctx.fill();
        ctx.strokeStyle = '#1C1F2D';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bellX + 10, hy - 1, 3.5, Math.PI, 0, false);
        ctx.lineTo(bellX + 14.5, hy + 3.5);
        ctx.lineTo(bellX + 5.5, hy + 3.5);
        ctx.closePath();
        ctx.stroke();

        const htw = ctx.measureText(hTimeStr).width + 14;
        const htx = Math.max(htw / 2 + 4, Math.min(width - htw / 2 - 4, ptr.hoverX));
        drawRoundedBox(ctx, htx - htw / 2, height - 22, htw, 19, 3);
        ctx.fillStyle = '#F2F4F8';
        ctx.fill();
        ctx.fillStyle = '#1C1F2D';
        ctx.fillText(hTimeStr, htx, height - 12);
        ctx.restore();
      }

      // Sync Floating Edit Toolbar DOM Position smoothly at 120 FPS (unless manually dragged)
      if (toolbarRef.current && overlaysVisible) {
        const tb = toolbarRef.current;
        let anchorX: number | null = null;
        let anchorY: number | null = null;
        if (selDrawId) {
          const sd = userDrawings.find((d) => d.id === selDrawId);
          if (sd) {
            const pts = getDrawingAnchorCoords(sd, timeToX, priceToY, width);
            const avgX = pts.reduce((a, b) => a + b.x, 0) / pts.length;
            const minY = Math.min(...pts.map((b) => b.y));
            anchorX = avgX;
            anchorY = minY - 48;
          }
        } else if (selIndId) {
          const hit = collectedHits.find((h) => h.id === selIndId);
          if (hit && hit.points.length > 0) {
            const mid = hit.points[Math.floor(hit.points.length * 0.55)];
            anchorX = mid.x;
            anchorY = mid.y - 48;
          } else {
            anchorX = width * 0.36;
            anchorY = 112;
          }
        }
        if (anchorX !== null && anchorY !== null && !tb.dataset.manualPos) {
          const tx = Math.max(12, Math.min(width - 265, anchorX - 115));
          const ty = Math.max(110, Math.min(height - 90, anchorY));
          tb.style.transform = `translate3d(${Math.round(tx)}px, ${Math.round(ty)}px, 0)`;
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [screenToData, getMainHeight, clampCameraTargets]);

  // Pointer Down: Hit-test result close buttons, drawings, handles, oscillator divider, indicators, or pan/scale
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const mainH = getMainHeight(rect.height);

    // 0. Check "RESULT (P/L)" on-chart bubble '×' close button
    for (const hb of resultCloseHitboxesRef.current) {
      if (x >= hb.x && x <= hb.x + hb.w && y >= hb.y && y <= hb.y + hb.h) {
        dismissedResultIdsRef.current.add(hb.tradeId);
        return;
      }
    }

    // Quick alert bell
    if (x > rect.width - 96 && x < rect.width - 58 && pointerRef.current.inside && y <= mainH) {
      const { price } = screenToData(x, y, rect.width, rect.height);
      onAddAlert(price);
      return;
    }

    // Manual Drawing Tool Placement Mode
    if (drawingTool !== 'none') {
      const { timeMs, price } = screenToData(x, y, rect.width, rect.height);
      const def = DRAWING_TOOLS_LIST.find((d) => d.type === drawingTool);
      const needed = def?.anchorCount ?? 2;

      if (needed === 1) {
        const newD: ChartDrawing = {
          id: `drw-${Date.now()}`,
          type: drawingTool,
          t1: timeMs,
          p1: price,
          color: '#26CA00',
          lineWidth: 1,
          lineStyle: 'solid',
          visible: true,
        };
        onAddDrawing(newD, true);
        onSelectDrawingTool('none');
        return;
      }

      const nextPts = [...pendingPointsRef.current, { t: timeMs, p: price }];
      if (nextPts.length < needed) {
        pendingPointsRef.current = nextPts;
        return;
      }

      const newD: ChartDrawing = {
        id: `drw-${Date.now()}`,
        type: drawingTool,
        t1: nextPts[0].t,
        p1: nextPts[0].p,
        t2: nextPts[1].t,
        p2: nextPts[1].p,
        t3: nextPts[2]?.t,
        p3: nextPts[2]?.p,
        color: '#26CA00',
        lineWidth: 1,
        lineStyle: 'solid',
        visible: true,
      };
      pendingPointsRef.current = [];
      onAddDrawing(newD, true);
      onSelectDrawingTool('none');
      return;
    }

    const cam = cameraRef.current;
    const iv = TIMEFRAME_MS[timeframe];
    const pxPerMs = cam.pitch / iv;
    const timeToX = (t: number) => rect.width - (cam.rightTimeMs - t) * pxPerMs;
    const topPrice = cam.centerPrice + cam.priceRange / 2;
    const priceToY = (pr: number) => ((topPrice - pr) / cam.priceRange) * mainH;

    // 1. Check Oscillator Divider resize handle
    const hasOsc =
      allOverlaysVisible &&
      liveIndicatorsRef.current.some((ind) => ind.category === 'oscillator' && ind.visible);
    if (hasOsc && Math.abs(y - mainH) <= 8) {
      canvas.setPointerCapture(e.pointerId);
      dragStateRef.current = {
        kind: 'oscDivider',
        startY: y,
        startH: rect.height - mainH,
      };
      canvas.style.cursor = 'ns-resize';
      return;
    }

    // 2. Check User Drawings (handles & bodies)
    if (allOverlaysVisible && liveDrawingsRef.current.length > 0) {
      const hitDraw = hitTestDrawings(
        liveDrawingsRef.current,
        x,
        y,
        timeToX,
        priceToY,
        rect.width,
        mainH
      );
      if (hitDraw) {
        onSelectDrawing(hitDraw.id, false);
        const found = liveDrawingsRef.current.find((d) => d.id === hitDraw.id);
        if (found && !found.locked) {
          const { timeMs, price } = screenToData(x, y, rect.width, rect.height);
          canvas.setPointerCapture(e.pointerId);
          dragStateRef.current = {
            kind: 'drawing',
            id: found.id,
            handleIndex: hitDraw.handleIndex,
            startTimeMs: timeMs,
            startPrice: price,
            orig: { ...found },
          };
          canvas.style.cursor = 'grabbing';
        }
        return;
      }
    }

    // 3. Check User Indicators (trend overlay lines OR oscillator pane)
    if (allOverlaysVisible && indicatorHitsRef.current.length > 0) {
      const hitIndId = hitTestIndicators(indicatorHitsRef.current, x, y);
      if (hitIndId) {
        onSelectIndicator(hitIndId, false);
        const foundInd = liveIndicatorsRef.current.find((ind) => ind.id === hitIndId);
        if (foundInd && !foundInd.locked) {
          const { timeMs, price } = screenToData(x, y, rect.width, rect.height);
          canvas.setPointerCapture(e.pointerId);
          dragStateRef.current = {
            kind: 'indicator',
            id: foundInd.id,
            category: foundInd.category,
            startX: x,
            startY: y,
            startTimeMs: timeMs,
            startPrice: price,
            origPriceOffset: foundInd.priceOffset ?? 0,
            origBarOffset: foundInd.barOffset ?? 0,
          };
          canvas.style.cursor = 'grabbing';
        }
        return;
      }
    }

    // Clicking empty canvas clears selection & popovers
    if (selectedDrawingId) onSelectDrawing(null);
    if (selectedIndicatorId) onSelectIndicator(null);
    setOpenMenu(null);
    setToolbarSubMenu(null);

    canvas.setPointerCapture(e.pointerId);
    pointerRef.current.lastX = x;
    pointerRef.current.lastY = y;
    cameraRef.current.vxMs = 0;
    cameraRef.current.vyPrice = 0;

    if (x >= rect.width - 66 && y <= mainH) {
      dragStateRef.current = { kind: 'scaleY' };
      canvas.style.cursor = 'ns-resize';
    } else {
      dragStateRef.current = { kind: 'pan' };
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

    const dragSt = dragStateRef.current;
    const cam = cameraRef.current;
    const mainH = getMainHeight(rect.height);

    if (!dragSt) {
      const iv = TIMEFRAME_MS[timeframe];
      const pxPerMs = cam.pitch / iv;
      const timeToX = (t: number) => rect.width - (cam.rightTimeMs - t) * pxPerMs;
      const topPrice = cam.centerPrice + cam.priceRange / 2;
      const priceToY = (pr: number) => ((topPrice - pr) / cam.priceRange) * mainH;

      const overResultClose = resultCloseHitboxesRef.current.some(
        (hb) => x >= hb.x && x <= hb.x + hb.w && y >= hb.y && y <= hb.y + hb.h
      );

      const hasOsc =
        allOverlaysVisible &&
        liveIndicatorsRef.current.some((ind) => ind.category === 'oscillator' && ind.visible);
      if (overResultClose) {
        canvas.style.cursor = 'pointer';
      } else if (hasOsc && Math.abs(y - mainH) <= 8) {
        canvas.style.cursor = 'ns-resize';
      } else if (
        allOverlaysVisible &&
        hitTestDrawings(liveDrawingsRef.current, x, y, timeToX, priceToY, rect.width, mainH)
      ) {
        canvas.style.cursor = 'move';
      } else if (allOverlaysVisible && hitTestIndicators(indicatorHitsRef.current, x, y)) {
        canvas.style.cursor = 'move';
      } else {
        canvas.style.cursor = x >= rect.width - 66 ? 'ns-resize' : 'crosshair';
      }
      pointerRef.current.lastX = x;
      pointerRef.current.lastY = y;
      return;
    }

    const dx = x - pointerRef.current.lastX;
    const dy = y - pointerRef.current.lastY;
    pointerRef.current.lastX = x;
    pointerRef.current.lastY = y;

    if (dragSt.kind === 'oscDivider') {
      const delta = dragSt.startY - y;
      oscPaneHeightRef.current = Math.max(75, Math.min(rect.height * 0.48, dragSt.startH + delta));
      return;
    }

    if (dragSt.kind === 'drawing') {
      const { timeMs, price } = screenToData(x, y, rect.width, rect.height);
      const dt = timeMs - dragSt.startTimeMs;
      const dp = price - dragSt.startPrice;
      const orig = dragSt.orig;

      liveDrawingsRef.current = liveDrawingsRef.current.map((d) => {
        if (d.id !== dragSt.id) return d;
        if (dragSt.handleIndex === 0) {
          return { ...d, t1: orig.t1 + dt, p1: orig.p1 + dp };
        }
        if (dragSt.handleIndex === 1) {
          return {
            ...d,
            t2: (orig.t2 ?? orig.t1) + dt,
            p2: (orig.p2 ?? orig.p1) + dp,
          };
        }
        if (dragSt.handleIndex === 2) {
          return {
            ...d,
            t3: (orig.t3 ?? orig.t2 ?? orig.t1) + dt,
            p3: (orig.p3 ?? orig.p2 ?? orig.p1) + dp,
          };
        }
        return {
          ...d,
          t1: orig.t1 + dt,
          p1: orig.p1 + dp,
          t2: orig.t2 !== undefined ? orig.t2 + dt : undefined,
          p2: orig.p2 !== undefined ? orig.p2 + dp : undefined,
          t3: orig.t3 !== undefined ? orig.t3 + dt : undefined,
          p3: orig.p3 !== undefined ? orig.p3 + dp : undefined,
        };
      });
      return;
    }

    if (dragSt.kind === 'indicator') {
      const iv = TIMEFRAME_MS[timeframe];
      const { timeMs, price } = screenToData(x, y, rect.width, rect.height);
      const dBars = Math.round((timeMs - dragSt.startTimeMs) / iv);
      const nextPriceOffset =
        dragSt.category === 'trend'
          ? dragSt.origPriceOffset + (price - dragSt.startPrice)
          : Math.max(-60, Math.min(60, dragSt.origPriceOffset + (y - dragSt.startY)));
      const nextBarOffset = Math.max(-40, Math.min(40, dragSt.origBarOffset + dBars));

      liveIndicatorsRef.current = liveIndicatorsRef.current.map((ind) =>
        ind.id === dragSt.id
          ? {
              ...ind,
              priceOffset: nextPriceOffset,
              barOffset: nextBarOffset,
            }
          : ind
      );
      return;
    }

    if (dragSt.kind === 'scaleY') {
      const factor = Math.exp(dy * 0.006);
      const minSpan = latestRef.current.pair.priceStep * 2.5;
      const maxSpan = latestRef.current.pair.priceStep * 80;
      cam.targetPriceRange = Math.max(minSpan, Math.min(maxSpan, cam.targetPriceRange * factor));
      clampCameraTargets(rect.width, rect.height, { isScaleY: true, clampLive: true });
      return;
    }

    if (dragSt.kind === 'pan') {
      if (jumpResetTimerRef.current !== null) {
        window.clearTimeout(jumpResetTimerRef.current);
        jumpResetTimerRef.current = null;
        setJumpBtnActive(false);
      }
      const { intervalMs: ivMs, liveCandle: live } = latestRef.current;
      const msPerPx = ivMs / cam.pitch;
      const dTimeMs = -dx * msPerPx;
      const dPrice = (dy / Math.max(1, mainH)) * cam.priceRange;

      cam.targetRightTimeMs += dTimeMs;
      cam.targetCenterPrice += dPrice;
      cam.vxMs = dTimeMs * 0.55;
      cam.vyPrice = dPrice * 0.55;

      clampCameraTargets(rect.width, rect.height, { clampLive: true });

      const hiddenRight = checkIsPannedAway(
        cam.targetRightTimeMs,
        cam.pitch,
        rect.width,
        live.time,
        ivMs
      );
      cam.autoFollow =
        !hiddenRight &&
        checkShouldAutoFollow(cam.targetRightTimeMs, cam.pitch, rect.width, live.time, ivMs);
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
    const dragSt = dragStateRef.current;
    dragStateRef.current = null;

    if (dragSt?.kind === 'drawing') {
      const updated = liveDrawingsRef.current.find((d) => d.id === dragSt.id);
      if (updated) {
        onUpdateDrawing(updated.id, {
          t1: updated.t1,
          p1: updated.p1,
          t2: updated.t2,
          p2: updated.p2,
          t3: updated.t3,
          p3: updated.p3,
        });
      }
    } else if (dragSt?.kind === 'indicator') {
      const updated = liveIndicatorsRef.current.find((ind) => ind.id === dragSt.id);
      if (updated) {
        onUpdateIndicator(updated.id, {
          priceOffset: updated.priceOffset,
          barOffset: updated.barOffset,
        });
      }
    }
  };

  // Non-passive Wheel, Touch Pinch & Safari Gesture listeners isolated to chart container
  // so zooming/pinching inside the chart NEVER zooms the whole website.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const ratio = Math.max(0.05, Math.min(0.95, x / Math.max(1, rect.width)));

      const cam = cameraRef.current;
      const { intervalMs: ivMs, liveCandle: live } = latestRef.current;

      if (e.shiftKey || (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.1)) {
        if (jumpResetTimerRef.current !== null) {
          window.clearTimeout(jumpResetTimerRef.current);
          jumpResetTimerRef.current = null;
          setJumpBtnActive(false);
        }
        const rawDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const dTime = (rawDelta / Math.max(1, cam.pitch)) * ivMs;
        cam.targetRightTimeMs += dTime;
        clampCameraTargets(rect.width, rect.height, { clampLive: true });
        const hiddenRight = checkIsPannedAway(
          cam.targetRightTimeMs,
          cam.pitch,
          rect.width,
          live.time,
          ivMs
        );
        cam.autoFollow =
          !hiddenRight &&
          checkShouldAutoFollow(cam.targetRightTimeMs, cam.pitch, rect.width, live.time, ivMs);
        return;
      }

      if (Math.abs(e.deltaY) < 0.01) return;
      const sensitivity = e.ctrlKey ? 0.012 : 0.0018;
      const zoomFactor = Math.max(0.76, Math.min(1.3, Math.exp(-e.deltaY * sensitivity)));
      zoomBy(zoomFactor, ratio);
    };

    const onNativeTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pointerRef.current.pinchDist = Math.hypot(dx, dy);
        pointerRef.current.pinchMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        dragStateRef.current = null;
      }
    };

    const onNativeTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const canvas = canvasRef.current;
        if (pointerRef.current.pinchDist > 0 && dist > 0 && canvas) {
          const rect = canvas.getBoundingClientRect();
          const ratio = dist / pointerRef.current.pinchDist;
          const anchorRatio = Math.max(
            0.05,
            Math.min(0.95, (midX - rect.left) / Math.max(1, rect.width))
          );
          const panDx = midX - pointerRef.current.pinchMidX;
          if (Math.abs(panDx) > 0.5) {
            const cam = cameraRef.current;
            const { intervalMs: ivMs, liveCandle: live } = latestRef.current;
            cam.targetRightTimeMs -= (panDx / Math.max(1, cam.pitch)) * ivMs;
            const hiddenRight = checkIsPannedAway(
              cam.targetRightTimeMs,
              cam.pitch,
              rect.width,
              live.time,
              ivMs
            );
            cam.autoFollow =
              !hiddenRight &&
              checkShouldAutoFollow(cam.targetRightTimeMs, cam.pitch, rect.width, live.time, ivMs);
          }
          zoomBy(Math.max(0.8, Math.min(1.25, ratio)), anchorRatio);
        }
        pointerRef.current.pinchDist = dist;
        pointerRef.current.pinchMidX = midX;
      }
    };

    const onNativeTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pointerRef.current.pinchDist = 0;
      }
    };

    const preventGesture = (e: Event) => {
      e.preventDefault();
    };

    container.addEventListener('wheel', onNativeWheel, { passive: false });
    container.addEventListener('touchstart', onNativeTouchStart, { passive: false });
    container.addEventListener('touchmove', onNativeTouchMove, { passive: false });
    container.addEventListener('touchend', onNativeTouchEnd);
    container.addEventListener('touchcancel', onNativeTouchEnd);
    container.addEventListener('gesturestart', preventGesture, { passive: false });
    container.addEventListener('gesturechange', preventGesture, { passive: false });
    container.addEventListener('gestureend', preventGesture, { passive: false });

    return () => {
      container.removeEventListener('wheel', onNativeWheel);
      container.removeEventListener('touchstart', onNativeTouchStart);
      container.removeEventListener('touchmove', onNativeTouchMove);
      container.removeEventListener('touchend', onNativeTouchEnd);
      container.removeEventListener('touchcancel', onNativeTouchEnd);
      container.removeEventListener('gesturestart', preventGesture);
      container.removeEventListener('gesturechange', preventGesture);
      container.removeEventListener('gestureend', preventGesture);
    };
  }, [zoomBy, clampCameraTargets, checkIsPannedAway, checkShouldAutoFollow]);

  // Dragging floating edit toolbar smoothly via its 6-dot grip
  const handleToolbarGripPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const tb = toolbarRef.current;
    const container = containerRef.current;
    if (!tb || !container) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const tbRect = tb.getBoundingClientRect();
    const cRect = container.getBoundingClientRect();
    const initX = tbRect.left - cRect.left;
    const initY = tbRect.top - cRect.top;
    tb.dataset.manualPos = '1';

    const onMove = (mv: PointerEvent) => {
      const nx = Math.max(8, Math.min(cRect.width - tbRect.width - 8, initX + (mv.clientX - startX)));
      const ny = Math.max(8, Math.min(cRect.height - tbRect.height - 8, initY + (mv.clientY - startY)));
      tb.style.transform = `translate3d(${Math.round(nx)}px, ${Math.round(ny)}px, 0)`;
      setToolbarManualOffset({ x: nx, y: ny });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const selectedDrawing = selectedDrawingId
    ? drawings.find((d) => d.id === selectedDrawingId) ?? null
    : null;
  const selectedIndicator =
    !selectedDrawing && selectedIndicatorId
      ? indicatorsList.find((ind) => ind.id === selectedIndicatorId) ?? null
      : null;

  const activeObjColor = selectedDrawing?.color ?? selectedIndicator?.color ?? '#26CA00';
  const activeObjWidth = selectedDrawing?.lineWidth ?? selectedIndicator?.lineWidth ?? 1;
  const activeObjStyle: DrawingLineStyle =
    selectedDrawing?.lineStyle ?? selectedIndicator?.lineStyle ?? 'solid';
  const activeObjLocked = Boolean(selectedDrawing?.locked ?? selectedIndicator?.locked);

  const hasAnyChips = drawings.length > 0 || indicatorsList.length > 0;

  const sentimentRed = 100 - pair.sentimentBuy;
  const sentimentGreen = pair.sentimentBuy;

  return (
    <div className="flex-1 flex min-h-0 min-w-0 bg-[#1C1F2D] relative overflow-hidden select-none">
      {/* Left Market Sentiment Vertical Bar (Desktop / Windows only, aligned below '+' button) */}
      <div className="hidden md:flex w-[42px] shrink-0 flex-col items-center pt-[56px] pb-1.5 z-20 bg-[#1C1F2D]">
        <span
          ref={sentimentRedTextRef}
          className="text-[10.5px] font-bold text-[#DCE1EE] tabular-nums mb-1.5"
        >
          {sentimentRed}%
        </span>
        <div className="w-[3px] flex-1 flex flex-col gap-[3px] rounded-full overflow-hidden">
          <div
            ref={sentimentRedBarRef}
            className="w-full bg-[#E64D3D] rounded-full will-change-[height]"
            style={{ height: `${sentimentRed}%` }}
          />
          <div
            ref={sentimentGreenBarRef}
            className="w-full bg-[#0FAF59] rounded-full will-change-[height]"
            style={{ height: `${sentimentGreen}%` }}
          />
        </div>
        <span
          ref={sentimentGreenTextRef}
          className="text-[10.5px] font-bold text-[#DCE1EE] tabular-nums mt-1.5"
        >
          {sentimentGreen}%
        </span>
      </div>

      {/* Main Chart Viewport */}
      <div
        ref={containerRef}
        className="flex-1 relative min-w-0 h-full overflow-hidden touch-none overscroll-none"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => {
            pointerRef.current.inside = false;
          }}
          onDoubleClick={resetCameraToLive}
          className={`w-full h-full block touch-none cursor-crosshair transition-opacity duration-200 ${
            tfReloading ? 'opacity-25' : 'opacity-100'
          }`}
        />

        {tfReloading && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
            <div className="w-10 h-10 rounded-full bg-[#1C1F2D]/70 border border-white/10 backdrop-blur-[2px] flex items-center justify-center shadow-lg">
              <div className="w-5 h-5 rounded-full border-[2.5px] border-[#0095FF]/25 border-t-[#0095FF] animate-spin" />
            </div>
          </div>
        )}

        {/* MOBILE TOP-LEFT FLOATING STACK (< 768px) */}
        <div className="flex md:hidden absolute top-2 left-2.5 items-start gap-2.5 z-20 pointer-events-none">
          <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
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
                  className="w-[16px] h-[6px] object-contain theme-invert-icon"
                />
              </button>
              {openMenu === 'mobile' && (
                <div className="absolute left-0 top-[40px] w-[224px] bg-[#24293B] border border-[#383F56] rounded-[8px] shadow-2xl p-2 flex flex-col gap-2 z-40">
                  <div className="text-[10px] font-bold text-[#8E96B0] uppercase px-1">Timeframe</div>
                  <div className="grid grid-cols-4 gap-1">
                    {ALL_TIMEFRAMES.map((tf) => (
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
                        ['area', 'Area'],
                        ['candles', 'Candles'],
                        ['bars', 'Bars'],
                        ['heiken', 'Heiken Ashi'],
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
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onToggleDrawingsPanel();
                      }}
                      className="flex-1 py-1.5 rounded-[4px] bg-[#1C1F2D] text-[#D6DBE8] text-[11px] font-semibold"
                    >
                      Drawings
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onToggleIndicatorsPanel();
                      }}
                      className="flex-1 py-1.5 rounded-[4px] bg-[#1C1F2D] text-[#D6DBE8] text-[11px] font-semibold"
                    >
                      Indicators
                    </button>
                  </div>
                </div>
              )}
            </div>

            {!mobileStackCollapsed && (
              <>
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
                    className="w-[15px] h-[14px] object-contain theme-invert-icon"
                  />
                </button>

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

          <div className="flex flex-col items-start gap-1.5 pt-0.5">
            <div className="flex items-start gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#AEB6CC] tabular-nums">
                <span className="w-[6px] h-[6px] rounded-full bg-[#0FAF59] inline-block" />
                <div className="flex flex-col leading-[1.2]">
                  <span className="font-mono-num">
                    {formatTzHms(utcNowMs, settings.timezoneOffsetMin)}
                  </span>
                  <span className="text-[#7D859E] text-[10px] font-semibold">
                    {getTzLabel(settings.timezoneOffsetMin)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenPairInfo}
                aria-label="Pair information"
                className="pointer-events-auto w-[24px] h-[24px] rounded-full bg-[#15243C]/90 flex items-center justify-center cursor-pointer"
              >
                <span className="w-[15px] h-[15px] rounded-full bg-[#026FD3] flex items-center justify-center">
                  <svg viewBox="0 0 12 12" className="w-[9px] h-[9px] fill-white" aria-hidden="true">
                    <circle cx="6" cy="3" r="1.15" />
                    <rect x="5.1" y="5" width="1.8" height="4.8" rx="0.8" />
                  </svg>
                </span>
              </button>
            </div>

            {openedToast && (
              <div
                key={`mob-${openedToast.id}`}
                className={`pointer-events-auto inline-flex items-center gap-1.5 pl-2 pr-1.5 py-[4.5px] rounded-[4px] bg-[#0FAF59] shadow-[0_4px_14px_rgba(15,175,89,0.38)] max-w-[calc(100vw-80px)] ${
                  openedToast.phase === 'exiting'
                    ? 'trade-opened-toast-exit'
                    : 'trade-opened-toast-enter'
                }`}
              >
                <span className="text-[8.5px] font-medium text-white leading-none truncate tabular-nums">
                  Trade opened with price: {openedToast.priceText} {openedToast.symbol}
                </span>
                <button
                  type="button"
                  onClick={dismissOpenedToast}
                  aria-label="Dismiss notification"
                  className="w-[12px] h-[12px] rounded-full bg-[#1C2331]/85 hover:bg-[#1C2331] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <X className="w-[7px] h-[7px] text-white stroke-[2.5]" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* DESKTOP TOP-LEFT Live Clock, PAIR INFORMATION & Active Drawing/Indicator Chips */}
        <div className="hidden md:flex absolute top-[62px] left-3 flex-col items-start gap-2 pointer-events-none z-20 max-w-[calc(100%-100px)] font-['Roboto',Arial,Helvetica,sans-serif]">
          <div className="flex items-center gap-1.5 text-[10px] leading-[12px] tabular-nums">
            <div className="relative pl-[16px] text-white font-normal leading-[12px] h-[12px] flex items-center">
              <span className="w-[6px] h-[6px] rounded-full bg-[#0FAF59] absolute left-[3px] top-1/2 -translate-y-1/2" />
              <span>{formatTzHms(utcNowMs, settings.timezoneOffsetMin)}</span>
            </div>
            <span className="text-[#7D859E] text-[10px] font-medium leading-[12px]">
              {getTzLabel(settings.timezoneOffsetMin)}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenPairInfo}
            className="pointer-events-auto h-[30px] pl-[8px] pr-[13px] rounded-full bg-[#16233C]/90 hover:bg-[#1C2D4D] flex items-center gap-[7px] transition-colors cursor-pointer"
          >
            <span className="w-[16px] h-[16px] rounded-full bg-[#026FD3] flex items-center justify-center shrink-0">
              <svg viewBox="0 0 12 12" className="w-[9.5px] h-[9.5px] fill-white" aria-hidden="true">
                <circle cx="6" cy="3" r="1.15" />
                <rect x="5.1" y="5" width="1.8" height="4.8" rx="0.8" />
              </svg>
            </span>
            <span className="font-['Roboto',Arial,Helvetica,sans-serif] text-[10px] leading-[12px] font-medium tracking-[0.02em] text-[#026FD3] uppercase whitespace-nowrap">
              {t('pairInformation')}
            </span>
          </button>

          {/* Active Chips Row matching Screenshot_2026-12-15_092940 & 092952 */}
          {hasAnyChips && (
            <div className="pointer-events-auto flex items-center flex-wrap gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => setChipsCollapsed((c) => !c)}
                title={chipsCollapsed ? 'Expand active tools' : 'Collapse active tools'}
                className="w-[20px] h-[20px] rounded-[3px] bg-[#1E2E4A]/95 hover:bg-[#253A5E] border border-[#284574]/60 flex items-center justify-center cursor-pointer"
              >
                <img
                  src="/assets/icons/chip_arrow_left.png"
                  alt="Toggle chips"
                  className={`w-[10px] h-[10px] object-contain transition-transform ${
                    chipsCollapsed ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {!chipsCollapsed && (
                <>
                  <button
                    type="button"
                    onClick={() => setAllOverlaysVisible((v) => !v)}
                    title={allOverlaysVisible ? 'Hide all overlays' : 'Show all overlays'}
                    className={`w-[22px] h-[20px] rounded-[3px] flex items-center justify-center cursor-pointer transition-opacity ${
                      allOverlaysVisible ? 'opacity-100' : 'opacity-40'
                    }`}
                  >
                    <img
                      src="/assets/icons/chip_eye.png"
                      alt="Toggle visibility"
                      className="w-[15px] h-[11px] object-contain"
                    />
                  </button>

                  {drawings.map((d) => {
                    const isSel = d.id === selectedDrawingId;
                    return (
                      <div
                        key={d.id}
                        onClick={() => onSelectDrawing(d.id, false)}
                        className={`h-[22px] px-2 rounded-[4px] flex items-center gap-1.5 text-[10px] font-bold tracking-[0.03em] uppercase cursor-pointer transition-colors ${
                          isSel
                            ? 'bg-[#2C3348] border border-[#0095FF]/70 text-white'
                            : 'bg-[#222738]/85 hover:bg-[#292F43] border border-[#32384F] text-[#DCE2F2]'
                        }`}
                      >
                        <span className="max-w-[130px] truncate">{getDrawingLabel(d.type)}</span>
                        <span
                          className="w-[10px] h-[10px] rounded-[2px] shrink-0"
                          style={{ backgroundColor: d.color }}
                        />
                        <span className="text-[#9BA4BF] tabular-nums">{d.lineWidth || 1}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectDrawing(d.id, true);
                          }}
                          title="Edit drawing"
                          className="opacity-65 hover:opacity-100 cursor-pointer p-0.5"
                        >
                          <img
                            src="/assets/icons/tool_edit_pen.png"
                            alt="Edit"
                            className="w-[10px] h-[10px] object-contain"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteDrawing(d.id);
                          }}
                          title="Delete drawing"
                          className="opacity-85 hover:opacity-100 cursor-pointer p-0.5"
                        >
                          <img
                            src="/assets/icons/chip_red_x.png"
                            alt="Remove"
                            className="w-[8px] h-[8px] object-contain"
                          />
                        </button>
                      </div>
                    );
                  })}

                  {indicatorsList.map((ind) => {
                    const isSel = ind.id === selectedIndicatorId;
                    return (
                      <div
                        key={ind.id}
                        onClick={() => onSelectIndicator(ind.id, false)}
                        className={`h-[22px] px-2 rounded-[4px] flex items-center gap-1.5 text-[10px] font-bold tracking-[0.03em] uppercase cursor-pointer transition-colors ${
                          isSel
                            ? 'bg-[#2C3348] border border-[#0095FF]/70 text-white'
                            : 'bg-[#222738]/85 hover:bg-[#292F43] border border-[#32384F] text-[#DCE2F2]'
                        }`}
                      >
                        <span className="max-w-[130px] truncate">{ind.name}</span>
                        <span
                          className="w-[10px] h-[10px] rounded-[2px] shrink-0"
                          style={{ backgroundColor: ind.color }}
                        />
                        <span className="text-[#9BA4BF] tabular-nums">{ind.period}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectIndicator(ind.id, true);
                          }}
                          title="Edit indicator"
                          className="opacity-65 hover:opacity-100 cursor-pointer p-0.5"
                        >
                          <img
                            src="/assets/icons/tool_edit_pen.png"
                            alt="Edit"
                            className="w-[10px] h-[10px] object-contain"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteIndicator(ind.id);
                          }}
                          title="Delete indicator"
                          className="opacity-85 hover:opacity-100 cursor-pointer p-0.5"
                        >
                          <img
                            src="/assets/icons/chip_red_x.png"
                            alt="Remove"
                            className="w-[8px] h-[8px] object-contain"
                          />
                        </button>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          )}

          {/* Instant Trade Opened Notification Banner (20% more compact size) */}
          {openedToast && (
            <div
              key={openedToast.id}
              className={`pointer-events-auto inline-flex items-center gap-2 pl-[11px] pr-[8px] py-[6px] rounded-[4px] bg-[#0FAF59] shadow-[0_4px_14px_rgba(15,175,89,0.4)] ${
                openedToast.phase === 'exiting'
                  ? 'trade-opened-toast-exit'
                  : 'trade-opened-toast-enter'
              }`}
            >
              <span className="text-[9.5px] font-medium text-white tracking-[0.01em] leading-none whitespace-nowrap tabular-nums">
                Trade opened with price: {openedToast.priceText} {openedToast.symbol}
              </span>
              <button
                type="button"
                onClick={dismissOpenedToast}
                aria-label="Dismiss notification"
                className="w-[14px] h-[14px] rounded-full bg-[#1C2331]/85 hover:bg-[#1C2331] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X className="w-[8px] h-[8px] text-white stroke-[2.5]" />
              </button>
            </div>
          )}
        </div>

        {/* On-Chart Floating Edit Bar (Screenshot_2026-12-15_092952) */}
        {(selectedDrawing || selectedIndicator) && allOverlaysVisible && (
          <div
            ref={toolbarRef}
            style={
              toolbarManualOffset
                ? {
                    transform: `translate3d(${Math.round(toolbarManualOffset.x)}px, ${Math.round(
                      toolbarManualOffset.y
                    )}px, 0)`,
                  }
                : { transform: 'translate3d(240px, 140px, 0)' }
            }
            className="hidden md:flex absolute top-0 left-0 z-30 h-[38px] bg-[#282D3E]/95 border border-[#3A4158] rounded-[6px] shadow-2xl px-2 items-center gap-1.5"
          >
            {/* 6-dot Drag Grip */}
            <div
              onPointerDown={handleToolbarGripPointerDown}
              title="Drag toolbar"
              className="px-1.5 h-full flex items-center justify-center cursor-grab active:cursor-grabbing opacity-80 hover:opacity-100"
            >
              <img
                src="/assets/icons/tool_edit_grip.png"
                alt="Drag"
                className="w-[11px] h-[15px] object-contain pointer-events-none"
              />
            </div>

            <div className="w-[1px] h-[18px] bg-[#3A4158]" />

            {/* Pen + Dynamic Color Bar */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setToolbarSubMenu((s) => (s === 'color' ? null : 'color'))}
                title="Change color"
                className="w-[30px] h-[28px] rounded-[4px] hover:bg-[#353C52] flex flex-col items-center justify-center gap-[2px] cursor-pointer"
              >
                <img
                  src="/assets/icons/tool_edit_pen.png"
                  alt="Color"
                  className="w-[14px] h-[14px] object-contain"
                />
                <span
                  className="w-[16px] h-[3px] rounded-full"
                  style={{ backgroundColor: activeObjColor }}
                />
              </button>

              {toolbarSubMenu === 'color' && (
                <div className="absolute left-0 top-[42px] w-[190px] bg-[#292E40] border border-[#383F56] rounded-[6px] shadow-2xl p-2 grid grid-cols-5 gap-1.5 z-40">
                  {TOOL_COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        if (selectedDrawing) {
                          onUpdateDrawing(selectedDrawing.id, { color: hex });
                        } else if (selectedIndicator) {
                          onUpdateIndicator(selectedIndicator.id, { color: hex });
                        }
                        setToolbarSubMenu(null);
                      }}
                      className={`h-[24px] rounded-[4px] cursor-pointer border ${
                        activeObjColor.toLowerCase() === hex.toLowerCase()
                          ? 'border-white scale-105'
                          : 'border-black/20'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Line Width & Dash Style Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setToolbarSubMenu((s) => (s === 'width' ? null : 'width'))}
                title="Thickness and style"
                className="h-[28px] px-2 rounded-[4px] hover:bg-[#353C52] flex items-center gap-1.5 text-[#D8DFEE] cursor-pointer"
              >
                <span
                  className="w-[18px] border-b-2 border-white"
                  style={{
                    borderBottomStyle: activeObjStyle,
                    borderBottomWidth: `${Math.max(1, Math.min(4, activeObjWidth))}px`,
                  }}
                />
                <ChevronDown className="w-3 h-3 text-[#9BA4BF]" />
              </button>

              {toolbarSubMenu === 'width' && (
                <div className="absolute left-0 top-[42px] w-[158px] bg-[#292E40] border border-[#383F56] rounded-[6px] shadow-2xl p-2 flex flex-col gap-2 z-40">
                  <div className="flex items-center justify-between gap-1">
                    {[1, 2, 3, 4, 5].map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => {
                          if (selectedDrawing) {
                            onUpdateDrawing(selectedDrawing.id, { lineWidth: w });
                          } else if (selectedIndicator) {
                            onUpdateIndicator(selectedIndicator.id, { lineWidth: w });
                          }
                        }}
                        className={`flex-1 h-[24px] rounded-[4px] text-[10.5px] font-bold cursor-pointer ${
                          activeObjWidth === w
                            ? 'bg-[#0095FF] text-white'
                            : 'bg-[#1E2332] text-[#C6CDE0] hover:bg-[#32384E]'
                        }`}
                      >
                        {w}px
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(['solid', 'dashed', 'dotted'] as DrawingLineStyle[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          if (selectedDrawing) {
                            onUpdateDrawing(selectedDrawing.id, { lineStyle: st });
                          } else if (selectedIndicator) {
                            onUpdateIndicator(selectedIndicator.id, { lineStyle: st });
                          }
                          setToolbarSubMenu(null);
                        }}
                        className={`h-[24px] rounded-[4px] flex items-center justify-center cursor-pointer ${
                          activeObjStyle === st
                            ? 'bg-[#0095FF] text-white'
                            : 'bg-[#1E2332] text-[#C6CDE0] hover:bg-[#32384E]'
                        }`}
                      >
                        <span
                          className="w-6 border-b-2 border-current"
                          style={{ borderBottomStyle: st }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="w-[1px] h-[18px] bg-[#3A4158]" />

            {/* Clone / Duplicate */}
            <button
              type="button"
              onClick={() => {
                if (selectedDrawing) onCloneDrawing(selectedDrawing.id);
                else if (selectedIndicator) onCloneIndicator(selectedIndicator.id);
              }}
              title="Duplicate"
              className="w-[28px] h-[28px] rounded-[4px] hover:bg-[#353C52] flex items-center justify-center cursor-pointer"
            >
              <img
                src="/assets/icons/tool_edit_clone.png"
                alt="Clone"
                className="w-[14px] h-[15px] object-contain"
              />
            </button>

            {/* Lock / Unlock */}
            <button
              type="button"
              onClick={() => {
                if (selectedDrawing) {
                  onUpdateDrawing(selectedDrawing.id, { locked: !selectedDrawing.locked });
                } else if (selectedIndicator) {
                  onUpdateIndicator(selectedIndicator.id, { locked: !selectedIndicator.locked });
                }
              }}
              title={activeObjLocked ? 'Unlock' : 'Lock'}
              className={`w-[28px] h-[28px] rounded-[4px] flex items-center justify-center cursor-pointer ${
                activeObjLocked ? 'bg-[#0095FF]/25 ring-1 ring-[#0095FF]' : 'hover:bg-[#353C52]'
              }`}
            >
              <img
                src="/assets/icons/tool_edit_lock.png"
                alt="Lock"
                className="w-[13px] h-[15px] object-contain"
              />
            </button>

            {/* Delete */}
            <button
              type="button"
              onClick={() => {
                if (selectedDrawing) onDeleteDrawing(selectedDrawing.id);
                else if (selectedIndicator) onDeleteIndicator(selectedIndicator.id);
              }}
              title="Delete"
              className="w-[28px] h-[28px] rounded-[4px] hover:bg-[#492A32] flex items-center justify-center cursor-pointer"
            >
              <img
                src="/assets/icons/tool_edit_trash.png"
                alt="Delete"
                className="w-[13px] h-[15px] object-contain"
              />
            </button>
          </div>
        )}

        {/* Active Click-Placement Helper Pill */}
        {drawingTool !== 'none' && (
          <div className="hidden md:flex absolute top-3 left-1/2 -translate-x-1/2 z-30 h-[30px] px-3 rounded-[5px] bg-[#24293B]/95 border border-[#0095FF] text-[11.5px] font-semibold text-white items-center gap-2.5 shadow-xl">
            <span>Click on chart to place {getDrawingLabel(drawingTool)}</span>
            <button
              type="button"
              onClick={() => onSelectDrawingTool('none')}
              className="text-[#9BA4BF] hover:text-white text-[11px] font-bold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Bottom-Left Chart Tool Stack (Desktop / Windows >= 768px) — Scaled -25% (26x26px, 11px gap), #FFFFFF0D, -40% opacity */}
        <div className="hidden md:flex absolute left-[10px] bottom-[34px] flex-col gap-[11px] z-20">
          {/* 1. Pen / Drawings Slide Panel Toggle */}
          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onToggleDrawingsPanel();
            }}
            title="Drawings"
            className={`w-[26px] h-[26px] rounded-[4px] flex items-center justify-center transition-all cursor-pointer ${
              drawingsPanelOpen || drawingTool !== 'none'
                ? 'bg-white/85 shadow-md opacity-100'
                : 'chart-tool-btn bg-white/[0.08] hover:bg-white/[0.15] opacity-60 hover:opacity-100'
            }`}
          >
            <img
              src="/assets/icons/icon_tool_draw.png"
              alt="Drawings"
              className={`w-[11px] h-[11px] object-contain ${
                drawingsPanelOpen || drawingTool !== 'none'
                  ? 'brightness-[0.18]'
                  : 'theme-invert-icon'
              }`}
            />
          </button>

          {/* 2. Timeframe Button & 4-Column 14-Timeframe Grid (092908) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'tf' ? null : 'tf'))}
              title="Timeframe"
              className={`w-[26px] h-[26px] rounded-[4px] flex items-center justify-center text-[9px] leading-none font-bold transition-all cursor-pointer ${
                openMenu === 'tf'
                  ? 'bg-white/85 text-[#1C1F2D] shadow-md opacity-100'
                  : 'chart-tool-btn bg-white/[0.08] hover:bg-white/[0.15] text-white opacity-60 hover:opacity-100'
              }`}
            >
              {timeframe}
            </button>
            {openMenu === 'tf' && (
              <div className="absolute left-[34px] -top-[42px] w-[198px] bg-[#242838]/98 border border-[#353B52] rounded-[6px] shadow-2xl p-2 grid grid-cols-4 gap-1 z-30">
                {ALL_TIMEFRAMES.map((tf) => {
                  const active = timeframe === tf;
                  return (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => {
                        onChangeTimeframe(tf);
                        setOpenMenu(null);
                      }}
                      className={`h-[30px] rounded-[4px] text-[12px] font-bold flex items-center justify-center cursor-pointer transition-colors ${
                        active
                          ? 'text-[#666E88] bg-[#1E2230]'
                          : 'text-white hover:bg-[#32384F]'
                      }`}
                    >
                      {tf}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. Bar / Candle Style Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'style' ? null : 'style'))}
              title="Chart style"
              className={`w-[26px] h-[26px] rounded-[4px] flex items-center justify-center transition-all cursor-pointer ${
                openMenu === 'style'
                  ? 'bg-white/85 shadow-md opacity-100'
                  : 'chart-tool-btn bg-white/[0.08] hover:bg-white/[0.15] opacity-60 hover:opacity-100'
              }`}
            >
              <img
                src="/assets/icons/icon_tool_candle.png"
                alt="Chart style"
                className={`w-[11px] h-[12px] object-contain ${
                  openMenu === 'style' ? 'brightness-[0.18]' : 'theme-invert-icon'
                }`}
              />
            </button>
            {openMenu === 'style' && (
              <div className="absolute left-[34px] bottom-0 w-[148px] bg-[#242838]/98 border border-[#353B52] rounded-[6px] shadow-2xl p-1.5 flex flex-col gap-1 z-30">
                {(
                  [
                    ['area', 'Area'],
                    ['candles', 'Candles'],
                    ['hollow', 'Hollow Candles'],
                    ['bars', 'Bars'],
                    ['heiken', 'Heiken Ashi'],
                  ] as Array<[ChartStyle, string]>
                ).map(([st, label]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      onChangeChartStyle(st);
                      setOpenMenu(null);
                    }}
                    className={`px-2.5 py-1.5 rounded-[4px] text-left text-[12px] font-semibold cursor-pointer ${
                      chartStyle === st
                        ? 'bg-[#0095FF] text-white'
                        : 'text-[#DCE2F2] hover:bg-[#32384F]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 4. Indicators Slide Panel Toggle */}
          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onToggleIndicatorsPanel();
            }}
            title="Indicators"
            className={`w-[26px] h-[26px] rounded-[4px] flex items-center justify-center transition-all cursor-pointer ${
              indicatorsPanelOpen
                ? 'bg-white/85 shadow-md opacity-100'
                : 'chart-tool-btn bg-white/[0.08] hover:bg-white/[0.15] opacity-60 hover:opacity-100'
            }`}
          >
            <img
              src="/assets/icons/icon_tool_indicators.png"
              alt="Indicators"
              className={`w-[12px] h-[11px] object-contain ${
                indicatorsPanelOpen ? 'brightness-[0.18]' : 'theme-invert-icon'
              }`}
            />
          </button>
        </div>

        {/* Bottom-Left Settled Trade Result Toast Cards (Screenshot 093716) */}
        {!settings.hideTradeResults && toastResults.length > 0 && (
          <div className="absolute left-3 md:left-[46px] bottom-[34px] z-20 flex flex-col gap-2 pointer-events-auto">
            {toastResults.map(({ trade: tr }) => {
              const pairObj =
                allPairs.find((x) => x.id === tr.pairId) ??
                (tr.pairId === pair.id ? pair : undefined);
              const isWon = tr.status === 'won';
              const isDraw = tr.profit === 0 && tr.closePrice === tr.entryPrice;
              const returnAmt = isWon
                ? tr.amount + (tr.profit ?? 0)
                : isDraw
                ? tr.amount
                : 0;
              const durSec = Math.max(1, Math.round((tr.expiryTime - tr.openTime) / 1000));

              return (
                <div
                  key={tr.id}
                  className="relative min-w-[208px] max-w-[258px] bg-[#262C3D]/95 border border-[#353D54] rounded-[6px] shadow-2xl px-3.5 py-2.5 backdrop-blur-sm"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setToastResults((prev) => prev.filter((item) => item.trade.id !== tr.id))
                    }
                    aria-label="Close trade result"
                    className="absolute top-2 right-2 text-[#8C95B0] hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5 stroke-[2.2]" />
                  </button>

                  <div className="flex items-center gap-1.5 pr-4">
                    {pairObj && (
                      <img
                        src={pairObj.icon}
                        alt={tr.symbol}
                        className="w-[18px] h-[18px] object-contain shrink-0"
                      />
                    )}
                    <span className="text-[12.5px] font-bold text-white truncate max-w-[112px]">
                      {pairObj?.symbol ?? tr.symbol}
                    </span>
                    <span className="text-[12px] text-[#8E96B0] font-medium shrink-0">·</span>
                    <span className="text-[12px] font-medium text-[#919AB5] tabular-nums shrink-0">
                      {formatMmSs(durSec)}
                    </span>
                  </div>

                  <div
                    className={`mt-1.5 text-[15.5px] font-bold tabular-nums leading-tight ${
                      isWon ? 'text-[#0FAF59]' : 'text-[#EC5543]'
                    }`}
                  >
                    {isWon
                      ? `+${returnAmt.toFixed(2)} ${currencySymbol}`
                      : `${returnAmt.toFixed(2)} ${currencySymbol}`}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Floating Slide-to-Live Circular Arrow Button over Right-Side Round Numbers */}
        {isPannedAway && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              setJumpBtnActive(true);
            }}
            onPointerCancel={() => {
              if (jumpResetTimerRef.current === null) {
                setJumpBtnActive(false);
              }
            }}
            onTouchStart={(e) => {
              e.stopPropagation();
              setJumpBtnActive(true);
            }}
            onClick={handleJumpToLive}
            title="Return to live candle"
            aria-label="Return to live candle"
            className={`flex absolute right-[16px] sm:right-[22px] top-[56%] -translate-y-1/2 z-20 w-[38px] h-[38px] sm:w-[40px] sm:h-[40px] rounded-full items-center justify-center shadow-[0_4px_16px_rgba(0,0,0,0.42)] transition-colors duration-150 cursor-pointer ${
              jumpBtnActive
                ? 'bg-[#0095FF] text-white'
                : 'bg-white text-[#0095FF] hover:bg-[#F3F8FF] active:bg-[#0095FF] active:text-white'
            }`}
          >
            <ArrowRight className="w-[18px] h-[18px] stroke-[2.5]" />
          </button>
        )}

        {/* Bottom-Center Zoom Controls (- / +) */}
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
        </div>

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
