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
  mobileOrdersOpen?: boolean;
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
  tradeErrorToast?: { id: string; message: string } | null;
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
  | { kind: 'panTimeAxis' }
  | { kind: 'scaleY'; mode: 'scale' | 'shift' }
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
  mobileOrdersOpen = false,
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
  tradeErrorToast = null,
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
  const [mobileSubMenu, setMobileSubMenu] = useState<'tf' | 'style'>('tf');
  const [toolbarSubMenu, setToolbarSubMenu] = useState<'color' | 'width' | null>(null);
  const [mobileStackCollapsed, setMobileStackCollapsed] = useState(false);
  const [isPannedAway, setIsPannedAway] = useState(false);
  const [jumpBtnActive, setJumpBtnActive] = useState(false);
  const jumpResetTimerRef = useRef<number | null>(null);
  const wasHiddenRightRef = useRef(false);
  const [chipsCollapsed, setChipsCollapsed] = useState(false);

  const [openedToasts, setOpenedToasts] = useState<
    Array<{
      id: string;
      priceText: string;
      symbol: string;
      phase: 'entering' | 'exiting';
    }>
  >([]);
  const [errorToast, setErrorToast] = useState<{
    id: string;
    message: string;
    phase: 'entering' | 'exiting';
  } | null>(null);
  const seenOpenIdsRef = useRef<Set<string> | null>(null);
  const openedToastTimersRef = useRef<Map<string, { fadeId: number; removeId: number }>>(
    new Map()
  );
  const errorToastFadeTimerRef = useRef<number | null>(null);
  const errorToastRemoveTimerRef = useRef<number | null>(null);

  const clearToastTimers = useCallback(() => {
    for (const entry of openedToastTimersRef.current.values()) {
      window.clearTimeout(entry.fadeId);
      window.clearTimeout(entry.removeId);
    }
    openedToastTimersRef.current.clear();
  }, []);

  const clearErrorToastTimers = useCallback(() => {
    if (errorToastFadeTimerRef.current !== null) {
      window.clearTimeout(errorToastFadeTimerRef.current);
      errorToastFadeTimerRef.current = null;
    }
    if (errorToastRemoveTimerRef.current !== null) {
      window.clearTimeout(errorToastRemoveTimerRef.current);
      errorToastRemoveTimerRef.current = null;
    }
  }, []);

  const dismissOpenedToast = useCallback((toastId: string) => {
    const existing = openedToastTimersRef.current.get(toastId);
    if (existing) {
      window.clearTimeout(existing.fadeId);
      window.clearTimeout(existing.removeId);
      openedToastTimersRef.current.delete(toastId);
    }
    setOpenedToasts((prev) =>
      prev.map((item) => (item.id === toastId ? { ...item, phase: 'exiting' } : item))
    );
    const removeId = window.setTimeout(() => {
      setOpenedToasts((prev) => prev.filter((item) => item.id !== toastId));
      openedToastTimersRef.current.delete(toastId);
    }, 280);
    openedToastTimersRef.current.set(toastId, { fadeId: 0, removeId });
  }, []);

  const dismissErrorToast = useCallback(() => {
    clearErrorToastTimers();
    setErrorToast((prev) => (prev ? { ...prev, phase: 'exiting' } : null));
    errorToastRemoveTimerRef.current = window.setTimeout(() => {
      setErrorToast(null);
      errorToastRemoveTimerRef.current = null;
    }, 280);
  }, [clearErrorToastTimers]);

  const prevOpenAccountModeRef = useRef<AccountMode>(accountMode);

  useEffect(() => {
    if (!tradeErrorToast) return;
    clearErrorToastTimers();

    const targetId = tradeErrorToast.id;
    setErrorToast({
      id: targetId,
      message: tradeErrorToast.message,
      phase: 'entering',
    });

    errorToastFadeTimerRef.current = window.setTimeout(() => {
      setErrorToast((cur) => (cur && cur.id === targetId ? { ...cur, phase: 'exiting' } : cur));
      errorToastFadeTimerRef.current = null;
    }, 2300);

    errorToastRemoveTimerRef.current = window.setTimeout(() => {
      setErrorToast((cur) => (cur && cur.id === targetId ? null : cur));
      errorToastRemoveTimerRef.current = null;
    }, 2650);
  }, [tradeErrorToast, clearErrorToastTimers]);

  useEffect(() => {
    const openTrades = activeTrades.filter(
      (t) => t.status === 'open' && (t.accountMode ?? 'live') === accountMode
    );
    if (prevOpenAccountModeRef.current !== accountMode) {
      prevOpenAccountModeRef.current = accountMode;
      clearToastTimers();
      setOpenedToasts([]);
      clearErrorToastTimers();
      setErrorToast(null);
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

    const orderedNew = [...newlyOpened].reverse();
    const newToasts = orderedNew.map((tr) => {
      const trPair = allPairs.find((x) => x.id === tr.pairId) ?? pair;
      return {
        id: tr.id,
        priceText: tr.entryPrice.toFixed(trPair.decimals),
        symbol: tr.symbol,
        phase: 'entering' as const,
      };
    });

    clearErrorToastTimers();
    setErrorToast(null);

    setOpenedToasts((prev) => {
      const combined = [...prev, ...newToasts];
      if (combined.length > 8) {
        const trimmed = combined.slice(0, combined.length - 8);
        for (const old of trimmed) {
          const t = openedToastTimersRef.current.get(old.id);
          if (t) {
            window.clearTimeout(t.fadeId);
            window.clearTimeout(t.removeId);
            openedToastTimersRef.current.delete(old.id);
          }
        }
        return combined.slice(-8);
      }
      return combined;
    });

    for (const toast of newToasts) {
      const fadeId = window.setTimeout(() => {
        setOpenedToasts((prev) =>
          prev.map((item) => (item.id === toast.id ? { ...item, phase: 'exiting' } : item))
        );
      }, 2400);

      const removeId = window.setTimeout(() => {
        setOpenedToasts((prev) => prev.filter((item) => item.id !== toast.id));
        openedToastTimersRef.current.delete(toast.id);
      }, 2750);

      openedToastTimersRef.current.set(toast.id, { fadeId, removeId });
    }
  }, [activeTrades, accountMode, allPairs, pair, clearToastTimers, clearErrorToastTimers]);

  useEffect(() => {
    return () => {
      if (jumpResetTimerRef.current !== null) {
        window.clearTimeout(jumpResetTimerRef.current);
      }
      clearToastTimers();
      clearErrorToastTimers();
    };
  }, [clearToastTimers, clearErrorToastTimers]);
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
    w < 768
      ? Math.max(24, Math.min(36, Math.round((w || 390) / 12.2)))
      : Math.max(20, Math.min(34, Math.round((w || 1200) / 40)));

  const getMaxChartPitch = (w: number) =>
    w < 768
      ? Math.max(44, Math.min(56, Math.round((w || 390) / 7.8)))
      : Math.max(30, Math.min(54, Math.round((w || 1200) / 23.5)));

  const getMinChartPitch = (w: number, candleCount: number) => {
    const maxP = getMaxChartPitch(w);
    // Exact max zoom-out calibrated from IMG_0544 (16 candles = 80px => 5.0px/candle on 390px mobile)
    const targetDesktopPitch = Math.max(4.2, (w || 1200) / 236);
    const targetMobilePitch = Math.max(4.8, (w || 390) / 78);
    return w < 768
      ? Math.max(targetMobilePitch, Math.min(maxP, (w * 0.92) / Math.max(10, candleCount)))
      : Math.max(targetDesktopPitch, Math.min(maxP, (w * 0.92) / Math.max(10, candleCount)));
  };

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
  // True only after the user explicitly adjusts the dedicated right-side price axis
  const manualPriceAxisRef = useRef<boolean>(false);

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
    Array<{
      trade: TradeOrder;
      fadeAtMs: number;
      expiresAtMs: number;
      phase: 'entering' | 'exiting';
    }>
  >([]);
  const prevTradeStatusRef = useRef<Map<string, TradeOrder['status']>>(new Map());
  const statusInitRef = useRef(false);
  const settledOverlaysRef = useRef<
    Array<{
      overlayId: string;
      pairId: string;
      accountMode: AccountMode;
      expiryTime: number;
      entryPrice: number;
      closePrice: number;
      totalAmount: number;
      totalProfit: number;
      totalReturn: number;
      isDrawAll: boolean;
      count: number;
      expiryMode: 'time' | 'timer';
      settledPerfMs: number;
    }>
  >([]);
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
      const nextOverlays = settledOverlaysRef.current.filter(
        (x) => nowPerf - x.settledPerfMs < 8200
      );

      for (const tr of newlySettled) {
        const mode: 'time' | 'timer' = tr.expiryMode === 'time' ? 'time' : 'timer';
        const trAccMode: AccountMode = tr.accountMode ?? 'live';
        const isWon = tr.status === 'won';
        const isDraw = tr.profit === 0 && tr.closePrice === tr.entryPrice;
        const trProfit = tr.profit ?? 0;
        const trReturn = isWon ? tr.amount + trProfit : isDraw ? tr.amount : 0;

        if (mode === 'time') {
          const groupKey = `time:${tr.pairId}:${trAccMode}:${tr.expiryTime}`;
          const existing = nextOverlays.find((ov) => ov.overlayId === groupKey);
          if (existing) {
            existing.totalAmount = Number((existing.totalAmount + tr.amount).toFixed(2));
            existing.totalProfit = Number((existing.totalProfit + trProfit).toFixed(2));
            existing.totalReturn = Number((existing.totalReturn + trReturn).toFixed(2));
            existing.isDrawAll = existing.isDrawAll && isDraw;
            existing.count += 1;
            existing.closePrice = tr.closePrice ?? existing.closePrice;
            existing.settledPerfMs = nowPerf;
            dismissedResultIdsRef.current.delete(groupKey);
          } else {
            nextOverlays.push({
              overlayId: groupKey,
              pairId: tr.pairId,
              accountMode: trAccMode,
              expiryTime: tr.expiryTime,
              entryPrice: tr.entryPrice,
              closePrice: tr.closePrice ?? tr.entryPrice,
              totalAmount: Number(tr.amount.toFixed(2)),
              totalProfit: Number(trProfit.toFixed(2)),
              totalReturn: Number(trReturn.toFixed(2)),
              isDrawAll: isDraw,
              count: 1,
              expiryMode: 'time',
              settledPerfMs: nowPerf,
            });
          }
        } else {
          nextOverlays.push({
            overlayId: tr.id,
            pairId: tr.pairId,
            accountMode: trAccMode,
            expiryTime: tr.expiryTime,
            entryPrice: tr.entryPrice,
            closePrice: tr.closePrice ?? tr.entryPrice,
            totalAmount: Number(tr.amount.toFixed(2)),
            totalProfit: Number(trProfit.toFixed(2)),
            totalReturn: Number(trReturn.toFixed(2)),
            isDrawAll: isDraw,
            count: 1,
            expiryMode: 'timer',
            settledPerfMs: nowPerf,
          });
        }
      }

      settledOverlaysRef.current = nextOverlays.slice(-24);

      setToastResults((prev) =>
        [
          ...prev.filter((x) => x.expiresAtMs > nowWall),
          ...newlySettled.map((trade) => ({
            trade,
            fadeAtMs: nowWall + 4600,
            expiresAtMs: nowWall + 4950,
            phase: 'entering' as const,
          })),
        ].slice(-4)
      );
    }
  }, [activeTrades, accountMode]);

  useEffect(() => {
    if (toastResults.length === 0) return;
    const timer = setInterval(() => {
      const nowWall = Date.now();
      setToastResults((prev) => {
        let mutated = false;
        const next: typeof prev = [];
        for (const item of prev) {
          if (item.expiresAtMs <= nowWall) {
            mutated = true;
            continue;
          }
          if (item.phase !== 'exiting' && item.fadeAtMs <= nowWall) {
            mutated = true;
            next.push({ ...item, phase: 'exiting' });
          } else {
            next.push(item);
          }
        }
        return mutated ? next : prev;
      });
    }, 120);
    return () => clearInterval(timer);
  }, [toastResults.length]);

  // Pointer & hover refs
  const pointerRef = useRef({
    hoverX: -1,
    hoverY: -1,
    inside: false,
    isTouch: false,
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

  // Reset camera cleanly to deterministic initial viewport matching IMG_0534 on refresh / pair / timeframe change
  useEffect(() => {
    const key = `${pair.id}:${timeframe}`;
    const hasHistory = candles.length > 0;
    const measuredWidth = containerRef.current?.clientWidth || 0;
    if (cameraInitializedForRef.current === key && hasHistory) return;

    const step = TIMEFRAME_MS[timeframe];
    const width = measuredWidth > 0 ? measuredWidth : typeof window !== 'undefined' ? window.innerWidth : 1200;
    const defaultPitch = getScreenshotPitch(width);
    const futureRatio = width < 768 ? 0.43 : 0.395;
    const futureCandles = Math.max(5, Math.round((width * futureRatio) / defaultPitch));
    const visHistCount = Math.max(8, Math.round((width * (1 - futureRatio)) / defaultPitch));

    const all = [...candles, liveCandle];
    const recent = all.slice(-visHistCount);
    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of recent) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    }
    const span = Math.max(pair.priceStep * 6, (maxP - minP) * 1.56);
    const center = (minP + maxP) / 2;

    manualPriceAxisRef.current = false;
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
    if (hasHistory && measuredWidth > 0) {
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

      // 1. Clamp horizontal zoom pitch matching video density on mobile & desktop
      const maxPitch = getMaxChartPitch(safeW);
      const minPitch = getMinChartPitch(safeW, all.length);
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

      // 3. Always preserve exact top & bottom breathing gaps (even at max zoom-in or during any pan/move)
      const timeBandPx = oscH > 20 ? 0 : 26;
      const plotH = Math.max(100, mainH - timeBandPx);
      const topPadPx =
        safeW < 768
          ? Math.max(66, Math.min(96, Math.round(plotH * 0.16)))
          : Math.max(132, Math.min(182, Math.round(plotH * 0.23)));
      const bottomPadPx =
        oscH > 20
          ? 28
          : safeW < 768
          ? Math.max(52, Math.min(72, Math.round(plotH * 0.11)))
          : Math.max(72, Math.min(104, Math.round(plotH * 0.135)));
      const usableFrac = Math.max(0.38, (plotH - topPadPx - bottomPadPx) / plotH);
      const topFrac = topPadPx / plotH;
      const bottomFrac = bottomPadPx / plotH;

      const visSpan = Math.max(p.priceStep * 2, visMaxP - visMinP);
      const minAllowedRange = Math.max(p.priceStep * 6, visSpan / usableFrac);
      const maxAllowedRange = Math.max(minAllowedRange * 1.15, visSpan / 0.10);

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
        cam.targetCenterPrice = (minCenter + maxCenter) / 2;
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
          cam.centerPrice = (liveMinC + liveMaxC) / 2;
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

  const autoFitVisiblePriceAxis = useCallback((width: number) => {
    if (manualPriceAxisRef.current) return;
    const cam = cameraRef.current;
    const { candles: hist, liveCandle: live, pair: p, intervalMs: iv } = latestRef.current;
    const safeW = Math.max(240, width || 1000);
    const pxPerMs = cam.targetPitch / iv;
    const visLeftTime = cam.targetRightTimeMs - (safeW - 4) / pxPerMs - iv * 0.5;
    const visRightTime = cam.targetRightTimeMs - 66 / pxPerMs + iv * 0.5;
    const all = [...hist, live];
    let minP = Infinity;
    let maxP = -Infinity;
    let found = 0;
    for (let i = all.length - 1; i >= 0; i--) {
      const c = all[i];
      if (c.time > visRightTime) continue;
      if (c.time < visLeftTime) break;
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
      found++;
    }
    if (found === 0) {
      for (let i = all.length - 1; i >= 0; i--) {
        const c = all[i];
        if (c.time > cam.targetRightTimeMs) continue;
        if (c.time < visLeftTime) break;
        if (c.low < minP) minP = c.low;
        if (c.high > maxP) maxP = c.high;
        found++;
      }
    }
    if (found > 0 && minP < Infinity && maxP > -Infinity) {
      const visSpan = Math.max(p.priceStep * 2, maxP - minP);
      cam.targetPriceRange = Math.max(p.priceStep * 6, visSpan * 1.56);
      cam.targetCenterPrice = (minP + maxP) / 2;
    }
  }, []);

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
      const futureRatio = safeW < 768 ? 0.43 : 0.395;
      const futureCandles = Math.max(5, Math.round((safeW * futureRatio) / safePitch));
      const expectedRight = liveTime + ivMs * futureCandles;
      return Math.abs(targetRightTimeMs - expectedRight) <= ivMs * 1.25;
    },
    []
  );

  const applyLiveCameraReset = useCallback(() => {
    const { candles: hist, liveCandle: live, pair: p, intervalMs: iv } = latestRef.current;
    const cam = cameraRef.current;
    const width =
      containerRef.current?.clientWidth ||
      (typeof window !== 'undefined' ? window.innerWidth : 1200);
    const height = containerRef.current?.clientHeight || 700;
    const defaultPitch = getScreenshotPitch(width);
    const futureRatio = width < 768 ? 0.43 : 0.395;
    const futureCandles = Math.max(5, Math.round((width * futureRatio) / defaultPitch));
    const visHistCount = Math.max(8, Math.round((width * (1 - futureRatio)) / defaultPitch));
    const recent = [...hist, live].slice(-visHistCount);
    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of recent) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    }
    const span = Math.max(p.priceStep * 6, (maxP - minP) * 1.56);
    manualPriceAxisRef.current = false;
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
    (factor: number, anchorXRatio = 0.52) => {
      const cam = cameraRef.current;
      const canvas = canvasRef.current;
      const width = canvas ? canvas.clientWidth : 1000;
      const totalHeight = canvas ? canvas.clientHeight : 650;
      const oldPitch = cam.targetPitch;
      const { intervalMs: iv, candles: hist, liveCandle: live, pair: p } = latestRef.current;
      const all = [...hist, live];
      const maxPitch = getMaxChartPitch(width);
      const minPitch = getMinChartPitch(width, all.length);
      const nextPitch = Math.max(minPitch, Math.min(maxPitch, oldPitch * factor));

      // Bilateral squeeze anchor:
      // - When following the live candle, squeeze smoothly inward from BOTH left & right sides
      //   while gently gliding live candle from ~61.5% (max zoom-in) to ~73.3% (max zoom-out).
      // - When manually panned into history, squeeze symmetrically around the center.
      cam.targetPitch = nextPitch;
      if (cam.autoFollow) {
        const zoomFrac = Math.max(
          0,
          Math.min(1, (nextPitch - minPitch) / Math.max(0.01, maxPitch - minPitch))
        );
        const liveAnchorX =
          width < 768
            ? width * (0.55 - zoomFrac * 0.03)
            : width * (0.733 - zoomFrac * 0.118);
        cam.targetRightTimeMs = live.time + ((width - liveAnchorX) / nextPitch) * iv;
      } else {
        const centerRatio = Math.max(0.45, Math.min(0.55, anchorXRatio));
        const anchorX = width * centerRatio;
        const anchorTime = cam.targetRightTimeMs - (width - anchorX) * (iv / oldPitch);
        cam.targetRightTimeMs = anchorTime + (width - anchorX) * (iv / nextPitch);
      }

      // Temporarily clamp X before computing visible Y bounds
      clampCameraTargets(width, totalHeight);

      // Keep natural full-wave vertical structure between top & bottom safe gaps as chart squeezes
      // (unless the user explicitly adjusted the dedicated right-side price axis)
      if (!manualPriceAxisRef.current) {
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
          const visSpan = Math.max(p.priceStep * 2, maxP - minP);
          const fitSpan = Math.max(p.priceStep * 6, visSpan * 1.56);
          const fitCenter = (minP + maxP) / 2;
          cam.targetPriceRange = fitSpan;
          cam.targetCenterPrice = cam.targetCenterPrice * 0.6 + fitCenter * 0.4;
        } else {
          const scaleRatio = oldPitch / cam.targetPitch;
          const minSpan = p.priceStep * 6;
          const maxSpan = p.priceStep * 200;
          cam.targetPriceRange = Math.max(minSpan, Math.min(maxSpan, cam.targetPriceRange * scaleRatio));
        }
      }

      clampCameraTargets(width, totalHeight, { isScaleY: manualPriceAxisRef.current });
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
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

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
        const minPitch = getMinChartPitch(width, hist.length + 1);
        const scaledTargetPitch = Math.max(minPitch, Math.min(maxPitch, cam.targetPitch * ratio));
        cam.targetPitch = scaledTargetPitch;
        cam.pitch = Math.max(minPitch, Math.min(maxPitch, cam.pitch * ratio));
        if (cam.autoFollow) {
          const futureRatio = width < 768 ? 0.43 : 0.395;
          const futureCandles = Math.max(5, (width * futureRatio) / scaledTargetPitch);
          cam.targetRightTimeMs = rawLive.time + ivMs * futureCandles;
          cam.rightTimeMs = cam.targetRightTimeMs;
        }
      }
      if (prevSize.w !== width || prevSize.h !== height) {
        lastContainerSizeRef.current = { w: width, h: height };
      }

      if (!dragSt) {
        cam.vyPrice = 0;
        if (Math.abs(cam.vxMs) > 0.5) {
          cam.targetRightTimeMs += cam.vxMs;
          const damp = Math.pow(0.92, dt * 60);
          cam.vxMs *= damp;
          autoFitVisiblePriceAxis(width);
        } else {
          cam.vxMs = 0;
        }
      }

      clampCameraTargets(width, height, {
        isScaleY: dragSt?.kind === 'scaleY',
        clampLive: false,
      });

      // Unified smooth bilateral easing when zooming (gradual squeeze from both left & right sides),
      // crisp direct response when manually dragging pan/panTimeAxis/scaleY.
      const isDirectDrag =
        dragSt?.kind === 'pan' || dragSt?.kind === 'panTimeAxis' || dragSt?.kind === 'scaleY';
      const lerpFactor = 1 - Math.exp((isDirectDrag ? -19.0 : -9.5) * dt);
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
      // Reserve bottom strip exclusively for time round numbers so gridlines/candles/wicks never bleed underneath
      const timeAxisBandH = oscHeight > 20 ? 0 : 26;
      const plotHeight = Math.max(100, mainHeight - timeAxisBandH);

      const pxPerMs = cam.pitch / ivMs;
      const timeToX = (t: number) => width - (cam.rightTimeMs - t) * pxPerMs;
      const topPrice = cam.centerPrice + cam.priceRange / 2;
      const bottomPrice = cam.centerPrice - cam.priceRange / 2;
      const priceToY = (pr: number) => ((topPrice - pr) / cam.priceRange) * plotHeight;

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

      // 1. Background (exact uniform solid #1C1F2D in dark theme)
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

      const isNarrowMobile = width < 768;

      // 1b. Subtle Hollow Outlined "DEMO" Watermark (behind grid lines & candlesticks, clipped to plot area)
      if (accMode === 'demo') {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, width, plotHeight);
        ctx.clip();

        // Measure reference size so DEMO spans ~79% width on mobile and ~58% on desktop
        const refFontSize = 100;
        const wmFamily = '"Plus Jakarta Sans", "Roboto", Arial, Helvetica, sans-serif';
        ctx.font = `800 ${refFontSize}px ${wmFamily}`;
        const measuredRefW = Math.max(1, ctx.measureText('DEMO').width);
        const targetRatio = isNarrowMobile ? 0.79 : 0.58;
        const refPitch = isNarrowMobile ? 22 : 16;
        const zoomScale = Math.max(0.84, Math.min(1.16, Math.pow(cam.pitch / refPitch, 0.14)));
        const maxByHeight = plotHeight * 0.44;
        const wmSize = Math.min(
          maxByHeight,
          ((width * targetRatio) / measuredRefW) * refFontSize * zoomScale
        );

        // Smooth camera-coupled pan/slide shift (stays centered when scrolled far back)
        const liveFutureRatio = isNarrowMobile ? 0.43 : 0.395;
        const defaultLiveAnchorMs = cam.rightTimeMs - (width * liveFutureRatio) / pxPerMs;
        const panShiftPx = (rawLive.time - defaultLiveAnchorMs) * pxPerMs;
        const wmOffsetX = Math.tanh(panShiftPx / (width * 1.15)) * (width * 0.08);
        const wmX = width * 0.49 + wmOffsetX;
        // Ultra-slow vertical-only oscillation (0.005x speed) driven by native rAF (up to 240Hz where supported)
        const wmOscY = Math.sin(tSec * (2 * Math.PI * 0.005)) * (plotHeight * 0.06);
        const wmY = plotHeight * 0.49 + wmOscY;

        ctx.font = `800 ${wmSize}px ${wmFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = isNarrowMobile ? 1 : 1.2;
        // Color #2B3040 (43, 48, 64) with opacity reduced proportionally by 75% (x0.25)
        ctx.strokeStyle = isLightTheme
          ? 'rgba(43, 48, 64, 0.01625)'
          : 'rgba(43, 48, 64, 0.0125)';
        ctx.strokeText('DEMO', wmX, wmY);
        ctx.restore();
      }

      // Grid steps matching reference screenshots (~62px horizontal rows on mobile, ~72px on desktop)
      const targetGridRows = Math.max(
        5,
        Math.min(11, Math.round(plotHeight / (isNarrowMobile ? 62 : 72)))
      );
      const rawStep = cam.priceRange / targetGridRows;
      const pow10 = Math.pow(10, Math.floor(Math.log10(rawStep)));
      const niceSteps = [1, 2, 5, 10];
      let priceGridStep = pow10;
      for (const ns of niceSteps) {
        if (ns * pow10 >= rawStep) {
          priceGridStep = ns * pow10;
          break;
        }
      }

      // Vertical grid spacing matching reference (~100px / 2-min intervals on 390px mobile)
      const minTimeGapPx = isNarrowMobile
        ? Math.max(82, Math.min(108, width * 0.24))
        : Math.max(60, Math.min(82, width * 0.068));
      const minStepCandles = Math.ceil(minTimeGapPx / cam.pitch);
      const niceCandleMultiples = isNarrowMobile
        ? [2, 4, 8, 16, 32, 64]
        : [1, 2, 4, 5, 10, 15, 30, 60];
      let timeGridMultiple = niceCandleMultiples[niceCandleMultiples.length - 1];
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

      // 2. Grid lines — locked to chart coordinate system with device-pixel snapping (no drag jitter)
      // At default gridOpacity=8, dark theme uses exact #353A4D (RGB 53, 58, 77).
      if (cfg.gridOpacity > 0) {
        const isHiDpi = dpr >= 2;
        ctx.lineWidth = isHiDpi ? 0.5 : 1;
        if (isLightTheme) {
          const lightScale =
            cfg.gridOpacity <= 8
              ? cfg.gridOpacity / 8
              : 1 + Math.min(1.5, ((cfg.gridOpacity - 8) / 92) * 1.5);
          const lightAlpha = Math.min(0.45, (isHiDpi ? 0.12 : 0.08) * lightScale);
          ctx.strokeStyle = `rgba(28, 31, 45, ${lightAlpha.toFixed(4)})`;
        } else if (cfg.gridOpacity <= 8) {
          const alpha = (isHiDpi ? 1 : 0.85) * (cfg.gridOpacity / 8);
          ctx.strokeStyle = `rgba(53, 58, 77, ${alpha.toFixed(4)})`;
        } else {
          // Gently brighten above #353A4D (53, 58, 77) toward #8E98B8 if user increases slider > 8
          const tBoost = Math.min(1, (cfg.gridOpacity - 8) / 92);
          const gr = Math.round(53 + (142 - 53) * tBoost);
          const gg = Math.round(58 + (152 - 58) * tBoost);
          const gb = Math.round(77 + (184 - 77) * tBoost);
          ctx.strokeStyle = `rgb(${gr}, ${gg}, ${gb})`;
        }
        const snapGrid = (v: number) =>
          isHiDpi ? (Math.round(v * dpr) + 0.5) / dpr : Math.round(v) + 0.5;
        ctx.beginPath();
        for (let i = 0; ; i++) {
          const t = firstGridTime + i * timeGridMs;
          if (t > cam.rightTimeMs + timeGridMs) break;
          const gx = snapGrid(timeToX(t));
          if (gx < -1 || gx > width + 1) continue;
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, plotHeight);
        }
        for (let i = 0; ; i++) {
          const pr = firstGridPrice + i * priceGridStep;
          if (pr > topPrice + priceGridStep) break;
          const gy = snapGrid(priceToY(pr));
          if (gy < -1 || gy > plotHeight) continue;
          ctx.moveTo(0, gy);
          ctx.lineTo(width, gy);
        }
        ctx.stroke();
      }

      const rawAll = [...hist, live];
      const allCandles = style === 'heiken' ? toHeikenAshiCandles(rawAll) : rawAll;
      const candleGap =
        cam.pitch >= 20
          ? isNarrowMobile
            ? Math.max(2.5, Math.min(5, cam.pitch * 0.095))
            : Math.max(2, Math.min(4, cam.pitch * 0.085))
          : cam.pitch >= 10
          ? Math.max(1.2, cam.pitch * 0.12)
          : cam.pitch >= 6
          ? Math.max(0.8, cam.pitch * 0.16)
          : Math.max(0.5, cam.pitch * 0.24);
      const candleWidth = Math.max(1.2, cam.pitch - candleGap);
      const visStartIdx = Math.max(0, lowerBoundTime(allCandles, leftTimeMs - ivMs * 3) - 1);
      const visEndIdx = Math.min(
        allCandles.length - 1,
        lowerBoundTime(allCandles, cam.rightTimeMs + ivMs * 3) + 1
      );

      // Clip plot region strictly above bottom time-axis round numbers (and above oscillator pane when active)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, plotHeight);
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
      // Connect "End of trade" line & countdown directly to the active open trade's expiry when a trade is running
      const pairOpenTrades = trades.filter((tr) => tr.pairId === p.id && tr.status === 'open');
      const hasOpenPairTrade = pairOpenTrades.length > 0;
      const activeExpiryTrade = hasOpenPairTrade
        ? pairOpenTrades.reduce((best, cur) => (cur.expiryTime < best.expiryTime ? cur : best))
        : null;
      const effectiveExpiryMs = activeExpiryTrade ? activeExpiryTrade.expiryTime : expiryMs;
      const liveX = timeToX(live.time);
      const expiryX = timeToX(effectiveExpiryMs);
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
        ? 'rgba(28, 31, 45, 0.20)'
        : 'rgba(220, 226, 240, 0.29)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(Math.round(liveX) + 0.5, 0);
      ctx.lineTo(Math.round(liveX) + 0.5, plotHeight);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = isLightTheme
        ? 'rgba(28, 31, 45, 0.10)'
        : 'rgba(255, 255, 255, 0.13)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(expiryX) + 0.5, 0);
      ctx.lineTo(Math.round(expiryX) + 0.5, plotHeight);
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

      // 6. Beginning / End of trade top labels (reduced opacity by 30% for smoother look)
      const isDesktopChart = typeof window !== 'undefined' ? window.innerWidth >= 768 : width >= 700;
      const showFullTradeLabels = isDesktopChart || width >= 330;
      ctx.save();
      ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
      const begLabelText = trText('beginningOfTrade');
      const endLabelText = trText('endOfTrade');
      const begLabelW = ctx.measureText(begLabelText).width;
      const endLabelW = ctx.measureText(endLabelText).width;
      // On mobile, avoid colliding with the top-left clock + info icon (~148px wide)
      const mobileClockSafeRight = 152;
      const mobileBegCollidesClock = !isDesktopChart && liveX - 8 - begLabelW < mobileClockSafeRight;
      const tradeLabelY = isDesktopChart ? 72 : mobileBegCollidesClock ? 50 : 24;
      const showBegText = showFullTradeLabels && (isDesktopChart || liveX - 8 - begLabelW >= 58);
      const showEndText = showFullTradeLabels && (isDesktopChart || expiryX + 9 + endLabelW <= width - 54);
      ctx.globalAlpha = 0.62;
      if (showBegText) {
        ctx.fillStyle = isLightTheme ? '#5A647E' : '#7A839E';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(begLabelText, liveX - 8, tradeLabelY);
      }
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

      if (showEndText) {
        ctx.fillStyle = isLightTheme ? '#5A647E' : '#858FA9';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(endLabelText, expiryX + 9, tradeLabelY);

        if (hasOpenPairTrade || !isDesktopChart) {
          const remainingTradeSec = Math.max(0, Math.ceil((effectiveExpiryMs - liveNowMs) / 1000));
          ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = isLightTheme ? '#3E4760' : '#9BA4BF';
          ctx.fillText(formatMmSs(remainingTradeSec), expiryX + 9, tradeLabelY + 13);
        }
      }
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
        const trFadeColor = isBuy ? 'rgba(15, 175, 89, 0.21)' : 'rgba(236, 85, 67, 0.21)';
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

      // 8b. Recently Settled Trade Vertical Line & "RESULT (P/L)" Speech Bubble
      // Time mode: grouped into ONE combined bubble per expiry candle. Timer mode: separate bubble per trade.
      const hitboxes: Array<{ tradeId: string; x: number; y: number; w: number; h: number }> = [];
      const placedBubbleBoxes: Array<{ x: number; y: number; w: number; h: number }> = [];
      if (!cfg.hideTradeResults && settledOverlaysRef.current.length > 0) {
        settledOverlaysRef.current = settledOverlaysRef.current.filter(
          (item) => nowPerf - item.settledPerfMs < 8200
        );
        for (const item of settledOverlaysRef.current) {
          if (
            item.pairId !== p.id ||
            item.accountMode !== accMode ||
            dismissedResultIdsRef.current.has(item.overlayId)
          )
            continue;

          const closeX = timeToX(item.expiryTime);
          if (closeX < -40 || closeX > width + 40) continue;

          const rawCloseY = priceToY(item.closePrice);
          const closeY = Math.max(24, Math.min(plotHeight - 24, rawCloseY));
          const isWon =
            item.count > 1
              ? item.totalReturn > item.totalAmount || (item.totalReturn === item.totalAmount && item.totalProfit > 0)
              : item.totalProfit > 0;
          const isDraw = item.isDrawAll || (item.count > 1 && item.totalReturn === item.totalAmount && item.totalProfit === 0);
          const resColor = isWon ? '#0FAF59' : isDraw ? '#0FAF59' : '#EC5543';
          const resFill = isWon || isDraw ? 'rgba(15, 175, 89, 0.90)' : 'rgba(236, 85, 67, 0.90)';
          const returnAmt = item.totalReturn;
          const valStr = isWon
            ? `+${returnAmt.toFixed(2)} ${curSymbol}`
            : `${returnAmt.toFixed(2)} ${curSymbol}`;

          const overlayAge = nowPerf - item.settledPerfMs;
          const fadeAlpha = overlayAge > 7800 ? Math.max(0, 1 - (overlayAge - 7800) / 400) : 1;

          ctx.save();
          ctx.globalAlpha = fadeAlpha;
          // Vertical colored result line strictly above bottom time-axis round numbers
          ctx.strokeStyle = resColor;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(Math.round(closeX) + 0.5, 0);
          ctx.lineTo(Math.round(closeX) + 0.5, plotHeight);
          ctx.stroke();

          // Speech-bubble dimensions matching uploaded screenshot
          ctx.font = '700 14.5px "Roboto", Arial, Helvetica, sans-serif';
          const valW = ctx.measureText(valStr).width;
          ctx.font = '500 10.5px "Roboto", Arial, Helvetica, sans-serif';
          const hdrW = ctx.measureText('RESULT (P/L)').width;
          const boxW = Math.max(122, Math.max(valW + 36, hdrW + 46));
          const boxH = 50;
          const placeLeft = closeX - boxW - 14 >= 8;
          const boxX = placeLeft ? closeX - boxW - 12 : closeX + 12;
          let boxY = Math.max(8, Math.min(plotHeight - boxH - 10, closeY - Math.round(boxH * 0.56)));

          // For multiple separate Timer bubbles closing near the same time/price, stagger cleanly so all stay visible
          if (item.expiryMode === 'timer' && placedBubbleBoxes.length > 0) {
            for (let attempt = 0; attempt < 12; attempt++) {
              const overlaps = placedBubbleBoxes.some(
                (b) =>
                  boxX < b.x + b.w + 4 &&
                  boxX + boxW + 4 > b.x &&
                  boxY < b.y + b.h + 4 &&
                  boxY + boxH + 4 > b.y
              );
              if (!overlaps) break;
              const offsetDir = attempt % 2 === 0 ? -1 : 1;
              const step = Math.ceil((attempt + 1) / 2) * (boxH + 6);
              const candidateY = closeY - Math.round(boxH * 0.56) + offsetDir * step;
              if (candidateY >= 8 && candidateY <= plotHeight - boxH - 10) {
                boxY = candidateY;
              } else {
                const flippedY = closeY - Math.round(boxH * 0.56) - offsetDir * step;
                if (flippedY >= 8 && flippedY <= plotHeight - boxH - 10) {
                  boxY = flippedY;
                } else {
                  boxY = Math.max(8, Math.min(plotHeight - boxH - 10, candidateY));
                }
              }
            }
          }
          placedBubbleBoxes.push({ x: boxX, y: boxY, w: boxW, h: boxH });

          // Unified speech-bubble path (rounded rect + pointer triangle) so translucent fill has zero double-alpha seam
          const r = 6;
          const tipY = Math.max(boxY + 12, Math.min(boxY + boxH - 12, closeY));
          const triHalfH = 7;
          const triLen = 7;

          ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 3;
          ctx.beginPath();
          ctx.moveTo(boxX + r, boxY);
          ctx.lineTo(boxX + boxW - r, boxY);
          ctx.quadraticCurveTo(boxX + boxW, boxY, boxX + boxW, boxY + r);
          if (placeLeft) {
            ctx.lineTo(boxX + boxW, tipY - triHalfH);
            ctx.lineTo(boxX + boxW + triLen, tipY);
            ctx.lineTo(boxX + boxW, tipY + triHalfH);
          }
          ctx.lineTo(boxX + boxW, boxY + boxH - r);
          ctx.quadraticCurveTo(boxX + boxW, boxY + boxH, boxX + boxW - r, boxY + boxH);
          ctx.lineTo(boxX + r, boxY + boxH);
          ctx.quadraticCurveTo(boxX, boxY + boxH, boxX, boxY + boxH - r);
          if (!placeLeft) {
            ctx.lineTo(boxX, tipY + triHalfH);
            ctx.lineTo(boxX - triLen, tipY);
            ctx.lineTo(boxX, tipY - triHalfH);
          }
          ctx.lineTo(boxX, boxY + r);
          ctx.quadraticCurveTo(boxX, boxY, boxX + r, boxY);
          ctx.closePath();
          ctx.fillStyle = resFill;
          ctx.fill();

          ctx.shadowColor = 'transparent';
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;

          // "RESULT (P/L)" header matching uploaded screenshot
          ctx.font = '500 10.5px "Roboto", Arial, Helvetica, sans-serif';
          ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText('RESULT (P/L)', boxX + 11, boxY + 9);

          // Top-right '×' dismiss icon matching uploaded screenshot
          const xCx = boxX + boxW - 11.5;
          const xCy = boxY + 11.5;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.76)';
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(xCx - 3.2, xCy - 3.2);
          ctx.lineTo(xCx + 3.2, xCy + 3.2);
          ctx.moveTo(xCx + 3.2, xCy - 3.2);
          ctx.lineTo(xCx - 3.2, xCy + 3.2);
          ctx.stroke();

          hitboxes.push({
            tradeId: item.overlayId,
            x: boxX + boxW - 22,
            y: boxY,
            w: 22,
            h: 22,
          });

          // Bold numeric payout in exact Roboto sans-serif font matching uploaded screenshot
          ctx.font = '700 14.5px "Roboto", Arial, Helvetica, sans-serif';
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'bottom';
          ctx.fillText(valStr, boxX + 11, boxY + boxH - 9);

          // Close dot on vertical line: colored core + crisp solid white outer ring
          ctx.beginPath();
          ctx.arc(closeX, closeY, 4.1, 0, Math.PI * 2);
          ctx.fillStyle = resColor;
          ctx.fill();
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();

          ctx.restore();
        }
      }
      resultCloseHitboxesRef.current = hitboxes;

      // 9. Hover Crosshair lines (desktop mouse only — never shown on mobile/touch)
      const showDesktopCrosshair = isDesktopChart && !ptr.isTouch && ptr.inside && ptr.hoverX >= 0 && ptr.hoverY >= 0 && ptr.hoverY <= plotHeight;
      if (showDesktopCrosshair) {
        ctx.save();
        ctx.strokeStyle = isLightTheme
          ? 'rgba(28, 31, 45, 0.25)'
          : 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, Math.round(ptr.hoverY) + 0.5);
        ctx.lineTo(width, Math.round(ptr.hoverY) + 0.5);
        ctx.moveTo(Math.round(ptr.hoverX) + 0.5, 0);
        ctx.lineTo(Math.round(ptr.hoverX) + 0.5, plotHeight);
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
      // Keep the entire plotting area background uniform #1C1F2D (no right-edge gradient)
      const gradRgb = isLightTheme ? '247, 249, 252' : isTwilightTheme ? '36, 43, 64' : '28, 31, 45';

      // Keep the bottom time-axis strip solid chart background (never transparent, no gridlines/candles bleed)
      if (timeAxisBandH > 0) {
        ctx.fillStyle = chartBgHex;
        ctx.fillRect(0, plotHeight, width, height - plotHeight);
      } else {
        const bottomGrad = ctx.createLinearGradient(0, height - 30, 0, height);
        bottomGrad.addColorStop(0, `rgba(${gradRgb}, 0)`);
        bottomGrad.addColorStop(0.4, `rgba(${gradRgb}, 0.48)`);
        bottomGrad.addColorStop(1, `rgba(${gradRgb}, 0.75)`);
        ctx.fillStyle = bottomGrad;
        ctx.fillRect(0, height - 30, width, 30);
      }

      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.font = '500 11px "Roboto", Arial, Helvetica, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      if (!cfg.performanceMode && !isLightTheme) {
        ctx.shadowColor = 'rgba(28, 31, 45, 0.85)';
        ctx.shadowBlur = 3;
      }
      ctx.fillStyle = isLightTheme ? '#4A546E' : '#DCE2F0';
      for (let i = 0; ; i++) {
        const pr = firstGridPrice + i * priceGridStep;
        if (pr > topPrice + priceGridStep) break;
        const gy = priceToY(pr);
        if (gy < 18 || gy > plotHeight - 4) continue;
        ctx.fillText(pr.toFixed(p.decimals), width - 8, gy - 5);
      }
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.font = '500 11px "Roboto", Arial, Helvetica, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (!cfg.performanceMode && !isLightTheme) {
        ctx.shadowColor = 'rgba(28, 31, 45, 0.85)';
        ctx.shadowBlur = 3;
      }
      const leftLabelPad = isNarrowMobile ? 22 : 28;
      const rightLabelPad = isNarrowMobile ? 22 : 62;
      for (let i = 0; ; i++) {
        const t = firstGridTime + i * timeGridMs;
        if (t > cam.rightTimeMs + timeGridMs) break;
        const gx = timeToX(t);
        if (gx < leftLabelPad || gx > width - rightLabelPad) continue;
        const lbl = formatAxisTimeLabel(t, nowMs, cfg.timezoneOffsetMin);
        ctx.fillStyle = lbl.isDayBoundary
          ? isLightTheme
            ? '#1C1F2D'
            : '#E6ECF7'
          : isLightTheme
          ? '#4A546E'
          : '#DCE2F0';
        ctx.fillText(lbl.text, gx, height - 13);
      }
      ctx.restore();

      // 11. Floating Badges (Highest High & Lowest Low visible candle badges — compact & 30% reduced opacity)
      if (visibleMaxHigh > -Infinity && visibleMaxHighY > (isDesktopChart ? 72 : 24) && visibleMaxHighY < plotHeight - 24) {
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

      if (visibleMinLow < Infinity && visibleMinLowY > 24 && visibleMinLowY < plotHeight - 24) {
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
      const timerY = Math.max(14, Math.min(plotHeight - 14, exactCloseY));
      if (timerX > 10 && timerX < width - 70 && exactCloseY > 6 && exactCloseY < plotHeight - 6) {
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

      if (exactCloseY > 10 && exactCloseY < plotHeight - 10) {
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

      if (showDesktopCrosshair) {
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

        // Bottom-left OHLC hover readout matching uploaded MP4 video (transparent, right of left tool icons)
        if (allCandles.length > 0) {
          let hoveredCandle = allCandles[allCandles.length - 1];
          let minDiff = Infinity;
          const idxNear = lowerBoundTime(allCandles, hoverData.timeMs);
          for (let ci = Math.max(0, idxNear - 1); ci <= Math.min(allCandles.length - 1, idxNear + 1); ci++) {
            const diff = Math.abs(allCandles[ci].time - hoverData.timeMs);
            if (diff < minDiff) {
              minDiff = diff;
              hoveredCandle = allCandles[ci];
            }
          }
          const ohlcX = 50;
          const ohlcValX = 91;
          const ohlcBottomY = plotHeight - 9;
          const lineH = 15;
          const rows: Array<[string, string]> = [
            ['Open:', hoveredCandle.open.toFixed(p.decimals)],
            ['Close:', hoveredCandle.close.toFixed(p.decimals)],
            ['High:', hoveredCandle.high.toFixed(p.decimals)],
            ['Low:', hoveredCandle.low.toFixed(p.decimals)],
          ];
          ctx.save();
          ctx.globalAlpha = 0.5;
          ctx.font = '500 11px "Roboto", Arial, Helvetica, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          for (let ri = 0; ri < rows.length; ri++) {
            const ry = ohlcBottomY - (rows.length - 1 - ri) * lineH;
            ctx.fillStyle = isLightTheme ? '#4A546E' : '#DCE2F0';
            ctx.fillText(rows[ri][0], ohlcX, ry);
            ctx.fillStyle = isLightTheme ? '#1C1F2D' : '#FFFFFF';
            ctx.fillText(rows[ri][1], ohlcValX, ry);
          }
          ctx.restore();
        }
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
  }, [screenToData, getMainHeight, clampCameraTargets, autoFitVisiblePriceAxis]);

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

    const oscH = Math.max(0, rect.height - mainH);
    const timeAxisBandH = oscH > 20 ? 0 : 26;
    const plotH = Math.max(100, mainH - timeAxisBandH);

    if (timeAxisBandH > 0 && y > plotH && y <= mainH) {
      // Dedicated bottom time-axis horizontal navigation
      dragStateRef.current = { kind: 'panTimeAxis' };
      canvas.style.cursor = 'ew-resize';
    } else {
      // Strictly horizontal panning only — vertical chart movement is completely locked
      manualPriceAxisRef.current = false;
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
    const isTouchOrMobile = e.pointerType === 'touch' || (typeof window !== 'undefined' && window.innerWidth < 768);

    pointerRef.current.isTouch = isTouchOrMobile;
    if (isTouchOrMobile) {
      pointerRef.current.hoverX = -1;
      pointerRef.current.hoverY = -1;
      pointerRef.current.inside = false;
    } else {
      pointerRef.current.hoverX = x;
      pointerRef.current.hoverY = y;
      pointerRef.current.inside = true;
    }

    const dragSt = dragStateRef.current;
    const cam = cameraRef.current;
    const mainH = getMainHeight(rect.height);

    if (!dragSt) {
      if (isTouchOrMobile) {
        canvas.style.cursor = 'default';
        pointerRef.current.lastX = x;
        pointerRef.current.lastY = y;
        return;
      }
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
      const oscH = Math.max(0, rect.height - mainH);
      const timeAxisBandH = oscH > 20 ? 0 : 26;
      const plotH = Math.max(100, mainH - timeAxisBandH);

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
      } else if (timeAxisBandH > 0 && y > plotH && y <= mainH) {
        canvas.style.cursor = 'ew-resize';
      } else {
        canvas.style.cursor = 'default';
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
      // Dedicated right-side price axis control: allows vertical scaling (and vertical shifting with Shift)
      manualPriceAxisRef.current = true;
      cam.vyPrice = 0;
      if (dragSt.mode === 'shift') {
        const dPrice = (dy / Math.max(1, mainH)) * cam.priceRange;
        cam.targetCenterPrice += dPrice;
      } else {
        const factor = Math.exp(dy * 0.006);
        const minSpan = latestRef.current.pair.priceStep * 2.5;
        const maxSpan = latestRef.current.pair.priceStep * 200;
        cam.targetPriceRange = Math.max(minSpan, Math.min(maxSpan, cam.targetPriceRange * factor));
      }
      clampCameraTargets(rect.width, rect.height, { isScaleY: true, clampLive: true });
      return;
    }

    if (dragSt.kind === 'pan' || dragSt.kind === 'panTimeAxis') {
      // Horizontal-only panning — vertical dragging over the main chart area is completely disabled
      if (Math.abs(dx) < 0.01) {
        cam.vyPrice = 0;
        return;
      }
      if (jumpResetTimerRef.current !== null) {
        window.clearTimeout(jumpResetTimerRef.current);
        jumpResetTimerRef.current = null;
        setJumpBtnActive(false);
      }
      const { intervalMs: ivMs, liveCandle: live } = latestRef.current;
      const msPerPx = ivMs / cam.pitch;
      const dTimeMs = -dx * msPerPx;

      cam.targetRightTimeMs += dTimeMs;
      cam.vxMs = dTimeMs * 0.55;
      cam.vyPrice = 0;

      // Auto-fit price scale smoothly to visible candles during horizontal navigation (unless manually adjusted via right axis)
      autoFitVisiblePriceAxis(rect.width);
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
      canvas.style.cursor = 'default';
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
        cam.vyPrice = 0;
        autoFitVisiblePriceAxis(rect.width);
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

      const sensitivity = e.ctrlKey ? 0.008 : 0.00105;
      const zoomFactor = Math.max(0.86, Math.min(1.16, Math.exp(-e.deltaY * sensitivity)));
      manualPriceAxisRef.current = false;
      zoomBy(zoomFactor, 0.52);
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
          const ratio = dist / pointerRef.current.pinchDist;
          zoomBy(Math.max(0.86, Math.min(1.16, ratio)), 0.52);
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
  }, [zoomBy, clampCameraTargets, autoFitVisiblePriceAxis, checkIsPannedAway, checkShouldAutoFollow]);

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
        className="flex-1 relative min-w-0 h-full bg-[#1C1F2D] overflow-hidden touch-none overscroll-none"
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
          className={`w-full h-full block touch-none cursor-default transition-opacity duration-200 ${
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

        {/* MOBILE TOP-LEFT FLOATING STACK (< 768px) — exact match to reference */}
        <div className="flex md:hidden absolute top-[8px] left-[8px] right-[8px] items-start gap-[8px] z-30 pointer-events-none">
          <div className="relative flex flex-col items-center gap-[8px] pointer-events-auto shrink-0">
            {/* Collapsed 3-Dot Menu Toggle Button */}
            {openMenu !== 'mobile' && (
              <button
                type="button"
                onClick={() => {
                  setMobileSubMenu('tf');
                  setOpenMenu('mobile');
                }}
                aria-label="Chart tools"
                className="mob-press-strong relative w-[38px] h-[34px] min-[375px]:w-[42px] min-[375px]:h-[36px] rounded-[8px] flex items-center justify-center cursor-pointer shadow bg-[#35394B] hover:bg-[#3F4458]"
              >
                <svg
                  viewBox="0 0 24 8"
                  className="w-[18px] h-[6px] fill-white"
                  aria-hidden="true"
                >
                  <circle cx="4" cy="4" r="2.2" />
                  <circle cx="12" cy="4" r="2.2" />
                  <circle cx="20" cy="4" r="2.2" />
                </svg>
              </button>
            )}

            {/* Expanded Unified Solid 3-Dot Chart Tools Card (Zero Transparency) */}
            {openMenu === 'mobile' && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="mob-fade-pop pointer-events-auto flex items-stretch gap-[10px] p-[10px] rounded-[8px] bg-[#35394B] border border-[#404558] shadow-[0_14px_34px_rgba(0,0,0,0.58)]"
              >
                {/* Left Vertical 5-Button Icon Rail */}
                <div className="flex flex-col items-center justify-between gap-[8px] shrink-0">
                  {/* 1. Blue 3-Dot Close Button with overlapping X badge */}
                  <button
                    type="button"
                    onClick={() => setOpenMenu(null)}
                    aria-label="Close chart tools"
                    className="mob-press-strong relative w-[36px] h-[36px] rounded-[7px] bg-[#026FD3] hover:bg-[#1682E6] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <span className="absolute -top-[5px] -right-[5px] w-[16px] h-[16px] rounded-full bg-[#2B3040] border border-[#4B5166] text-white flex items-center justify-center shadow">
                      <X className="w-[9.5px] h-[9.5px] stroke-[2.6]" />
                    </span>
                    <svg
                      viewBox="0 0 24 8"
                      className="w-[17px] h-[5.5px] fill-white"
                      aria-hidden="true"
                    >
                      <circle cx="4" cy="4" r="2.3" />
                      <circle cx="12" cy="4" r="2.3" />
                      <circle cx="20" cy="4" r="2.3" />
                    </svg>
                  </button>

                  {/* 2. Drawings (Pencil) */}
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onToggleDrawingsPanel();
                    }}
                    aria-label="Drawings"
                    className={`mob-press w-[36px] h-[36px] rounded-[7px] flex items-center justify-center cursor-pointer transition-colors ${
                      drawingsPanelOpen
                        ? 'bg-white text-[#1C1F2D]'
                        : 'bg-[#2B3040] hover:bg-[#3A3F52] text-white'
                    }`}
                  >
                    <svg
                      viewBox="0 0 20 20"
                      className="w-[16px] h-[16px]"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M14.3 2.3a1 1 0 0 1 1.4 0l2 2a1 1 0 0 1 0 1.4l-9.9 9.9-3.9 1a.6.6 0 0 1-.7-.7l1-3.9 10.1-9.7Zm-.9 2.9-7.9 7.9-.4 1.6 1.6-.4 7.9-7.9-1.2-1.2Z" />
                    </svg>
                  </button>

                  {/* 3. Timeframe (e.g. 1m) */}
                  <button
                    type="button"
                    onClick={() => setMobileSubMenu('tf')}
                    aria-label="Timeframe"
                    className={`mob-press w-[36px] h-[36px] rounded-[7px] flex items-center justify-center text-[12.5px] font-bold leading-none cursor-pointer transition-colors ${
                      mobileSubMenu === 'tf'
                        ? 'bg-white text-[#1C1F2D]'
                        : 'bg-[#2B3040] hover:bg-[#3A3F52] text-white'
                    }`}
                  >
                    {timeframe}
                  </button>

                  {/* 4. Chart Type (Candles) */}
                  <button
                    type="button"
                    onClick={() => setMobileSubMenu('style')}
                    aria-label="Chart type"
                    className={`mob-press w-[36px] h-[36px] rounded-[7px] flex items-center justify-center cursor-pointer transition-colors ${
                      mobileSubMenu === 'style'
                        ? 'bg-white text-[#1C1F2D]'
                        : 'bg-[#2B3040] hover:bg-[#3A3F52] text-white'
                    }`}
                  >
                    <svg
                      viewBox="0 0 20 20"
                      className="w-[17px] h-[17px]"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <rect x="6" y="3" width="1.6" height="14" rx="0.8" />
                      <rect x="4.2" y="6.5" width="5.2" height="6.8" rx="0.9" />
                      <rect x="12.6" y="2.5" width="1.6" height="15" rx="0.8" />
                      <rect x="10.8" y="5.2" width="5.2" height="6.6" rx="0.9" />
                    </svg>
                  </button>

                  {/* 5. Indicators (Crossed Drafting Tool) */}
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onToggleIndicatorsPanel();
                    }}
                    aria-label="Indicators"
                    className={`mob-press w-[36px] h-[36px] rounded-[7px] flex items-center justify-center cursor-pointer transition-colors ${
                      indicatorsPanelOpen
                        ? 'bg-white text-[#1C1F2D]'
                        : 'bg-[#2B3040] hover:bg-[#3A3F52] text-white'
                    }`}
                  >
                    <svg
                      viewBox="0 0 20 20"
                      className="w-[17px] h-[17px]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M5.2 14.8 14.8 5.2" />
                      <path d="M13.5 3.9 16.1 6.5" />
                      <path d="M5.2 5.2 14.8 14.8" />
                      <path d="M4 16l2.4-.7L4.7 13.6 4 16Z" fill="currentColor" stroke="none" />
                      <circle cx="10" cy="10" r="1.4" fill="currentColor" stroke="none" />
                    </svg>
                  </button>
                </div>

                {/* Right Solid Inner Options Panel (Timeframe Grid OR Chart Type List) */}
                <div className="bg-[#4A4D5D] rounded-[8px] p-[8px] w-[206px] min-[340px]:w-[228px] max-w-[calc(100vw-88px)] flex flex-col justify-center">
                  {mobileSubMenu === 'tf' ? (
                    <div className="grid grid-cols-3 gap-[6px]">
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
                            className={`h-[38px] rounded-[6px] text-[13.5px] font-medium flex items-center justify-center cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#535665] text-[#A2A7B5]'
                                : 'text-white hover:bg-[#575B6C]'
                            }`}
                          >
                            {tf}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-[6px]">
                      {(
                        [
                          { id: 'area', label: 'Area' },
                          { id: 'candles', label: 'Candles' },
                          { id: 'bars', label: 'Bars' },
                          { id: 'heiken', label: 'Heiken Ashi' },
                        ] as Array<{ id: ChartStyle; label: string }>
                      ).map(({ id, label }) => {
                        const active = chartStyle === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              onChangeChartStyle(id);
                              setOpenMenu(null);
                            }}
                            className={`h-[44px] px-3.5 rounded-[7px] flex items-center gap-3.5 text-[14.5px] font-medium cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#535665] text-[#B5BAC8]'
                                : 'text-white hover:bg-[#575B6C]'
                            }`}
                          >
                            {id === 'area' && (
                              <svg viewBox="0 0 20 20" className="w-[18px] h-[18px] shrink-0" fill="currentColor" aria-hidden="true">
                                <path d="M2 15.5V10.5l4-3 4 3 4.5-5L18 8v7.5H2Z" opacity="0.95" />
                                <path d="M2 10.5l4-3 4 3 4.5-5L18 8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            )}
                            {id === 'candles' && (
                              <svg viewBox="0 0 20 20" className="w-[18px] h-[18px] shrink-0" fill="currentColor" aria-hidden="true">
                                <rect x="5" y="3" width="1.5" height="14" rx="0.7" />
                                <rect x="3.5" y="6" width="4.5" height="7" rx="0.8" />
                                <rect x="13" y="2.5" width="1.5" height="14.5" rx="0.7" />
                                <rect x="11.5" y="5" width="4.5" height="6" rx="0.8" />
                              </svg>
                            )}
                            {id === 'bars' && (
                              <svg viewBox="0 0 20 20" className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                                <path d="M6 3.5v13M3.5 11.5H6M6 7h2.5M14 4v12.5M11.5 9.5H14M14 6.5h2.5" />
                              </svg>
                            )}
                            {id === 'heiken' && (
                              <svg viewBox="0 0 20 20" className="w-[18px] h-[18px] shrink-0" fill="currentColor" aria-hidden="true">
                                <rect x="5" y="3.5" width="1.5" height="12.5" rx="0.7" />
                                <rect x="3.5" y="5.5" width="4.5" height="8" rx="0.8" />
                                <rect x="13" y="3" width="1.5" height="13.5" rx="0.7" />
                                <rect x="11.5" y="7" width="4.5" height="7" rx="0.8" />
                              </svg>
                            )}
                            <span className="truncate">{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Default Briefcase (always visible when tools menu is closed) + collapsible Trader of the Year card */}
            {openMenu !== 'mobile' && (
              <>
                <button
                  type="button"
                  onClick={onOpenMobileOrders}
                  aria-label={mobileOrdersOpen ? 'Close trades and orders' : 'Trades and orders'}
                  className={`mob-press-strong relative w-[38px] h-[34px] min-[375px]:w-[42px] min-[375px]:h-[36px] rounded-[8px] flex items-center justify-center cursor-pointer shadow ${
                    mobileOrdersOpen
                      ? 'bg-[#0277E8] hover:bg-[#1990FF]'
                      : 'bg-[#363C50]/95 hover:bg-[#414961]'
                  }`}
                >
                  {mobileOrdersOpen ? (
                    <span className="absolute -top-[6px] -right-[6px] w-[18px] h-[18px] rounded-full bg-[#3A4154] border-[1.5px] border-[#1C1F2D] text-white flex items-center justify-center shadow">
                      <X className="w-[10px] h-[10px] stroke-[2.8]" />
                    </span>
                  ) : (
                    <span className="absolute -top-[5px] -right-[5px] min-w-[17px] h-[17px] px-1 rounded-full bg-[#0277E8] text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums shadow-[0_2px_6px_rgba(0,0,0,0.4)]">
                      {mobileTradesCount}
                    </span>
                  )}
                  <svg
                    viewBox="0 0 24 22"
                    className="w-[17px] h-[15px] min-[375px]:w-[19px] min-[375px]:h-[17px] fill-white"
                    aria-hidden="true"
                  >
                    <path d="M8.5 1.5C7.67 1.5 7 2.17 7 3v2H3.5C2.12 5 1 6.12 1 7.5v3.1h8.8v-.85c0-.41.34-.75.75-.75h2.9c.41 0 .75.34.75.75v.85H23V7.5C23 6.12 21.88 5 20.5 5H17V3c0-.83-.67-1.5-1.5-1.5h-7ZM9 3.5h6V5H9V3.5Z" />
                    <path d="M1 12.2v6.3C1 19.88 2.12 21 3.5 21h17c1.38 0 2.5-1.12 2.5-2.5v-6.3h-8.8v.85c0 .41-.34.75-.75.75h-2.9a.75.75 0 0 1-.75-.75v-.85H1Z" />
                  </svg>
                </button>

                {!mobileStackCollapsed ? (
                  <div className="mob-fade-pop w-[38px] min-[375px]:w-[42px] p-[3px] rounded-[8px] bg-[#363C50]/95 flex flex-col items-center shadow">
                    <button
                      type="button"
                      onClick={onOpenTrader2026}
                      className="mob-press w-[32px] h-[44px] min-[375px]:w-[36px] min-[375px]:h-[48px] rounded-[6px] overflow-hidden cursor-pointer block"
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
                      aria-label="Hide Trader of the Year banner"
                      className="mob-press w-full h-[17px] flex items-center justify-center text-white cursor-pointer"
                    >
                      <ChevronUp className="w-[14px] h-[14px] stroke-[2.8]" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMobileStackCollapsed(false)}
                    aria-label="Show Trader of the Year banner"
                    className="mob-press-strong w-[38px] min-[375px]:w-[42px] h-[22px] rounded-[8px] bg-[#363C50]/95 flex items-center justify-center text-white cursor-pointer shadow"
                  >
                    <ChevronUp className="w-[14px] h-[14px] stroke-[2.6] rotate-180" />
                  </button>
                )}
              </>
            )}
          </div>

          {openMenu !== 'mobile' && (
          <div className="flex flex-col items-start gap-1 min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-h-[34px] max-w-full">
              <div className="flex items-start gap-[4px] min-w-0">
                <span
                  aria-hidden="true"
                  className="w-[5px] h-[5px] mt-[3.5px] rounded-full bg-[#0FAF59] shadow-[0_0_4px_rgba(15,175,89,0.55)] shrink-0"
                />
                <div className="flex flex-col leading-[1.15] min-w-0 tabular-nums whitespace-nowrap">
                  <span className="text-[9.5px] font-medium text-white tracking-[0.01em] leading-[11.5px]">
                    {formatTzHms(utcNowMs, settings.timezoneOffsetMin)}
                  </span>
                  <span className="text-[8.5px] font-normal text-[#8E96B0] opacity-75 leading-[10.5px] mt-[1px]">
                    {getTzLabel(settings.timezoneOffsetMin)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenPairInfo}
                aria-label="Pair information"
                className="mob-press-strong pointer-events-auto w-[17px] h-[17px] rounded-full bg-[#0277E8]/15 hover:bg-[#0277E8]/28 flex items-center justify-center cursor-pointer shrink-0"
              >
                <span className="w-[11px] h-[11px] rounded-full bg-[#0277E8] flex items-center justify-center shadow-[0_1px_4px_rgba(2,119,232,0.45)]">
                  <svg viewBox="0 0 12 12" className="w-[6.5px] h-[6.5px] fill-white" aria-hidden="true">
                    <circle cx="6" cy="2.9" r="1.15" />
                    <rect x="5.05" y="4.9" width="1.9" height="4.9" rx="0.85" />
                  </svg>
                </span>
              </button>
            </div>

          </div>
          )}
        </div>

        {/* MOBILE TOP-RIGHT TOAST STACK (< 768px) — exact match to IMG_0326 (Desktop unchanged) */}
        {(openedToasts.length > 0 || errorToast) && (
          <div className="flex md:hidden absolute top-[10px] left-[62px] right-[6px] flex-col items-stretch gap-1.5 z-40 pointer-events-none">
            {openedToasts.slice(-4).map((toast) => (
              <div
                key={`mob-${toast.id}`}
                className={`pointer-events-auto flex items-start justify-between gap-2.5 w-full pl-3.5 pr-3 py-3 rounded-[6px] bg-[#0FAF59] shadow-[0_6px_18px_rgba(15,175,89,0.42)] ${
                  toast.phase === 'exiting'
                    ? 'trade-opened-toast-exit'
                    : 'trade-opened-toast-enter'
                }`}
              >
                <span className="text-[13.5px] font-medium text-white leading-[1.32] tabular-nums flex-1 break-words">
                  Trade opened with price: {toast.priceText} {toast.symbol}
                </span>
                <button
                  type="button"
                  onClick={() => dismissOpenedToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="w-[20px] h-[20px] mt-[1px] rounded-full bg-[#242B3D]/90 hover:bg-[#1C2331] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <X className="w-[11px] h-[11px] text-white stroke-[2.8]" />
                </button>
              </div>
            ))}

            {errorToast && (
              <div
                key={`mob-${errorToast.id}`}
                className={`pointer-events-auto flex items-center justify-between gap-2.5 w-full pl-3.5 pr-3 py-3 rounded-[6px] bg-[#DB4635] shadow-[0_6px_18px_rgba(219,70,53,0.42)] ${
                  errorToast.phase === 'exiting'
                    ? 'trade-opened-toast-exit'
                    : 'trade-opened-toast-enter'
                }`}
              >
                <span className="text-[13.5px] font-medium text-white leading-[1.32] tabular-nums flex-1 break-words">
                  {errorToast.message}
                </span>
                <button
                  type="button"
                  onClick={dismissErrorToast}
                  aria-label="Dismiss notification"
                  className="w-[20px] h-[20px] rounded-full bg-[#242B3D]/90 hover:bg-[#1C2331] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <X className="w-[11px] h-[11px] text-white stroke-[2.8]" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* DESKTOP TOP-LEFT Live Clock, Timezone, PAIR INFORMATION & Active Drawing/Indicator Chips (exact match to DevTools screenshots) */}
        <div className="hidden md:flex absolute top-[62px] left-[9px] flex-col items-start pointer-events-none z-20 max-w-[calc(100%-100px)] font-['Roboto',Arial,Helvetica,sans-serif]">
          <div className="flex items-center gap-[5px] text-[10px] leading-[12px] tabular-nums">
            <div className="relative pl-[16px] h-[12px] flex items-center text-white font-normal leading-[12px]">
              <span
                aria-hidden="true"
                className="w-[12px] h-[12px] rounded-full bg-[#0FAF59]/25 flex items-center justify-center absolute left-0 top-1/2 -translate-y-1/2"
              >
                <span className="w-[4.5px] h-[4.5px] rounded-full bg-[#0FAF59]" />
              </span>
              <span>{formatTzHms(utcNowMs, settings.timezoneOffsetMin)}</span>
            </div>
            <span className="text-[#7D859E] text-[10px] font-normal leading-[12px]">
              {getTzLabel(settings.timezoneOffsetMin)}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenPairInfo}
            aria-label={t('pairInformation')}
            className="pointer-events-auto mt-[8px] mb-[10px] h-[32px] px-[10px] py-[8px] rounded-full bg-[#026FD31A] hover:bg-[#026FD330] flex items-center gap-[6px] transition-colors cursor-pointer shrink-0"
          >
            <span className="w-[16px] h-[16px] rounded-full bg-[#026FD3] flex items-center justify-center shrink-0">
              <svg viewBox="0 0 12 12" className="w-[9.5px] h-[9.5px] fill-white" aria-hidden="true">
                <circle cx="6" cy="3" r="1.15" />
                <rect x="5.1" y="5" width="1.8" height="4.8" rx="0.8" />
              </svg>
            </span>
            <span className="font-['Roboto',Arial,Helvetica,sans-serif] text-[10px] leading-[12px] font-medium tracking-[0.02em] text-[#2B95FF] uppercase whitespace-nowrap">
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

          {/* Instant Stacked Trade Opened Notification Banners */}
          {openedToasts.length > 0 && (
            <div className="flex flex-col items-start gap-[6px]">
              {openedToasts.map((toast) => (
                <div
                  key={toast.id}
                  className={`pointer-events-auto inline-flex items-center gap-2.5 pl-[12px] pr-[9px] py-[7px] rounded-[4px] bg-[#0FAF59] shadow-[0_4px_14px_rgba(15,175,89,0.42)] ${
                    toast.phase === 'exiting'
                      ? 'trade-opened-toast-exit'
                      : 'trade-opened-toast-enter'
                  }`}
                >
                  <span className="text-[11.5px] font-semibold text-white tracking-[0.01em] leading-none whitespace-nowrap tabular-nums">
                    Trade opened with price: {toast.priceText} {toast.symbol}
                  </span>
                  <button
                    type="button"
                    onClick={() => dismissOpenedToast(toast.id)}
                    aria-label="Dismiss notification"
                    className="w-[16px] h-[16px] rounded-full bg-[#1C2331]/85 hover:bg-[#1C2331] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    <X className="w-[9px] h-[9px] text-white stroke-[2.6]" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Max Trade Amount / Validation Error Notification Banner */}
          {errorToast && (
            <div
              key={errorToast.id}
              className={`pointer-events-auto inline-flex items-center gap-2.5 pl-[14px] pr-[11px] h-[36px] rounded-[4px] bg-[#DB4635] shadow-[0_4px_14px_rgba(219,70,53,0.42)] ${
                errorToast.phase === 'exiting'
                  ? 'trade-opened-toast-exit'
                  : 'trade-opened-toast-enter'
              }`}
            >
              <span className="text-[12px] font-medium text-white tracking-[0.01em] leading-none whitespace-nowrap tabular-nums">
                {errorToast.message}
              </span>
              <button
                type="button"
                onClick={dismissErrorToast}
                aria-label="Dismiss notification"
                className="w-[16px] h-[16px] rounded-full bg-[#353A4D] hover:bg-[#41475E] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X className="w-[9px] h-[9px] text-white stroke-[2.5]" />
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

        {/* Bottom-Left Settled Trade Result Toast Cards (exact screenshot colors, Roboto typography, +25% size) */}
        {!settings.hideTradeResults && toastResults.length > 0 && (
          <div className="absolute left-2 min-[340px]:left-3 md:left-[46px] bottom-[34px] z-20 flex flex-col gap-2 pointer-events-auto max-w-[calc(100%-16px)]">
            {toastResults.map(({ trade: tr, phase }) => {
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
                  className={`relative min-w-[196px] max-w-[230px] font-[Roboto,Arial,Helvetica,sans-serif] bg-[#353A4D] rounded-[5px] shadow-[0_6px_18px_rgba(0,0,0,0.32)] px-[13px] py-[11px] ${
                    phase === 'exiting' ? 'trade-opened-toast-exit' : 'settled-result-toast-enter'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setToastResults((prev) =>
                        prev.map((item) =>
                          item.trade.id === tr.id ? { ...item, phase: 'exiting' as const } : item
                        )
                      );
                      window.setTimeout(() => {
                        setToastResults((prev) => prev.filter((item) => item.trade.id !== tr.id));
                      }, 280);
                    }}
                    aria-label="Close trade result"
                    className="absolute top-[6px] right-[7px] p-0.5 text-[#6F7380] hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-[12.5px] h-[12.5px] stroke-[1.75]" />
                  </button>

                  <div className="flex items-center gap-[6px] pr-[18px]">
                    {pairObj && (
                      <img
                        src={pairObj.icon}
                        alt={tr.symbol}
                        className="w-[19px] h-[16px] object-contain shrink-0"
                      />
                    )}
                    <span className="text-[12px] font-black leading-none tracking-[0.01em] text-white truncate max-w-[94px]">
                      {pairObj?.symbol ?? tr.symbol}
                    </span>
                    <span className="text-[11px] leading-none text-[#727583] font-bold shrink-0">
                      ·
                    </span>
                    <span className="text-[11.5px] leading-none font-medium text-[#9A9DA6] tabular-nums shrink-0">
                      {formatMmSs(durSec)}
                    </span>
                  </div>

                  <div
                    className={`mt-[12px] text-[14px] font-bold tabular-nums leading-none tracking-[0.005em] ${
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
            className={`flex absolute right-[12px] bottom-[36px] md:right-[22px] md:top-[56%] md:bottom-auto md:-translate-y-1/2 z-20 w-[38px] h-[38px] sm:w-[40px] sm:h-[40px] rounded-full items-center justify-center shadow-[0_4px_16px_rgba(0,0,0,0.42)] transition-colors duration-150 cursor-pointer ${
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
            onClick={() => zoomBy(0.86, 0.52)}
            title="Zoom out"
            className="w-[22px] h-[22px] rounded-[3px] bg-[#262B3D]/95 hover:bg-[#353C54] border border-[#363D54] text-[#9EA6BE] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <Minus className="w-3 h-3 stroke-[2.5]" />
          </button>
          <button
            type="button"
            onClick={() => zoomBy(1.16, 0.52)}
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
