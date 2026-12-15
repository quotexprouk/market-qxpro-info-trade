import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ASSET_PAIRS, INITIAL_OPEN_TAB_IDS, generateInitialCandles } from './data/pairs';
import { getCurrencyConfig, getExchangeRate } from './data/currencies';
import {
  AccountMode,
  AssetPair,
  Candle,
  ChartDrawing,
  ChartStyle,
  CurrencyCode,
  DrawingTool,
  IndicatorSettings,
  TimeframeKey,
  TradeOrder,
} from './types/trading';
import { TopHeader } from './components/TopHeader';
import { LeftSidebar, SidebarSection } from './components/LeftSidebar';
import { PairTabsBar } from './components/PairTabsBar';
import { CandlestickChart } from './components/CandlestickChart';
import { RightTradePanel } from './components/RightTradePanel';
import { MobileBottomDock } from './components/MobileBottomDock';
import { ActiveModal, Modals } from './components/Modals';
import { NavigationDrawer } from './components/NavigationDrawer';
import { SupportSlidePanel, MoreSlidePanel } from './components/SlidePanels';
import {
  AccountPage,
  AccountProfileState,
  MarketPage,
  TournamentsPage,
  WorkspaceSubTab,
} from './components/WorkspacePages';
import { SupportPage, DemoSupportRequest } from './components/SupportPage';
import { AnalyticsPage } from './components/AnalyticsPage';
import {
  AutoSignalItem,
  getAutoSignalsAtTime,
  getDailyLeaderboardCycle,
} from './data/signalsAndLeaderboard';

const TIMEFRAME_MS: Record<TimeframeKey, number> = {
  '5s': 5_000,
  '15s': 15_000,
  '1m': 60_000,
  '5m': 300_000,
  '15m': 900_000,
};

// Anchored base UTC timestamp matching screenshot (17:28:33 UTC) + monotonic elapsed time
// so that 17:28 candle is live, 17:30 is End of trade, and every 60s a new candle opens cleanly!
const SESSION_EPOCH_START_MS = Date.UTC(2026, 11, 14, 17, 28, 33);

export default function App() {
  const mountRealTimeRef = useRef(Date.now());

  const getSimUtcNow = () => SESSION_EPOCH_START_MS + (Date.now() - mountRealTimeRef.current);

  const [utcNowMs, setUtcNowMs] = useState<number>(() => getSimUtcNow());
  const [accountMode, setAccountMode] = useState<AccountMode>('live');
  const [accountCurrency, setAccountCurrency] = useState<CurrencyCode>('USD');
  const [liveBalance, setLiveBalance] = useState<number>(2838.86);
  const [demoBalance, setDemoBalance] = useState<number>(10000.0);
  const [liveCycleBaseline, setLiveCycleBaseline] = useState<{
    cycleIndex: number;
    startBalance: number;
  }>(() => ({
    cycleIndex: getDailyLeaderboardCycle(SESSION_EPOCH_START_MS).cycleIndex,
    startBalance: 2838.86,
  }));
  const [balanceHidden, setBalanceHidden] = useState<boolean>(false);
  const [dailyLossLimit, setDailyLossLimit] = useState<number | null>(null);
  const [dailyNetLoss, setDailyNetLoss] = useState<number>(0);
  const [unreadNotifications, setUnreadNotifications] = useState<number>(37);

  const [openTabs, setOpenTabs] = useState<AssetPair[]>(() =>
    INITIAL_OPEN_TAB_IDS.map((id) => ASSET_PAIRS.find((p) => p.id === id)).filter(
      (p): p is AssetPair => Boolean(p)
    )
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [activePairId, setActivePairId] = useState<string>('usd-bdt');

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [menuDrawerOpen, setMenuDrawerOpen] = useState(false);
  const [helpDrawerOpen, setHelpDrawerOpen] = useState(false);
  const [activeSidebarSection, setActiveSidebarSection] = useState<SidebarSection>('trade');
  const [supportRequests, setSupportRequests] = useState<DemoSupportRequest[]>([]);
  const [soundMuted, setSoundMuted] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [accountProfile, setAccountProfile] = useState<AccountProfileState>({
    nickname: '#91973015',
    firstName: '',
    lastName: '',
    dob: '',
    country: '',
    address: '',
    twoFactorLogin: true,
    twoFactorWithdraw: true,
    language: 'English',
    timezone: '(UTC+00:00)',
    uploadedDocName: null,
  });

  const [timeframe, setTimeframe] = useState<TimeframeKey>('1m');
  const [chartStyle, setChartStyle] = useState<ChartStyle>('candles');
  const [drawingTool, setDrawingTool] = useState<DrawingTool>('none');
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);
  const [indicators, setIndicators] = useState<IndicatorSettings>({
    sma: false,
    bollinger: false,
    ema: false,
  });

  // Right trade ticket state (default 1m = 60s per trade, user can switch clock/timer or pick/type any duration)
  const [tradeDurationSec, setTradeDurationSec] = useState<number>(60);
  const [timeAsClock, setTimeAsClock] = useState<boolean>(true);
  const [investment, setInvestment] = useState<number>(50);
  const [pendingTrade, setPendingTrade] = useState<boolean>(false);
  const [trades, setTrades] = useState<TradeOrder[]>([]);
  const [alerts, setAlerts] = useState<Array<{ id: string; symbol: string; price: number }>>([]);
  const [modal, setModal] = useState<ActiveModal>(null);

  const activePair = useMemo(
    () => ASSET_PAIRS.find((p) => p.id === activePairId) ?? ASSET_PAIRS[6],
    [activePairId]
  );

  // Per-pair candle history & live candle state
  const intervalMs = TIMEFRAME_MS[timeframe];
  const currentCandleOpenMs = Math.floor(utcNowMs / intervalMs) * intervalMs;

  const [candlesMap, setCandlesMap] = useState<Record<string, Candle[]>>(() => {
    const initialOpen = Math.floor(SESSION_EPOCH_START_MS / 60_000) * 60_000;
    const initialPair = ASSET_PAIRS.find((p) => p.id === 'usd-bdt') ?? ASSET_PAIRS[6];
    return {
      [initialPair.id]: generateInitialCandles(initialPair, initialOpen, 4320),
    };
  });

  // Lazily ensure any selected pair has full 3-day (4,320 candles) history cached
  const ensurePairCandles = (pair: AssetPair, tf: TimeframeKey = timeframe) => {
    setCandlesMap((prev) => {
      if (prev[pair.id] && prev[pair.id].length > 0) return prev;
      const step = TIMEFRAME_MS[tf];
      const simNow = getSimUtcNow();
      const curOpen = Math.floor(simNow / step) * step;
      const gen = generateInitialCandles(pair, curOpen, 4320);
      return {
        ...prev,
        [pair.id]:
          step === 60_000
            ? gen
            : gen.map((c, idx) => ({
                ...c,
                time: curOpen - (gen.length - 1 - idx) * step,
              })),
      };
    });
  };

  useEffect(() => {
    if (!candlesMap[activePair.id] || candlesMap[activePair.id].length === 0) {
      ensurePairCandles(activePair, timeframe);
    }
  }, [activePair.id]);

  // Independent per-pair live market simulation state
  interface PairLiveSim {
    targetPrice: number;
    displayPrice: number;
    legDir: 1 | -1;
    legCandlesLeft: number;
    candleDir: 1 | -1;
    candleSizeFactor: number; // 0.05, 0.10, 0.40, 0.90, 1.00 tiers
    ticksInCandle: number;
    lastCandleOpenMs: number;
  }

  const pickLiveSizeFactor = () => {
    const r = Math.random();
    const tier =
      r < 0.14
        ? 0.05 // 5% tiny doji/micro candle
        : r < 0.30
        ? 0.10 // 10% small candle
        : r < 0.48
        ? 0.22 // ~22% small-med candle
        : r < 0.68
        ? 0.40 // 40% medium candle
        : r < 0.83
        ? 0.65 // 65% strong candle
        : r < 0.93
        ? 0.90 // 90% impulse candle
        : 1.00; // 100% full candle
    return tier * (0.85 + Math.random() * 0.3);
  };

  const pickLiveLegLength = () => {
    const r = Math.random();
    if (r < 0.62) return 1 + Math.floor(Math.random() * 3); // 1, 2, or 3
    if (r < 0.88) return 4 + Math.floor(Math.random() * 3); // 4, 5, or 6
    return 7 + Math.floor(Math.random() * 4); // 7 to 10
  };

  const getOrInitPairSim = (
    pair: AssetPair,
    seedPrice: number,
    curOpenMs: number
  ): PairLiveSim => {
    const existing = pairSimRef.current[pair.id];
    if (existing) return existing;
    const legDir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const created: PairLiveSim = {
      targetPrice: seedPrice,
      displayPrice: seedPrice,
      legDir,
      legCandlesLeft: pickLiveLegLength(),
      candleDir: legDir,
      candleSizeFactor: pickLiveSizeFactor(),
      ticksInCandle: 0,
      lastCandleOpenMs: curOpenMs,
    };
    pairSimRef.current[pair.id] = created;
    return created;
  };

  const pairSimRef = useRef<Record<string, PairLiveSim>>({});
  const signalGuidesRef = useRef<
    Record<
      string,
      {
        signalId: string;
        anchorPrice: number;
        direction: 'buy' | 'sell';
        startMs: number;
        endMs: number;
        fromPlacedTrade?: boolean;
      }
    >
  >({});
  const [displayPrice, setDisplayPrice] = useState<number>(131.396);
  const candlesMapRef = useRef(candlesMap);
  candlesMapRef.current = candlesMap;
  const liveBalanceRef = useRef(liveBalance);
  liveBalanceRef.current = liveBalance;

  // Sync displayPrice & initialize sim when switching pair or timeframe
  useEffect(() => {
    const list = candlesMapRef.current[activePair.id];
    const last = list?.[list.length - 1];
    const step = TIMEFRAME_MS[timeframe];
    const simNow = getSimUtcNow();
    const curOpen = Math.floor(simNow / step) * step;
    const seedPrice =
      activePair.id === 'usd-bdt' && (!last || last.time <= SESSION_EPOCH_START_MS)
        ? 131.396
        : last
        ? last.close
        : activePair.basePrice;

    const sim = getOrInitPairSim(activePair, seedPrice, curOpen);
    sim.lastCandleOpenMs = curOpen;
    if (last && Math.abs(sim.targetPrice - last.close) > activePair.volatility * 60) {
      sim.targetPrice = seedPrice;
      sim.displayPrice = seedPrice;
    }
    setDisplayPrice(Number(sim.displayPrice.toFixed(activePair.decimals)));
  }, [activePair.id, timeframe]);

  // Regenerate 3-day candle series cleanly if timeframe switches
  const handleTimeframeChange = (tf: TimeframeKey) => {
    setTimeframe(tf);
    const step = TIMEFRAME_MS[tf];
    const simNow = getSimUtcNow();
    const curOpen = Math.floor(simNow / step) * step;
    setCandlesMap((prev) => {
      const next = { ...prev };
      const gen = generateInitialCandles(activePair, curOpen, 4320);
      const mapped =
        step === 60_000
          ? gen
          : gen.map((c, idx) => ({
              ...c,
              time: curOpen - (gen.length - 1 - idx) * step,
            }));
      next[activePair.id] = mapped;
      const lastClose = mapped[mapped.length - 1]?.close ?? activePair.basePrice;
      const legDir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      pairSimRef.current[activePair.id] = {
        targetPrice: lastClose,
        displayPrice: lastClose,
        legDir,
        legCandlesLeft: pickLiveLegLength(),
        candleDir: legDir,
        candleSizeFactor: pickLiveSizeFactor(),
        ticksInCandle: 0,
        lastCandleOpenMs: curOpen,
      };
      return next;
    });
  };

  // Independent per-pair zigzag + randomized candle size (5%..100%) tick engine
  useEffect(() => {
    const stepMs = TIMEFRAME_MS[timeframe];
    const expectedTicksPerCandle = Math.max(12, Math.round(stepMs / 260));

    const advancePairTick = (
      pair: AssetPair,
      curOpen: number,
      isActive: boolean,
      nowMs: number,
      activeSig?: AutoSignalItem
    ) => {
      const list = candlesMapRef.current[pair.id];
      const seed = list?.[list.length - 1]?.close ?? pair.basePrice;
      const sim = getOrInitPairSim(pair, seed, curOpen);

      // Register or retrieve 5-minute active signal guide for this pair
      let guide: (typeof signalGuidesRef.current)[string] | undefined =
        signalGuidesRef.current[pair.id];
      if (guide && nowMs >= guide.endMs + 2_000) {
        delete signalGuidesRef.current[pair.id];
        guide = undefined;
      }
      if (activeSig && nowMs >= activeSig.startTimeMs && nowMs < activeSig.endTimeMs) {
        if (!guide || (!guide.fromPlacedTrade && guide.signalId !== activeSig.id)) {
          guide = {
            signalId: activeSig.id,
            anchorPrice: sim.targetPrice,
            direction: activeSig.direction,
            startMs: activeSig.startTimeMs,
            endMs: activeSig.endTimeMs,
          };
          signalGuidesRef.current[pair.id] = guide;
        }
      }

      // On new candle opening: pick new random size (5%, 10%, 40%, 90%, 100%) and advance zigzag leg
      if (curOpen > sim.lastCandleOpenMs) {
        sim.lastCandleOpenMs = curOpen;
        sim.ticksInCandle = 0;
        sim.legCandlesLeft -= 1;

        if (sim.legCandlesLeft <= 0) {
          if (guide) {
            const sigDir: 1 | -1 = guide.direction === 'buy' ? 1 : -1;
            sim.legDir = Math.random() < 0.7 ? sigDir : ((sigDir * -1) as 1 | -1);
            sim.legCandlesLeft = 1 + Math.floor(Math.random() * 3);
          } else {
            const dist = sim.targetPrice - pair.basePrice;
            if (Math.abs(dist) > pair.volatility * 34 && Math.random() < 0.78) {
              sim.legDir = dist > 0 ? -1 : 1;
            } else {
              sim.legDir = sim.legDir === 1 ? -1 : 1;
            }
            sim.legCandlesLeft = pickLiveLegLength();
          }
        }

        // Occasional minor counter-candle inside longer legs for natural zigzag texture
        sim.candleDir =
          sim.legCandlesLeft >= 2 && Math.random() < 0.22
            ? ((sim.legDir * -1) as 1 | -1)
            : sim.legDir;
        sim.candleSizeFactor = pickLiveSizeFactor();
      } else {
        sim.ticksInCandle += 1;
      }

      // Compute organic intra-candle path (counter-wick probe + zigzag jitter + directional target)
      const progress = Math.min(1, sim.ticksInCandle / expectedTicksPerCandle);
      const vol = pair.volatility;
      const perTickTarget = (vol * 2.5 * sim.candleSizeFactor) / expectedTicksPerCandle;

      // Early candle counter-probe creates realistic upper/lower wicks
      const wickProbe =
        progress < 0.25 && Math.random() < 0.48 ? -sim.candleDir : sim.candleDir;
      const directionalPush = wickProbe * perTickTarget * (progress < 0.25 ? 1.1 : 1.35);

      // Intra-candle random micro oscillation scaled by current candle size tier
      const jitterScale = vol * (0.14 + sim.candleSizeFactor * 0.26);
      const noise = (Math.random() - 0.5) * jitterScale;

      let signalBias = 0;
      if (guide) {
        const sigDir = guide.direction === 'buy' ? 1 : -1;
        const sigProgress = Math.min(
          1,
          Math.max(0, (nowMs - guide.startMs) / Math.max(1, guide.endMs - guide.startMs))
        );
        // Gentle directional drift + progressive closing guard in second half of 5m window
        signalBias = (sigDir * vol * (0.28 + sigProgress * 0.45)) / expectedTicksPerCandle;
        const signedOffset = (sim.targetPrice - guide.anchorPrice) * sigDir;
        const desiredMinOffset = vol * (0.35 + sigProgress * 1.45);
        if (sigProgress > 0.45 && signedOffset < desiredMinOffset) {
          signalBias += sigDir * vol * (0.28 + sigProgress * 0.4);
        }
      }

      const delta = directionalPush + noise + signalBias;
      sim.targetPrice = Number(
        Math.max(pair.priceStep * 4, sim.targetPrice + delta).toFixed(pair.decimals + 1)
      );

      if (!isActive) {
        sim.displayPrice += (sim.targetPrice - sim.displayPrice) * 0.35;
      }
    };

    const tickInterval = setInterval(() => {
      const now = getSimUtcNow();
      setUtcNowMs(now);

      // Daily 06:00 -> 06:00 UTC leaderboard cycle roll check
      const curCycle = getDailyLeaderboardCycle(now).cycleIndex;
      setLiveCycleBaseline((prev) =>
        prev.cycleIndex === curCycle
          ? prev
          : { cycleIndex: curCycle, startBalance: liveBalanceRef.current }
      );

      const curSignals = getAutoSignalsAtTime(now, ASSET_PAIRS);
      const activeSignalByPair = new Map<string, AutoSignalItem>();
      for (const s of curSignals) {
        if (now >= s.startTimeMs && now < s.endTimeMs) {
          activeSignalByPair.set(s.pair.id, s);
        }
      }

      const curCandleOpen = Math.floor(now / stepMs) * stepMs;
      // Tick active pair + all other cached pairs independently
      advancePairTick(
        activePair,
        curCandleOpen,
        true,
        now,
        activeSignalByPair.get(activePair.id)
      );
      const cachedIds = Object.keys(candlesMapRef.current);
      const bgUpdates: Record<string, number> = {};
      for (const pid of cachedIds) {
        if (pid === activePair.id) continue;
        const pObj = ASSET_PAIRS.find((x) => x.id === pid);
        if (pObj) {
          advancePairTick(pObj, curCandleOpen, false, now, activeSignalByPair.get(pid));
          const sim = pairSimRef.current[pid];
          if (sim) {
            bgUpdates[pid] = Number(sim.displayPrice.toFixed(pObj.decimals));
          }
        }
      }

      // Sync background pairs into candlesMap at ~4Hz instead of 60Hz for zero lag
      if (Object.keys(bgUpdates).length > 0) {
        setCandlesMap((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const pid of Object.keys(bgUpdates)) {
            const list = prev[pid];
            if (!list || list.length === 0) continue;
            const pVal = bgUpdates[pid];
            const last = list[list.length - 1];
            if (curCandleOpen > last.time) {
              changed = true;
              const closed: Candle = {
                ...last,
                close: pVal,
                high: Math.max(last.high, pVal),
                low: Math.min(last.low, pVal),
              };
              const updated = [...list.slice(0, -1), closed];
              let t = last.time + stepMs;
              while (t <= curCandleOpen) {
                updated.push({
                  time: t,
                  open: closed.close,
                  high: closed.close,
                  low: closed.close,
                  close: closed.close,
                });
                t += stepMs;
              }
              next[pid] = updated.slice(-5500);
            } else if (
              pVal !== last.close ||
              pVal > last.high ||
              pVal < last.low
            ) {
              changed = true;
              next[pid] = [
                ...list.slice(0, -1),
                {
                  ...last,
                  close: pVal,
                  high: Math.max(last.high, pVal),
                  low: Math.min(last.low, pVal),
                },
              ];
            }
          }
          return changed ? next : prev;
        });
      }
    }, 260);

    return () => clearInterval(tickInterval);
  }, [activePair, timeframe]);

  // 60fps smooth candle close interpolation & automatic candle rollover for active pair
  useEffect(() => {
    let rafId = 0;

    const stepFrame = () => {
      const now = getSimUtcNow();
      const ivMs = TIMEFRAME_MS[timeframe];
      const expectedOpen = Math.floor(now / ivMs) * ivMs;

      const activeSim = getOrInitPairSim(activePair, activePair.basePrice, expectedOpen);
      activeSim.displayPrice += (activeSim.targetPrice - activeSim.displayPrice) * 0.14;
      const smoothActiveP = Number(activeSim.displayPrice.toFixed(activePair.decimals));
      setDisplayPrice(smoothActiveP);

      setCandlesMap((prev) => {
        const pairList = prev[activePair.id];
        if (!pairList || pairList.length === 0) return prev;

        const last = pairList[pairList.length - 1];

        if (expectedOpen > last.time) {
          const closedCandle: Candle = {
            ...last,
            close: smoothActiveP,
            high: Math.max(last.high, smoothActiveP),
            low: Math.min(last.low, smoothActiveP),
          };
          const updated = [...pairList.slice(0, -1), closedCandle];

          let t = last.time + ivMs;
          const openP = closedCandle.close;
          while (t <= expectedOpen) {
            updated.push({
              time: t,
              open: openP,
              high: openP,
              low: openP,
              close: openP,
            });
            t += ivMs;
          }
          return {
            ...prev,
            [activePair.id]: updated.slice(-5500),
          };
        }

        const updatedLive: Candle = {
          ...last,
          close: smoothActiveP,
          high: Math.max(last.high, smoothActiveP),
          low: Math.min(last.low, smoothActiveP),
        };
        if (
          updatedLive.close === last.close &&
          updatedLive.high === last.high &&
          updatedLive.low === last.low
        ) {
          return prev;
        }
        return {
          ...prev,
          [activePair.id]: [...pairList.slice(0, -1), updatedLive],
        };
      });

      rafId = requestAnimationFrame(stepFrame);
    };

    rafId = requestAnimationFrame(stepFrame);
    return () => cancelAnimationFrame(rafId);
  }, [activePair, timeframe]);

  // Compute moving "End of trade" expiration timestamp synced to selected Clock or Timer duration
  const expiryTimestampMs = useMemo(() => {
    if (!timeAsClock) {
      return utcNowMs + tradeDurationSec * 1000;
    }
    const curMinOpen = Math.floor(utcNowMs / 60_000) * 60_000;
    const minSteps = Math.max(1, Math.round(tradeDurationSec / 60));
    let target = curMinOpen + minSteps * 60_000;
    // If less than 5s left in the 1m slot, bump cleanly to next minute like Quotex
    if (target - utcNowMs < 5_000) {
      target += 60_000;
    }
    return target;
  }, [timeAsClock, utcNowMs, tradeDurationSec]);

  // Settle open trades when expiryTimestamp reaches now
  useEffect(() => {
    setTrades((prev) => {
      let changed = false;
      const next = prev.map((tr) => {
        if (tr.status === 'open' && utcNowMs >= tr.expiryTime) {
          changed = true;
          const trList = candlesMap[tr.pairId];
          const settlePrice =
            tr.pairId === activePair.id
              ? displayPrice
              : trList?.[trList.length - 1]?.close ?? tr.entryPrice;
          const won =
            (tr.direction === 'buy' && settlePrice > tr.entryPrice) ||
            (tr.direction === 'sell' && settlePrice < tr.entryPrice);
          const draw = settlePrice === tr.entryPrice;
          const profit = won ? tr.amount * (tr.payoutRate / 100) : draw ? 0 : -tr.amount;
          const returnAmount = won ? tr.amount + profit : draw ? tr.amount : 0;

          const tradeMode = tr.accountMode ?? accountMode;
          if (returnAmount > 0) {
            if (tradeMode === 'live') {
              setLiveBalance((b) => Number((b + returnAmount).toFixed(2)));
            } else {
              setDemoBalance((b) => Number((b + returnAmount).toFixed(2)));
            }
          }

          if (tradeMode === 'live') {
            setDailyNetLoss((prevLoss) => Math.max(0, Number((prevLoss - profit).toFixed(2))));
          }

          return {
            ...tr,
            status: won ? ('won' as const) : ('lost' as const),
            closePrice: settlePrice,
            profit,
          };
        }
        return tr;
      });
      return changed ? next : prev;
    });
  }, [utcNowMs, displayPrice, accountMode, activePair.id, candlesMap]);

  const activeCandles = candlesMap[activePair.id] ?? [];
  const effectiveDisplayPrice =
    activeCandles.length > 0 ? displayPrice : activePair.basePrice;
  const historyCandles = activeCandles.slice(0, -1);
  const liveCandle = activeCandles[activeCandles.length - 1] ?? {
    time: currentCandleOpenMs,
    open: effectiveDisplayPrice,
    high: effectiveDisplayPrice,
    low: effectiveDisplayPrice,
    close: effectiveDisplayPrice,
  };

  const currencyCfg = getCurrencyConfig(accountCurrency);
  const activeBalance = accountMode === 'live' ? liveBalance : demoBalance;
  const dailyLimitBlocked =
    accountMode === 'live' && dailyLossLimit !== null && dailyNetLoss >= dailyLossLimit;

  const handleExchangeCurrency = (targetCurrency: CurrencyCode) => {
    if (targetCurrency === accountCurrency) return;
    const rate = getExchangeRate(accountCurrency, targetCurrency);
    setLiveBalance((b) => Number((b * rate * 0.97).toFixed(2)));
    setLiveCycleBaseline((prev) => ({
      ...prev,
      startBalance: Number((prev.startBalance * rate * 0.97).toFixed(2)),
    }));
    setDemoBalance((b) => Number((b * rate).toFixed(2)));
    setInvestment((inv) => Math.max(1, Number((inv * rate).toFixed(2))));
    setDailyLossLimit((lim) => (lim !== null ? Number((lim * rate).toFixed(2)) : null));
    setDailyNetLoss((loss) => Number((loss * rate).toFixed(2)));
    setAccountCurrency(targetCurrency);
  };

  const handleRefillDemo = () => {
    setDemoBalance(Number((10000 * currencyCfg.usdRate).toFixed(2)));
  };

  const handlePlaceTrade = (direction: 'buy' | 'sell') => {
    if (dailyLimitBlocked) return;
    if (investment <= 0 || investment > activeBalance) return;

    if (!pendingTrade) {
      if (accountMode === 'live') {
        setLiveBalance((b) => Number((b - investment).toFixed(2)));
      } else {
        setDemoBalance((b) => Number((b - investment).toFixed(2)));
      }
    }

    const tradeExpiryMs = timeAsClock
      ? expiryTimestampMs
      : utcNowMs + tradeDurationSec * 1000;

    const newTrade: TradeOrder = {
      id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      pairId: activePair.id,
      symbol: activePair.symbol,
      accountMode,
      direction,
      amount: investment,
      payoutRate: activePair.payout,
      entryPrice: effectiveDisplayPrice,
      openTime: utcNowMs,
      expiryTime: tradeExpiryMs,
      status: pendingTrade ? 'pending' : 'open',
      triggerPrice: pendingTrade ? effectiveDisplayPrice : undefined,
    };
    setTrades((prev) => [newTrade, ...prev]);
  };

  const handleExecuteSignal = (sig: AutoSignalItem) => {
    const pair = sig.pair;
    ensurePairCandles(pair, timeframe);
    setOpenTabs((prev) => (prev.some((p) => p.id === pair.id) ? prev : [...prev, pair]));
    setActivePairId(pair.id);
    setTimeAsClock(false);
    setTradeDurationSec(300); // Strictly 5 minutes per signal

    const tradeStake = Math.min(activeBalance, Math.max(1, sig.investment));
    if (dailyLimitBlocked || tradeStake <= 0 || activeBalance < 1) return;

    const existingSim = pairSimRef.current[pair.id];
    const pairList = candlesMapRef.current[pair.id];
    const entryP =
      pair.id === activePair.id
        ? effectiveDisplayPrice
        : existingSim?.displayPrice ?? pairList?.[pairList.length - 1]?.close ?? pair.basePrice;
    const roundedEntry = Number(entryP.toFixed(pair.decimals));

    if (accountMode === 'live') {
      setLiveBalance((b) => Number((b - tradeStake).toFixed(2)));
    } else {
      setDemoBalance((b) => Number((b - tradeStake).toFixed(2)));
    }

    const expiryMs = utcNowMs + 300_000;
    signalGuidesRef.current[pair.id] = {
      signalId: sig.id,
      anchorPrice: roundedEntry,
      direction: sig.direction,
      startMs: utcNowMs,
      endMs: expiryMs,
      fromPlacedTrade: true,
    };

    const newTrade: TradeOrder = {
      id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      pairId: pair.id,
      symbol: pair.symbol,
      accountMode,
      direction: sig.direction,
      amount: tradeStake,
      payoutRate: pair.payout5m,
      entryPrice: roundedEntry,
      openTime: utcNowMs,
      expiryTime: expiryMs,
      status: 'open',
    };
    setTrades((prev) => [newTrade, ...prev]);
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const ordersList = trades.filter((t) => t.status === 'pending');
  const tradesList = trades.filter((t) => t.status !== 'pending');
  const liveOnlyTrades = trades.filter((t) => (t.accountMode ?? 'live') === 'live');
  const liveBalanceDelta = Number((liveBalance - liveCycleBaseline.startBalance).toFixed(2));

  const handleSidebarSelect = (sec: SidebarSection) => {
    if (sec === 'help') {
      setHelpDrawerOpen((open) => !open);
      return;
    }
    setHelpDrawerOpen(false);
    if (sec === 'more') {
      setActiveSidebarSection((prev) => (prev === 'more' ? 'trade' : 'more'));
      return;
    }
    if (
      sec === 'support' ||
      sec === 'account' ||
      sec === 'tournaments' ||
      sec === 'market' ||
      sec === 'analytics' ||
      sec === 'trade'
    ) {
      setActiveSidebarSection(sec);
      return;
    }
    setActiveSidebarSection(sec);
    setModal({ type: 'sidebar', section: sec });
  };

  const handleSubNavTab = (tab: WorkspaceSubTab) => {
    setHelpDrawerOpen(false);
    if (tab === 'account') setActiveSidebarSection('account');
    else if (tab === 'market') setActiveSidebarSection('market');
    else if (tab === 'tournaments') setActiveSidebarSection('tournaments');
    else if (tab === 'analytics') setActiveSidebarSection('analytics');
    else if (tab === 'withdrawal') setModal({ type: 'withdrawal' });
    else if (tab === 'payments') setModal({ type: 'transactions' });
    else if (tab === 'trades') setModal({ type: 'mobileOrders' });
  };

  const isFullPageSection =
    activeSidebarSection === 'support' ||
    activeSidebarSection === 'account' ||
    activeSidebarSection === 'tournaments' ||
    activeSidebarSection === 'market' ||
    activeSidebarSection === 'analytics';

  return (
    <div className="h-screen w-screen bg-[#1C1F2D] text-white flex flex-col overflow-hidden">
      {/* Top Header */}
      <TopHeader
        accountMode={accountMode}
        liveBalance={liveBalance}
        demoBalance={demoBalance}
        accountCurrency={accountCurrency}
        balanceHidden={balanceHidden}
        dailyLossLimit={dailyLossLimit}
        dailyNetLoss={dailyNetLoss}
        accountEmail="quotexpro@support.mail"
        accountId="91973015"
        unreadNotifications={unreadNotifications}
        alerts={alerts}
        onToggleAccountMode={setAccountMode}
        onToggleBalanceHidden={() => setBalanceHidden((v) => !v)}
        onOpenExchangeCurrency={() => setModal({ type: 'exchangeCurrency' })}
        onOpenDailyLimit={() => setModal({ type: 'dailyLimit' })}
        onRefillDemo={handleRefillDemo}
        onSetDemoBalance={setDemoBalance}
        onOpenDeposit={() => setModal({ type: 'deposit' })}
        onOpenWithdrawal={() => setModal({ type: 'withdrawal' })}
        onOpenPayments={() => setModal({ type: 'transactions' })}
        onOpenTrades={() => setModal({ type: 'mobileOrders' })}
        onOpenMyAccount={() => setActiveSidebarSection('account')}
        onOpenLogout={() => setModal({ type: 'logout' })}
        onClearNotifications={() => setUnreadNotifications(0)}
        onDecrementNotification={() => setUnreadNotifications((n) => Math.max(0, n - 1))}
        onNotificationAction={(action) => {
          if (action === 'deposit') setModal({ type: 'deposit' });
          else if (action === 'trader2026') setActiveSidebarSection('tournaments');
          else if (action === 'tournaments') setActiveSidebarSection('tournaments');
        }}
        onToggleSidebar={() => setMenuDrawerOpen(true)}
      />

      {/* Main Content Area: Exact 3-column Windows layout + Slide Panels & Full Pages */}
      <div className="flex-1 flex flex-row min-h-0 overflow-hidden relative">
        {/* Left Navigation Sidebar */}
        <LeftSidebar
          collapsed={sidebarCollapsed}
          activeSection={activeSidebarSection}
          soundMuted={soundMuted}
          isFullscreen={isFullscreen}
          onSelectSection={handleSidebarSelect}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onToggleMute={() => setSoundMuted((m) => !m)}
          onToggleFullscreen={handleToggleFullscreen}
        />

        {/* Slide Panels for Green "Help" button & MORE (Menu / Leader Board / Trading Signals) */}
        {helpDrawerOpen && (
          <SupportSlidePanel onClose={() => setHelpDrawerOpen(false)} />
        )}
        {activeSidebarSection === 'more' && (
          <MoreSlidePanel
            allPairs={ASSET_PAIRS}
            utcNowMs={utcNowMs}
            userNickname={accountProfile.nickname}
            userCountry={accountProfile.country || 'Bangladesh'}
            currencySymbol={currencyCfg.symbol}
            liveCycleTrades={liveOnlyTrades}
            liveBalanceDelta={liveBalanceDelta}
            onClose={() => setActiveSidebarSection('trade')}
            onOpenAnalytics={() => setActiveSidebarSection('analytics')}
            onExecuteSignal={handleExecuteSignal}
          />
        )}

        {/* Workspace + Right Trading Panel OR Full-Page View (Support / Account / Tournaments / Market / Analytics) */}
        <div className="flex-1 flex flex-col md:flex-row min-w-0 min-h-0 overflow-hidden">
          {isFullPageSection ? (
            <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
              {activeSidebarSection === 'support' && (
                <SupportPage
                  requests={supportRequests}
                  onCreateRequest={(req) =>
                    setSupportRequests((prev) => [req, ...prev])
                  }
                  onAddReply={(requestId, text) =>
                    setSupportRequests((prev) =>
                      prev.map((r) =>
                        r.id === requestId
                          ? {
                              ...r,
                              replies: [
                                ...r.replies,
                                {
                                  id: `rep-${Date.now()}`,
                                  sender: 'user',
                                  text,
                                  time: 'Just now',
                                },
                              ],
                            }
                          : r
                      )
                    )
                  }
                />
              )}

              {activeSidebarSection === 'account' && (
                <AccountPage
                  accountEmail="quotexpro@support.mail"
                  accountId="91973015"
                  accountCurrency={accountCurrency}
                  currencySymbol={currencyCfg.symbol}
                  liveBalance={liveBalance}
                  profile={accountProfile}
                  onSaveProfile={setAccountProfile}
                  onNavigateTab={handleSubNavTab}
                  onOpenExchangeCurrency={() => setModal({ type: 'exchangeCurrency' })}
                  onDeleteAccountClick={() => setModal({ type: 'logout' })}
                />
              )}

              {activeSidebarSection === 'tournaments' && <TournamentsPage />}

              {activeSidebarSection === 'market' && (
                <MarketPage
                  accountCurrency={accountCurrency}
                  currencySymbol={currencyCfg.symbol}
                  liveBalance={liveBalance}
                  onNavigateTab={handleSubNavTab}
                  onOpenExchangeCurrency={() => setModal({ type: 'exchangeCurrency' })}
                  onUsePromoForDeposit={() => setModal({ type: 'deposit' })}
                />
              )}

              {activeSidebarSection === 'analytics' && (
                <AnalyticsPage
                  accountEmail="quotexpro@support.mail"
                  accountId="91973015"
                  accountCurrency={accountCurrency}
                  currencySymbol={currencyCfg.symbol}
                  liveBalance={liveBalance}
                  demoBalance={demoBalance}
                  balanceHidden={balanceHidden}
                  locationCountry={accountProfile.country || 'Bangladesh'}
                  liveTrades={liveOnlyTrades}
                  utcNowMs={utcNowMs}
                  onToggleBalanceHidden={() => setBalanceHidden((v) => !v)}
                  onNavigateTab={handleSubNavTab}
                  onOpenExchangeCurrency={() => setModal({ type: 'exchangeCurrency' })}
                />
              )}

              {/* Mobile Bottom Nav Bar to switch back to Trade or other sections */}
              <nav className="grid md:hidden h-[46px] bg-[#1C1F2D] border-t border-[#262B3D] grid-cols-5 items-center px-2 shrink-0">
                {(
                  [
                    ['trade', '/assets/icons/icon_trade.png', 'Trade'],
                    ['support', '/assets/icons/icon_support.png', 'Support'],
                    ['account', '/assets/icons/icon_account.png', 'Account'],
                    ['tournaments', '/assets/icons/icon_tournaments.png', 'Tournaments'],
                    ['market', '/assets/icons/icon_market.png', 'Market'],
                  ] as const
                ).map(([sec, icon, label]) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => handleSidebarSelect(sec)}
                    aria-label={label}
                    className={`h-full flex items-center justify-center cursor-pointer ${
                      activeSidebarSection === sec ? 'opacity-100' : 'opacity-45'
                    }`}
                  >
                    <img src={icon} alt={label} className="w-[20px] h-[19px] object-contain" />
                  </button>
                ))}
              </nav>
            </div>
          ) : (
            <>
              {/* Center Column: Pair Tabs at Top + Full-Height Interactive Chart */}
              <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
                <PairTabsBar
                  openTabs={openTabs}
                  allPairs={ASSET_PAIRS}
                  activePairId={activePair.id}
                  favoriteIds={favoriteIds}
                  onToggleFavorite={(id) =>
                    setFavoriteIds((prev) =>
                      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                    )
                  }
                  onSelectPair={(id) => {
                    const found = ASSET_PAIRS.find((p) => p.id === id);
                    if (found) ensurePairCandles(found, timeframe);
                    setActivePairId(id);
                  }}
                  onCloseTab={(id) => {
                    setOpenTabs((prev) => {
                      if (prev.length <= 1) return prev;
                      const next = prev.filter((p) => p.id !== id);
                      if (id === activePairId && next.length > 0) {
                        const nextPair = next[next.length - 1];
                        ensurePairCandles(nextPair, timeframe);
                        setActivePairId(nextPair.id);
                      }
                      return next;
                    });
                  }}
                  onAddTab={(pair) => {
                    ensurePairCandles(pair, timeframe);
                    setOpenTabs((prev) =>
                      prev.some((p) => p.id === pair.id) ? prev : [...prev, pair]
                    );
                    setActivePairId(pair.id);
                  }}
                />

            <CandlestickChart
              accountMode={accountMode}
              pair={activePair}
              candles={historyCandles}
              liveCandle={liveCandle}
              displayPrice={displayPrice}
              utcNowMs={utcNowMs}
              expiryTimestampMs={expiryTimestampMs}
              timeframe={timeframe}
              chartStyle={chartStyle}
              drawingTool={drawingTool}
              drawings={drawings}
              indicators={indicators}
              activeTrades={tradesList}
              mobileTradesCount={trades.length}
              onChangeTimeframe={handleTimeframeChange}
              onChangeChartStyle={setChartStyle}
              onSelectDrawingTool={setDrawingTool}
              onAddDrawing={(d) => setDrawings((prev) => [...prev, d])}
              onClearDrawings={() => setDrawings([])}
              onToggleIndicator={(k) =>
                setIndicators((prev) => ({ ...prev, [k]: !prev[k] }))
              }
              onOpenPairInfo={() => setModal({ type: 'pairInfo' })}
              onOpenMobileOrders={() => setModal({ type: 'mobileOrders' })}
              onOpenTrader2026={() => setModal({ type: 'sidebar', section: 'trader2026' })}
              onAddAlert={(price) => {
                setAlerts((prev) => [
                  {
                    id: `al-${Date.now()}`,
                    symbol: activePair.symbol,
                    price: Number(price.toFixed(activePair.decimals)),
                  },
                  ...prev,
                ]);
                setUnreadNotifications((n) => n + 1);
              }}
            />
          </main>

          {/* Right Trading & History Panel (Windows Desktop >= 768px) */}
          <RightTradePanel
            activePair={activePair}
            allPairs={ASSET_PAIRS}
            currentPrice={effectiveDisplayPrice}
            utcNowMs={utcNowMs}
            tradeDurationSec={tradeDurationSec}
            timeAsClock={timeAsClock}
            expiryTimestampMs={expiryTimestampMs}
            investment={investment}
            pendingTrade={pendingTrade}
            orders={ordersList}
            activeTrades={tradesList}
            accountBalance={activeBalance}
            currencySymbol={currencyCfg.symbol}
            dailyLimitBlocked={dailyLimitBlocked}
            onToggleTimeMode={() => setTimeAsClock((v) => !v)}
            onSetDurationSec={(sec) =>
              setTradeDurationSec(Math.max(5, Math.min(14400, sec)))
            }
            onChangeDuration={(deltaSec) =>
              setTradeDurationSec((d) =>
                Math.max(timeAsClock ? 60 : 5, Math.min(14400, d + deltaSec))
              )
            }
            onChangeInvestment={setInvestment}
            onTogglePending={() => setPendingTrade((v) => !v)}
            onPlaceTrade={handlePlaceTrade}
          />

          {/* Mobile Bottom Trade Ticket & 5-Icon Navigation (< 768px) */}
          <MobileBottomDock
            activePair={activePair}
            utcNowMs={utcNowMs}
            tradeDurationSec={tradeDurationSec}
            timeAsClock={timeAsClock}
            expiryTimestampMs={expiryTimestampMs}
            investment={investment}
            pendingTrade={pendingTrade}
            accountBalance={activeBalance}
            currencySymbol={currencyCfg.symbol}
            dailyLimitBlocked={dailyLimitBlocked}
            activeSection={activeSidebarSection}
            onOpenPairPicker={() => setModal({ type: 'pairPicker' })}
            onTogglePending={() => setPendingTrade((v) => !v)}
            onToggleTimeMode={() => setTimeAsClock((v) => !v)}
            onSetDurationSec={(sec) =>
              setTradeDurationSec(Math.max(5, Math.min(14400, sec)))
            }
            onChangeDuration={(deltaSec) =>
              setTradeDurationSec((d) =>
                Math.max(timeAsClock ? 60 : 5, Math.min(14400, d + deltaSec))
              )
            }
            onChangeInvestment={setInvestment}
            onPlaceTrade={handlePlaceTrade}
            onSelectSection={handleSidebarSelect}
          />
            </>
          )}
        </div>
      </div>

      {/* Interactive Modals */}
      <Modals
        modal={modal}
        activePair={activePair}
        allPairs={ASSET_PAIRS}
        openTabIds={openTabs.map((p) => p.id)}
        favoriteIds={favoriteIds}
        currentPrice={effectiveDisplayPrice}
        utcNowMs={utcNowMs}
        liveBalance={liveBalance}
        accountCurrency={accountCurrency}
        dailyLossLimit={dailyLossLimit}
        dailyNetLoss={dailyNetLoss}
        alerts={alerts}
        trades={trades}
        onClose={() => {
          setModal(null);
        }}
        onToggleFavorite={(id) =>
          setFavoriteIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
          )
        }
        onSelectPair={(pair) => {
          ensurePairCandles(pair, timeframe);
          setOpenTabs((prev) =>
            prev.some((p) => p.id === pair.id) ? prev : [...prev, pair]
          );
          setActivePairId(pair.id);
        }}
        onDeposit={(amt) => setLiveBalance((b) => Number((b + amt).toFixed(2)))}
        onWithdraw={(amt) => setLiveBalance((b) => Math.max(0, Number((b - amt).toFixed(2))))}
        onExchangeCurrency={handleExchangeCurrency}
        onSetDailyLimit={setDailyLossLimit}
        onClearNotifications={() => setUnreadNotifications(0)}
      />

      {/* Top-Left Corner Navigation Drawer */}
      <NavigationDrawer
        open={menuDrawerOpen}
        activeSection={activeSidebarSection}
        email="quotexpro@support.mail"
        onClose={() => setMenuDrawerOpen(false)}
        onSelectSection={handleSidebarSelect}
        onOpenDeposit={() => setModal({ type: 'deposit' })}
        onOpenWithdrawal={() => setModal({ type: 'withdrawal' })}
        onOpenTransactions={() => setModal({ type: 'transactions' })}
        onOpenTrades={() => setModal({ type: 'mobileOrders' })}
        onOpenAbout={() => setModal({ type: 'about' })}
        onLogout={() => setModal({ type: 'logout' })}
      />
    </div>
  );
}
