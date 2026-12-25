import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { ASSET_PAIRS, INITIAL_OPEN_TAB_IDS } from './data/pairs';
import {
  getDeterministicCandlesAtTime,
  getDeterministicLiveSnapshot,
  getDeterministicVipSignals,
} from './utils/deterministicMarket';
import {
  getSyncedUtcNow,
  onServerClockSync,
  syncServerUtcClock,
} from './utils/serverClock';
import { getCurrencyConfig, getExchangeRate } from './data/currencies';
import {
  AccountMode,
  AssetPair,
  Candle,
  CandleSignal,
  ChartDrawing,
  ChartIndicator,
  ChartStyle,
  CurrencyCode,
  DrawingTool,
  DrawingToolType,
  IndicatorType,
  ManagedUserRecord,
  TimeframeKey,
  TradeOrder,
  UserLockState,
  UserReminderMessage,
  VipIndicatorConfig,
} from './types/trading';
import { TopHeader } from './components/TopHeader';
import { LeftSidebar, SidebarSection } from './components/LeftSidebar';
import { PairTabsBar } from './components/PairTabsBar';
import { CandlestickChart } from './components/CandlestickChart';
import { RightTradePanel } from './components/RightTradePanel';
import { MobileBottomDock } from './components/MobileBottomDock';
import { MobileBottomNav, MobileNavKey } from './components/MobileBottomNav';
import { MobileTradesDrawer } from './components/MobileTradesDrawer';
import { PendingOrderModal, PendingOrderSubmitParams } from './components/PendingOrderModal';
import { ActiveModal, Modals } from './components/Modals';
import { NavigationDrawer } from './components/NavigationDrawer';
import { SupportSlidePanel, MoreSlidePanel } from './components/SlidePanels';
import { SettingsSlidePanel } from './components/SettingsSlidePanel';
import { DrawingsSlidePanel, IndicatorsSlidePanel } from './components/ChartToolsSlidePanels';
import { LoadingOverlay } from './components/LoadingOverlay';
import {
  VipLicenseGateModal,
  VipIndicatorsGateModal,
  VipMembersPage,
  VipIndicatorsPage,
  VipLeaderboardDraft,
} from './components/VipMembersWorkspace';
import {
  clearVipIndicatorsSession,
  loadVipIndicatorsSession,
  saveVipIndicatorsSession,
  VIP_INDICATORS_SESSION_KEY,
  VipIndicatorsSession,
} from './data/vipLicenses';
import {
  clearTrustedVipDevice,
  ClosedAccountLoginGate,
  createInitialDemoUsers,
  loadTrustedVipDevice,
  saveTrustedVipDevice,
  TrustedVipDeviceRecord,
  UserAccountLockOverlay,
  UserReminderCenterOverlay,
  VipAccessGateModal,
  VipAccessNotificationBanner,
  VipAccessPage,
  VipAccessSession,
} from './components/VipAccessWorkspace';
import {
  AuthPage,
  clearDemoAuthSession,
  DemoAuthSession,
  isDemoAuthSessionExpired,
  loadDemoAuthSession,
  saveDemoAuthSession,
  touchDemoAuthSession,
} from './components/AuthPage';
import {
  VerifiedWelcomeModal,
  hasSeenWelcomeForUser,
  markWelcomeSeenForUser,
} from './components/VerifiedWelcomeModal';
import {
  TradingOnboardingTutorial,
  TutorialStep,
  SimulatedTutorialTrade,
} from './components/TradingOnboardingTutorial';
import { isServerVerifiedIdentity } from './components/VerifiedShieldBadge';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import {
  AccountPage,
  AccountProfileState,
  MarketPage,
  TournamentsPage,
  WorkspaceSubTab,
} from './components/WorkspacePages';
import { SupportPage, DemoSupportRequest } from './components/SupportPage';
import { AnalyticsPage } from './components/AnalyticsPage';
import { WithdrawalPage } from './components/WithdrawalPage';
import { PaymentsPage } from './components/PaymentsPage';
import { PayFeeModal } from './components/PayFeeModal';
import { TradesPage } from './components/TradesPage';
import {
  FinancialTransactionRecord,
  PENDING_NAV_TAB_KEY,
  RawWithdrawalStorageItem,
  formatDateParts,
  generateUniqueTransactionId,
  loadDeletedHistoryIds,
  loadDepositHistory,
  loadLocalWithdrawals,
  mergeFinancialHistory,
  parseTransactionTimestamp,
  saveDeletedHistoryIds,
  saveDepositHistory,
  saveLocalWithdrawals,
} from './utils/financialHistory';
import {
  AutoSignalItem,
  getAutoSignalsAtTime,
  getDailyLeaderboardCycle,
} from './data/signalsAndLeaderboard';
import { TIMEFRAME_MOTION_PROFILE, TIMEFRAME_MS, createIndicatorInstance } from './data/chartTools';
import {
  addVipAdminEmail,
  AdvanceFeeStatus,
  adminArchiveExistingApprovedToVault,
  adminReviewIdentityVerification,
  adminSetCloudUserClosed,
  adminSetCloudUserLiveBalance,
  adminSetCloudUserLock,
  adminSaveUserLeaderboardOverride,
  adminSetCloudUserReminder,
  adminSetCloudUserVipIndicators,
  adminUpdateVerifiedVaultNote,
  auth,
  checkIsCloudAdmin,
  CLOUD_ADMIN_EMAIL,
  CloudIdentityVerification,
  CloudIdentityVerificationLog,
  CloudTradeRecord,
  CloudUserProfile,
  CloudVerifiedDocumentVault,
  CloudWalletAccount,
  CloudWithdrawalRequest,
  createCloudWithdrawalRequest,
  deleteGlobalNotification,
  deletePublicLeaderboardOverride,
  GLOBAL_REFRESH_ACCOUNT_MARKER,
  GlobalNotificationAction,
  GlobalNotificationRecord,
  IdentityRejectedSide,
  getMyAccountOnboardingStatus,
  getMyCloudUserProfile,
  getMyTradingTutorialStatus,
  isVerifiedSuperAdmin,
  PublicLeaderboardOverride,
  publishGlobalLeaderboardRefreshSignal,
  publishGlobalNotification,
  removeVipAdminEmail,
  sanitizeChartDrawingsList,
  sanitizeChartIndicatorsList,
  saveMyAccountOnboardingCompleted,
  saveMyPersonalProfile,
  saveMyTradingTutorialCompleted,
  saveMyCloudChartState,
  saveMyCloudFinancialState,
  saveMyCloudTradeState,
  savePublicLeaderboardOverride,
  signInWithGooglePopup,
  signOutFirebaseAuth,
  submitMyIdentityVerification,
  subscribeAdminCloudProfiles,
  subscribeAdminCloudWallets,
  subscribeAdminIdentityVerificationLogs,
  subscribeAdminIdentityVerifications,
  subscribeAdminVerifiedDocumentVault,
  subscribeAuthUser,
  subscribeGlobalNotifications,
  subscribeMyCloudChartState,
  subscribeMyCloudFinancialState,
  subscribeMyCloudTradeState,
  subscribeMyCloudWallet,
  CloudDepositRequest,
  DepositRequestStatus,
  subscribeMyCloudDepositRequests,
  subscribeMyCloudWithdrawalRequests,
  subscribeMyIdentityVerification,
  subscribeMyVipAdminStatus,
  subscribePublicLeaderboardOverrides,
  subscribeSuperAdminDepositRequests,
  subscribeSuperAdminWithdrawalRequests,
  subscribeVipAdminsList,
  VaultCaseStatus,
  superAdminDeleteWithdrawalRequest,
  superAdminEditDepositRequest,
  superAdminEditWithdrawalRequest,
  superAdminReviewDepositRequest,
  superAdminReviewWithdrawalRequest,
  superAdminSetWithdrawalAdvanceFeeStatus,
  submitUserWithdrawalFeeProof,
  SuperAdminEditDepositInput,
  SuperAdminEditWithdrawalInput,
  syncMyCloudWalletAndProfile,
  VALID_CHART_STYLES,
  VALID_CHART_TIMEFRAMES,
  VipAdminRecord,
  WithdrawalRequestStatus,
} from './firebase';

// Authoritative server-synced UTC clock (prevents local device clock drift across countries/devices)
const getOfficialUtcNow = () => getSyncedUtcNow();
const INITIAL_BOOT_UTC_MS = getOfficialUtcNow();

const CHART_STATE_STORAGE_KEY = 'qx_chart_state_v1';

interface LocalChartState {
  timeframe: TimeframeKey;
  chartStyle: ChartStyle;
  drawings: ChartDrawing[];
  indicators: ChartIndicator[];
}

function loadLocalChartState(): LocalChartState {
  try {
    const raw = localStorage.getItem(CHART_STATE_STORAGE_KEY);
    if (!raw) {
      return { timeframe: '1m', chartStyle: 'candles', drawings: [], indicators: [] };
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const tf =
      typeof parsed.timeframe === 'string' && VALID_CHART_TIMEFRAMES.has(parsed.timeframe)
        ? (parsed.timeframe as TimeframeKey)
        : '1m';
    const style =
      typeof parsed.chartStyle === 'string' && VALID_CHART_STYLES.has(parsed.chartStyle)
        ? (parsed.chartStyle as ChartStyle)
        : 'candles';
    return {
      timeframe: tf,
      chartStyle: style,
      drawings: sanitizeChartDrawingsList(parsed.drawings) as ChartDrawing[],
      indicators: sanitizeChartIndicatorsList(parsed.indicators) as ChartIndicator[],
    };
  } catch {
    return { timeframe: '1m', chartStyle: 'candles', drawings: [], indicators: [] };
  }
}

function buildChartSyncSignature(
  timeframe: string,
  chartStyle: string,
  drawings: unknown[],
  indicators: unknown[]
): string {
  try {
    return JSON.stringify({
      timeframe,
      chartStyle,
      drawings: sanitizeChartDrawingsList(drawings),
      indicators: sanitizeChartIndicatorsList(indicators),
    });
  } catch {
    return `${timeframe}|${chartStyle}|${drawings.length}|${indicators.length}`;
  }
}

const DEFAULT_VIP_INDICATOR_CONFIG: VipIndicatorConfig = {
  enabled: false,
  spacingMode: 'random_1_3',
  strengthMode: 'all_candles',
  timingMode: 'exact_20',
  showHistoricalSignals: true,
  showDirectionText: true,
  soundAlert: true,
};

let sharedVipAudioCtx: AudioContext | null = null;
let tradePlaceAudioBuffer: AudioBuffer | null = null;
let tradePlaceAudioBufferLoading: Promise<AudioBuffer | null> | null = null;
let tradeLossAudioBuffer: AudioBuffer | null = null;
let tradeLossAudioBufferLoading: Promise<AudioBuffer | null> | null = null;
let tradeProfitAudioBuffer: AudioBuffer | null = null;
let tradeProfitAudioBufferLoading: Promise<AudioBuffer | null> | null = null;
let tradeFailAudioBuffer: AudioBuffer | null = null;
let tradeFailAudioBufferLoading: Promise<AudioBuffer | null> | null = null;

let vipAudioWarmedUp = false;

function getOrUnlockVipAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedVipAudioCtx) {
      sharedVipAudioCtx = new AudioCtx();
    }
    if (sharedVipAudioCtx.state === 'suspended') {
      void sharedVipAudioCtx.resume().catch(() => {});
    }
    // Play a silent 1-sample buffer once to fully unlock Web Audio on iOS Safari / Android Chrome
    if (!vipAudioWarmedUp) {
      try {
        const silentBuf = sharedVipAudioCtx.createBuffer(1, 1, 22050);
        const silentSrc = sharedVipAudioCtx.createBufferSource();
        silentSrc.buffer = silentBuf;
        silentSrc.connect(sharedVipAudioCtx.destination);
        silentSrc.start(0);
        vipAudioWarmedUp = true;
      } catch {
        // Retry on next user gesture
      }
    }
    return sharedVipAudioCtx;
  } catch {
    return null;
  }
}

function ensureTradePlaceAudioBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
  if (tradePlaceAudioBuffer) return Promise.resolve(tradePlaceAudioBuffer);
  if (!tradePlaceAudioBufferLoading) {
    tradePlaceAudioBufferLoading = fetch('/assets/audio/trade_place.mp3')
      .then((res) =>
        res.ok ? res.arrayBuffer() : Promise.reject(new Error('Failed to load trade sound'))
      )
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        tradePlaceAudioBuffer = decoded;
        return decoded;
      })
      .catch(() => {
        tradePlaceAudioBufferLoading = null;
        return null;
      });
  }
  return tradePlaceAudioBufferLoading;
}

function ensureTradeLossAudioBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
  if (tradeLossAudioBuffer) return Promise.resolve(tradeLossAudioBuffer);
  if (!tradeLossAudioBufferLoading) {
    tradeLossAudioBufferLoading = fetch('/assets/audio/trade_loss.mp3')
      .then((res) =>
        res.ok ? res.arrayBuffer() : Promise.reject(new Error('Failed to load trade loss sound'))
      )
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        tradeLossAudioBuffer = decoded;
        return decoded;
      })
      .catch(() => {
        tradeLossAudioBufferLoading = null;
        return null;
      });
  }
  return tradeLossAudioBufferLoading;
}

function ensureTradeProfitAudioBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
  if (tradeProfitAudioBuffer) return Promise.resolve(tradeProfitAudioBuffer);
  if (!tradeProfitAudioBufferLoading) {
    tradeProfitAudioBufferLoading = fetch('/assets/audio/trade_profit.mp3')
      .then((res) =>
        res.ok ? res.arrayBuffer() : Promise.reject(new Error('Failed to load trade profit sound'))
      )
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        tradeProfitAudioBuffer = decoded;
        return decoded;
      })
      .catch(() => {
        tradeProfitAudioBufferLoading = null;
        return null;
      });
  }
  return tradeProfitAudioBufferLoading;
}

function ensureTradeFailAudioBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
  if (tradeFailAudioBuffer) return Promise.resolve(tradeFailAudioBuffer);
  if (!tradeFailAudioBufferLoading) {
    tradeFailAudioBufferLoading = fetch('/assets/audio/trade_fail.mp3')
      .then((res) =>
        res.ok ? res.arrayBuffer() : Promise.reject(new Error('Failed to load trade fail sound'))
      )
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        tradeFailAudioBuffer = decoded;
        return decoded;
      })
      .catch(() => {
        tradeFailAudioBufferLoading = null;
        return null;
      });
  }
  return tradeFailAudioBufferLoading;
}

function playDecodedAudioClip(
  url: string,
  getBuffer: () => AudioBuffer | null,
  preloadBuffer: (ctx: AudioContext) => Promise<AudioBuffer | null>
) {
  try {
    const ctx = getOrUnlockVipAudioContext();
    const buf = getBuffer();
    if (ctx && buf) {
      const trigger = () => {
        const latestBuf = getBuffer();
        if (!latestBuf) return;
        const src = ctx.createBufferSource();
        src.buffer = latestBuf;
        const gain = ctx.createGain();
        gain.gain.value = 1;
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(0);
      };
      if (ctx.state === 'suspended') {
        void ctx.resume().then(trigger).catch(() => {});
      } else {
        trigger();
      }
      return;
    }

    if (ctx) {
      void preloadBuffer(ctx);
    }
    const audio = new Audio(url);
    audio.volume = 0.95;
    void audio.play().catch(() => {});
  } catch {
    // Ignore audio context restriction errors
  }
}

function isMobilePhoneDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIPhoneOrIPod = /\b(iPhone|iPod)\b/i.test(ua);
  const isAndroidPhone = /\bAndroid\b/i.test(ua) && /\bMobile\b/i.test(ua);
  const isOtherPhone = /\b(Windows Phone|IEMobile|BlackBerry|Opera Mini|webOS)\b/i.test(ua);
  const isTablet =
    /\biPad\b/i.test(ua) ||
    (/\bMacintosh\b/i.test(ua) && navigator.maxTouchPoints > 1) ||
    (/\bAndroid\b/i.test(ua) && !/\bMobile\b/i.test(ua));
  if (isTablet) return false;
  if (isIPhoneOrIPod || isAndroidPhone || isOtherPhone) return true;
  return window.innerWidth < 768 && navigator.maxTouchPoints > 0;
}

function playTradePlaceSound() {
  playDecodedAudioClip(
    '/assets/audio/trade_place.mp3',
    () => tradePlaceAudioBuffer,
    ensureTradePlaceAudioBuffer
  );
}

function playTradeLossSound() {
  playDecodedAudioClip(
    '/assets/audio/trade_loss.mp3',
    () => tradeLossAudioBuffer,
    ensureTradeLossAudioBuffer
  );
}

function playTradeProfitSound() {
  playDecodedAudioClip(
    '/assets/audio/trade_profit.mp3',
    () => tradeProfitAudioBuffer,
    ensureTradeProfitAudioBuffer
  );
}

function playTradeFailSound() {
  playDecodedAudioClip(
    '/assets/audio/trade_fail.mp3',
    () => tradeFailAudioBuffer,
    ensureTradeFailAudioBuffer
  );
}

function getVipTriggerOffsetMs(timingMode: VipIndicatorConfig['timingMode'], stepMs: number): number {
  if (timingMode === 'before_1m') {
    return Math.max(0, stepMs - 60_000);
  }
  if (timingMode === 'exact_30') {
    return stepMs >= 35_000 ? stepMs - 30_000 : Math.round(stepMs * 0.5);
  }
  return stepMs >= 25_000 ? stepMs - 20_000 : Math.round(stepMs * (40 / 60));
}

function getSignalBodyBounds(
  vol: number,
  strength: CandleSignal['strength']
): { minBody: number; maxBody: number } {
  if (strength === 'doji') {
    return {
      minBody: vol * 0.06,
      maxBody: vol * 0.28,
    };
  }
  if (strength === 'strong') {
    return {
      minBody: vol * 1.24,
      maxBody: vol * 2.15,
    };
  }
  return {
    minBody: vol * 0.72,
    maxBody: vol * 1.48,
  };
}

function playVipSignalChime(direction: 'buy' | 'sell') {
  if (isMobilePhoneDevice()) return;
  try {
    const ctx = getOrUnlockVipAudioContext();
    if (!ctx) return;

    const scheduleBeep = () => {
      const now = ctx.currentTime + 0.01;
      const tones = direction === 'buy' ? [680, 960] : [620, 420];
      tones.forEach((freq, idx) => {
        const start = now + idx * 0.095;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.14, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.15);
      });
    };

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(scheduleBeep)
        .catch(() => {});
    } else {
      scheduleBeep();
    }
  } catch {
    // Ignore audio context restriction errors
  }
}

function playVipAccessNotificationSound() {
  if (isMobilePhoneDevice()) return;
  try {
    const ctx = getOrUnlockVipAudioContext();
    if (!ctx) return;

    const scheduleChime = () => {
      const now = ctx.currentTime + 0.015;
      const notes = [
        { freq: 880, offset: 0, dur: 0.16, gain: 0.13 },
        { freq: 1318.51, offset: 0.095, dur: 0.28, gain: 0.15 },
      ];
      notes.forEach(({ freq, offset, dur, gain: peakGain }) => {
        const start = now + offset;
        const osc = ctx.createOscillator();
        const harmonic = ctx.createOscillator();
        const gainNode = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        harmonic.type = 'triangle';
        harmonic.frequency.setValueAtTime(freq * 2, start);

        const harmonicGain = ctx.createGain();
        harmonicGain.gain.setValueAtTime(0.18, start);

        gainNode.gain.setValueAtTime(0.0001, start);
        gainNode.gain.linearRampToValueAtTime(peakGain, start + 0.014);
        gainNode.gain.exponentialRampToValueAtTime(0.0008, start + dur);

        osc.connect(gainNode);
        harmonic.connect(harmonicGain);
        harmonicGain.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.start(start);
        harmonic.start(start);
        osc.stop(start + dur + 0.02);
        harmonic.stop(start + dur + 0.02);
      });
    };

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(scheduleChime)
        .catch(() => {});
    } else {
      scheduleChime();
    }
  } catch {
    // Ignore audio context restriction errors
  }
}

function deriveHistoricalSignalsForPair(
  pair: AssetPair,
  candles: Candle[],
  stepMs: number
): CandleSignal[] {
  const out: CandleSignal[] = [];
  if (candles.length < 10) return out;
  const startIdx = Math.max(0, candles.length - 95);
  const endIdx = candles.length - 2;
  const tfScale = Math.max(0.55, Math.min(2.6, Math.pow(stepMs / 60_000, 0.25)));
  const minBody = pair.volatility * tfScale * 0.72;

  let i = startIdx;
  while (i < endIdx) {
    const sigCandle = candles[i];
    const targetCandle = candles[i + 1];
    const body = targetCandle.close - targetCandle.open;
    const absBody = Math.abs(body);
    if (absBody >= minBody) {
      const direction: 'buy' | 'sell' = body > 0 ? 'buy' : 'sell';
      const strength: 'medium' | 'strong' =
        absBody >= pair.volatility * tfScale * 1.15 ? 'strong' : 'medium';
      out.push({
        id: `hist-${pair.id}-${sigCandle.time}`,
        pairId: pair.id,
        signalCandleTime: sigCandle.time,
        targetCandleTime: targetCandle.time,
        direction,
        strength,
        triggerAtMs: sigCandle.time + Math.round(stepMs * (40 / 60)),
        isHistorical: true,
      });
      // Skip 1-3 candles randomly so spacing looks organic (1-2 or 2-3 candles apart)
      const hash = Math.abs((sigCandle.time / Math.max(1000, stepMs)) | 0) % 3;
      i += 2 + hash;
      continue;
    }
    i += 1;
  }
  return out;
}

function pickRandomPairPayout(
  prev?: { payout: number; payout5m: number },
  base?: { payout: number; payout5m: number }
): { payout: number; payout5m: number } {
  const anchor1m = base?.payout ?? prev?.payout ?? 82;
  const anchor5m = base?.payout5m ?? prev?.payout5m ?? anchor1m;
  const cur1m = prev?.payout ?? anchor1m;
  const cur5m = prev?.payout5m ?? anchor5m;

  const step1m = (Math.floor(Math.random() * 3) + 1) * (Math.random() < 0.5 ? -1 : 1);
  const step5m = (Math.floor(Math.random() * 3) + 1) * (Math.random() < 0.5 ? -1 : 1);

  const min1m = Math.max(25, anchor1m - 4);
  const max1m = Math.min(95, anchor1m + 3);
  const min5m = Math.max(25, anchor5m - 4);
  const max5m = Math.min(95, anchor5m + 3);

  return {
    payout: Math.max(min1m, Math.min(max1m, cur1m + step1m)),
    payout5m: Math.max(min5m, Math.min(max5m, cur5m + step5m)),
  };
}

function generateInitialPayoutMap(
  pairs: AssetPair[]
): Record<string, { payout: number; payout5m: number }> {
  const map: Record<string, { payout: number; payout5m: number }> = {};
  for (const p of pairs) {
    map[p.id] = { payout: p.payout, payout5m: p.payout5m };
  }
  return map;
}

const INITIAL_SEEDED_TRADES: TradeOrder[] = [
  {
    id: 'ea401fc6-3628-4237-a655-2e8d815cf2d3',
    pairId: 'usd-bdt',
    symbol: 'USD/BDT (OTC)',
    accountMode: 'demo',
    direction: 'sell',
    amount: 50,
    payoutRate: 92,
    entryPrice: 131.205,
    closePrice: 131.181,
    openTime: Date.UTC(2026, 11, 14, 18, 39, 36, 297),
    expiryTime: Date.UTC(2026, 11, 14, 18, 41, 0, 421),
    status: 'won',
    profit: 46.0,
    priceHistory: [
      131.205, 131.207, 131.214, 131.219, 131.227, 131.221, 131.224,
      131.219, 131.212, 131.204, 131.198, 131.206, 131.201, 131.192,
      131.185, 131.193, 131.182, 131.174, 131.181,
    ],
  },
  {
    id: 'b82c91a4-7120-4c9a-9f11-409e2d8a61c8',
    pairId: 'usd-pkr',
    symbol: 'USD/PKR (OTC)',
    accountMode: 'demo',
    direction: 'buy',
    amount: 50,
    payoutRate: 82,
    entryPrice: 289.612,
    closePrice: 289.641,
    openTime: Date.UTC(2026, 11, 14, 18, 14, 12, 118),
    expiryTime: Date.UTC(2026, 11, 14, 18, 15, 12, 118),
    status: 'won',
    profit: 41.0,
    priceHistory: [289.612, 289.609, 289.615, 289.622, 289.619, 289.628, 289.635, 289.641],
  },
  {
    id: '73d914e2-991a-488b-82c4-11a7c4d03b92',
    pairId: 'usd-bdt',
    symbol: 'USD/BDT (OTC)',
    accountMode: 'demo',
    direction: 'buy',
    amount: 50,
    payoutRate: 83,
    entryPrice: 131.344,
    closePrice: 131.329,
    openTime: Date.UTC(2026, 11, 14, 17, 52, 41, 504),
    expiryTime: Date.UTC(2026, 11, 14, 17, 53, 41, 504),
    status: 'lost',
    profit: -50.0,
    priceHistory: [131.344, 131.348, 131.351, 131.342, 131.337, 131.334, 131.329],
  },
  {
    id: '5f192b8d-4410-4b27-a1e8-602f8b92c714',
    pairId: 'nzd-chf',
    symbol: 'NZD/CHF (OTC)',
    accountMode: 'demo',
    direction: 'sell',
    amount: 50,
    payoutRate: 88,
    entryPrice: 0.5219,
    closePrice: 0.5213,
    openTime: Date.UTC(2026, 11, 14, 17, 29, 8, 840),
    expiryTime: Date.UTC(2026, 11, 14, 17, 30, 8, 840),
    status: 'won',
    profit: 44.0,
    priceHistory: [0.5219, 0.5221, 0.5218, 0.5216, 0.5217, 0.5214, 0.5213],
  },
  {
    id: '9a83c17f-205b-46e3-8d49-331c509e12a0',
    pairId: 'usd-inr',
    symbol: 'USD/INR (OTC)',
    accountMode: 'demo',
    direction: 'buy',
    amount: 100,
    payoutRate: 81,
    entryPrice: 84.538,
    closePrice: 84.559,
    openTime: Date.UTC(2026, 11, 14, 16, 48, 19, 210),
    expiryTime: Date.UTC(2026, 11, 14, 16, 49, 19, 210),
    status: 'won',
    profit: 81.0,
    priceHistory: [84.538, 84.535, 84.541, 84.546, 84.552, 84.555, 84.559],
  },
  {
    id: '2c4e71b9-6831-41f0-b5a2-887d31f40e55',
    pairId: 'usd-ars',
    symbol: 'USD/ARS (OTC)',
    accountMode: 'demo',
    direction: 'sell',
    amount: 50,
    payoutRate: 92,
    entryPrice: 1018.6,
    closePrice: 1018.8,
    openTime: Date.UTC(2026, 11, 14, 16, 12, 45, 765),
    expiryTime: Date.UTC(2026, 11, 14, 16, 13, 45, 765),
    status: 'lost',
    profit: -50.0,
    priceHistory: [1018.6, 1018.5, 1018.7, 1018.6, 1018.8, 1018.9, 1018.8],
  },
  {
    id: '4d91a03e-5521-4e77-9a14-712b8e03c5f9',
    pairId: 'usd-bdt',
    symbol: 'USD/BDT (OTC)',
    accountMode: 'demo',
    direction: 'buy',
    amount: 50,
    payoutRate: 92,
    entryPrice: 131.366,
    closePrice: 131.395,
    openTime: Date.UTC(2026, 11, 14, 15, 44, 5, 102),
    expiryTime: Date.UTC(2026, 11, 14, 15, 45, 5, 102),
    status: 'won',
    profit: 46.0,
    priceHistory: [131.366, 131.364, 131.371, 131.378, 131.384, 131.391, 131.395],
  },
];

const INITIAL_SEEDED_TRADE_IDS = new Set<string>(INITIAL_SEEDED_TRADES.map((t) => t.id));

function buildTradeSyncSignature(list: TradeOrder[]): string {
  return list
    .slice(0, 250)
    .map((t) => `${t.id}:${t.status}:${Number(t.profit ?? 0).toFixed(2)}:${t.closePrice ?? ''}`)
    .join('|');
}

function mergeCloudAndLocalTrades(
  cloudTrades: CloudTradeRecord[],
  localTrades: TradeOrder[]
): TradeOrder[] {
  const realLocal = localTrades.filter((t) => !INITIAL_SEEDED_TRADE_IDS.has(t.id));
  const byId = new Map<string, TradeOrder>();

  const scoreStatus = (status: TradeOrder['status']): number => {
    if (status === 'won' || status === 'lost') return 3;
    if (status === 'open') return 2;
    return 1;
  };

  for (const ct of cloudTrades) {
    byId.set(ct.id, { ...ct });
  }
  for (const lt of realLocal) {
    const existing = byId.get(lt.id);
    if (!existing) {
      byId.set(lt.id, lt);
    } else if (scoreStatus(lt.status) > scoreStatus(existing.status)) {
      byId.set(lt.id, lt);
    } else if (lt.priceHistory && lt.priceHistory.length > 0 && !existing.priceHistory) {
      byId.set(lt.id, { ...existing, priceHistory: lt.priceHistory });
    }
  }

  return Array.from(byId.values())
    .sort((a, b) => b.openTime - a.openTime)
    .slice(0, 250);
}

function AppWorkspace() {
  const { settings } = useSettings();
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const loaderTimerRef = useRef<number | null>(null);
  const [chartSwitching, setChartSwitching] = useState<boolean>(false);
  const chartSwitchTimerRef = useRef<number | null>(null);
  const accountSwitchModalTimerRef = useRef<number | null>(null);
  const [authTransition, setAuthTransition] = useState<
    null | { kind: 'register' | 'login' | 'logout'; label: string }
  >(null);
  const authTransitionTimerRef = useRef<number | null>(null);
  const [isResumeRefreshing, setIsResumeRefreshing] = useState<boolean>(false);
  const isAutoReloadingRef = useRef<boolean>(false);

  const triggerLoading = useCallback((durationMs = 190) => {
    if (loaderTimerRef.current !== null) {
      window.clearTimeout(loaderTimerRef.current);
    }
    setIsLoading(true);
    loaderTimerRef.current = window.setTimeout(() => {
      setIsLoading(false);
      loaderTimerRef.current = null;
    }, durationMs);
  }, []);

  const triggerChartSwitch = useCallback((durationMs = 260) => {
    if (chartSwitchTimerRef.current !== null) {
      window.clearTimeout(chartSwitchTimerRef.current);
    }
    setChartSwitching(true);
    chartSwitchTimerRef.current = window.setTimeout(() => {
      setChartSwitching(false);
      chartSwitchTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    triggerLoading(320);
    return () => {
      if (loaderTimerRef.current !== null) {
        window.clearTimeout(loaderTimerRef.current);
      }
      if (chartSwitchTimerRef.current !== null) {
        window.clearTimeout(chartSwitchTimerRef.current);
      }
      if (accountSwitchModalTimerRef.current !== null) {
        window.clearTimeout(accountSwitchModalTimerRef.current);
      }
      if (authTransitionTimerRef.current !== null) {
        window.clearTimeout(authTransitionTimerRef.current);
      }
    };
  }, [triggerLoading]);

  const [utcNowMs, setUtcNowMs] = useState<number>(() => getOfficialUtcNow());
  const [accountMode, setAccountMode] = useState<AccountMode>(() => {
    try {
      const saved = localStorage.getItem('qx_account_mode_v1');
      if (saved === 'live' || saved === 'demo') return saved;
    } catch {
      // Ignore storage error
    }
    return 'demo';
  });
  const [accountCurrency, setAccountCurrency] = useState<CurrencyCode>(() => {
    try {
      const saved = localStorage.getItem('qx_account_currency_v1') as CurrencyCode | null;
      if (saved) return saved;
    } catch {
      // Ignore storage error
    }
    return 'USD';
  });
  const [liveBalance, setLiveBalance] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('qx_live_balance_v1');
      if (raw !== null) {
        const parsed = parseFloat(raw);
        if (!Number.isNaN(parsed) && parsed >= 0) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return 0;
  });
  const [demoBalance, setDemoBalance] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('qx_demo_balance_v1');
      if (raw !== null) {
        const parsed = parseFloat(raw);
        if (!Number.isNaN(parsed) && parsed >= 0) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return 10000;
  });
  const [demoAuthSession, setDemoAuthSession] = useState<DemoAuthSession | null>(() =>
    loadDemoAuthSession()
  );
  const [lastDepositInfo, setLastDepositInfo] = useState<{ amount: number; dateMs: number }>(() => {
    try {
      const raw = localStorage.getItem('qx_last_deposit_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { amount?: number; dateMs?: number };
        if (
          typeof parsed.amount === 'number' &&
          Number.isFinite(parsed.amount) &&
          parsed.amount > 0 &&
          typeof parsed.dateMs === 'number'
        ) {
          return { amount: parsed.amount, dateMs: parsed.dateMs };
        }
      }
    } catch {
      // Ignore storage error
    }
    return { amount: 0, dateMs: Date.now() };
  });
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
  const [pinnedPairIds, setPinnedPairIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('qx_pinned_pair_ids_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === 'string');
        }
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });
  useEffect(() => {
    try {
      localStorage.setItem('qx_pinned_pair_ids_v1', JSON.stringify(pinnedPairIds));
    } catch {
      // Ignore storage error
    }
  }, [pinnedPairIds]);
  const [activePairId, setActivePairId] = useState<string>('usd-pkr');

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [menuDrawerOpen, setMenuDrawerOpen] = useState(false);
  const [helpDrawerOpen, setHelpDrawerOpen] = useState(false);
  const [settingsDrawerOpen, setSettingsDrawerOpen] = useState(false);
  const [mobileOrdersOpen, setMobileOrdersOpen] = useState(false);
  const [activeSidebarSection, setActiveSidebarSection] = useState<SidebarSection>(() => {
    try {
      const pendingTab = sessionStorage.getItem(PENDING_NAV_TAB_KEY);
      if (pendingTab) {
        sessionStorage.removeItem(PENDING_NAV_TAB_KEY);
        if (pendingTab === 'payments' || pendingTab === 'withdrawal') {
          return pendingTab;
        }
      }
    } catch {
      // Ignore sessionStorage restrictions
    }
    return 'trade';
  });
  const [supportRequests, setSupportRequests] = useState<DemoSupportRequest[]>([]);
  const [soundMuted, setSoundMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('qx_sound_muted_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [fullscreenMode, setFullscreenMode] = useState<'off' | 'native' | 'viewport'>('off');
  const isFullscreen = fullscreenMode !== 'off';
  const appContainerRef = useRef<HTMLDivElement>(null);
  const [vipLicenseKey, setVipLicenseKey] = useState<string | null>(() => {
    try {
      const raw = localStorage.getItem('qx_vip_members_verified_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { verified?: boolean; licenseKey?: string };
        if (parsed.verified && parsed.licenseKey) return parsed.licenseKey;
      }
    } catch {
      // Ignore storage error
    }
    return null;
  });
  const [initialVipIndicatorsState] = useState<{
    session: VipIndicatorsSession | null;
    expiredOnBoot: boolean;
  }>(() => {
    let expiredOnBoot = false;
    try {
      const raw = localStorage.getItem(VIP_INDICATORS_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<VipIndicatorsSession>;
        if (
          parsed?.mode === 'demo' &&
          (typeof parsed.expiresAtMs !== 'number' || Date.now() >= parsed.expiresAtMs)
        ) {
          expiredOnBoot = true;
        }
      }
    } catch {
      // Ignore storage error
    }
    return { session: loadVipIndicatorsSession(), expiredOnBoot };
  });
  const [vipIndicatorsSession, setVipIndicatorsSession] = useState<VipIndicatorsSession | null>(
    initialVipIndicatorsState.session
  );
  const vipIndicatorsLicenseKey = vipIndicatorsSession?.licenseKey ?? null;
  const [vipGateTarget, setVipGateTarget] = useState<'members' | null>(null);
  const [vipIndicatorsGateOpen, setVipIndicatorsGateOpen] = useState(false);
  const didHandleDemoExpiryOnBootRef = useRef(false);
  const [trustedVipDevice, setTrustedVipDevice] = useState<TrustedVipDeviceRecord | null>(() =>
    loadTrustedVipDevice()
  );
  const [vipAccessSession, setVipAccessSession] = useState<VipAccessSession | null>(null);
  const [vipAccessGateOpen, setVipAccessGateOpen] = useState(false);
  const [vipAccessDemoCode, setVipAccessDemoCode] = useState<string | null>(null);
  const [vipAccessNotifVisible, setVipAccessNotifVisible] = useState(false);
  const vipAccessNotifTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.removeItem('qx_vip_access_verified_v1');
    } catch {
      // Ignore storage error
    }
    return () => {
      if (vipAccessNotifTimerRef.current !== null) {
        window.clearTimeout(vipAccessNotifTimerRef.current);
      }
    };
  }, []);
  const [vipIndicatorConfig, setVipIndicatorConfig] = useState<VipIndicatorConfig>(() => {
    try {
      const raw = localStorage.getItem('qx_vip_indicator_config_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<VipIndicatorConfig> & {
          timingMode?: string;
          spacingMode?: string;
          strengthMode?: string;
        };
        const validTiming: VipIndicatorConfig['timingMode'] =
          parsed.timingMode === 'exact_20' ||
          parsed.timingMode === 'exact_30' ||
          parsed.timingMode === 'before_1m'
            ? parsed.timingMode
            : 'exact_20';
        const validSpacing: VipIndicatorConfig['spacingMode'] =
          parsed.spacingMode === 'random_1_3' ||
          parsed.spacingMode === 'fast_1_2' ||
          parsed.spacingMode === 'every_candle'
            ? parsed.spacingMode
            : 'random_1_3';
        const validStrength: VipIndicatorConfig['strengthMode'] =
          parsed.strengthMode === 'all_candles' ||
          parsed.strengthMode === 'medium_only' ||
          parsed.strengthMode === 'strong_with_doji'
            ? parsed.strengthMode
            : parsed.strengthMode === 'strong_only'
            ? 'strong_with_doji'
            : 'all_candles';
        return {
          ...DEFAULT_VIP_INDICATOR_CONFIG,
          ...parsed,
          timingMode: validTiming,
          spacingMode: validSpacing,
          strengthMode: validStrength,
        };
      }
    } catch {
      // Ignore storage error
    }
    return DEFAULT_VIP_INDICATOR_CONFIG;
  });
  const vipIndicatorConfigRef = useRef(vipIndicatorConfig);
  vipIndicatorConfigRef.current = vipIndicatorConfig;
  const soundMutedRef = useRef(soundMuted);
  soundMutedRef.current = soundMuted;

  useEffect(() => {
    try {
      localStorage.setItem('qx_sound_muted_v1', String(soundMuted));
    } catch {
      // Ignore storage error
    }
  }, [soundMuted]);

  useEffect(() => {
    const unlock = () => {
      const ctx = getOrUnlockVipAudioContext();
      if (ctx) {
        void ensureTradePlaceAudioBuffer(ctx);
        void ensureTradeLossAudioBuffer(ctx);
        void ensureTradeProfitAudioBuffer(ctx);
        void ensureTradeFailAudioBuffer(ctx);
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('touchend', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('touchend', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const [accountProfile, setAccountProfile] = useState<AccountProfileState>(() => {
    try {
      const raw = localStorage.getItem('qx_account_profile_v1');
      if (raw) {
        return {
          nickname: '#91973015',
          firstName: '',
          lastName: '',
          dob: '',
          country: '',
          address: '',
          twoFactorLogin: true,
          twoFactorWithdraw: true,
          language: 'English',
          timezone: '(UTC+06:00) Dhaka / Almaty',
          uploadedDocName: null,
          avatarUrl: null,
          ...JSON.parse(raw),
        };
      }
    } catch {
      // Ignore storage error
    }
    return {
      nickname: '#91973015',
      firstName: '',
      lastName: '',
      dob: '',
      country: '',
      address: '',
      twoFactorLogin: true,
      twoFactorWithdraw: true,
      language: 'English',
      timezone: '(UTC+06:00) Dhaka / Almaty',
      uploadedDocName: null,
      avatarUrl: null,
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem('qx_live_balance_v1', String(liveBalance));
    } catch {
      // Ignore storage error
    }
  }, [liveBalance]);

  useEffect(() => {
    try {
      localStorage.setItem('qx_demo_balance_v1', String(demoBalance));
    } catch {
      // Ignore storage error
    }
  }, [demoBalance]);

  useEffect(() => {
    try {
      localStorage.setItem('qx_account_mode_v1', accountMode);
    } catch {
      // Ignore storage error
    }
  }, [accountMode]);

  useEffect(() => {
    try {
      localStorage.setItem('qx_account_currency_v1', accountCurrency);
    } catch {
      // Ignore storage error
    }
  }, [accountCurrency]);

  useEffect(() => {
    try {
      localStorage.setItem('qx_account_profile_v1', JSON.stringify(accountProfile));
    } catch {
      // Ignore storage error
    }
  }, [accountProfile]);

  // Admin VIP Access: Managed Active Users & Per-User Controls
  const [activeManagedUserId, setActiveManagedUserId] = useState<string>(() => {
    const activeSess = loadDemoAuthSession();
    return activeSess?.userId || 'current-session-user';
  });
  const [managedUsers, setManagedUsers] = useState<ManagedUserRecord[]>(() => {
    const defaultSessionUser: ManagedUserRecord = {
      id: 'current-session-user',
      uid: '91973015',
      nickname: '#91973015',
      email: 'quotexpro@support.mail',
      firstName: '',
      lastName: '',
      dob: '',
      country: 'Bangladesh',
      address: '',
      avatarUrl: null,
      liveBalance: 0,
      demoBalance: 10000,
      currency: 'USD',
      isOnline: true,
      lastSeenLabel: 'Active session',
      licenseKey: null,
      vipIndicatorsEnabled: false,
      vipMembersEnabled: false,
      reminderMessage: null,
      lockState: null,
      isClosed: false,
      closedReason: '',
      closedAtMs: null,
      isCurrentSession: true,
    };
    try {
      const raw = localStorage.getItem('qx_vip_managed_users_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as ManagedUserRecord[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hasSession = parsed.some((u) => u.id === 'current-session-user');
          return hasSession ? parsed : [defaultSessionUser, ...parsed];
        }
      }
    } catch {
      // Ignore storage error
    }
    return [defaultSessionUser, ...createInitialDemoUsers()];
  });

  const [previewClosedUser, setPreviewClosedUser] = useState<ManagedUserRecord | null>(null);
  const [dismissedReminderId, setDismissedReminderId] = useState<string | null>(null);
  const [adminVipNotice, setAdminVipNotice] = useState<string | null>(null);
  const adminVipNoticeTimerRef = useRef<number | null>(null);

  const showAdminVipNotice = useCallback((msg: string) => {
    setAdminVipNotice(msg);
    if (adminVipNoticeTimerRef.current !== null) {
      window.clearTimeout(adminVipNoticeTimerRef.current);
    }
    adminVipNoticeTimerRef.current = window.setTimeout(() => {
      setAdminVipNotice(null);
      adminVipNoticeTimerRef.current = null;
    }, 3600);
  }, []);

  useEffect(() => {
    return () => {
      if (adminVipNoticeTimerRef.current !== null) {
        window.clearTimeout(adminVipNoticeTimerRef.current);
      }
    };
  }, []);

  const disableVipIndicatorCompletely = useCallback(() => {
    setVipIndicatorConfig((prevCfg) => {
      if (!prevCfg.enabled) return prevCfg;
      const disabledCfg = { ...prevCfg, enabled: false };
      try {
        localStorage.setItem('qx_vip_indicator_config_v1', JSON.stringify(disabledCfg));
      } catch {
        // Ignore storage error
      }
      return disabledCfg;
    });
  }, []);

  useEffect(() => {
    if (didHandleDemoExpiryOnBootRef.current) return;
    if (initialVipIndicatorsState.expiredOnBoot) {
      didHandleDemoExpiryOnBootRef.current = true;
      clearVipIndicatorsSession();
      disableVipIndicatorCompletely();
      showAdminVipNotice('Demo indicator license expired. Indicator has been turned off.');
    }
  }, [initialVipIndicatorsState.expiredOnBoot, disableVipIndicatorCompletely, showAdminVipNotice]);

  useEffect(() => {
    if (
      vipIndicatorsSession?.mode === 'demo' &&
      typeof vipIndicatorsSession.expiresAtMs === 'number' &&
      utcNowMs >= vipIndicatorsSession.expiresAtMs
    ) {
      clearVipIndicatorsSession();
      setVipIndicatorsSession(null);
      disableVipIndicatorCompletely();
      setActiveSidebarSection((cur) => (cur === 'vipIndicators' ? 'trade' : cur));
      showAdminVipNotice('Demo indicator license expired. Indicator has been turned off.');
    }
  }, [vipIndicatorsSession, utcNowMs, disableVipIndicatorCompletely, showAdminVipNotice]);

  const [isCloudAdmin, setIsCloudAdmin] = useState<boolean>(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState<boolean>(false);
  const [vipAdminsList, setVipAdminsList] = useState<VipAdminRecord[]>([]);
  const [myCloudDeposits, setMyCloudDeposits] = useState<CloudDepositRequest[]>([]);
  const [adminDepositRequests, setAdminDepositRequests] = useState<CloudDepositRequest[]>([]);
  const [depositRulesPending, setDepositRulesPending] = useState<boolean>(false);
  const [myCloudWithdrawals, setMyCloudWithdrawals] = useState<CloudWithdrawalRequest[]>([]);
  const [adminWithdrawalRequests, setAdminWithdrawalRequests] = useState<CloudWithdrawalRequest[]>(
    []
  );
  const [withdrawalRulesPending, setWithdrawalRulesPending] = useState<boolean>(false);
  const [globalNotifications, setGlobalNotifications] = useState<GlobalNotificationRecord[]>([]);
  const [notifRulesPending, setNotifRulesPending] = useState<boolean>(false);
  const [cloudWallets, setCloudWallets] = useState<CloudWalletAccount[]>([]);
  const [cloudProfiles, setCloudProfiles] = useState<CloudUserProfile[]>([]);
  const [myIdentityVerification, setMyIdentityVerification] =
    useState<CloudIdentityVerification | null>(null);
  const [adminIdentityVerifications, setAdminIdentityVerifications] = useState<
    CloudIdentityVerification[]
  >([]);
  const [adminIdentityVerificationLogs, setAdminIdentityVerificationLogs] = useState<
    CloudIdentityVerificationLog[]
  >([]);
  const [adminVerifiedVaultRecords, setAdminVerifiedVaultRecords] = useState<
    CloudVerifiedDocumentVault[]
  >([]);
  const [showVerifiedWelcome, setShowVerifiedWelcome] = useState<boolean>(false);
  const [welcomeUserKey, setWelcomeUserKey] = useState<string>('');
  const lastAppliedAdminBalanceSetAtMsRef = useRef<number>(0);
  const lastAppliedAdminVipUpdatedAtMsRef = useRef<number>(0);
  const lastAppliedAdminMessageAtMsRef = useRef<number>(0);
  const lastAppliedAdminLockUpdatedAtMsRef = useRef<number>(0);
  const lastAppliedAdminCloseUpdatedAtMsRef = useRef<number>(0);
  const syncedManagedUsersRef = useRef<ManagedUserRecord[]>([]);
  const lastSyncedWalletKeyRef = useRef<string>('');
  const didInitialWalletSyncUidRef = useRef<string | null>(null);
  const didHydrateWalletUidRef = useRef<string | null>(null);
  const didHydrateTradesUidRef = useRef<string | null>(null);
  const lastCloudTradeStateSigRef = useRef<string>('');
  const [cloudTradesHydratedForUid, setCloudTradesHydratedForUid] = useState<string | null>(null);
  const didHydrateChartUidRef = useRef<string | null>(null);
  const lastCloudChartStateSigRef = useRef<string>('');
  const [cloudChartHydratedForUid, setCloudChartHydratedForUid] = useState<string | null>(null);
  const didHydrateFinancialUidRef = useRef<string | null>(null);
  const lastCloudFinancialSigRef = useRef<string>('');
  const [cloudFinancialHydratedForUid, setCloudFinancialHydratedForUid] = useState<string | null>(
    null
  );
  const [cloudWalletHydratedForUid, setCloudWalletHydratedForUid] = useState<string | null>(null);
  const cloudWalletAccountUidRef = useRef<string | null>(null);
  const accountCurrencyRef = useRef<CurrencyCode>(accountCurrency);
  accountCurrencyRef.current = accountCurrency;
  const accountModeRef = useRef<AccountMode>(accountMode);
  accountModeRef.current = accountMode;
  const liveBalanceRef = useRef<number>(liveBalance);
  liveBalanceRef.current = liveBalance;
  const demoBalanceRef = useRef<number>(demoBalance);
  demoBalanceRef.current = demoBalance;
  const settledTradeIdsRef = useRef<Set<string>>(new Set());

  const syncedManagedUsers = useMemo(() => {
    const activeLicense = vipIndicatorsLicenseKey ?? vipLicenseKey ?? null;
    const baseList = managedUsers.map((user) => {
      if (user.id !== activeManagedUserId) return user;
      return {
        ...user,
        nickname: accountProfile.nickname.trim() || `#${user.uid}`,
        firstName: accountProfile.firstName,
        lastName: accountProfile.lastName,
        dob: accountProfile.dob,
        country: accountProfile.country || user.country,
        address: accountProfile.address,
        avatarUrl: accountProfile.avatarUrl,
        liveBalance,
        demoBalance,
        currency: accountCurrency,
        licenseKey: activeLicense ?? user.licenseKey,
        isOnline: !user.isClosed,
        lastSeenLabel: user.isClosed ? 'Closed' : 'Active session',
        isCurrentSession: true,
      };
    });

    if (!isCloudAdmin || (cloudWallets.length === 0 && cloudProfiles.length === 0)) return baseList;

    const profileByOwner = new Map<string, CloudUserProfile>();
    for (const p of cloudProfiles) {
      profileByOwner.set(p.ownerUid, p);
    }

    const walletByUid = new Map<string, CloudWalletAccount>();
    for (const w of cloudWallets) {
      walletByUid.set(w.accountUid, w);
    }

    const matchedUids = new Set<string>();
    const enriched = baseList.map((u) => {
      const cw = walletByUid.get(u.uid);
      if (!cw) return u;
      matchedUids.add(u.uid);
      const cp = profileByOwner.get(cw.ownerUid);
      const cloudVipTs = cw.lastAdminVipUpdatedAtMs ?? 0;
      const localVipTs = u.lastAdminVipUpdatedAtMs ?? 0;
      const resolvedVipIndicators =
        cloudVipTs > 0 && cloudVipTs >= localVipTs
          ? Boolean(cw.vipIndicatorsGranted)
          : u.vipIndicatorsEnabled;

      const cloudMsgTs = cw.lastAdminMessageAtMs ?? 0;
      const localMsgTs = u.lastAdminMessageAtMs ?? 0;
      let resolvedReminder: UserReminderMessage | null = u.reminderMessage;
      if (cloudMsgTs > 0 && cloudMsgTs >= localMsgTs) {
        if (cw.adminReminderJson) {
          try {
            const parsed = JSON.parse(cw.adminReminderJson) as UserReminderMessage;
            resolvedReminder = parsed && typeof parsed.id === 'string' ? parsed : null;
          } catch {
            resolvedReminder = null;
          }
        } else {
          resolvedReminder = null;
        }
      }

      const cloudLockTs = cw.lastAdminLockUpdatedAtMs ?? 0;
      const localLockTs = u.lastAdminLockUpdatedAtMs ?? 0;
      let resolvedLock: UserLockState | null = u.lockState;
      if (cloudLockTs > 0 && cloudLockTs >= localLockTs) {
        if (cw.adminLockJson) {
          try {
            const parsed = JSON.parse(cw.adminLockJson) as UserLockState;
            resolvedLock = parsed && typeof parsed.locked === 'boolean' ? parsed : null;
          } catch {
            resolvedLock = null;
          }
        } else {
          resolvedLock = null;
        }
      }

      const cloudCloseTs = cw.lastAdminCloseUpdatedAtMs ?? 0;
      const localCloseTs = u.lastAdminCloseUpdatedAtMs ?? 0;
      const useCloudClose = cloudCloseTs > 0 && cloudCloseTs >= localCloseTs;

      return {
        ...u,
        email: cp?.email || u.email,
        nickname: cw.nickname || u.nickname,
        country: cw.country || u.country,
        liveBalance: u.id === activeManagedUserId ? u.liveBalance : cw.liveBalance,
        demoBalance: u.id === activeManagedUserId ? u.demoBalance : cw.demoBalance,
        isOnline: u.id === activeManagedUserId ? u.isOnline : cw.isOnline,
        vipIndicatorsEnabled: resolvedVipIndicators,
        reminderMessage: resolvedReminder,
        lockState: resolvedLock,
        isClosed: useCloudClose ? Boolean(cw.adminIsClosed) : u.isClosed,
        closedReason: useCloudClose ? cw.adminClosedReason || '' : u.closedReason,
        cloudOwnerUid: cw.ownerUid,
        isCloudSynced: true,
        lastAdminBalanceSetAtMs: cw.lastAdminBalanceSetAtMs,
        lastAdminVipUpdatedAtMs: Math.max(cloudVipTs, localVipTs),
        lastAdminMessageAtMs: Math.max(cloudMsgTs, localMsgTs),
        lastAdminLockUpdatedAtMs: Math.max(cloudLockTs, localLockTs),
        lastAdminCloseUpdatedAtMs: Math.max(cloudCloseTs, localCloseTs),
      };
    });

    const extras: ManagedUserRecord[] = [];
    for (const cw of cloudWallets) {
      if (matchedUids.has(cw.accountUid)) continue;
      const cp = profileByOwner.get(cw.ownerUid);
      const currencyCode = (cp?.currency || cw.currency || 'USD') as CurrencyCode;
      let parsedMsg: UserReminderMessage | null = null;
      if (cw.adminReminderJson) {
        try {
          const p = JSON.parse(cw.adminReminderJson) as UserReminderMessage;
          parsedMsg = p && typeof p.id === 'string' ? p : null;
        } catch {
          parsedMsg = null;
        }
      }
      let parsedLock: UserLockState | null = null;
      if (cw.adminLockJson) {
        try {
          const p = JSON.parse(cw.adminLockJson) as UserLockState;
          parsedLock = p && typeof p.locked === 'boolean' ? p : null;
        } catch {
          parsedLock = null;
        }
      }
      extras.push({
        id: `cloud-${cw.accountUid}`,
        uid: cw.accountUid,
        nickname: cw.nickname || cp?.nickname || `#${cw.accountUid}`,
        email: cp?.email || `uid-${cw.accountUid}@cloud.user`,
        firstName: '',
        lastName: '',
        dob: '',
        country: cw.country || cp?.country || 'Bangladesh',
        address: '',
        avatarUrl: null,
        liveBalance: cw.liveBalance,
        demoBalance: cw.demoBalance,
        currency: currencyCode,
        isOnline: cw.isOnline,
        lastSeenLabel: cw.adminIsClosed ? 'Closed' : cw.isOnline ? 'Cloud active' : 'Cloud synced',
        licenseKey: null,
        vipIndicatorsEnabled: Boolean(cw.vipIndicatorsGranted),
        vipMembersEnabled: false,
        reminderMessage: parsedMsg,
        lockState: parsedLock,
        isClosed: Boolean(cw.adminIsClosed),
        closedReason: cw.adminClosedReason || '',
        closedAtMs: cw.adminIsClosed ? cw.lastAdminCloseUpdatedAtMs ?? null : null,
        cloudOwnerUid: cw.ownerUid,
        isCloudSynced: true,
        lastAdminBalanceSetAtMs: cw.lastAdminBalanceSetAtMs,
        lastAdminVipUpdatedAtMs: cw.lastAdminVipUpdatedAtMs ?? 0,
        lastAdminMessageAtMs: cw.lastAdminMessageAtMs ?? 0,
        lastAdminLockUpdatedAtMs: cw.lastAdminLockUpdatedAtMs ?? 0,
        lastAdminCloseUpdatedAtMs: cw.lastAdminCloseUpdatedAtMs ?? 0,
      });
    }

    const seenOwnerUids = new Set<string>(cloudWallets.map((w) => w.ownerUid));
    for (const cp of cloudProfiles) {
      if (seenOwnerUids.has(cp.ownerUid)) continue;
      if (cp.accountUid && matchedUids.has(cp.accountUid)) continue;
      seenOwnerUids.add(cp.ownerUid);
      const fallbackUid = cp.accountUid || cp.ownerUid.slice(0, 8);
      extras.push({
        id: `cloud-${fallbackUid}`,
        uid: fallbackUid,
        nickname: cp.nickname || `#${fallbackUid}`,
        email: cp.email || `uid-${fallbackUid}@cloud.user`,
        firstName: '',
        lastName: '',
        dob: '',
        country: cp.country || 'Bangladesh',
        address: '',
        avatarUrl: null,
        liveBalance: 0,
        demoBalance: 10000,
        currency: (cp.currency || 'USD') as CurrencyCode,
        isOnline: true,
        lastSeenLabel: 'Cloud active',
        licenseKey: null,
        vipIndicatorsEnabled: false,
        vipMembersEnabled: false,
        reminderMessage: null,
        lockState: null,
        isClosed: false,
        closedReason: '',
        closedAtMs: null,
        cloudOwnerUid: cp.ownerUid,
        isCloudSynced: true,
        lastAdminBalanceSetAtMs: 0,
        lastAdminVipUpdatedAtMs: 0,
        lastAdminMessageAtMs: 0,
        lastAdminLockUpdatedAtMs: 0,
        lastAdminCloseUpdatedAtMs: 0,
      });
    }

    return [...enriched, ...extras];
  }, [
    managedUsers,
    activeManagedUserId,
    accountProfile,
    liveBalance,
    demoBalance,
    accountCurrency,
    vipIndicatorsLicenseKey,
    vipLicenseKey,
    isCloudAdmin,
    cloudWallets,
    cloudProfiles,
  ]);

  syncedManagedUsersRef.current = syncedManagedUsers;

  const currentActiveUser = useMemo(
    () =>
      syncedManagedUsers.find((u) => u.id === activeManagedUserId) ??
      syncedManagedUsers[0] ??
      null,
    [syncedManagedUsers, activeManagedUserId]
  );

  const activeAccountEmail = currentActiveUser?.email ?? 'quotexpro@support.mail';
  const activeAccountId = currentActiveUser?.uid ?? '91973015';
  const activeAccountIdRef = useRef<string>(activeAccountId);
  activeAccountIdRef.current = activeAccountId;
  const [depositHistory, setDepositHistory] = useState<FinancialTransactionRecord[]>(() =>
    loadDepositHistory(activeAccountId)
  );
  const depositHistoryRef = useRef<FinancialTransactionRecord[]>(depositHistory);
  depositHistoryRef.current = depositHistory;
  const [deletedHistoryIds, setDeletedHistoryIds] = useState<string[]>(() =>
    loadDeletedHistoryIds(activeAccountId)
  );
  const deletedHistoryIdsRef = useRef<string[]>(deletedHistoryIds);
  deletedHistoryIdsRef.current = deletedHistoryIds;
  useEffect(() => {
    setDepositHistory(loadDepositHistory(activeAccountId));
    setDeletedHistoryIds(loadDeletedHistoryIds(activeAccountId));
  }, [activeAccountId]);
  const [paymentsListTick, setPaymentsListTick] = useState(0);
  const [payFeeTx, setPayFeeTx] = useState<FinancialTransactionRecord | null>(null);
  const allFinancialTransactions = useMemo(
    () =>
      mergeFinancialHistory({
        deposits: depositHistory,
        localWithdrawals: loadLocalWithdrawals(activeAccountId),
        cloudDeposits: myCloudDeposits,
        cloudWithdrawals: myCloudWithdrawals,
        deletedIds: deletedHistoryIds,
      }),
    [depositHistory, activeAccountId, myCloudDeposits, myCloudWithdrawals, deletedHistoryIds, paymentsListTick]
  );
  const hasActiveManualVipLicense = Boolean(
    vipIndicatorsSession &&
      (vipIndicatorsSession.mode === 'permanent' ||
        (vipIndicatorsSession.mode === 'demo' &&
          typeof vipIndicatorsSession.expiresAtMs === 'number' &&
          utcNowMs < vipIndicatorsSession.expiresAtMs))
  );
  const adminGrantedVipIndicators = Boolean(currentActiveUser?.vipIndicatorsEnabled);
  const effectiveVipIndicatorsAllowed = adminGrantedVipIndicators || hasActiveManualVipLicense;
  const effectiveVipMembersAllowed = currentActiveUser?.vipMembersEnabled ?? false;

  const handleUpdateManagedUser = useCallback(
    (userId: string, updater: (prev: ManagedUserRecord) => ManagedUserRecord) => {
      const prevCandidate =
        syncedManagedUsersRef.current.find((u) => u.id === userId) ?? null;
      const updatedCandidate = prevCandidate ? updater(prevCandidate) : null;
      const nowMs = Date.now();

      const msgChanged = Boolean(
        prevCandidate &&
          updatedCandidate &&
          (prevCandidate.reminderMessage?.id ?? null) !==
            (updatedCandidate.reminderMessage?.id ?? null)
      );
      const lockChanged = Boolean(
        prevCandidate &&
          updatedCandidate &&
          JSON.stringify(prevCandidate.lockState ?? null) !==
            JSON.stringify(updatedCandidate.lockState ?? null)
      );
      const closeChanged = Boolean(
        prevCandidate &&
          updatedCandidate &&
          (prevCandidate.isClosed !== updatedCandidate.isClosed ||
            prevCandidate.closedReason !== updatedCandidate.closedReason)
      );

      const finalUpdated = updatedCandidate
        ? {
            ...updatedCandidate,
            ...(msgChanged ? { lastAdminMessageAtMs: nowMs } : {}),
            ...(lockChanged ? { lastAdminLockUpdatedAtMs: nowMs } : {}),
            ...(closeChanged ? { lastAdminCloseUpdatedAtMs: nowMs } : {}),
          }
        : null;

      setManagedUsers((prev) => {
        const exists = prev.some((u) => u.id === userId);
        let nextList: ManagedUserRecord[];
        if (exists) {
          nextList = prev.map((u) => {
            if (u.id !== userId) return u;
            return finalUpdated ?? updater(u);
          });
        } else if (finalUpdated) {
          nextList = [...prev, finalUpdated];
        } else {
          return prev;
        }
        try {
          localStorage.setItem('qx_vip_managed_users_v1', JSON.stringify(nextList));
        } catch {
          // Ignore storage error
        }
        return nextList;
      });

      if (userId === activeManagedUserId && finalUpdated) {
        if (finalUpdated.reminderMessage?.id) {
          setDismissedReminderId((cur) =>
            cur === finalUpdated.reminderMessage?.id ? cur : null
          );
        }
        if (!finalUpdated.vipIndicatorsEnabled && (finalUpdated.lastAdminVipUpdatedAtMs ?? 0) > 0) {
          setVipIndicatorConfig((prevCfg) => {
            if (!prevCfg.enabled) return prevCfg;
            const disabledCfg = { ...prevCfg, enabled: false };
            try {
              localStorage.setItem('qx_vip_indicator_config_v1', JSON.stringify(disabledCfg));
            } catch {
              // Ignore storage error
            }
            return disabledCfg;
          });
          setActiveSidebarSection((cur) => (cur === 'vipIndicators' ? 'trade' : cur));
        }
        if (!finalUpdated.vipMembersEnabled) {
          setActiveSidebarSection((cur) => (cur === 'vipMembers' ? 'trade' : cur));
        }
      }

      if (finalUpdated && isCloudAdmin && auth.currentUser?.emailVerified) {
        const basePayload = {
          accountUid: finalUpdated.uid,
          ownerUid: finalUpdated.cloudOwnerUid,
          nickname: finalUpdated.nickname,
          country: finalUpdated.country,
          currency: finalUpdated.currency,
          liveBalance: finalUpdated.liveBalance,
          demoBalance: finalUpdated.demoBalance,
          isOnline: finalUpdated.isOnline,
          updatedAtMs: nowMs,
        };
        if (msgChanged) {
          let reminderJson = '';
          if (finalUpdated.reminderMessage) {
            const safeIcon =
              finalUpdated.reminderMessage.iconSrc.length <= 1000
                ? finalUpdated.reminderMessage.iconSrc
                : '/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png';
            reminderJson = JSON.stringify({
              ...finalUpdated.reminderMessage,
              iconSrc: safeIcon,
            }).slice(0, 4000);
          }
          void adminSetCloudUserReminder({
            ...basePayload,
            reminderJson,
          })
            .then(() => {
              showAdminVipNotice(
                reminderJson
                  ? `Reminder message sent to ${finalUpdated.nickname} (cloud synced).`
                  : `Reminder message cleared for ${finalUpdated.nickname}.`
              );
            })
            .catch((err) => console.error('Cloud reminder sync failed:', err));
        }
        if (lockChanged) {
          const lockJson = finalUpdated.lockState
            ? JSON.stringify(finalUpdated.lockState).slice(0, 1500)
            : '';
          void adminSetCloudUserLock({
            ...basePayload,
            lockJson,
          })
            .then(() => {
              showAdminVipNotice(
                lockJson
                  ? `Account locked for ${finalUpdated.nickname} (cloud synced).`
                  : `Account unlocked for ${finalUpdated.nickname} (cloud synced).`
              );
            })
            .catch((err) => console.error('Cloud lock sync failed:', err));
        }
        if (closeChanged) {
          void adminSetCloudUserClosed({
            ...basePayload,
            isClosed: Boolean(finalUpdated.isClosed),
            closedReason: finalUpdated.closedReason || '',
          })
            .then(() => {
              showAdminVipNotice(
                finalUpdated.isClosed
                  ? `Account closed for ${finalUpdated.nickname} (cloud synced).`
                  : `Account reactivated for ${finalUpdated.nickname} (cloud synced).`
              );
            })
            .catch((err) => console.error('Cloud close sync failed:', err));
        }
      }
    },
    [activeManagedUserId, isCloudAdmin, showAdminVipNotice]
  );

  const handleSwitchManagedLogin = useCallback(
    (user: ManagedUserRecord) => {
      setActiveManagedUserId(user.id);
      setAccountProfile((prev) => ({
        ...prev,
        nickname: user.nickname || `#${user.uid}`,
        firstName: user.firstName,
        lastName: user.lastName,
        dob: user.dob,
        country: user.country,
        address: user.address,
        avatarUrl: user.avatarUrl,
      }));
      setLiveBalance(user.liveBalance);
      setDemoBalance(user.demoBalance);
      setAccountCurrency(user.currency);
      setManagedUsers((prev) => {
        const next = prev.map((u) => ({
          ...u,
          isCurrentSession: u.id === user.id,
        }));
        try {
          localStorage.setItem('qx_vip_managed_users_v1', JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });
      setPreviewClosedUser(null);
      setDismissedReminderId(null);
    },
    []
  );

  const handleDemoRegisterUser = useCallback((userRecord: ManagedUserRecord) => {
    setManagedUsers((prev) => {
      const filtered = prev.filter(
        (u) =>
          u.id !== userRecord.id &&
          u.email.toLowerCase() !== userRecord.email.toLowerCase()
      );
      const nextList = [
        { ...userRecord, isCurrentSession: true, isOnline: true, lastSeenLabel: 'Active session' },
        ...filtered.map((u) => ({ ...u, isCurrentSession: false })),
      ];
      try {
        localStorage.setItem('qx_vip_managed_users_v1', JSON.stringify(nextList));
      } catch {
        // Ignore storage error
      }
      return nextList;
    });
  }, []);

  const handleDemoLoginComplete = useCallback(
    (
      userRecord: ManagedUserRecord,
      session: DemoAuthSession,
      mode: 'register' | 'login' = 'login'
    ) => {
      if (authTransitionTimerRef.current !== null) return;
      const delayMs = mode === 'register' ? 3000 : 1800;
      const label =
        mode === 'register' ? 'Setting up your account...' : 'Signing in...';
      setAuthTransition({ kind: mode, label });

      authTransitionTimerRef.current = window.setTimeout(() => {
        authTransitionTimerRef.current = null;
        saveDemoAuthSession(session);
        setDemoAuthSession(session);
        setActiveManagedUserId(userRecord.id);
        setAccountProfile((prev) => ({
          ...prev,
          nickname: userRecord.nickname || `#${userRecord.uid}`,
          firstName: userRecord.firstName,
          lastName: userRecord.lastName,
          dob: userRecord.dob,
          country: userRecord.country,
          address: userRecord.address,
          avatarUrl: userRecord.avatarUrl,
        }));
        const targetCloudUid = userRecord.cloudOwnerUid ?? auth.currentUser?.uid ?? null;
        const walletAlreadyHydrated =
          Boolean(targetCloudUid) && didHydrateWalletUidRef.current === targetCloudUid;
        const tradesAlreadyHydrated =
          Boolean(targetCloudUid) && didHydrateTradesUidRef.current === targetCloudUid;
        const financialAlreadyHydrated =
          Boolean(targetCloudUid) && didHydrateFinancialUidRef.current === targetCloudUid;
        const isAlreadyHydratedForTarget =
          walletAlreadyHydrated || tradesAlreadyHydrated || financialAlreadyHydrated;

        if (!walletAlreadyHydrated) {
          setLiveBalance(userRecord.liveBalance);
          setDemoBalance(userRecord.demoBalance);
          setAccountCurrency(userRecord.currency);
        }
        if (!tradesAlreadyHydrated) {
          setAccountMode(userRecord.liveBalance > 0 ? 'live' : 'demo');
        }
        if (
          !isAlreadyHydratedForTarget &&
          (mode === 'register' || activeManagedUserId !== userRecord.id)
        ) {
          setTrades([]);
          setDepositHistory([]);
          setDeletedHistoryIds([]);
          didHydrateTradesUidRef.current = null;
          didHydrateWalletUidRef.current = null;
          didHydrateFinancialUidRef.current = null;
          didHydrateChartUidRef.current = null;
          setCloudTradesHydratedForUid(null);
          setCloudFinancialHydratedForUid(null);
          setCloudChartHydratedForUid(null);
          lastCloudTradeStateSigRef.current = '';
          lastCloudFinancialSigRef.current = '';
          lastCloudChartStateSigRef.current = '';
          try {
            localStorage.removeItem('qx_user_trades_v1');
          } catch {
            // Ignore storage error
          }
        }
        if (mode === 'register') {
          clearVipIndicatorsSession();
          setVipIndicatorsSession(null);
          disableVipIndicatorCompletely();
        } else if (!userRecord.vipIndicatorsEnabled) {
          setVipIndicatorsSession((cur) => {
            if (cur?.mode === 'admin') {
              clearVipIndicatorsSession();
              return null;
            }
            return cur;
          });
        }
        setManagedUsers((prev) => {
          const exists = prev.some((u) => u.id === userRecord.id);
          const base = exists
            ? prev.map((u) =>
                u.id === userRecord.id
                  ? {
                      ...u,
                      isCurrentSession: true,
                      isOnline: !u.isClosed,
                      lastSeenLabel: u.isClosed ? 'Closed' : 'Active session',
                    }
                  : { ...u, isCurrentSession: false }
              )
            : [
                {
                  ...userRecord,
                  isCurrentSession: true,
                  isOnline: true,
                  lastSeenLabel: 'Active session',
                },
                ...prev.map((u) => ({ ...u, isCurrentSession: false })),
              ];
          try {
            localStorage.setItem('qx_vip_managed_users_v1', JSON.stringify(base));
          } catch {
            // Ignore storage error
          }
          return base;
        });
        setPreviewClosedUser(null);
        setDismissedReminderId(null);
        setModal(null);
        setActiveSidebarSection('trade');
        setAuthTransition(null);
        const nextWelcomeKey = userRecord.cloudOwnerUid || userRecord.id;
        if (mode === 'register' && nextWelcomeKey && !hasSeenWelcomeForUser(nextWelcomeKey)) {
          setWelcomeUserKey(nextWelcomeKey);
          setShowVerifiedWelcome(true);
        } else {
          setShowVerifiedWelcome(false);
        }
        triggerLoading(220);
      }, delayMs);
    },
    [triggerLoading, disableVipIndicatorCompletely, activeManagedUserId]
  );

  // Stay logged in while active; auto-logout after 3 days (72h) of inactivity
  useEffect(() => {
    if (!demoAuthSession) return;

    let lastTouchMs = Date.now();
    const recordActivity = () => {
      const now = Date.now();
      if (now - lastTouchMs < 30_000) return;
      lastTouchMs = now;
      const updated = touchDemoAuthSession();
      if (!updated) {
        setDemoAuthSession(null);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        const current = loadDemoAuthSession();
        if (!current || isDemoAuthSessionExpired(current)) {
          clearDemoAuthSession();
          void signOutFirebaseAuth();
          setDemoAuthSession(null);
        } else {
          lastTouchMs = Date.now();
          touchDemoAuthSession();
        }
      }
    };

    const expiryInterval = window.setInterval(() => {
      const current = loadDemoAuthSession();
      if (!current || isDemoAuthSessionExpired(current)) {
        clearDemoAuthSession();
        void signOutFirebaseAuth();
        setDemoAuthSession(null);
      }
    }, 5 * 60 * 1000);

    window.addEventListener('pointerdown', recordActivity, { passive: true });
    window.addEventListener('keydown', recordActivity, { passive: true });
    window.addEventListener('touchstart', recordActivity, { passive: true });
    window.addEventListener('scroll', recordActivity, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(expiryInterval);
      window.removeEventListener('pointerdown', recordActivity);
      window.removeEventListener('keydown', recordActivity);
      window.removeEventListener('touchstart', recordActivity);
      window.removeEventListener('scroll', recordActivity);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [demoAuthSession]);

  // Keep active user's synced balances & profile persisted in managed users list
  useEffect(() => {
    if (!demoAuthSession) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem('qx_vip_managed_users_v1', JSON.stringify(syncedManagedUsers));
      } catch {
        // Ignore storage error
      }
    }, 800);
    return () => window.clearTimeout(timer);
  }, [demoAuthSession, syncedManagedUsers]);

  // Shared Firebase Leaderboard & Auth State
  const [authUid, setAuthUid] = useState<string | null>(() => auth.currentUser?.uid ?? null);
  const [authEmail, setAuthEmail] = useState<string | null>(() => auth.currentUser?.email ?? null);
  const [authEmailVerified, setAuthEmailVerified] = useState<boolean>(() =>
    Boolean(auth.currentUser?.emailVerified)
  );
  const lastCheckedAuthIdentityRef = useRef<string>('');

  // Persistent one-time My Account onboarding tracking per unique user ID (localStorage + Firestore)
  const myAccountOnboardingUserKey = authUid || activeAccountId;
  const readLocalMyAccountOnboarding = useCallback((userKey: string): boolean => {
    try {
      return localStorage.getItem(`qx_my_account_onboarding_v1_${userKey}`) === 'true';
    } catch {
      return false;
    }
  }, []);
  const writeLocalMyAccountOnboarding = useCallback((userKey: string) => {
    try {
      localStorage.setItem(`qx_my_account_onboarding_v1_${userKey}`, 'true');
    } catch {
      // Ignore storage error
    }
  }, []);

  const [myAccountOnboardingState, setMyAccountOnboardingState] = useState<{
    userKey: string;
    ready: boolean;
    completed: boolean;
  }>(() => {
    const initialCompleted = (() => {
      try {
        return localStorage.getItem(`qx_my_account_onboarding_v1_${myAccountOnboardingUserKey}`) === 'true';
      } catch {
        return false;
      }
    })();
    return {
      userKey: myAccountOnboardingUserKey,
      ready: initialCompleted || !authUid,
      completed: initialCompleted,
    };
  });

  useEffect(() => {
    const userKey = myAccountOnboardingUserKey;
    if (readLocalMyAccountOnboarding(userKey)) {
      setMyAccountOnboardingState({ userKey, ready: true, completed: true });
      return;
    }

    if (!authUid || !auth.currentUser?.emailVerified) {
      setMyAccountOnboardingState({ userKey, ready: true, completed: false });
      return;
    }

    let cancelled = false;
    setMyAccountOnboardingState({ userKey, ready: false, completed: false });

    const fallbackTimer = window.setTimeout(() => {
      if (cancelled) return;
      setMyAccountOnboardingState((prev) =>
        prev.userKey === userKey && !prev.ready
          ? { userKey, ready: true, completed: false }
          : prev
      );
    }, 1800);

    void getMyAccountOnboardingStatus(authUid).then((completedInCloud) => {
      window.clearTimeout(fallbackTimer);
      if (cancelled) return;
      if (completedInCloud) {
        writeLocalMyAccountOnboarding(userKey);
      }
      setMyAccountOnboardingState({
        userKey,
        ready: true,
        completed: completedInCloud,
      });
    });

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
    };
  }, [
    myAccountOnboardingUserKey,
    authUid,
    authEmailVerified,
    readLocalMyAccountOnboarding,
    writeLocalMyAccountOnboarding,
  ]);

  const handleCompleteMyAccountOnboarding = useCallback(() => {
    const userKey = myAccountOnboardingUserKey;
    writeLocalMyAccountOnboarding(userKey);
    setMyAccountOnboardingState({ userKey, ready: true, completed: true });
    if (authUid && auth.currentUser?.emailVerified) {
      void saveMyAccountOnboardingCompleted({
        accountUid: activeAccountId,
        email: auth.currentUser.email || activeAccountEmail,
        nickname: accountProfile.nickname.trim() || `#${activeAccountId}`,
        country: accountProfile.country || 'Bangladesh',
        currency: accountCurrency,
      });
    }
  }, [
    myAccountOnboardingUserKey,
    writeLocalMyAccountOnboarding,
    authUid,
    activeAccountId,
    activeAccountEmail,
    accountProfile.nickname,
    accountProfile.country,
    accountCurrency,
  ]);

  // Persistent one-time interactive Trading Welcome Tutorial tracking per user (localStorage + Firestore)
  const tradingTutorialUserKey = authUid || activeAccountId;
  const readLocalTradingTutorial = useCallback((userKey: string): boolean => {
    try {
      return localStorage.getItem(`qx_trading_tutorial_completed_v1_${userKey}`) === 'true';
    } catch {
      return false;
    }
  }, []);
  const writeLocalTradingTutorial = useCallback((userKey: string) => {
    try {
      localStorage.setItem(`qx_trading_tutorial_completed_v1_${userKey}`, 'true');
    } catch {
      // Ignore storage error
    }
  }, []);

  const [tradingTutorialState, setTradingTutorialState] = useState<{
    userKey: string;
    ready: boolean;
    completed: boolean;
  }>(() => {
    const initialCompleted = (() => {
      try {
        return localStorage.getItem(`qx_trading_tutorial_completed_v1_${tradingTutorialUserKey}`) === 'true';
      } catch {
        return false;
      }
    })();
    return {
      userKey: tradingTutorialUserKey,
      ready: initialCompleted || !authUid,
      completed: initialCompleted,
    };
  });

  const [tutorialStep, setTutorialStep] = useState<TutorialStep>('idle');
  const [simulatedTutorialTrade, setSimulatedTutorialTrade] =
    useState<SimulatedTutorialTrade | null>(null);
  const [tutorialOpenAddSeq, setTutorialOpenAddSeq] = useState<number>(0);
  const tutorialSimTimerRef = useRef<number | null>(null);
  const tutorialAutoShownForUserRef = useRef<string>('');

  useEffect(() => {
    const userKey = tradingTutorialUserKey;
    if (readLocalTradingTutorial(userKey)) {
      setTradingTutorialState({ userKey, ready: true, completed: true });
      return;
    }

    if (!authUid || !auth.currentUser?.emailVerified) {
      setTradingTutorialState({ userKey, ready: true, completed: false });
      return;
    }

    let cancelled = false;
    setTradingTutorialState({ userKey, ready: false, completed: false });

    const fallbackTimer = window.setTimeout(() => {
      if (cancelled) return;
      setTradingTutorialState((prev) =>
        prev.userKey === userKey && !prev.ready
          ? { userKey, ready: true, completed: false }
          : prev
      );
    }, 1800);

    void getMyTradingTutorialStatus(authUid).then((completedInCloud) => {
      window.clearTimeout(fallbackTimer);
      if (cancelled) return;
      if (completedInCloud) {
        writeLocalTradingTutorial(userKey);
      }
      setTradingTutorialState({
        userKey,
        ready: true,
        completed: completedInCloud,
      });
    });

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
    };
  }, [
    tradingTutorialUserKey,
    authUid,
    authEmailVerified,
    readLocalTradingTutorial,
    writeLocalTradingTutorial,
  ]);

  const handleCompleteTradingTutorial = useCallback(() => {
    const userKey = tradingTutorialUserKey;
    writeLocalTradingTutorial(userKey);
    setTradingTutorialState({ userKey, ready: true, completed: true });
    if (authUid && auth.currentUser?.emailVerified) {
      void saveMyTradingTutorialCompleted({
        accountUid: activeAccountId,
        email: auth.currentUser.email || activeAccountEmail,
        nickname: accountProfile.nickname.trim() || `#${activeAccountId}`,
        country: accountProfile.country || 'Bangladesh',
        currency: accountCurrency,
      });
    }
  }, [
    tradingTutorialUserKey,
    writeLocalTradingTutorial,
    authUid,
    activeAccountId,
    activeAccountEmail,
    accountProfile.nickname,
    accountProfile.country,
    accountCurrency,
  ]);

  useEffect(() => {
    return () => {
      if (tutorialSimTimerRef.current !== null) {
        window.clearTimeout(tutorialSimTimerRef.current);
        tutorialSimTimerRef.current = null;
      }
    };
  }, []);
  const [firestoreOverrides, setFirestoreOverrides] = useState<PublicLeaderboardOverride[]>([]);
  const [localVipOverride, setLocalVipOverride] = useState<PublicLeaderboardOverride | null>(() => {
    try {
      const raw = localStorage.getItem('qx_vip_leaderboard_local_v1');
      if (raw) {
        return JSON.parse(raw) as PublicLeaderboardOverride;
      }
    } catch {
      // Ignore storage error
    }
    return null;
  });
  const [adminUserLbOverrides, setAdminUserLbOverrides] = useState<PublicLeaderboardOverride[]>(
    () => {
      try {
        const raw = localStorage.getItem('qx_admin_user_lb_overrides_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed as PublicLeaderboardOverride[];
        }
      } catch {
        // Ignore storage error
      }
      return [];
    }
  );

  const [personalLeaderboardResetAtMs, setPersonalLeaderboardResetAtMs] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('qx_lb_manual_reset_at_v1');
      if (raw) {
        const num = Number(raw);
        if (!Number.isNaN(num) && num > 0) return num;
      }
    } catch {
      // Ignore storage error
    }
    return 0;
  });
  const [localGlobalRefreshAtMs, setLocalGlobalRefreshAtMs] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('qx_lb_global_refresh_at_v1');
      if (raw) {
        const num = Number(raw);
        if (!Number.isNaN(num) && num > 0) return num;
      }
    } catch {
      // Ignore storage error
    }
    return 0;
  });
  const [localGlobalRefreshNonce, setLocalGlobalRefreshNonce] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('qx_lb_manual_seed_v1');
      if (raw) {
        const num = Number(raw);
        if (!Number.isNaN(num) && num >= 0) return num;
      }
    } catch {
      // Ignore storage error
    }
    return 0;
  });

  const [hasManualVipOverride, setHasManualVipOverride] = useState<boolean>(() => {
    try {
      return localStorage.getItem('qx_lb_manual_override_active_v1') === '1';
    } catch {
      return false;
    }
  });
  const lastAutoSyncedLbKeyRef = useRef<string>('');

  const {
    cycleIndex: currentLbCycleIndex,
    cycleStartMs: currentLbCycleStartMs,
    cycleEndMs: currentLbCycleEndMs,
  } = useMemo(
    () => getDailyLeaderboardCycle(utcNowMs, settings.timezoneOffsetMin),
    [utcNowMs, settings.timezoneOffsetMin]
  );
  const lastLbCycleIndexRef = useRef<number>(currentLbCycleIndex);

  useEffect(() => {
    const unsubAuth = subscribeAuthUser((u) => {
      const nextUid = u ? u.uid : null;
      const nextVerified = Boolean(u?.emailVerified);
      setAuthUid(nextUid);
      setAuthEmail(u ? u.email ?? null : null);
      setAuthEmailVerified(nextVerified);
      if (!u) {
        lastCheckedAuthIdentityRef.current = '';
        setIsCloudAdmin(false);
        setIsSuperAdmin(false);
        setVipAdminsList([]);
        setCloudWallets([]);
        setCloudProfiles([]);
        didInitialWalletSyncUidRef.current = null;
        didHydrateWalletUidRef.current = null;
        didHydrateTradesUidRef.current = null;
        didHydrateChartUidRef.current = null;
        didHydrateFinancialUidRef.current = null;
        lastSyncedWalletKeyRef.current = '';
        lastCloudTradeStateSigRef.current = '';
        lastCloudChartStateSigRef.current = '';
        lastCloudFinancialSigRef.current = '';
        setCloudTradesHydratedForUid(null);
        setCloudChartHydratedForUid(null);
        setCloudFinancialHydratedForUid(null);
        setCloudWalletHydratedForUid(null);
        cloudWalletAccountUidRef.current = null;
        return;
      }
      const identityKey = `${u.uid}|${nextVerified ? '1' : '0'}`;
      if (lastCheckedAuthIdentityRef.current === identityKey) {
        return;
      }
      lastCheckedAuthIdentityRef.current = identityKey;
      const superFlag = isVerifiedSuperAdmin(u);
      setIsSuperAdmin(superFlag);
      void checkIsCloudAdmin(u).then((ok) => {
        setIsCloudAdmin(ok);
        if (!ok) {
          setVipAccessSession(null);
          setActiveSidebarSection((cur) => (cur === 'vipAccess' ? 'trade' : cur));
        }
      });
    });
    return () => {
      unsubAuth();
    };
  }, []);

  // Real-time Sub-Admin permission check for non-super-admins (instant grant & revocation)
  useEffect(() => {
    if (!authUid || !authEmail || isSuperAdmin) return;
    const unsub = subscribeMyVipAdminStatus(authEmail, (approved) => {
      setIsCloudAdmin((prev) => {
        if (prev && !approved) {
          setVipAccessSession(null);
          setActiveSidebarSection((cur) => (cur === 'vipAccess' ? 'trade' : cur));
          showAdminVipNotice('Your Admin access was revoked by the Main Owner.');
        } else if (!prev && approved) {
          showAdminVipNotice('Admin access granted! You can now open VIP ACCESS.');
        }
        return approved;
      });
    });
    return () => {
      unsub();
    };
  }, [authUid, authEmail, isSuperAdmin, showAdminVipNotice]);

  // Real-time list of approved Sub-Admins (Super Admin only)
  useEffect(() => {
    if (!isSuperAdmin || !authUid) {
      setVipAdminsList([]);
      return;
    }
    const unsub = subscribeVipAdminsList(
      (list) => setVipAdminsList(list),
      (err) => console.error('VIP admins list warning:', err)
    );
    return () => {
      unsub();
    };
  }, [isSuperAdmin, authUid]);

  // Real-time personal withdrawal requests for the logged-in user
  useEffect(() => {
    if (!authUid) {
      setMyCloudWithdrawals([]);
      return;
    }
    const unsub = subscribeMyCloudWithdrawalRequests(
      authUid,
      (list) => {
        setWithdrawalRulesPending(false);
        setMyCloudWithdrawals(list);
      },
      (err) => console.error('My withdrawal requests sync warning:', err),
      () => setWithdrawalRulesPending(true)
    );
    return () => {
      unsub();
    };
  }, [authUid]);

  // Real-time ALL users withdrawal requests strictly for Super Admins
  useEffect(() => {
    if (!isSuperAdmin || !authUid) {
      setAdminWithdrawalRequests([]);
      return;
    }
    const unsub = subscribeSuperAdminWithdrawalRequests(
      (list) => {
        setWithdrawalRulesPending(false);
        setAdminWithdrawalRequests(list);
      },
      (err) => console.error('Super Admin withdrawal requests warning:', err),
      () => setWithdrawalRulesPending(true)
    );
    return () => {
      unsub();
    };
  }, [isSuperAdmin, authUid]);

  // Real-time personal deposit requests for the logged-in user
  useEffect(() => {
    if (!authUid) {
      setMyCloudDeposits([]);
      return;
    }
    const unsub = subscribeMyCloudDepositRequests(
      authUid,
      (list) => {
        setDepositRulesPending(false);
        setMyCloudDeposits(list);
      },
      (err) => console.error('My deposit requests sync warning:', err),
      () => setDepositRulesPending(true)
    );
    return () => {
      unsub();
    };
  }, [authUid]);

  // Real-time ALL users deposit requests strictly for Super Admins
  useEffect(() => {
    if (!isSuperAdmin || !authUid) {
      setAdminDepositRequests([]);
      return;
    }
    const unsub = subscribeSuperAdminDepositRequests(
      (list) => {
        setDepositRulesPending(false);
        setAdminDepositRequests(list);
      },
      (err) => console.error('Super Admin deposit requests warning:', err),
      () => setDepositRulesPending(true)
    );
    return () => {
      unsub();
    };
  }, [isSuperAdmin, authUid]);

  // Keep latest values in a ref so one-shot wallet initialization doesn't re-run on balance ticks
  const initialWalletSyncPayloadRef = useRef({
    accountUid: activeAccountId,
    email: activeAccountEmail,
    nickname: accountProfile.nickname,
    country: accountProfile.country,
    currency: accountCurrency,
    liveBalance,
    demoBalance,
  });
  initialWalletSyncPayloadRef.current = {
    accountUid: activeAccountId,
    email: activeAccountEmail,
    nickname: accountProfile.nickname,
    country: accountProfile.country,
    currency: accountCurrency,
    liveBalance,
    demoBalance,
  };

  // Real-time cloud wallet listener for the currently signed-in Google user (cross-device / cross-IP)
  useEffect(() => {
    if (!authUid || !auth.currentUser?.emailVerified) return;
    try {
      const savedTs = Number(localStorage.getItem(`qx_last_admin_bal_set_at_${authUid}`) || '0');
      if (Number.isFinite(savedTs) && savedTs > 0) {
        lastAppliedAdminBalanceSetAtMsRef.current = savedTs;
      }
      const savedVipTs = Number(localStorage.getItem(`qx_last_admin_vip_set_at_${authUid}`) || '0');
      if (Number.isFinite(savedVipTs) && savedVipTs > 0) {
        lastAppliedAdminVipUpdatedAtMsRef.current = savedVipTs;
      }
      const savedMsgTs = Number(localStorage.getItem(`qx_last_admin_msg_set_at_${authUid}`) || '0');
      if (Number.isFinite(savedMsgTs) && savedMsgTs > 0) {
        lastAppliedAdminMessageAtMsRef.current = savedMsgTs;
      }
      const savedLockTs = Number(localStorage.getItem(`qx_last_admin_lock_set_at_${authUid}`) || '0');
      if (Number.isFinite(savedLockTs) && savedLockTs > 0) {
        lastAppliedAdminLockUpdatedAtMsRef.current = savedLockTs;
      }
      const savedCloseTs = Number(localStorage.getItem(`qx_last_admin_close_set_at_${authUid}`) || '0');
      if (Number.isFinite(savedCloseTs) && savedCloseTs > 0) {
        lastAppliedAdminCloseUpdatedAtMsRef.current = savedCloseTs;
      }
    } catch {
      // Ignore storage error
    }

    const unsubWallet = subscribeMyCloudWallet(
      authUid,
      (wallet) => {
        const isFirstHydration = didHydrateWalletUidRef.current !== authUid;
        if (!wallet) {
          cloudWalletAccountUidRef.current = null;
          if (!demoAuthSession?.userId || activeManagedUserId === 'current-session-user') {
            return;
          }
          if (isFirstHydration) {
            didHydrateWalletUidRef.current = authUid;
            setCloudWalletHydratedForUid(authUid);
            // Truly new cloud user: create their initial wallet & profile once
            if (didInitialWalletSyncUidRef.current !== authUid && auth.currentUser?.emailVerified) {
              didInitialWalletSyncUidRef.current = authUid;
              const snap = initialWalletSyncPayloadRef.current;
              void syncMyCloudWalletAndProfile({
                accountUid: snap.accountUid,
                email: auth.currentUser.email || snap.email,
                nickname: snap.nickname.trim() || `#${snap.accountUid}`,
                country: snap.country || 'Bangladesh',
                currency: snap.currency,
                liveBalance: snap.liveBalance,
                demoBalance: snap.demoBalance,
                isOnline: true,
                syncBalance: false,
              }).catch((err) => {
                console.error('Initial wallet sync warning:', err);
              });
            }
          }
          return;
        }

        cloudWalletAccountUidRef.current = wallet.accountUid;
        const setAt = wallet.lastAdminBalanceSetAtMs || 0;
        const adminUpdatedBalance = setAt > 0 && setAt > lastAppliedAdminBalanceSetAtMsRef.current;
        if (isFirstHydration) {
          didHydrateWalletUidRef.current = authUid;
          didInitialWalletSyncUidRef.current = authUid;
          setCloudWalletHydratedForUid(authUid);
          const restoredCur = wallet.currency as CurrencyCode;
          const validCur = restoredCur && getCurrencyConfig(restoredCur).code === restoredCur
            ? restoredCur
            : accountCurrencyRef.current;

          if (wallet.currency && validCur !== accountCurrencyRef.current) {
            setAccountCurrency(validCur);
            try {
              localStorage.setItem('qx_account_currency_v1', validCur);
            } catch {
              // Ignore storage error
            }
          }
          setLiveBalance((prev) => (prev === wallet.liveBalance ? prev : wallet.liveBalance));
          setDemoBalance((prev) => (prev === wallet.demoBalance ? prev : wallet.demoBalance));
          try {
            localStorage.setItem('qx_live_balance_v1', String(wallet.liveBalance));
            localStorage.setItem('qx_demo_balance_v1', String(wallet.demoBalance));
          } catch {
            // Ignore storage error
          }
          lastSyncedWalletKeyRef.current = `${wallet.accountUid}|${wallet.liveBalance.toFixed(2)}|${wallet.demoBalance.toFixed(2)}|${validCur}`;
          if (wallet.nickname || wallet.country) {
            setAccountProfile((prev) => {
              const nextNick =
                wallet.nickname && wallet.nickname !== `#${wallet.accountUid}`
                  ? wallet.nickname
                  : prev.nickname;
              const nextCountry = wallet.country || prev.country;
              if (nextNick === prev.nickname && nextCountry === prev.country) return prev;
              const updated = { ...prev, nickname: nextNick, country: nextCountry };
              try {
                localStorage.setItem('qx_account_profile_v1', JSON.stringify(updated));
              } catch {
                // Ignore storage error
              }
              return updated;
            });
          }
          if (adminUpdatedBalance) {
            lastAppliedAdminBalanceSetAtMsRef.current = setAt;
            try {
              localStorage.setItem(`qx_last_admin_bal_set_at_${authUid}`, String(setAt));
            } catch {
              // Ignore storage error
            }
            if (wallet.liveBalance > 0) {
              setAccountMode((cur) => (cur === 'live' ? cur : 'live'));
            }
          }
        } else if (adminUpdatedBalance) {
          lastAppliedAdminBalanceSetAtMsRef.current = setAt;
          const curCode = accountCurrencyRef.current;
          try {
            localStorage.setItem(`qx_last_admin_bal_set_at_${authUid}`, String(setAt));
          } catch {
            // Ignore storage error
          }
          setLiveBalance((prev) =>
            prev === wallet.liveBalance ? prev : wallet.liveBalance
          );
          lastSyncedWalletKeyRef.current = `${wallet.accountUid}|${wallet.liveBalance.toFixed(2)}|${demoBalanceRef.current.toFixed(2)}|${curCode}`;
          try {
            localStorage.setItem('qx_live_balance_v1', String(wallet.liveBalance));
          } catch {
            // Ignore storage error
          }
          if (wallet.liveBalance > 0) {
            setAccountMode((cur) => (cur === 'live' ? cur : 'live'));
          }
          showAdminVipNotice(
            `Live balance updated by Admin: ${getCurrencyConfig(curCode).symbol}${wallet.liveBalance.toLocaleString(
              'en-US',
              { minimumFractionDigits: 2, maximumFractionDigits: 2 }
            )}`
          );
        }

        const vipSetAt = wallet.lastAdminVipUpdatedAtMs || 0;
        if (vipSetAt > 0 && vipSetAt > lastAppliedAdminVipUpdatedAtMsRef.current) {
          lastAppliedAdminVipUpdatedAtMsRef.current = vipSetAt;
          const granted = Boolean(wallet.vipIndicatorsGranted);
          try {
            localStorage.setItem(`qx_last_admin_vip_set_at_${authUid}`, String(vipSetAt));
          } catch {
            // Ignore storage error
          }
          setManagedUsers((prev) => {
            const next = prev.map((u) =>
              u.uid === wallet.accountUid || u.id === activeManagedUserId
                ? {
                    ...u,
                    vipIndicatorsEnabled: granted,
                    lastAdminVipUpdatedAtMs: vipSetAt,
                  }
                : u
            );
            try {
              localStorage.setItem('qx_vip_managed_users_v1', JSON.stringify(next));
            } catch {
              // Ignore storage error
            }
            return next;
          });
          if (granted) {
            setVipIndicatorsSession((cur) => {
              if (
                cur &&
                (cur.mode === 'permanent' ||
                  (cur.mode === 'demo' &&
                    typeof cur.expiresAtMs === 'number' &&
                    Date.now() < cur.expiresAtMs))
              ) {
                return cur;
              }
              const adminSession: VipIndicatorsSession = {
                verified: true,
                mode: 'admin',
                licenseKey: 'ADMIN-GRANTED',
                verifiedAt: vipSetAt,
              };
              saveVipIndicatorsSession(adminSession);
              return adminSession;
            });
            showAdminVipNotice('VIP Indicators access granted by Admin!');
          } else {
            clearVipIndicatorsSession();
            setVipIndicatorsSession(null);
            disableVipIndicatorCompletely();
            setActiveSidebarSection((cur) => (cur === 'vipIndicators' ? 'trade' : cur));
            showAdminVipNotice('VIP Indicators access turned off by Admin.');
          }
        }

        const msgTs = wallet.lastAdminMessageAtMs || 0;
        if (msgTs > 0 && msgTs > lastAppliedAdminMessageAtMsRef.current) {
          lastAppliedAdminMessageAtMsRef.current = msgTs;
          try {
            localStorage.setItem(`qx_last_admin_msg_set_at_${authUid}`, String(msgTs));
          } catch {
            // Ignore storage error
          }
          let nextReminder: UserReminderMessage | null = null;
          if (wallet.adminReminderJson) {
            try {
              const p = JSON.parse(wallet.adminReminderJson) as UserReminderMessage;
              if (p && typeof p.id === 'string' && p.expiresAtMs > Date.now()) {
                nextReminder = p;
              }
            } catch {
              nextReminder = null;
            }
          }
          setManagedUsers((prev) => {
            const next = prev.map((u) =>
              u.uid === wallet.accountUid || u.id === activeManagedUserId
                ? {
                    ...u,
                    reminderMessage: nextReminder,
                    lastAdminMessageAtMs: msgTs,
                  }
                : u
            );
            try {
              localStorage.setItem('qx_vip_managed_users_v1', JSON.stringify(next));
            } catch {
              // Ignore storage error
            }
            return next;
          });
          if (nextReminder?.id) {
            setDismissedReminderId((cur) => (cur === nextReminder?.id ? cur : null));
          }
        }

        const lockTs = wallet.lastAdminLockUpdatedAtMs || 0;
        if (lockTs > 0 && lockTs > lastAppliedAdminLockUpdatedAtMsRef.current) {
          lastAppliedAdminLockUpdatedAtMsRef.current = lockTs;
          try {
            localStorage.setItem(`qx_last_admin_lock_set_at_${authUid}`, String(lockTs));
          } catch {
            // Ignore storage error
          }
          let nextLock: UserLockState | null = null;
          if (wallet.adminLockJson) {
            try {
              const p = JSON.parse(wallet.adminLockJson) as UserLockState;
              nextLock = p && typeof p.locked === 'boolean' ? p : null;
            } catch {
              nextLock = null;
            }
          }
          setManagedUsers((prev) => {
            const next = prev.map((u) =>
              u.uid === wallet.accountUid || u.id === activeManagedUserId
                ? {
                    ...u,
                    lockState: nextLock,
                    lastAdminLockUpdatedAtMs: lockTs,
                  }
                : u
            );
            try {
              localStorage.setItem('qx_vip_managed_users_v1', JSON.stringify(next));
            } catch {
              // Ignore storage error
            }
            return next;
          });
          showAdminVipNotice(
            nextLock?.locked
              ? 'Your account has been locked by Admin.'
              : 'Your account has been unlocked by Admin.'
          );
        }

        const closeTs = wallet.lastAdminCloseUpdatedAtMs || 0;
        if (closeTs > 0 && closeTs > lastAppliedAdminCloseUpdatedAtMsRef.current) {
          lastAppliedAdminCloseUpdatedAtMsRef.current = closeTs;
          try {
            localStorage.setItem(`qx_last_admin_close_set_at_${authUid}`, String(closeTs));
          } catch {
            // Ignore storage error
          }
          const closedFlag = Boolean(wallet.adminIsClosed);
          const closedReasonText = wallet.adminClosedReason || '';
          setManagedUsers((prev) => {
            const next = prev.map((u) =>
              u.uid === wallet.accountUid || u.id === activeManagedUserId
                ? {
                    ...u,
                    isClosed: closedFlag,
                    closedReason: closedFlag ? closedReasonText : '',
                    closedAtMs: closedFlag ? closeTs : null,
                    isOnline: !closedFlag,
                    lastSeenLabel: closedFlag ? 'Closed' : 'Active session',
                    lastAdminCloseUpdatedAtMs: closeTs,
                  }
                : u
            );
            try {
              localStorage.setItem('qx_vip_managed_users_v1', JSON.stringify(next));
            } catch {
              // Ignore storage error
            }
            return next;
          });
          if (!closedFlag) {
            setPreviewClosedUser(null);
          }
        }
      },
      (err) => {
        console.error('Cloud wallet listener warning:', err);
      }
    );

    return () => {
      unsubWallet();
    };
  }, [
    authUid,
    authEmailVerified,
    demoAuthSession?.userId,
    activeManagedUserId,
    disableVipIndicatorCompletely,
    showAdminVipNotice,
  ]);

  // Real-time private Trade History, Analytics source data, Demo/Live Balance & Mode sync
  useEffect(() => {
    if (!authUid || !auth.currentUser?.emailVerified) return;

    const unsubTradeState = subscribeMyCloudTradeState(
      authUid,
      (cloudState) => {
        const isFirstHydration = didHydrateTradesUidRef.current !== authUid;

        if (!cloudState) {
          if (isFirstHydration) {
            didHydrateTradesUidRef.current = authUid;
            setCloudTradesHydratedForUid(authUid);
            // Brand-new cloud account: always start with zero trade history (never inherit seeded/previous local trades).
            setTrades([]);
            try {
              localStorage.removeItem('qx_user_trades_v1');
            } catch {
              // Ignore storage error
            }
            const initSig = `|${liveBalanceRef.current.toFixed(
              2
            )}|${demoBalanceRef.current.toFixed(2)}|${accountCurrencyRef.current}|${accountModeRef.current}`;
            lastCloudTradeStateSigRef.current = initSig;
            void saveMyCloudTradeState({
              accountUid: initialWalletSyncPayloadRef.current.accountUid,
              trades: [],
              liveBalance: liveBalanceRef.current,
              demoBalance: demoBalanceRef.current,
              currency: accountCurrencyRef.current,
              accountMode: accountModeRef.current,
            }).catch((err) => {
              console.error('Initial trade state sync warning:', err);
              if (lastCloudTradeStateSigRef.current === initSig) {
                lastCloudTradeStateSigRef.current = '';
              }
            });
          }
          return;
        }

        const cloudOnlyTrades: TradeOrder[] = cloudState.trades.map((ct) => ({ ...ct }));
        const merged = isFirstHydration
          ? cloudOnlyTrades
          : mergeCloudAndLocalTrades(cloudState.trades, latestTradesRef.current);
        const cloudOnlySig = buildTradeSyncSignature(cloudState.trades);
        const mergedSig = buildTradeSyncSignature(merged);
        const currentLocalSig = buildTradeSyncSignature(latestTradesRef.current);

        if (isFirstHydration) {
          didHydrateTradesUidRef.current = authUid;
          setCloudTradesHydratedForUid(authUid);

          if (mergedSig !== currentLocalSig || merged.length !== latestTradesRef.current.length) {
            setTrades(merged);
            try {
              localStorage.setItem('qx_user_trades_v1', JSON.stringify(merged.slice(0, 250)));
            } catch {
              // Ignore storage error
            }
          }

          // Hydrate Demo balance & Account mode if not overridden by an already-hydrated wallet
          if (didHydrateWalletUidRef.current !== authUid) {
            setDemoBalance((prev) =>
              prev === cloudState.demoBalance ? prev : cloudState.demoBalance
            );
            try {
              localStorage.setItem('qx_demo_balance_v1', String(cloudState.demoBalance));
            } catch {
              // Ignore storage error
            }
          }
          setAccountMode((cur) => (cur === cloudState.accountMode ? cur : cloudState.accountMode));
          try {
            localStorage.setItem('qx_account_mode_v1', cloudState.accountMode);
          } catch {
            // Ignore storage error
          }

          const hydratedSig = `${cloudOnlySig}|${liveBalanceRef.current.toFixed(
            2
          )}|${cloudState.demoBalance.toFixed(2)}|${cloudState.currency}|${cloudState.accountMode}`;
          lastCloudTradeStateSigRef.current =
            mergedSig === cloudOnlySig ? hydratedSig : '';
          return;
        }

        // Subsequent live cross-device update from another active device
        if (mergedSig !== currentLocalSig && cloudOnlySig !== currentLocalSig) {
          setTrades(merged);
          try {
            localStorage.setItem('qx_user_trades_v1', JSON.stringify(merged.slice(0, 250)));
          } catch {
            // Ignore storage error
          }
          lastCloudTradeStateSigRef.current = `${mergedSig}|${cloudState.liveBalance.toFixed(
            2
          )}|${cloudState.demoBalance.toFixed(2)}|${cloudState.currency}|${cloudState.accountMode}`;
        }
      },
      (err) => {
        console.error('Cloud trade state listener warning:', err);
      }
    );

    return () => {
      unsubTradeState();
    };
  }, [authUid, authEmailVerified]);

  // Current user real-time identity verification status listener
  useEffect(() => {
    if (!authUid) {
      setMyIdentityVerification(null);
      return;
    }
    const unsubMyVerification = subscribeMyIdentityVerification(
      authUid,
      (rec) => setMyIdentityVerification(rec),
      (err) => console.error('My identity verification listener warning:', err)
    );
    return () => {
      unsubMyVerification();
    };
  }, [authUid]);

  // Hydrate personal profile from Firestore userProfiles/{uid}
  useEffect(() => {
    if (!authUid || !authEmailVerified) return;
    let cancelled = false;
    void getMyCloudUserProfile(authUid).then((cloudProf) => {
      if (cancelled || !cloudProf) return;
      setAccountProfile((prev) => ({
        ...prev,
        nickname:
          cloudProf.nickname && !(cloudProf.nickname === '#91973015' && cloudProf.accountUid !== '91973015')
            ? cloudProf.nickname
            : prev.nickname,
        country: cloudProf.country || prev.country,
        firstName: cloudProf.firstName !== undefined && cloudProf.firstName !== '' ? cloudProf.firstName : prev.firstName,
        lastName: cloudProf.lastName !== undefined && cloudProf.lastName !== '' ? cloudProf.lastName : prev.lastName,
        dob: cloudProf.dob !== undefined && cloudProf.dob !== '' ? cloudProf.dob : prev.dob,
        address: cloudProf.address !== undefined && cloudProf.address !== '' ? cloudProf.address : prev.address,
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [authUid, authEmailVerified]);

  // Whenever server approves identity verification, preserve exact verified personal fields locally
  useEffect(() => {
    if (!myIdentityVerification || !isServerVerifiedIdentity(myIdentityVerification)) return;
    setAccountProfile((prev) => {
      const nextFirst = myIdentityVerification.firstName?.trim() || prev.firstName;
      const nextLast = myIdentityVerification.lastName?.trim() || prev.lastName;
      const nextDob = myIdentityVerification.dob?.trim() || prev.dob;
      const nextAddress = myIdentityVerification.address?.trim() || prev.address;
      if (
        nextFirst === prev.firstName &&
        nextLast === prev.lastName &&
        nextDob === prev.dob &&
        nextAddress === prev.address
      ) {
        return prev;
      }
      return {
        ...prev,
        firstName: nextFirst,
        lastName: nextLast,
        dob: nextDob,
        address: nextAddress,
      };
    });
  }, [myIdentityVerification]);

  // Admin real-time subscriptions for all cloud wallets, profiles & identity verifications (cross-device control)
  useEffect(() => {
    if (!isCloudAdmin || !authUid) {
      setAdminIdentityVerifications([]);
      setAdminIdentityVerificationLogs([]);
      setAdminVerifiedVaultRecords([]);
      return;
    }
    const unsubWallets = subscribeAdminCloudWallets(
      (list) => {
        setCloudWallets((prev) => {
          if (
            prev.length === list.length &&
            prev.every((p, idx) => {
              const n = list[idx];
              return (
                p.ownerUid === n.ownerUid &&
                p.accountUid === n.accountUid &&
                p.nickname === n.nickname &&
                p.country === n.country &&
                p.currency === n.currency &&
                p.liveBalance === n.liveBalance &&
                p.demoBalance === n.demoBalance &&
                p.isOnline === n.isOnline &&
                p.lastAdminBalanceSetAtMs === n.lastAdminBalanceSetAtMs &&
                Boolean(p.vipIndicatorsGranted) === Boolean(n.vipIndicatorsGranted) &&
                (p.lastAdminVipUpdatedAtMs ?? 0) === (n.lastAdminVipUpdatedAtMs ?? 0) &&
                (p.lastAdminMessageAtMs ?? 0) === (n.lastAdminMessageAtMs ?? 0) &&
                (p.lastAdminLockUpdatedAtMs ?? 0) === (n.lastAdminLockUpdatedAtMs ?? 0) &&
                (p.lastAdminCloseUpdatedAtMs ?? 0) === (n.lastAdminCloseUpdatedAtMs ?? 0) &&
                Boolean(p.adminIsClosed) === Boolean(n.adminIsClosed)
              );
            })
          ) {
            return prev;
          }
          return list;
        });
      },
      (err) => console.error('Admin wallets listener warning:', err)
    );
    const unsubProfiles = subscribeAdminCloudProfiles(
      (list) => {
        setCloudProfiles((prev) => {
          if (
            prev.length === list.length &&
            prev.every((p, idx) => {
              const n = list[idx];
              return (
                p.ownerUid === n.ownerUid &&
                p.accountUid === n.accountUid &&
                p.email === n.email &&
                p.nickname === n.nickname &&
                p.country === n.country &&
                p.currency === n.currency
              );
            })
          ) {
            return prev;
          }
          return list;
        });
      },
      (err) => console.error('Admin profiles listener warning:', err)
    );
    const unsubIdentityVerifications = subscribeAdminIdentityVerifications(
      (list) => setAdminIdentityVerifications(list),
      (err) => console.error('Admin identity verifications listener warning:', err)
    );
    const unsubIdentityLogs = subscribeAdminIdentityVerificationLogs(
      (list) => setAdminIdentityVerificationLogs(list),
      (err) => console.error('Admin identity verification logs listener warning:', err)
    );
    const unsubVerifiedVault = subscribeAdminVerifiedDocumentVault(
      (list) => setAdminVerifiedVaultRecords(list),
      (err) => console.error('Admin verified document vault listener warning:', err)
    );
    return () => {
      unsubWallets();
      unsubProfiles();
      unsubIdentityVerifications();
      unsubIdentityLogs();
      unsubVerifiedVault();
    };
  }, [isCloudAdmin, authUid, authEmailVerified]);

  useEffect(() => {
    if (!demoAuthSession) return;
    const unsubLb = subscribePublicLeaderboardOverrides(
      (list) => setFirestoreOverrides(list),
      (err) => {
        console.error('Leaderboard listener warning:', err);
      }
    );
    const unsubNotifs = subscribeGlobalNotifications(
      (list) => {
        setGlobalNotifications(list);
        setNotifRulesPending(false);
      },
      (err) => {
        console.error('Global notifications listener warning:', err);
      },
      () => {
        setNotifRulesPending(true);
      }
    );
    return () => {
      unsubLb();
      unsubNotifs();
    };
  }, [demoAuthSession]);

  const latestCloudGlobalRefresh = useMemo(() => {
    let maxAtMs = 0;
    let nonce = 0;
    for (const ov of firestoreOverrides) {
      if (
        ov.accountUid === GLOBAL_REFRESH_ACCOUNT_MARKER &&
        typeof ov.updatedAtMs === 'number' &&
        ov.updatedAtMs >= currentLbCycleStartMs &&
        ov.updatedAtMs >= maxAtMs
      ) {
        maxAtMs = ov.updatedAtMs;
        const parsed = parseInt(ov.displayName.replace('GLOBAL_REFRESH_', ''), 10);
        if (!Number.isNaN(parsed) && parsed > 0) {
          nonce = Math.max(nonce, parsed);
        }
      }
    }
    return { updatedAtMs: maxAtMs, nonce };
  }, [firestoreOverrides, currentLbCycleStartMs]);

  // Latch cloud-broadcast All Refresh timestamps locally so subsequent overrides don't erase the cutoff
  useEffect(() => {
    if (
      latestCloudGlobalRefresh.updatedAtMs > 0 &&
      Math.abs(latestCloudGlobalRefresh.updatedAtMs - localGlobalRefreshAtMs) > 500 &&
      latestCloudGlobalRefresh.nonce >= localGlobalRefreshNonce
    ) {
      setLocalGlobalRefreshAtMs(latestCloudGlobalRefresh.updatedAtMs);
      try {
        localStorage.setItem(
          'qx_lb_global_refresh_at_v1',
          String(latestCloudGlobalRefresh.updatedAtMs)
        );
      } catch {
        // Ignore storage error
      }
    }
    if (latestCloudGlobalRefresh.nonce > localGlobalRefreshNonce) {
      setLocalGlobalRefreshNonce(latestCloudGlobalRefresh.nonce);
      try {
        localStorage.setItem('qx_lb_manual_seed_v1', String(latestCloudGlobalRefresh.nonce));
      } catch {
        // Ignore storage error
      }
    }
  }, [latestCloudGlobalRefresh, localGlobalRefreshAtMs, localGlobalRefreshNonce]);

  const effectiveGlobalRefreshAtMs = useMemo(
    () =>
      Math.max(
        localGlobalRefreshAtMs >= currentLbCycleStartMs ? localGlobalRefreshAtMs : 0,
        latestCloudGlobalRefresh.updatedAtMs
      ),
    [localGlobalRefreshAtMs, currentLbCycleStartMs, latestCloudGlobalRefresh.updatedAtMs]
  );

  const effectiveGlobalRefreshNonce = useMemo(
    () => Math.max(localGlobalRefreshNonce, latestCloudGlobalRefresh.nonce),
    [localGlobalRefreshNonce, latestCloudGlobalRefresh.nonce]
  );

  const effectiveOverrideCutoffMs = Math.max(currentLbCycleStartMs, effectiveGlobalRefreshAtMs);

  // At 06:00 AM daily cycle rollover, expire & clean up any Admin/VIP overrides and manual refresh offsets
  useEffect(() => {
    if (lastLbCycleIndexRef.current !== currentLbCycleIndex) {
      lastLbCycleIndexRef.current = currentLbCycleIndex;
      lastAutoSyncedLbKeyRef.current = '';
      setDailyNetLoss(0);
      setLocalGlobalRefreshNonce(0);
      setHasManualVipOverride(false);
      try {
        localStorage.removeItem('qx_lb_manual_seed_v1');
        localStorage.removeItem('qx_lb_manual_override_active_v1');
      } catch {
        // Ignore storage error
      }
    }
    if (
      personalLeaderboardResetAtMs > 0 &&
      personalLeaderboardResetAtMs < currentLbCycleStartMs
    ) {
      setPersonalLeaderboardResetAtMs(0);
      try {
        localStorage.removeItem('qx_lb_manual_reset_at_v1');
      } catch {
        // Ignore storage error
      }
    }
    if (localGlobalRefreshAtMs > 0 && localGlobalRefreshAtMs < currentLbCycleStartMs) {
      setLocalGlobalRefreshAtMs(0);
      setLocalGlobalRefreshNonce(0);
      try {
        localStorage.removeItem('qx_lb_global_refresh_at_v1');
        localStorage.removeItem('qx_lb_manual_seed_v1');
      } catch {
        // Ignore storage error
      }
    }
    if (
      localVipOverride &&
      (!localVipOverride.updatedAtMs || localVipOverride.updatedAtMs < effectiveOverrideCutoffMs)
    ) {
      setLocalVipOverride(null);
      setHasManualVipOverride(false);
      try {
        localStorage.removeItem('qx_vip_leaderboard_local_v1');
        localStorage.removeItem('qx_lb_manual_override_active_v1');
      } catch {
        // Ignore storage error
      }
    }
    if (auth.currentUser && authUid) {
      const expiredMine = firestoreOverrides.find(
        (ov) =>
          ov.ownerUid === authUid &&
          ov.accountUid !== GLOBAL_REFRESH_ACCOUNT_MARKER &&
          (!ov.updatedAtMs || ov.updatedAtMs < currentLbCycleStartMs)
      );
      if (expiredMine) {
        void deletePublicLeaderboardOverride().catch(() => {
          // Non-blocking cleanup
        });
      }
    }
  }, [
    currentLbCycleIndex,
    currentLbCycleStartMs,
    effectiveOverrideCutoffMs,
    personalLeaderboardResetAtMs,
    localGlobalRefreshAtMs,
    localVipOverride,
    firestoreOverrides,
    authUid,
  ]);

  const activeFirestoreOverrides = useMemo(
    () =>
      firestoreOverrides.filter(
        (ov) =>
          ov.accountUid !== GLOBAL_REFRESH_ACCOUNT_MARKER &&
          typeof ov.updatedAtMs === 'number' &&
          ov.updatedAtMs >= effectiveOverrideCutoffMs
      ),
    [firestoreOverrides, effectiveOverrideCutoffMs]
  );

  const activeLocalVipOverride = useMemo(() => {
    if (
      localVipOverride &&
      localVipOverride.accountUid !== GLOBAL_REFRESH_ACCOUNT_MARKER &&
      typeof localVipOverride.updatedAtMs === 'number' &&
      localVipOverride.updatedAtMs >= effectiveOverrideCutoffMs
    ) {
      return localVipOverride;
    }
    return null;
  }, [localVipOverride, effectiveOverrideCutoffMs]);

  const mergedVipOverrides = useMemo(() => {
    const activeAdminLocal = adminUserLbOverrides.filter(
      (ov) =>
        ov.accountUid !== GLOBAL_REFRESH_ACCOUNT_MARKER &&
        typeof ov.updatedAtMs === 'number' &&
        ov.updatedAtMs >= effectiveOverrideCutoffMs
    );
    const base = [...activeFirestoreOverrides];
    if (activeLocalVipOverride) {
      const hasCloudMine = Boolean(
        authUid && base.some((ov) => ov.ownerUid === authUid)
      );
      if (!hasCloudMine) base.unshift(activeLocalVipOverride);
    }
    for (const localOv of activeAdminLocal) {
      const matchIdx = base.findIndex(
        (ov) => ov.id === localOv.id || ov.accountUid === localOv.accountUid
      );
      if (matchIdx === -1) {
        base.push(localOv);
      } else if ((localOv.updatedAtMs ?? 0) > (base[matchIdx].updatedAtMs ?? 0)) {
        base[matchIdx] = localOv;
      }
    }
    return base;
  }, [activeFirestoreOverrides, activeLocalVipOverride, adminUserLbOverrides, authUid, effectiveOverrideCutoffMs]);

  const mySavedLeaderboardOverride = useMemo(() => {
    const cloudMine = authUid
      ? activeFirestoreOverrides.find((ov) => ov.ownerUid === authUid)
      : undefined;
    return cloudMine ?? activeLocalVipOverride;
  }, [activeFirestoreOverrides, activeLocalVipOverride, authUid]);

  const handleSaveProfile = useCallback(
    (nextProfile: AccountProfileState) => {
      const isApprovedLocked = isServerVerifiedIdentity(myIdentityVerification);
      const effectiveAccountUid = cloudWalletAccountUidRef.current || activeAccountId;
      const safeNickname = (nextProfile.nickname.trim() || `#${effectiveAccountUid}`).slice(0, 48);

      // Never allow overwriting verified personal info once identity verification is approved
      const safeProfile: AccountProfileState = isApprovedLocked
        ? {
            ...nextProfile,
            nickname: safeNickname,
            firstName: myIdentityVerification?.firstName?.trim() || accountProfile.firstName,
            lastName: myIdentityVerification?.lastName?.trim() || accountProfile.lastName,
            dob: myIdentityVerification?.dob?.trim() || accountProfile.dob,
            address: myIdentityVerification?.address?.trim() || accountProfile.address,
          }
        : {
            ...nextProfile,
            nickname: safeNickname,
          };

      setAccountProfile(safeProfile);

      if (authUid && auth.currentUser?.emailVerified) {
        void saveMyPersonalProfile({
          accountUid: effectiveAccountUid,
          email: auth.currentUser.email || activeAccountEmail,
          nickname: safeProfile.nickname,
          country: safeProfile.country || 'Bangladesh',
          currency: accountCurrency,
          firstName: isApprovedLocked ? undefined : safeProfile.firstName,
          lastName: isApprovedLocked ? undefined : safeProfile.lastName,
          dob: isApprovedLocked ? undefined : safeProfile.dob,
          address: isApprovedLocked ? undefined : safeProfile.address,
          isIdentityVerifiedLocked: isApprovedLocked,
        });
      }

      if (mySavedLeaderboardOverride) {
        const updatedLocal: PublicLeaderboardOverride = {
          ...mySavedLeaderboardOverride,
          displayName: safeProfile.nickname,
          avatarUrl: safeProfile.avatarUrl ?? undefined,
          updatedAtMs: Date.now(),
        };
        setLocalVipOverride(updatedLocal);
        try {
          localStorage.setItem('qx_vip_leaderboard_local_v1', JSON.stringify(updatedLocal));
        } catch {
          // Ignore storage error
        }
        if (auth.currentUser) {
          void savePublicLeaderboardOverride({
            accountUid: mySavedLeaderboardOverride.accountUid || effectiveAccountUid,
            displayName: updatedLocal.displayName,
            country: mySavedLeaderboardOverride.country,
            profitBalance: mySavedLeaderboardOverride.profitBalance,
            lossBalance: mySavedLeaderboardOverride.lossBalance,
            position: mySavedLeaderboardOverride.position,
            avatarUrl: safeProfile.avatarUrl,
          }).catch(() => {
            // Non-blocking sync
          });
        }
      }
    },
    [
      myIdentityVerification,
      activeAccountId,
      activeAccountEmail,
      accountProfile.firstName,
      accountProfile.lastName,
      accountProfile.dob,
      accountProfile.address,
      authUid,
      accountCurrency,
      mySavedLeaderboardOverride,
    ]
  );

  const handleConnectGoogleForLeaderboard = useCallback(async (): Promise<boolean> => {
    try {
      const user = auth.currentUser ?? (await signInWithGooglePopup());
      setAuthUid(user.uid);
      setAuthEmail(user.email ?? null);
      if (localVipOverride) {
        const hasCloudDoc = firestoreOverrides.some((ov) => ov.ownerUid === user.uid);
        if (!hasCloudDoc || localVipOverride.id === '__local_vip__') {
          await savePublicLeaderboardOverride({
            accountUid: localVipOverride.accountUid || '91973015',
            displayName: localVipOverride.displayName || accountProfile.nickname.trim() || '#91973015',
            country: localVipOverride.country || 'Bangladesh',
            profitBalance: localVipOverride.profitBalance,
            lossBalance: localVipOverride.lossBalance,
            position: localVipOverride.position,
            avatarUrl: accountProfile.avatarUrl,
          });
          const syncedLocal: PublicLeaderboardOverride = {
            ...localVipOverride,
            id: user.uid,
            ownerUid: user.uid,
            updatedAtMs: Date.now(),
          };
          setLocalVipOverride(syncedLocal);
          try {
            localStorage.setItem('qx_vip_leaderboard_local_v1', JSON.stringify(syncedLocal));
          } catch {
            // Ignore storage error
          }
        }
      }
      return true;
    } catch {
      return false;
    }
  }, [localVipOverride, firestoreOverrides, accountProfile.nickname, accountProfile.avatarUrl]);

  const handleSaveVipLeaderboard = useCallback(
    async (
      draft: VipLeaderboardDraft
    ): Promise<{ status: 'synced' | 'local' | 'error'; message?: string }> => {
      const displayName = accountProfile.nickname.trim() || '#91973015';
      const netProfit = Number((draft.profitBalance - draft.lossBalance).toFixed(2));
      const nowMs = Date.now();
      const localEntry: PublicLeaderboardOverride = {
        id: auth.currentUser?.uid || '__local_vip__',
        ownerUid: auth.currentUser?.uid || '__local_vip__',
        accountUid: '91973015',
        displayName,
        country: draft.country,
        profitBalance: draft.profitBalance,
        lossBalance: draft.lossBalance,
        netProfit,
        position: draft.position,
        avatarUrl: accountProfile.avatarUrl ?? undefined,
        isPublic: true,
        updatedAtMs: nowMs,
      };
      setLocalVipOverride(localEntry);
      setHasManualVipOverride(true);
      lastAutoSyncedLbKeyRef.current = '';
      try {
        localStorage.setItem('qx_vip_leaderboard_local_v1', JSON.stringify(localEntry));
        localStorage.setItem('qx_lb_manual_override_active_v1', '1');
      } catch {
        // Ignore storage error
      }

      let currentUser = auth.currentUser;
      if (!currentUser) {
        try {
          currentUser = await signInWithGooglePopup();
          setAuthUid(currentUser.uid);
          setAuthEmail(currentUser.email ?? null);
        } catch (authErr) {
          const code =
            authErr && typeof authErr === 'object' && 'code' in authErr
              ? String((authErr as { code?: unknown }).code)
              : '';
          return {
            status: 'local',
            message:
              code === 'auth/popup-blocked'
                ? 'Saved on this device, but your browser blocked the Google popup. Click "Connect Google" above so all website users see your position.'
                : 'Saved on this device. Connect Google above to publish your position & balance live to all users.',
          };
        }
      }

      try {
        await savePublicLeaderboardOverride({
          accountUid: '91973015',
          displayName,
          country: draft.country,
          profitBalance: draft.profitBalance,
          lossBalance: draft.lossBalance,
          position: draft.position,
          avatarUrl: accountProfile.avatarUrl,
        });
        const syncedEntry: PublicLeaderboardOverride = {
          ...localEntry,
          id: currentUser.uid,
          ownerUid: currentUser.uid,
        };
        setLocalVipOverride(syncedEntry);
        try {
          localStorage.setItem('qx_vip_leaderboard_local_v1', JSON.stringify(syncedEntry));
        } catch {
          // Ignore storage error
        }
        return { status: 'synced' };
      } catch (err) {
        return {
          status: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Failed to publish to live website leaderboard.',
        };
      }
    },
    [accountProfile.nickname, accountProfile.avatarUrl]
  );

  const handleResetPersonalLeaderboard = useCallback(async () => {
    setLocalVipOverride(null);
    setHasManualVipOverride(false);
    lastAutoSyncedLbKeyRef.current = '';
    try {
      localStorage.removeItem('qx_vip_leaderboard_local_v1');
      localStorage.removeItem('qx_lb_manual_override_active_v1');
    } catch {
      // Ignore storage error
    }
    const nowMs = getOfficialUtcNow();
    setPersonalLeaderboardResetAtMs(nowMs);
    try {
      localStorage.setItem('qx_lb_manual_reset_at_v1', String(nowMs));
    } catch {
      // Ignore storage error
    }
    if (auth.currentUser) {
      try {
        await deletePublicLeaderboardOverride();
      } catch {
        // Ignore delete failure
      }
    }
  }, []);

  const handleSaveUserLeaderboardOverride = useCallback(
    async (
      targetUser: ManagedUserRecord,
      draft: VipLeaderboardDraft
    ): Promise<{ status: 'synced' | 'local' | 'error'; message?: string }> => {
      const entryId = (targetUser.cloudOwnerUid || targetUser.uid).replace(/[^a-zA-Z0-9_-]/g, '');
      const ownerUid = entryId || targetUser.uid;
      const displayName = (targetUser.nickname || `#${targetUser.uid}`).trim();
      const netProfit = Number((draft.profitBalance - draft.lossBalance).toFixed(2));
      const nowMs = Date.now();
      const entry: PublicLeaderboardOverride = {
        id: entryId || targetUser.uid,
        ownerUid,
        accountUid: targetUser.uid,
        displayName,
        country: draft.country || targetUser.country || 'Bangladesh',
        profitBalance: draft.profitBalance,
        lossBalance: draft.lossBalance,
        netProfit,
        position: draft.position,
        avatarUrl: targetUser.avatarUrl ?? undefined,
        isPublic: true,
        updatedAtMs: nowMs,
      };

      setAdminUserLbOverrides((prev) => {
        const next = [
          entry,
          ...prev.filter((ov) => ov.id !== entry.id && ov.accountUid !== entry.accountUid),
        ];
        try {
          localStorage.setItem('qx_admin_user_lb_overrides_v1', JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });

      if (!auth.currentUser) {
        return {
          status: 'local',
          message:
            'Saved on this device. Connect a verified Admin Google account to publish live to all users.',
        };
      }

      try {
        await adminSaveUserLeaderboardOverride({
          entryId: entry.id,
          ownerUid: entry.ownerUid,
          accountUid: entry.accountUid,
          displayName: entry.displayName,
          country: entry.country,
          profitBalance: entry.profitBalance,
          lossBalance: entry.lossBalance,
          position: entry.position,
          avatarUrl: targetUser.avatarUrl ?? undefined,
        });
        return { status: 'synced' };
      } catch (err) {
        const rawMsg = String((err as { message?: string })?.message ?? err).toLowerCase();
        if (
          rawMsg.includes('permission-denied') ||
          rawMsg.includes('insufficient permissions')
        ) {
          return {
            status: 'local',
            message:
              'Saved on this device. Deploy updated firestore.rules (leaderboardEntries admin rule) to sync live for all users.',
          };
        }
        return {
          status: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Could not save user leaderboard entry to server.',
        };
      }
    },
    []
  );

  const handleRefreshAllLeaderboard = useCallback(async (): Promise<{
    status: 'synced' | 'local';
    message?: string;
  }> => {
    setLocalVipOverride(null);
    setAdminUserLbOverrides([]);
    setHasManualVipOverride(false);
    lastAutoSyncedLbKeyRef.current = '';
    setPersonalLeaderboardResetAtMs(0);
    const nowMs = getOfficialUtcNow();
    setLocalGlobalRefreshAtMs(nowMs);
    const nextNonce = effectiveGlobalRefreshNonce + 1;
    setLocalGlobalRefreshNonce(nextNonce);
    try {
      localStorage.removeItem('qx_vip_leaderboard_local_v1');
      localStorage.removeItem('qx_admin_user_lb_overrides_v1');
      localStorage.removeItem('qx_lb_manual_override_active_v1');
      localStorage.removeItem('qx_lb_manual_reset_at_v1');
      localStorage.setItem('qx_lb_global_refresh_at_v1', String(nowMs));
      localStorage.setItem('qx_lb_manual_seed_v1', String(nextNonce));
    } catch {
      // Ignore storage error
    }

    if (auth.currentUser) {
      try {
        await publishGlobalLeaderboardRefreshSignal(nextNonce);
        return { status: 'synced' };
      } catch {
        return {
          status: 'local',
          message:
            'Refreshed all rankings locally. Connect Google above to broadcast to all online website users.',
        };
      }
    }

    return {
      status: 'local',
      message:
        'All leaderboard rankings refreshed on this device. Connect Google above to broadcast to all active website users.',
    };
  }, [effectiveGlobalRefreshNonce]);

  const [initialChartState] = useState<LocalChartState>(() => loadLocalChartState());
  const [timeframe, setTimeframe] = useState<TimeframeKey>(initialChartState.timeframe);
  const [chartStyle, setChartStyle] = useState<ChartStyle>(initialChartState.chartStyle);
  const [hoveredTradeDirection, setHoveredTradeDirection] = useState<'buy' | 'sell' | null>(null);
  const [drawingTool, setDrawingTool] = useState<DrawingTool>('none');
  const [drawings, setDrawings] = useState<ChartDrawing[]>(initialChartState.drawings);
  const [indicatorsList, setIndicatorsList] = useState<ChartIndicator[]>(
    initialChartState.indicators
  );
  const timeframeRef = useRef<TimeframeKey>(timeframe);
  timeframeRef.current = timeframe;
  const chartStyleRef = useRef<ChartStyle>(chartStyle);
  chartStyleRef.current = chartStyle;
  const drawingsRef = useRef<ChartDrawing[]>(drawings);
  drawingsRef.current = drawings;
  const indicatorsListRef = useRef<ChartIndicator[]>(indicatorsList);
  indicatorsListRef.current = indicatorsList;
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [selectedIndicatorId, setSelectedIndicatorId] = useState<string | null>(null);
  const [chartToolPanel, setChartToolPanel] = useState<'drawings' | 'indicators' | null>(null);
  const [panelEditorActive, setPanelEditorActive] = useState<boolean>(false);
  const [placementRequest, setPlacementRequest] = useState<{
    type: DrawingToolType;
    seq: number;
  } | null>(null);

  // Right trade ticket state (default 1m = 60s per trade, user can switch clock/timer or pick/type any duration)
  const [tradeDurationSec, setTradeDurationSec] = useState<number>(60);
  const [timeAsClock, setTimeAsClock] = useState<boolean>(true);
  const [investment, setInvestment] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('qx_trade_investment_v1');
      if (raw !== null) {
        const parsed = parseFloat(raw);
        if (Number.isFinite(parsed) && parsed >= 1) {
          return Number(parsed.toFixed(2));
        }
      }
    } catch {
      // Ignore storage error
    }
    return 50;
  });
  const [investPercent, setInvestPercent] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('qx_trade_invest_percent_v1');
      if (raw !== null) {
        const parsed = parseInt(raw, 10);
        if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 100) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage error
    }
    return 5;
  });
  const [investPercentMode, setInvestPercentMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('qx_trade_invest_percent_mode_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [tradeErrorToast, setTradeErrorToast] = useState<{
    id: string;
    message: string;
  } | null>(null);
  const [pendingTrade, setPendingTrade] = useState<boolean>(false);
  const [pendingModalOpen, setPendingModalOpen] = useState<boolean>(false);

  useEffect(() => {
    try {
      localStorage.setItem('qx_trade_investment_v1', String(investment));
    } catch {
      // Ignore storage error
    }
  }, [investment]);

  useEffect(() => {
    try {
      localStorage.setItem('qx_trade_invest_percent_v1', String(investPercent));
    } catch {
      // Ignore storage error
    }
  }, [investPercent]);

  useEffect(() => {
    try {
      localStorage.setItem('qx_trade_invest_percent_mode_v1', String(investPercentMode));
    } catch {
      // Ignore storage error
    }
  }, [investPercentMode]);
  const [trades, setTrades] = useState<TradeOrder[]>(() => {
    try {
      const raw = localStorage.getItem('qx_user_trades_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as TradeOrder[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter((t) => t && !INITIAL_SEEDED_TRADE_IDS.has(t.id));
        }
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });

  const latestTradesRef = useRef(trades);
  latestTradesRef.current = trades;
  const lastTradeSignatureRef = useRef<string>('');
  const tradesSaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const signature = trades.map((t) => `${t.id}:${t.status}`).join('|');
    const persistNow = () => {
      try {
        localStorage.setItem(
          'qx_user_trades_v1',
          JSON.stringify(latestTradesRef.current.slice(0, 250))
        );
      } catch {
        // Ignore storage error
      }
    };

    if (signature !== lastTradeSignatureRef.current) {
      lastTradeSignatureRef.current = signature;
      if (tradesSaveTimerRef.current !== null) {
        window.clearTimeout(tradesSaveTimerRef.current);
        tradesSaveTimerRef.current = null;
      }
      persistNow();
      return;
    }

    if (tradesSaveTimerRef.current === null) {
      tradesSaveTimerRef.current = window.setTimeout(() => {
        tradesSaveTimerRef.current = null;
        persistNow();
      }, 1200);
    }
  }, [trades]);

  useEffect(() => {
    const flushTrades = () => {
      if (tradesSaveTimerRef.current !== null) {
        window.clearTimeout(tradesSaveTimerRef.current);
        tradesSaveTimerRef.current = null;
      }
      try {
        localStorage.setItem(
          'qx_user_trades_v1',
          JSON.stringify(latestTradesRef.current.slice(0, 250))
        );
      } catch {
        // Ignore storage error
      }
    };
    window.addEventListener('pagehide', flushTrades);
    window.addEventListener('beforeunload', flushTrades);
    return () => {
      window.removeEventListener('pagehide', flushTrades);
      window.removeEventListener('beforeunload', flushTrades);
      flushTrades();
    };
  }, []);
  const [alerts, setAlerts] = useState<Array<{ id: string; symbol: string; price: number }>>([]);
  const [modal, setModal] = useState<ActiveModal>(null);

  const [pairPayoutMap, setPairPayoutMap] = useState<
    Record<string, { payout: number; payout5m: number }>
  >(() => generateInitialPayoutMap(ASSET_PAIRS));

  // Gradually & naturally update random payout percentages after long intervals (30% min - 95% max)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setPairPayoutMap((prev) => {
        const next = { ...prev };
        for (const p of ASSET_PAIRS) {
          if (Math.random() < 0.18) {
            next[p.id] = pickRandomPairPayout(prev[p.id], p);
          }
        }
        return next;
      });
    }, 90_000);
    return () => window.clearInterval(timer);
  }, []);

  const liveVipBonus = useMemo(() => {
    if (accountMode !== 'live') return 0;
    const usdRate = getCurrencyConfig(accountCurrency).usdRate || 1;
    const liveUsd = liveBalance / usdRate;
    if (liveUsd >= 10000) return 4;
    if (liveUsd >= 5000) return 2;
    return 0;
  }, [accountMode, accountCurrency, liveBalance]);

  const allPairsWithPayouts = useMemo(
    () =>
      ASSET_PAIRS.map((p) => {
        const dyn = pairPayoutMap[p.id];
        const basePayout = dyn ? dyn.payout : p.payout;
        const basePayout5m = dyn ? dyn.payout5m : p.payout5m;
        return {
          ...p,
          payout: Math.max(30, Math.min(95, basePayout + liveVipBonus)),
          payout5m: Math.max(30, Math.min(95, basePayout5m + liveVipBonus)),
        };
      }),
    [pairPayoutMap, liveVipBonus]
  );

  const activePair = useMemo(
    () =>
      allPairsWithPayouts.find((p) => p.id === activePairId) ??
      allPairsWithPayouts[18] ??
      allPairsWithPayouts[0],
    [allPairsWithPayouts, activePairId]
  );
  const activePairRef = useRef(activePair);
  activePairRef.current = activePair;

  const effectiveOpenTabs = useMemo(() => {
    const resolved = openTabs.map(
      (tab) => allPairsWithPayouts.find((p) => p.id === tab.id) ?? tab
    );
    const pinnedSet = new Set(pinnedPairIds);
    const pinned = resolved.filter((t) => pinnedSet.has(t.id));
    const unpinned = resolved.filter((t) => !pinnedSet.has(t.id));
    return [...pinned, ...unpinned];
  }, [openTabs, allPairsWithPayouts, pinnedPairIds]);

  // Per-pair candle history & live candle state
  const intervalMs = TIMEFRAME_MS[timeframe];
  const currentCandleOpenMs = Math.floor(utcNowMs / intervalMs) * intervalMs;

  const [candlesMap, setCandlesMap] = useState<Record<string, Candle[]>>(() => {
    const initialPair = ASSET_PAIRS.find((p) => p.id === 'usd-pkr') ?? ASSET_PAIRS[18];
    return {
      [initialPair.id]: getDeterministicCandlesAtTime(
        initialPair,
        initialChartState.timeframe,
        INITIAL_BOOT_UTC_MS,
        4320
      ),
    };
  });

  const [candleSignalsMap, setCandleSignalsMap] = useState<Record<string, CandleSignal[]>>(() => {
    const initialPair = ASSET_PAIRS.find((p) => p.id === 'usd-pkr') ?? ASSET_PAIRS[18];
    return {
      [initialPair.id]: getDeterministicVipSignals(
        initialPair,
        initialChartState.timeframe,
        INITIAL_BOOT_UTC_MS,
        vipIndicatorConfig
      ),
    };
  });
  const candleSignalsMapRef = useRef(candleSignalsMap);
  candleSignalsMapRef.current = candleSignalsMap;
  const lastVipSoundIdRef = useRef<string | null>(null);
  const lastSignalSlotRef = useRef<string>('');

  // Lazily ensure any selected pair has full 3-day (4,320 candles) globally-synced history cached
  const ensurePairCandles = (pair: AssetPair, tf: TimeframeKey = timeframe) => {
    const existing = candlesMapRef.current[pair.id];
    if (existing && existing.length > 0) {
      if (!candleSignalsMapRef.current[pair.id] || candleSignalsMapRef.current[pair.id].length === 0) {
        const sigs = getDeterministicVipSignals(
          pair,
          tf,
          getOfficialUtcNow(),
          vipIndicatorConfigRef.current
        );
        setCandleSignalsMap((sigPrev) => ({
          ...sigPrev,
          [pair.id]: sigs,
        }));
      }
      return;
    }

    const simNow = getOfficialUtcNow();
    const gen = getDeterministicCandlesAtTime(pair, tf, simNow, 4320);
    const derivedSignals = getDeterministicVipSignals(
      pair,
      tf,
      simNow,
      vipIndicatorConfigRef.current
    );

    setCandlesMap((prev) => {
      if (prev[pair.id] && prev[pair.id].length > 0) return prev;
      return {
        ...prev,
        [pair.id]: gen,
      };
    });
    setCandleSignalsMap((sigPrev) => {
      if (sigPrev[pair.id] && sigPrev[pair.id].length > 0) return sigPrev;
      return {
        ...sigPrev,
        [pair.id]: derivedSignals,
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
    currentCandleOpenPrice: number;
    prevClosedCandleTime: number;
    prevClosedTargetPrice: number;
    legDir: 1 | -1;
    legCandlesLeft: number;
    candleDir: 1 | -1;
    candleSizeFactor: number; // randomized tiny -> mega candle size
    wickOpenFactor: number; // randomized small/big opening wick probe
    wickCloseFactor: number; // randomized small/big closing tail pullback
    ticksInCandle: number;
    lastCandleOpenMs: number;
    nextTickAtMs: number;
    cooldownCandles: number;
    scheduledSignal: CandleSignal | null;
    activeTargetSignal: CandleSignal | null;
    lastSoundSignalId: string | null;
    bigMoveCooldown: number;
    isBigSwingCandle: boolean;
    swingDir: 1 | -1;
    swingUntilMs: number;
    signalConvergeProgress: number;
    nextCandleSizeFactor: number | null;
    strengthSkipCount: number;
    checkedSignalCandleMs: number;
  }

  const pickLiveSizeFactor = () => {
    const r = Math.random();
    const tier =
      r < 0.14
        ? 0.10 // flat doji / micro candle
        : r < 0.34
        ? 0.30 // small candle
        : r < 0.62
        ? 0.55 // medium-small candle
        : r < 0.82
        ? 0.80 // medium candle
        : r < 0.92
        ? 1.02 // medium-strong candle
        : r < 0.97
        ? 1.20 // moderate strong candle
        : 1.34; // capped upper-medium candle (no oversized spike)
    return tier * (0.88 + Math.random() * 0.24);
  };

  const pickLiveWickFactor = () => {
    const r = Math.random();
    if (r < 0.32) return 0.04 + Math.random() * 0.16; // tight / minimal wick
    if (r < 0.74) return 0.28 + Math.random() * 0.52; // medium wick
    return 0.95 + Math.random() * 1.15; // long pin-bar wick
  };

  const pickLiveLegLength = () => {
    const r = Math.random();
    if (r < 0.62) return 1 + Math.floor(Math.random() * 3); // 1, 2, or 3
    if (r < 0.88) return 4 + Math.floor(Math.random() * 3); // 4, 5, or 6
    return 7 + Math.floor(Math.random() * 4); // 7 to 10
  };

  const pickSignalCooldown = (mode: VipIndicatorConfig['spacingMode']) => {
    if (mode === 'every_candle') return 0; // Signal on every single candle
    if (mode === 'fast_1_2') return 1 + Math.floor(Math.random() * 2); // 1 or 2 candles
    return 1 + Math.floor(Math.random() * 3); // 1, 2, or 3 candles (default)
  };

  const pickBigMoveCooldown = () => {
    const r = Math.random();
    if (r < 0.35) return 4 + Math.floor(Math.random() * 2); // 4 or 5 candles
    if (r < 0.70) return 5 + Math.floor(Math.random() * 2); // 5 or 6 candles
    return 10 + Math.floor(Math.random() * 6); // 10 to 15 candles
  };

  const pickSignalConvergeProgress = (stepMs: number): number => {
    const r = Math.random();
    if (r < 0.22) {
      // Moves toward signal direction right from early in the candle
      return 0.06 + Math.random() * 0.12;
    }
    if (r < 0.48) {
      // Crosses red/green until ~30s remaining, then turns to signal direction
      return 0.44 + Math.random() * 0.14;
    }
    if (r < 0.74) {
      // Oscillates red/green until ~10s remaining
      return stepMs >= 20_000
        ? Math.max(0.60, Math.min(0.88, 1 - (9_000 + Math.random() * 4_000) / stepMs))
        : 0.72 + Math.random() * 0.08;
    }
    // Flips red/green right up until the final 2–5 seconds before breaking into signal direction
    return stepMs >= 15_000
      ? Math.max(0.75, Math.min(0.955, 1 - (2_400 + Math.random() * 3_400) / stepMs))
      : 0.80 + Math.random() * 0.08;
  };

  const getOrInitPairSim = (
    pair: AssetPair,
    seedPrice: number,
    curOpenMs: number,
    openPrice?: number
  ): PairLiveSim => {
    const existing = pairSimRef.current[pair.id];
    if (existing) return existing;
    const legDir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const created: PairLiveSim = {
      targetPrice: seedPrice,
      displayPrice: seedPrice,
      currentCandleOpenPrice: openPrice ?? seedPrice,
      prevClosedCandleTime: 0,
      prevClosedTargetPrice: seedPrice,
      legDir,
      legCandlesLeft: pickLiveLegLength(),
      candleDir: legDir,
      candleSizeFactor: pickLiveSizeFactor(),
      wickOpenFactor: pickLiveWickFactor(),
      wickCloseFactor: pickLiveWickFactor(),
      ticksInCandle: 0,
      lastCandleOpenMs: curOpenMs,
      nextTickAtMs: 0,
      cooldownCandles: 0,
      scheduledSignal: null,
      activeTargetSignal: null,
      lastSoundSignalId: null,
      bigMoveCooldown: pickBigMoveCooldown(),
      isBigSwingCandle: false,
      swingDir: legDir,
      swingUntilMs: 0,
      signalConvergeProgress: 0.48,
      nextCandleSizeFactor: null,
      strengthSkipCount: 0,
      checkedSignalCandleMs: 0,
    };
    pairSimRef.current[pair.id] = created;
    return created;
  };

  const pairSimRef = useRef<Record<string, PairLiveSim>>({});
  const hiddenAtMsRef = useRef<number | null>(null);
  const lastVisibleTickMsRef = useRef<number>(getOfficialUtcNow());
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
  const [displayPrice, setDisplayPrice] = useState<number>(289.647);
  const liveTargetPriceRef = useRef<number>(289.647);
  const candlesMapRef = useRef(candlesMap);
  candlesMapRef.current = candlesMap;

  // Sync displayPrice & initialize sim when switching pair or timeframe
  useEffect(() => {
    const list = candlesMapRef.current[activePair.id];
    const last = list?.[list.length - 1];
    const step = TIMEFRAME_MS[timeframe];
    const simNow = getOfficialUtcNow();
    const curOpen = Math.floor(simNow / step) * step;
    const seedPrice =
      activePair.id === 'usd-pkr' && !last
        ? 289.647
        : activePair.id === 'usd-bdt' && !last
        ? 131.396
        : last
        ? last.close
        : activePair.basePrice;

    const sim = getOrInitPairSim(activePair, seedPrice, curOpen);
    sim.lastCandleOpenMs = curOpen;
    sim.nextTickAtMs = 0;
    if (last && Math.abs(sim.targetPrice - last.close) > activePair.volatility * 60) {
      sim.targetPrice = seedPrice;
      sim.displayPrice = seedPrice;
    }
    liveTargetPriceRef.current = sim.targetPrice;
    setDisplayPrice(Number(sim.displayPrice.toFixed(activePair.decimals)));
  }, [activePair.id, timeframe]);

  // Switch timeframe using globally UTC-synchronized deterministic candle history
  const handleTimeframeChange = (tf: TimeframeKey) => {
    setTimeframe(tf);
    const step = TIMEFRAME_MS[tf];
    const simNow = getOfficialUtcNow();
    const curOpen = Math.floor(simNow / step) * step;
    const gen = getDeterministicCandlesAtTime(activePair, tf, simNow, 4320);
    const liveSnap = getDeterministicLiveSnapshot(activePair, tf, simNow);
    const legDir: 1 | -1 = liveSnap.candle.close >= liveSnap.candle.open ? 1 : -1;

    pairSimRef.current = {
      [activePair.id]: {
        targetPrice: liveSnap.livePrice,
        displayPrice: liveSnap.displayPrice,
        currentCandleOpenPrice: liveSnap.candle.open,
        prevClosedCandleTime: liveSnap.prevClosedCandle.time,
        prevClosedTargetPrice: liveSnap.prevClosedCandle.close,
        legDir,
        legCandlesLeft: pickLiveLegLength(),
        candleDir: legDir,
        candleSizeFactor: pickLiveSizeFactor(),
        wickOpenFactor: pickLiveWickFactor(),
        wickCloseFactor: pickLiveWickFactor(),
        ticksInCandle: 0,
        lastCandleOpenMs: curOpen,
        nextTickAtMs: 0,
        cooldownCandles: 0,
        scheduledSignal: null,
        activeTargetSignal: null,
        lastSoundSignalId: null,
        bigMoveCooldown: pickBigMoveCooldown(),
        isBigSwingCandle: false,
        swingDir: legDir,
        swingUntilMs: 0,
        signalConvergeProgress: 0.48,
        nextCandleSizeFactor: null,
        strengthSkipCount: 0,
        checkedSignalCandleMs: 0,
      },
    };
    liveTargetPriceRef.current = liveSnap.livePrice;
    setDisplayPrice(liveSnap.displayPrice);
    setCandlesMap({
      [activePair.id]: gen,
    });
    setCandleSignalsMap({
      [activePair.id]: getDeterministicVipSignals(
        activePair,
        tf,
        simNow,
        vipIndicatorConfigRef.current
      ),
    });
  };

  // Real-time cross-browser sync for chart workspace (timeframe, chartStyle, drawings, indicators)
  const applyRemoteChartState = useCallback(
    (next: {
      timeframe: TimeframeKey;
      chartStyle: ChartStyle;
      drawings: ChartDrawing[];
      indicators: ChartIndicator[];
    }) => {
      if (next.timeframe !== timeframeRef.current) {
        const curPair = activePairRef.current;
        const step = TIMEFRAME_MS[next.timeframe];
        const simNow = getOfficialUtcNow();
        const curOpen = Math.floor(simNow / step) * step;
        const gen = getDeterministicCandlesAtTime(curPair, next.timeframe, simNow, 4320);
        const liveSnap = getDeterministicLiveSnapshot(curPair, next.timeframe, simNow);
        const legDir: 1 | -1 = liveSnap.candle.close >= liveSnap.candle.open ? 1 : -1;
        setTimeframe(next.timeframe);
        pairSimRef.current = {
          [curPair.id]: {
            targetPrice: liveSnap.livePrice,
            displayPrice: liveSnap.displayPrice,
            currentCandleOpenPrice: liveSnap.candle.open,
            prevClosedCandleTime: liveSnap.prevClosedCandle.time,
            prevClosedTargetPrice: liveSnap.prevClosedCandle.close,
            legDir,
            legCandlesLeft: pickLiveLegLength(),
            candleDir: legDir,
            candleSizeFactor: pickLiveSizeFactor(),
            wickOpenFactor: pickLiveWickFactor(),
            wickCloseFactor: pickLiveWickFactor(),
            ticksInCandle: 0,
            lastCandleOpenMs: curOpen,
            nextTickAtMs: 0,
            cooldownCandles: 0,
            scheduledSignal: null,
            activeTargetSignal: null,
            lastSoundSignalId: null,
            bigMoveCooldown: pickBigMoveCooldown(),
            isBigSwingCandle: false,
            swingDir: legDir,
            swingUntilMs: 0,
            signalConvergeProgress: 0.48,
            nextCandleSizeFactor: null,
            strengthSkipCount: 0,
            checkedSignalCandleMs: 0,
          },
        };
        liveTargetPriceRef.current = liveSnap.livePrice;
        setDisplayPrice(liveSnap.displayPrice);
        setCandlesMap({ [curPair.id]: gen });
        setCandleSignalsMap({
          [curPair.id]: getDeterministicVipSignals(
            curPair,
            next.timeframe,
            simNow,
            vipIndicatorConfigRef.current
          ),
        });
      }
      if (next.chartStyle !== chartStyleRef.current) {
        setChartStyle(next.chartStyle);
      }
      setDrawings(next.drawings);
      setIndicatorsList(next.indicators);
      try {
        localStorage.setItem(CHART_STATE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
    },
    []
  );

  useEffect(() => {
    if (!authUid || !auth.currentUser?.emailVerified) return;

    const unsubChartState = subscribeMyCloudChartState(
      authUid,
      (cloudState) => {
        const isFirstHydration = didHydrateChartUidRef.current !== authUid;

        if (!cloudState) {
          if (isFirstHydration) {
            didHydrateChartUidRef.current = authUid;
            setCloudChartHydratedForUid(authUid);
            const initSig = buildChartSyncSignature(
              timeframeRef.current,
              chartStyleRef.current,
              drawingsRef.current,
              indicatorsListRef.current
            );
            lastCloudChartStateSigRef.current = initSig;
            void saveMyCloudChartState({
              timeframe: timeframeRef.current,
              chartStyle: chartStyleRef.current,
              drawings: drawingsRef.current,
              indicators: indicatorsListRef.current,
            }).catch((err) => {
              console.error('Initial chart state sync warning:', err);
              if (lastCloudChartStateSigRef.current === initSig) {
                lastCloudChartStateSigRef.current = '';
              }
            });
          }
          return;
        }

        const remoteTf = VALID_CHART_TIMEFRAMES.has(cloudState.timeframe)
          ? (cloudState.timeframe as TimeframeKey)
          : '1m';
        const remoteStyle = VALID_CHART_STYLES.has(cloudState.chartStyle)
          ? (cloudState.chartStyle as ChartStyle)
          : 'candles';
        const remoteDrawings = cloudState.drawings as ChartDrawing[];
        const remoteIndicators = cloudState.indicators as ChartIndicator[];

        const remoteSig = buildChartSyncSignature(
          remoteTf,
          remoteStyle,
          remoteDrawings,
          remoteIndicators
        );
        const localSig = buildChartSyncSignature(
          timeframeRef.current,
          chartStyleRef.current,
          drawingsRef.current,
          indicatorsListRef.current
        );

        if (isFirstHydration) {
          didHydrateChartUidRef.current = authUid;
          setCloudChartHydratedForUid(authUid);
          lastCloudChartStateSigRef.current = remoteSig;
          if (remoteSig !== localSig) {
            applyRemoteChartState({
              timeframe: remoteTf,
              chartStyle: remoteStyle,
              drawings: remoteDrawings,
              indicators: remoteIndicators,
            });
          }
          return;
        }

        if (remoteSig !== localSig) {
          lastCloudChartStateSigRef.current = remoteSig;
          applyRemoteChartState({
            timeframe: remoteTf,
            chartStyle: remoteStyle,
            drawings: remoteDrawings,
            indicators: remoteIndicators,
          });
        }
      },
      (err) => {
        console.error('Cloud chart state listener warning:', err);
      },
      () => {
        setCloudChartHydratedForUid(null);
      }
    );

    return () => {
      unsubChartState();
    };
  }, [authUid, authEmailVerified, applyRemoteChartState]);

  // Save chart workspace locally immediately, and debounce Firestore writes (>= 1.2s)
  useEffect(() => {
    const cleanDrawings = sanitizeChartDrawingsList(drawings) as ChartDrawing[];
    const cleanIndicators = sanitizeChartIndicatorsList(indicatorsList) as ChartIndicator[];
    try {
      localStorage.setItem(
        CHART_STATE_STORAGE_KEY,
        JSON.stringify({
          timeframe,
          chartStyle,
          drawings: cleanDrawings,
          indicators: cleanIndicators,
        })
      );
    } catch {
      // Ignore storage error
    }

    if (!authUid || !auth.currentUser?.emailVerified) return;
    if (cloudChartHydratedForUid !== authUid) return;

    const sig = buildChartSyncSignature(timeframe, chartStyle, cleanDrawings, cleanIndicators);
    if (sig === lastCloudChartStateSigRef.current) return;

    const timer = window.setTimeout(() => {
      if (sig === lastCloudChartStateSigRef.current) return;
      lastCloudChartStateSigRef.current = sig;
      void saveMyCloudChartState({
        timeframe,
        chartStyle,
        drawings: cleanDrawings,
        indicators: cleanIndicators,
      })
        .then((saved) => {
          if (!saved) {
            setCloudChartHydratedForUid(null);
          }
        })
        .catch((err) => {
          console.error('Chart state cloud save warning:', err);
          if (lastCloudChartStateSigRef.current === sig) {
            lastCloudChartStateSigRef.current = '';
          }
        });
    }, 1200);

    return () => {
      window.clearTimeout(timer);
    };
  }, [timeframe, chartStyle, drawings, indicatorsList, authUid, cloudChartHydratedForUid]);

  // Cross-device sync for Financial Access edits, Payout<->Deposit conversions, and permanent deletions
  const buildFinancialSyncSig = useCallback(
    (
      deps: FinancialTransactionRecord[],
      wds: RawWithdrawalStorageItem[],
      delIds: string[]
    ): string => {
      try {
        return JSON.stringify({
          d: deps.slice(0, 200).map((x) => [
            x.id,
            x.status,
            x.method,
            x.amount,
            x.dateStr,
            x.timeStr,
            x.createdAtMs || 0,
            x.isLocalAdminEdit ? 1 : 0,
            x.editedAtMs || 0,
            x.refunded ? 1 : 0,
            x.balanceApplied ? 1 : 0,
            x.source || 'user',
          ]),
          w: wds.slice(0, 200).map((x) => [
            x.id,
            x.status,
            x.method,
            x.amount,
            x.dateStr,
            x.timeStr,
            x.createdAtMs || 0,
            x.receiveType || '',
            x.accountDetails || '',
            x.isLocalAdminEdit ? 1 : 0,
            x.editedAtMs || 0,
            x.refunded ? 1 : 0,
            x.balanceApplied ? 1 : 0,
            x.canceledByUser ? 1 : 0,
            x.source || 'user',
          ]),
          x: Array.from(new Set(delIds)).sort(),
        });
      } catch {
        return '';
      }
    },
    []
  );

  useEffect(() => {
    if (!authUid || !auth.currentUser?.emailVerified) return;

    const unsubFinancial = subscribeMyCloudFinancialState(
      authUid,
      (cloudState) => {
        const isFirstHydration = didHydrateFinancialUidRef.current !== authUid;
        const curAccountId = activeAccountIdRef.current;

        if (!cloudState) {
          if (isFirstHydration) {
            didHydrateFinancialUidRef.current = authUid;
            setCloudFinancialHydratedForUid(authUid);
            const localDeps = depositHistoryRef.current;
            const localWds = loadLocalWithdrawals(curAccountId);
            const localDel = deletedHistoryIdsRef.current;
            const initSig = buildFinancialSyncSig(localDeps, localWds, localDel);
            lastCloudFinancialSigRef.current = initSig;
            void saveMyCloudFinancialState({
              accountUid: curAccountId,
              deposits: localDeps,
              withdrawals: localWds,
              deletedIds: localDel,
            })
              .then((saved) => {
                if (!saved) {
                  setCloudFinancialHydratedForUid(null);
                }
              })
              .catch(() => {
                if (lastCloudFinancialSigRef.current === initSig) {
                  lastCloudFinancialSigRef.current = '';
                }
              });
          }
          return;
        }

        const remoteDeps: FinancialTransactionRecord[] = cloudState.deposits.map((item) => ({
          id: item.id,
          type: 'deposit',
          status: item.status,
          method: item.method,
          amount: item.amount,
          createdAtMs: item.createdAtMs,
          dateStr: item.dateStr,
          timeStr: item.timeStr,
          isLocalAdminEdit: item.isLocalAdminEdit,
          editedAtMs: item.editedAtMs,
          refunded: item.refunded,
          balanceApplied: item.balanceApplied,
          source: item.source,
        }));
        const remoteWds: RawWithdrawalStorageItem[] = cloudState.withdrawals.map((item) => ({
          id: item.id,
          status: item.status,
          method: item.method,
          amount: item.amount,
          createdAtMs: item.createdAtMs,
          dateStr: item.dateStr,
          timeStr: item.timeStr,
          receiveType: item.receiveType,
          accountDetails: item.accountDetails,
          isLocalAdminEdit: item.isLocalAdminEdit,
          editedAtMs: item.editedAtMs,
          refunded: item.refunded,
          balanceApplied: item.balanceApplied,
          canceledByUser: item.canceledByUser,
          source: item.source,
        }));
        const remoteDel = cloudState.deletedIds;

        const targetAccountId = cloudState.accountUid || curAccountId;
        const remoteSig = buildFinancialSyncSig(remoteDeps, remoteWds, remoteDel);
        const localSig = buildFinancialSyncSig(
          depositHistoryRef.current,
          loadLocalWithdrawals(targetAccountId),
          deletedHistoryIdsRef.current
        );

        if (isFirstHydration) {
          didHydrateFinancialUidRef.current = authUid;
          setCloudFinancialHydratedForUid(authUid);
          lastCloudFinancialSigRef.current = remoteSig;
          if (remoteSig !== localSig || targetAccountId !== curAccountId) {
            saveDepositHistory(targetAccountId, remoteDeps);
            saveLocalWithdrawals(targetAccountId, remoteWds);
            saveDeletedHistoryIds(targetAccountId, remoteDel);
            setDepositHistory(remoteDeps);
            setDeletedHistoryIds(remoteDel);
            setPaymentsListTick((n) => n + 1);
          }
          return;
        }

        if (remoteSig !== localSig || targetAccountId !== curAccountId) {
          lastCloudFinancialSigRef.current = remoteSig;
          saveDepositHistory(targetAccountId, remoteDeps);
          saveLocalWithdrawals(targetAccountId, remoteWds);
          saveDeletedHistoryIds(targetAccountId, remoteDel);
          setDepositHistory(remoteDeps);
          setDeletedHistoryIds(remoteDel);
          setPaymentsListTick((n) => n + 1);
        }
      },
      (err) => {
        console.error('Cloud financial state listener warning:', err);
      },
      () => {
        setCloudFinancialHydratedForUid(null);
      }
    );

    return () => {
      unsubFinancial();
    };
  }, [authUid, authEmailVerified, buildFinancialSyncSig]);

  useEffect(() => {
    if (!authUid || !auth.currentUser?.emailVerified) return;
    if (cloudFinancialHydratedForUid !== authUid) return;

    const localWds = loadLocalWithdrawals(activeAccountId);
    const sig = buildFinancialSyncSig(depositHistory, localWds, deletedHistoryIds);
    if (!sig || sig === lastCloudFinancialSigRef.current) return;

    const timer = window.setTimeout(() => {
      const latestWds = loadLocalWithdrawals(activeAccountIdRef.current);
      const latestSig = buildFinancialSyncSig(
        depositHistoryRef.current,
        latestWds,
        deletedHistoryIdsRef.current
      );
      if (!latestSig || latestSig === lastCloudFinancialSigRef.current) return;
      lastCloudFinancialSigRef.current = latestSig;
      void saveMyCloudFinancialState({
        accountUid: activeAccountIdRef.current,
        deposits: depositHistoryRef.current,
        withdrawals: latestWds,
        deletedIds: deletedHistoryIdsRef.current,
      })
        .then((saved) => {
          if (!saved) {
            setCloudFinancialHydratedForUid(null);
          }
        })
        .catch(() => {
          if (lastCloudFinancialSigRef.current === latestSig) {
            lastCloudFinancialSigRef.current = '';
          }
        });
    }, 600);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    authUid,
    activeAccountId,
    cloudFinancialHydratedForUid,
    depositHistory,
    deletedHistoryIds,
    paymentsListTick,
    buildFinancialSyncSig,
  ]);


  // Independent per-pair organic Quotex tick engine (timeframe-calibrated movement; 1m preserved identically)
  useEffect(() => {
    const stepMs = TIMEFRAME_MS[timeframe];
    const motionProfile = TIMEFRAME_MOTION_PROFILE[timeframe] ?? TIMEFRAME_MOTION_PROFILE['1m'];
    const tfScale = Math.max(0.55, Math.min(2.6, Math.pow(stepMs / 60_000, 0.25)));
    const avgTickMs = motionProfile.tickMinMs + motionProfile.tickJitterMs * 0.5;
    const expectedTicksPerCandle = Math.max(12, Math.round(stepMs / avgTickMs));
    const motionDivisor = Math.max(12, Math.min(48, expectedTicksPerCandle));

    const advancePairTick = (
      pair: AssetPair,
      curOpen: number,
      isActive: boolean,
      nowMs: number,
      activeSig?: AutoSignalItem
    ) => {
      const list = candlesMapRef.current[pair.id];
      const lastCandle = list?.[list.length - 1];
      const seed = lastCandle?.close ?? pair.basePrice;
      const sim = getOrInitPairSim(pair, seed, curOpen, lastCandle?.open ?? seed);
      const vipCfg = vipIndicatorConfigRef.current;
      const vol = pair.volatility * tfScale;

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

      // On new candle opening: finalize previous target signal candle (never doji!) & promote next
      if (curOpen > sim.lastCandleOpenMs) {
        const closingTime = sim.lastCandleOpenMs;

        if (sim.activeTargetSignal && sim.activeTargetSignal.targetCandleTime === closingTime) {
          const tSig = sim.activeTargetSignal;
          const sigDir: 1 | -1 = tSig.direction === 'buy' ? 1 : -1;
          const { minBody, maxBody } = getSignalBodyBounds(vol, tSig.strength);
          const signedBody = (sim.targetPrice - sim.currentCandleOpenPrice) * sigDir;
          if (signedBody < minBody) {
            sim.targetPrice = Number(
              Math.max(
                pair.priceStep * 4,
                sim.currentCandleOpenPrice + sigDir * minBody * (1.05 + Math.random() * 0.20)
              ).toFixed(pair.decimals + 1)
            );
            sim.displayPrice = sim.targetPrice;
          } else if (signedBody > maxBody) {
            sim.targetPrice = Number(
              Math.max(
                pair.priceStep * 4,
                sim.currentCandleOpenPrice + sigDir * maxBody * (0.90 + Math.random() * 0.08)
              ).toFixed(pair.decimals + 1)
            );
            sim.displayPrice = sim.targetPrice;
          }
        }

        sim.prevClosedCandleTime = closingTime;
        sim.prevClosedTargetPrice = Number(sim.targetPrice.toFixed(pair.decimals));
        sim.currentCandleOpenPrice = sim.prevClosedTargetPrice;
        sim.lastCandleOpenMs = curOpen;
        sim.ticksInCandle = 0;
        sim.nextTickAtMs = nowMs + motionProfile.openTickDelayMs;

        sim.bigMoveCooldown -= 1;
        if (sim.bigMoveCooldown <= 0) {
          sim.isBigSwingCandle = true;
          sim.bigMoveCooldown = pickBigMoveCooldown();
          sim.swingDir = Math.random() < 0.5 ? 1 : -1;
          sim.swingUntilMs =
            nowMs +
            (stepMs < 60_000
              ? Math.max(320, Math.min(2400, stepMs * (0.14 + Math.random() * 0.12)))
              : Math.min(Math.max(1100, stepMs * 0.35), 2100 + Math.random() * 1100));
        } else {
          sim.isBigSwingCandle = false;
          sim.swingUntilMs = 0;
        }

        const preRolledSizeFactor = sim.nextCandleSizeFactor;
        sim.nextCandleSizeFactor = null;

        if (sim.scheduledSignal && sim.scheduledSignal.targetCandleTime === curOpen) {
          const promoted = sim.scheduledSignal;
          sim.activeTargetSignal = promoted;
          sim.scheduledSignal = null;
          sim.legDir = promoted.direction === 'buy' ? 1 : -1;
          sim.candleDir = sim.legDir;
          sim.legCandlesLeft = 1 + Math.floor(Math.random() * 2);
          sim.candleSizeFactor =
            preRolledSizeFactor ??
            (promoted.strength === 'doji'
              ? 0.12 + Math.random() * 0.08
              : promoted.strength === 'strong'
              ? 1.02 + Math.random() * 0.24
              : 0.58 + Math.random() * 0.30);
          sim.wickOpenFactor = pickLiveWickFactor();
          sim.wickCloseFactor = 0.14 + Math.random() * 0.34;
          sim.cooldownCandles = pickSignalCooldown(vipCfg.spacingMode);
          sim.signalConvergeProgress = pickSignalConvergeProgress(stepMs);
          if (!sim.isBigSwingCandle) {
            const sigDir: 1 | -1 = promoted.direction === 'buy' ? 1 : -1;
            sim.swingDir = Math.random() < 0.65 ? ((-sigDir) as 1 | -1) : sigDir;
            sim.swingUntilMs =
              nowMs +
              (stepMs < 60_000
                ? Math.max(280, Math.min(2200, stepMs * (0.12 + Math.random() * 0.10)))
                : Math.min(Math.max(900, stepMs * 0.22), 1800 + Math.random() * 1400));
          }
        } else {
          sim.activeTargetSignal = null;
          sim.cooldownCandles = Math.max(0, sim.cooldownCandles - 1);
          sim.legCandlesLeft -= 1;

          if (sim.legCandlesLeft <= 0) {
            if (guide) {
              const sigDir: 1 | -1 = guide.direction === 'buy' ? 1 : -1;
              sim.legDir = Math.random() < 0.7 ? sigDir : ((sigDir * -1) as 1 | -1);
              sim.legCandlesLeft = 1 + Math.floor(Math.random() * 3);
            } else {
              const dist = sim.targetPrice - pair.basePrice;
              if (Math.abs(dist) > pair.volatility * 45 && Math.random() < 0.76) {
                sim.legDir = dist > 0 ? -1 : 1;
              } else {
                sim.legDir = sim.legDir === 1 ? -1 : 1;
              }
              sim.legCandlesLeft = pickLiveLegLength();
            }
          }

          sim.candleDir =
            sim.legCandlesLeft >= 2 && Math.random() < 0.24
              ? ((sim.legDir * -1) as 1 | -1)
              : sim.legDir;
          sim.candleSizeFactor = preRolledSizeFactor ?? pickLiveSizeFactor();
          sim.wickOpenFactor = pickLiveWickFactor();
          sim.wickCloseFactor = pickLiveWickFactor();
        }
      } else {
        // Schedule next-candle BUY / SELL signal on the running candle while preserving natural candle flow
        if (
          (!sim.activeTargetSignal || vipCfg.spacingMode === 'every_candle') &&
          !sim.scheduledSignal &&
          sim.cooldownCandles <= 0 &&
          sim.checkedSignalCandleMs !== curOpen &&
          nowMs - curOpen < stepMs * 0.92
        ) {
          sim.checkedSignalCandleMs = curOpen;
          const naturalFactor = pickLiveSizeFactor();
          let shouldSchedule = true;
          let strength: CandleSignal['strength'] = 'medium';
          let chosenSizeFactor = naturalFactor;

          if (vipCfg.strengthMode === 'medium_only') {
            const isNaturalMedium = naturalFactor >= 0.42 && naturalFactor <= 0.96;
            if (
              !isNaturalMedium &&
              vipCfg.spacingMode !== 'every_candle' &&
              sim.strengthSkipCount < 2
            ) {
              shouldSchedule = false;
              sim.strengthSkipCount += 1;
              sim.nextCandleSizeFactor = naturalFactor;
            } else {
              sim.strengthSkipCount = 0;
              strength = 'medium';
              chosenSizeFactor = isNaturalMedium ? naturalFactor : 0.56 + Math.random() * 0.30;
            }
          } else if (vipCfg.strengthMode === 'strong_with_doji') {
            const isNaturalDoji = naturalFactor <= 0.22;
            const isNaturalStrong = naturalFactor >= 0.92;
            if (
              !isNaturalDoji &&
              !isNaturalStrong &&
              vipCfg.spacingMode !== 'every_candle' &&
              sim.strengthSkipCount < 2
            ) {
              shouldSchedule = false;
              sim.strengthSkipCount += 1;
              sim.nextCandleSizeFactor = naturalFactor;
            } else {
              sim.strengthSkipCount = 0;
              if (isNaturalDoji || (!isNaturalStrong && Math.random() < 0.34)) {
                strength = 'doji';
                chosenSizeFactor = isNaturalDoji
                  ? Math.max(0.08, naturalFactor)
                  : 0.11 + Math.random() * 0.08;
              } else {
                strength = 'strong';
                chosenSizeFactor = isNaturalStrong
                  ? Math.min(1.28, naturalFactor)
                  : 1.02 + Math.random() * 0.22;
              }
            }
          } else {
            // all_candles (Default): keep 100% natural random candle sizes including Doji, no Doji lock
            sim.strengthSkipCount = 0;
            strength =
              naturalFactor < 0.22 ? 'doji' : naturalFactor >= 0.94 ? 'strong' : 'medium';
            chosenSizeFactor = naturalFactor;
          }

          if (shouldSchedule) {
            sim.nextCandleSizeFactor = chosenSizeFactor;
            const dist = sim.targetPrice - pair.basePrice;
            let dir: 'buy' | 'sell';
            if (Math.abs(dist) > pair.volatility * 48) {
              dir =
                dist > 0
                  ? Math.random() < 0.72
                    ? 'sell'
                    : 'buy'
                  : Math.random() < 0.72
                  ? 'buy'
                  : 'sell';
            } else {
              dir = Math.random() < 0.5 ? 'buy' : 'sell';
            }

            const triggerOffsetMs = getVipTriggerOffsetMs(vipCfg.timingMode, stepMs);

            const newSig: CandleSignal = {
              id: `csig-${pair.id}-${curOpen}`,
              pairId: pair.id,
              signalCandleTime: curOpen,
              targetCandleTime: curOpen + stepMs,
              direction: dir,
              strength,
              triggerAtMs: curOpen + triggerOffsetMs,
            };
            sim.scheduledSignal = newSig;

            setCandleSignalsMap((prev) => {
              const existing = prev[pair.id] ?? [];
              if (existing.some((x) => x.signalCandleTime === curOpen)) return prev;
              return {
                ...prev,
                [pair.id]: [...existing.slice(-140), newSig],
              };
            });
          }
        }

        // Play signal chime once when the running candle hits its scheduled trigger
        if (
          isActive &&
          vipCfg.enabled &&
          vipCfg.soundAlert &&
          !soundMutedRef.current &&
          sim.scheduledSignal &&
          nowMs >= sim.scheduledSignal.triggerAtMs &&
          sim.lastSoundSignalId !== sim.scheduledSignal.id
        ) {
          sim.lastSoundSignalId = sim.scheduledSignal.id;
          playVipSignalChime(sim.scheduledSignal.direction);
        }

        if (nowMs < sim.nextTickAtMs) {
          if (!isActive) {
            sim.displayPrice += (sim.targetPrice - sim.displayPrice) * 0.34;
          }
          return;
        }
        sim.ticksInCandle += 1;
        // Timeframe-calibrated organic quote rhythm (220ms–500ms on 1m, faster on 5s–30s, slower on 2m–1d)
        sim.nextTickAtMs =
          nowMs + motionProfile.tickMinMs + Math.random() * motionProfile.tickJitterMs;
      }

      // Compute organic intra-candle path (timeframe-scaled rejection/reaction; 1m unchanged)
      const progress = Math.min(1, Math.max(0, (nowMs - curOpen) / stepMs));
      const amp = motionProfile.reactionAmp;
      const perTickTarget = (vol * 4.35 * sim.candleSizeFactor) / motionDivisor;

      const paceRoll = Math.random();
      const paceMultiplier =
        paceRoll < 0.22
          ? 0.24 // brief micro pause
          : paceRoll < 0.70
          ? 1.05 // smooth organic drift
          : 2.15; // steady directional impulse

      let directionalPush: number;
      if (sim.isBigSwingCandle && (!sim.activeTargetSignal || progress < sim.signalConvergeProgress)) {
        // Rare candle (every 4-6 or 10-15 candles): smooth larger up and down waves
        const offsetFromOpen = sim.targetPrice - sim.currentCandleOpenPrice;
        const swingBounds = vol * (2.6 + sim.candleSizeFactor * 1.4);
        if (nowMs >= sim.swingUntilMs || Math.abs(offsetFromOpen) > swingBounds) {
          sim.swingDir =
            Math.abs(offsetFromOpen) > swingBounds * 0.78
              ? offsetFromOpen > 0
                ? -1
                : 1
              : ((sim.swingDir * -1) as 1 | -1);
          const waveDurMs =
            stepMs < 60_000
              ? Math.max(320, Math.min(2400, stepMs * (0.14 + Math.random() * 0.12)))
              : Math.min(Math.max(1100, stepMs * 0.35), 2000 + Math.random() * 1200);
          sim.swingUntilMs = nowMs + waveDurMs;
        }
        const waveScale = Math.max(1.15, paceMultiplier * 0.95);
        directionalPush =
          sim.swingDir * ((vol * 6.8) / motionDivisor) * waveScale * amp;
      } else if (sim.activeTargetSignal && progress < sim.signalConvergeProgress) {
        // Natural red/green crossing over open price until randomized lock-in timing
        const offsetFromOpen = sim.targetPrice - sim.currentCandleOpenPrice;
        const crossBound =
          sim.activeTargetSignal.strength === 'doji'
            ? vol * 0.42
            : vol * (0.65 + sim.candleSizeFactor * 0.55);
        if (
          nowMs >= sim.swingUntilMs ||
          (sim.swingDir === 1 && offsetFromOpen > crossBound) ||
          (sim.swingDir === -1 && offsetFromOpen < -crossBound)
        ) {
          sim.swingDir = offsetFromOpen >= 0 ? -1 : 1;
          const waveDurMs =
            stepMs < 60_000
              ? Math.max(280, Math.min(2200, stepMs * (0.12 + Math.random() * 0.10)))
              : Math.min(Math.max(900, stepMs * 0.24), 1900 + Math.random() * 1700);
          sim.swingUntilMs = nowMs + waveDurMs;
        }
        directionalPush =
          sim.swingDir * ((vol * 3.6) / motionDivisor) * Math.max(0.8, paceMultiplier * 0.9) * amp;
      } else if (progress < 0.22) {
        // Opening wick probe (small or big randomly via wickOpenFactor)
        const probeReverse = Math.random() < 0.72;
        directionalPush =
          (probeReverse ? -sim.candleDir : sim.candleDir) *
          ((vol * 2.4 * sim.wickOpenFactor) / motionDivisor) *
          (0.9 + paceMultiplier * 0.65) *
          amp;
      } else if (
        !sim.activeTargetSignal &&
        progress > 0.78 &&
        sim.wickCloseFactor > 0.45 &&
        Math.random() < 0.58
      ) {
        // Closing wick pullback (disabled on active target signal candles so no Doji occurs)
        directionalPush =
          -sim.candleDir *
          ((vol * 1.9 * sim.wickCloseFactor) / motionDivisor) *
          (0.85 + paceMultiplier * 0.5) *
          amp;
      } else {
        // Main body impulse (fast red/green rejections on 5s–30s; original behavior on 1m+)
        const flipShortTf =
          !sim.activeTargetSignal &&
          stepMs < 60_000 &&
          motionProfile.fastFlipChance > 0 &&
          Math.random() < motionProfile.fastFlipChance
            ? -1
            : 1;
        const flipLongTf =
          !sim.activeTargetSignal &&
          stepMs >= 60_000 &&
          Math.round(stepMs / 360) > 60 &&
          Math.random() < 0.38
            ? -1
            : 1;
        directionalPush =
          sim.candleDir * flipShortTf * flipLongTf * perTickTarget * 1.55 * paceMultiplier * amp;
      }

      const jitterScale =
        vol *
        (sim.isBigSwingCandle ? 0.32 + sim.candleSizeFactor * 0.42 : 0.20 + sim.candleSizeFactor * 0.36) *
        paceMultiplier *
        amp;
      const noise = (Math.random() - 0.5) * jitterScale;

      let signalBias = 0;
      if (sim.activeTargetSignal) {
        // 100%-accuracy enforcement for VIP signaled next candle (natural wicks/body matching selected strength filter)
        const tSig = sim.activeTargetSignal;
        const sigDir: 1 | -1 = tSig.direction === 'buy' ? 1 : -1;
        const { minBody, maxBody } = getSignalBodyBounds(vol, tSig.strength);
        const currentSignedBody = (sim.targetPrice - sim.currentCandleOpenPrice) * sigDir;

        const convergeStart = sim.signalConvergeProgress;
        if (progress >= convergeStart) {
          const convergeFrac = Math.min(
            1,
            (progress - convergeStart) / Math.max(0.03, 1 - convergeStart)
          );
          const desiredMinBody = minBody * (0.28 + convergeFrac * 0.86);
          const pullK = 0.36 + convergeFrac * 0.44;
          if (currentSignedBody < desiredMinBody) {
            const deficit = desiredMinBody - currentSignedBody;
            signalBias += sigDir * Math.max(deficit * pullK, (vol * 0.48) / motionDivisor);
          } else if (currentSignedBody > maxBody) {
            signalBias -= sigDir * ((currentSignedBody - maxBody) * 0.38);
          }
        }
      } else if (guide) {
        const sigDir = guide.direction === 'buy' ? 1 : -1;
        const sigProgress = Math.min(
          1,
          Math.max(0, (nowMs - guide.startMs) / Math.max(1, guide.endMs - guide.startMs))
        );
        signalBias = (sigDir * vol * (0.36 + sigProgress * 0.55)) / motionDivisor;
        const signedOffset = (sim.targetPrice - guide.anchorPrice) * sigDir;
        const desiredMinOffset = vol * (0.45 + sigProgress * 1.65);
        if (sigProgress > 0.45 && signedOffset < desiredMinOffset) {
          signalBias += sigDir * vol * (0.35 + sigProgress * 0.45);
        }
      }

      const delta = directionalPush + noise + signalBias;
      sim.targetPrice = Number(
        Math.max(pair.priceStep * 4, sim.targetPrice + delta).toFixed(pair.decimals + 1)
      );

      if (!isActive) {
        sim.displayPrice += (sim.targetPrice - sim.displayPrice) * 0.34;
      }
    };

    const tickInterval = setInterval(() => {
      const now = getOfficialUtcNow();
      setUtcNowMs(now);

      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        if (hiddenAtMsRef.current === null) {
          hiddenAtMsRef.current = now;
        }
        return;
      }
      lastVisibleTickMsRef.current = now;

      const curPair = activePairRef.current;
      const curCandleOpen = Math.floor(now / stepMs) * stepMs;
      const activeSnap = getDeterministicLiveSnapshot(curPair, timeframe, now);
      const activeSim = getOrInitPairSim(
        curPair,
        activeSnap.displayPrice,
        curCandleOpen,
        activeSnap.candle.open
      );
      activeSim.targetPrice = activeSnap.livePrice;
      activeSim.displayPrice = activeSnap.displayPrice;
      activeSim.currentCandleOpenPrice = activeSnap.candle.open;
      activeSim.prevClosedCandleTime = activeSnap.prevClosedCandle.time;
      activeSim.prevClosedTargetPrice = activeSnap.prevClosedCandle.close;
      activeSim.lastCandleOpenMs = curCandleOpen;
      liveTargetPriceRef.current = activeSnap.livePrice;

      // Sync all cached background pairs identically to the global UTC clock
      const cachedIds = Object.keys(candlesMapRef.current);
      const bgIds = cachedIds.filter((pid) => pid !== curPair.id);
      if (bgIds.length > 0) {
        setCandlesMap((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const pid of bgIds) {
            const list = prev[pid];
            if (!list || list.length === 0) continue;
            const pObj = ASSET_PAIRS.find((x) => x.id === pid);
            if (!pObj) continue;

            const bgSnap = getDeterministicLiveSnapshot(pObj, timeframe, now);
            const bSim = getOrInitPairSim(
              pObj,
              bgSnap.displayPrice,
              curCandleOpen,
              bgSnap.candle.open
            );
            bSim.targetPrice = bgSnap.livePrice;
            bSim.displayPrice = bgSnap.displayPrice;
            bSim.currentCandleOpenPrice = bgSnap.candle.open;
            bSim.prevClosedCandleTime = bgSnap.prevClosedCandle.time;
            bSim.prevClosedTargetPrice = bgSnap.prevClosedCandle.close;
            bSim.lastCandleOpenMs = curCandleOpen;

            const last = list[list.length - 1];
            if (curCandleOpen > last.time) {
              changed = true;
              const gapCount = Math.floor((curCandleOpen - last.time) / stepMs);
              if (gapCount > 1) {
                next[pid] = getDeterministicCandlesAtTime(pObj, timeframe, now, 4320);
              } else {
                next[pid] = [
                  ...list.slice(0, -1),
                  bgSnap.prevClosedCandle,
                  bgSnap.candle,
                ].slice(-5500);
              }
            } else if (
              bgSnap.candle.close !== last.close ||
              bgSnap.candle.high !== last.high ||
              bgSnap.candle.low !== last.low ||
              bgSnap.candle.open !== last.open
            ) {
              changed = true;
              next[pid] = [...list.slice(0, -1), bgSnap.candle];
            }
          }
          return changed ? next : prev;
        });
      }
    }, Math.max(100, motionProfile.loopIntervalMs));

    return () => clearInterval(tickInterval);
  }, [activePair.id, timeframe]);

  // Smooth globally-synced active candle state sync (20Hz React state + 120fps direct target ref to canvas)
  useEffect(() => {
    let lastStateSync = 0;
    let lastHistorySample = 0;

    const syncInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        if (hiddenAtMsRef.current === null) {
          hiddenAtMsRef.current = getOfficialUtcNow();
        }
        return;
      }
      const now = getOfficialUtcNow();
      lastVisibleTickMsRef.current = now;
      const ivMs = TIMEFRAME_MS[timeframe];
      const expectedOpen = Math.floor(now / ivMs) * ivMs;
      const curPair = activePairRef.current;

      const snap = getDeterministicLiveSnapshot(curPair, timeframe, now);
      const activeSim = getOrInitPairSim(
        curPair,
        snap.displayPrice,
        expectedOpen,
        snap.candle.open
      );
      activeSim.targetPrice = snap.livePrice;
      activeSim.displayPrice = snap.displayPrice;
      activeSim.currentCandleOpenPrice = snap.candle.open;
      activeSim.prevClosedCandleTime = snap.prevClosedCandle.time;
      activeSim.prevClosedTargetPrice = snap.prevClosedCandle.close;
      activeSim.lastCandleOpenMs = expectedOpen;
      liveTargetPriceRef.current = snap.livePrice;
      setDisplayPrice((prev) => (prev === snap.displayPrice ? prev : snap.displayPrice));

      // Keep VIP Indicator signals synced live on every candle rollover & trigger sound chime once
      const vipCfgLive = vipIndicatorConfigRef.current;
      const slotKey = `${curPair.id}|${timeframe}|${expectedOpen}|${vipCfgLive.spacingMode}|${vipCfgLive.strengthMode}|${vipCfgLive.timingMode}`;
      if (lastSignalSlotRef.current !== slotKey) {
        lastSignalSlotRef.current = slotKey;
        const freshSigs = getDeterministicVipSignals(curPair, timeframe, now, vipCfgLive);
        candleSignalsMapRef.current = {
          ...candleSignalsMapRef.current,
          [curPair.id]: freshSigs,
        };
        setCandleSignalsMap((prev) => ({
          ...prev,
          [curPair.id]: freshSigs,
        }));
      }
      if (vipCfgLive.enabled && vipCfgLive.soundAlert && !soundMutedRef.current) {
        const curList = candleSignalsMapRef.current[curPair.id] ?? [];
        const liveSig = curList.find((s) => !s.isHistorical && s.signalCandleTime === expectedOpen);
        if (
          liveSig &&
          now >= liveSig.triggerAtMs &&
          lastVipSoundIdRef.current !== liveSig.id
        ) {
          lastVipSoundIdRef.current = liveSig.id;
          playVipSignalChime(liveSig.direction);
        }
      }

      const perfNow = performance.now();
      if (perfNow - lastHistorySample >= 500) {
        lastHistorySample = perfNow;
        setTrades((prev) => {
          const hasOpen = prev.some((t) => t.status === 'open');
          if (!hasOpen) return prev;
          return prev.map((t) => {
            if (t.status !== 'open') return t;
            const pObj = ASSET_PAIRS.find((x) => x.id === t.pairId) ?? curPair;
            const sample =
              t.pairId === curPair.id
                ? snap.displayPrice
                : getDeterministicLiveSnapshot(pObj, timeframe, now).displayPrice;
            const hist = t.priceHistory ? [...t.priceHistory, sample] : [t.entryPrice, sample];
            return {
              ...t,
              priceHistory: hist.slice(-72),
            };
          });
        });
      }

      if (perfNow - lastStateSync >= 45) {
        lastStateSync = perfNow;
        setCandlesMap((prev) => {
          const pairList = prev[curPair.id];
          if (!pairList || pairList.length === 0) return prev;

          const last = pairList[pairList.length - 1];

          if (expectedOpen > last.time) {
            const gapCount = Math.floor((expectedOpen - last.time) / ivMs);
            if (gapCount > 1) {
              return {
                ...prev,
                [curPair.id]: getDeterministicCandlesAtTime(curPair, timeframe, now, 4320),
              };
            }
            const updated = [
              ...pairList.slice(0, -1),
              snap.prevClosedCandle,
              snap.candle,
            ];
            return {
              ...prev,
              [curPair.id]: updated.slice(-5500),
            };
          }

          if (
            snap.candle.close === last.close &&
            snap.candle.high === last.high &&
            snap.candle.low === last.low &&
            snap.candle.open === last.open
          ) {
            return prev;
          }
          return {
            ...prev,
            [curPair.id]: [...pairList.slice(0, -1), snap.candle],
          };
        });
      }
    }, 32);

    return () => clearInterval(syncInterval);
  }, [activePair.id, timeframe]);

  // Instant exact UTC reconciliation + automatic 1-2s full page reload after >1 min away
  useEffect(() => {
    const AUTO_RELOAD_AWAY_THRESHOLD_MS = 60_000;

    const triggerResumeReload = () => {
      if (isAutoReloadingRef.current) return;
      isAutoReloadingRef.current = true;
      hiddenAtMsRef.current = null;
      setIsResumeRefreshing(true);
      // Show smooth loading overlay briefly before full reload (~1-2s total refresh)
      window.setTimeout(() => {
        window.location.reload();
      }, 950);
    };

    const reconcileAfterBackground = () => {
      if (isAutoReloadingRef.current) return;
      const now = getOfficialUtcNow();
      const hiddenSince = hiddenAtMsRef.current;
      const awayMs =
        hiddenSince !== null
          ? now - hiddenSince
          : lastVisibleTickMsRef.current > 0
          ? now - lastVisibleTickMsRef.current
          : 0;

      if (awayMs >= AUTO_RELOAD_AWAY_THRESHOLD_MS) {
        triggerResumeReload();
        return;
      }

      setUtcNowMs(now);
      hiddenAtMsRef.current = null;
      lastVisibleTickMsRef.current = now;
      const stepMs = TIMEFRAME_MS[timeframe] ?? 60_000;
      const expectedOpen = Math.floor(now / stepMs) * stepMs;

      setCandlesMap((prev) => {
        const next: Record<string, Candle[]> = {};
        let anyChanged = false;
        for (const pid of Object.keys(prev)) {
          const pairObj = ASSET_PAIRS.find((x) => x.id === pid);
          if (!pairObj) {
            next[pid] = prev[pid];
            continue;
          }
          const rebuilt = getDeterministicCandlesAtTime(pairObj, timeframe, now, 4320);
          next[pid] = rebuilt;
          anyChanged = true;

          const snap = getDeterministicLiveSnapshot(pairObj, timeframe, now);
          const sim = getOrInitPairSim(pairObj, snap.displayPrice, expectedOpen, snap.candle.open);
          sim.targetPrice = snap.livePrice;
          sim.displayPrice = snap.displayPrice;
          sim.currentCandleOpenPrice = snap.candle.open;
          sim.prevClosedCandleTime = snap.prevClosedCandle.time;
          sim.prevClosedTargetPrice = snap.prevClosedCandle.close;
          sim.lastCandleOpenMs = expectedOpen;
          sim.ticksInCandle = 0;
          if (pid === activePairRef.current.id) {
            liveTargetPriceRef.current = snap.livePrice;
            setDisplayPrice(snap.displayPrice);
          }
        }
        return anyChanged ? next : prev;
      });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (hiddenAtMsRef.current === null) {
          hiddenAtMsRef.current = getOfficialUtcNow();
        }
      } else if (document.visibilityState === 'visible') {
        void syncServerUtcClock(2);
        reconcileAfterBackground();
      }
    };

    const onPageHide = () => {
      if (hiddenAtMsRef.current === null) {
        hiddenAtMsRef.current = getOfficialUtcNow();
      }
    };

    const onFocusOrPageShow = () => {
      if (document.visibilityState === 'visible') {
        void syncServerUtcClock(2);
        reconcileAfterBackground();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('focus', onFocusOrPageShow);
    window.addEventListener('pageshow', onFocusOrPageShow);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('focus', onFocusOrPageShow);
      window.removeEventListener('pageshow', onFocusOrPageShow);
    };
  }, [timeframe]);

  // Lock chart & price engine to authoritative server UTC time on boot and periodically
  useEffect(() => {
    const snapChartToServerClock = (serverNowMs: number) => {
      const tf = timeframeRef.current;
      const stepMs = TIMEFRAME_MS[tf] ?? 60_000;
      const expectedOpen = Math.floor(serverNowMs / stepMs) * stepMs;
      setUtcNowMs(serverNowMs);
      lastVisibleTickMsRef.current = serverNowMs;
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        hiddenAtMsRef.current = null;
      }

      const curPair = activePairRef.current;
      setCandlesMap((prev) => {
        const next: Record<string, Candle[]> = {};
        const pids = Object.keys(prev);
        if (!pids.includes(curPair.id)) pids.push(curPair.id);
        for (const pid of pids) {
          const pairObj = ASSET_PAIRS.find((x) => x.id === pid);
          if (!pairObj) {
            if (prev[pid]) next[pid] = prev[pid];
            continue;
          }
          next[pid] = getDeterministicCandlesAtTime(pairObj, tf, serverNowMs, 4320);
          const snap = getDeterministicLiveSnapshot(pairObj, tf, serverNowMs);
          const sim = getOrInitPairSim(pairObj, snap.displayPrice, expectedOpen, snap.candle.open);
          sim.targetPrice = snap.livePrice;
          sim.displayPrice = snap.displayPrice;
          sim.currentCandleOpenPrice = snap.candle.open;
          sim.prevClosedCandleTime = snap.prevClosedCandle.time;
          sim.prevClosedTargetPrice = snap.prevClosedCandle.close;
          sim.lastCandleOpenMs = expectedOpen;
          sim.ticksInCandle = 0;
          if (pid === curPair.id) {
            liveTargetPriceRef.current = snap.livePrice;
            setDisplayPrice(snap.displayPrice);
          }
        }
        return next;
      });
      setCandleSignalsMap({
        [curPair.id]: getDeterministicVipSignals(
          curPair,
          tf,
          serverNowMs,
          vipIndicatorConfigRef.current
        ),
      });
    };

    const unsubClock = onServerClockSync((serverNowMs) => {
      snapChartToServerClock(serverNowMs);
    });

    void syncServerUtcClock(3);
    const resyncInterval = window.setInterval(() => {
      void syncServerUtcClock(2);
    }, 5 * 60 * 1000);

    return () => {
      unsubClock();
      window.clearInterval(resyncInterval);
    };
  }, []);

  const computeClockExpiryMs = (nowMs: number, durationSec: number) => {
    const curMinOpen = Math.floor(nowMs / 60_000) * 60_000;
    const elapsedInMin = nowMs - curMinOpen;
    const minSteps = Math.max(1, Math.round(durationSec / 60));
    // Before 30s elapsed in running candle: closes at current candle/slot end;
    // At/after 30s elapsed (e.g. 37s, 41s, 51s): adds remaining candle seconds + full next candle(s)
    const rolloverSlot = elapsedInMin >= 30_000 ? 1 : 0;
    return curMinOpen + (minSteps + rolloverSlot) * 60_000;
  };

  // Compute moving "End of trade" expiration timestamp synced to selected Clock (TIME) or Timer duration
  const expiryTimestampMs = useMemo(() => {
    if (!timeAsClock) {
      return utcNowMs + tradeDurationSec * 1000;
    }
    return computeClockExpiryMs(utcNowMs, tradeDurationSec);
  }, [timeAsClock, utcNowMs, tradeDurationSec]);

  // Settle open trades when expiryTimestamp reaches now (pure calculation; no nested setState inside updaters)
  useEffect(() => {
    const currentTrades = latestTradesRef.current;
    const expired = currentTrades.filter(
      (tr) =>
        tr.status === 'open' &&
        utcNowMs >= tr.expiryTime &&
        !settledTradeIdsRef.current.has(tr.id)
    );
    if (expired.length === 0) return;

    let liveReturnDelta = 0;
    let demoReturnDelta = 0;
    let liveProfitDelta = 0;
    const settlements = new Map<
      string,
      { status: 'won' | 'lost'; closePrice: number; profit: number }
    >();

    for (const tr of expired) {
      settledTradeIdsRef.current.add(tr.id);
      const trList = candlesMap[tr.pairId];
      const settlePrice =
        tr.pairId === activePair.id
          ? displayPrice
          : trList?.[trList.length - 1]?.close ??
            tr.priceHistory?.[tr.priceHistory.length - 1] ??
            tr.entryPrice;
      const won =
        (tr.direction === 'buy' && settlePrice > tr.entryPrice) ||
        (tr.direction === 'sell' && settlePrice < tr.entryPrice);
      const draw = settlePrice === tr.entryPrice;
      const profit = won
        ? Number((tr.amount * (tr.payoutRate / 100)).toFixed(2))
        : draw
        ? 0
        : Number((-tr.amount).toFixed(2));
      const returnAmount = won
        ? Number((tr.amount + profit).toFixed(2))
        : draw
        ? tr.amount
        : 0;

      const tradeMode = tr.accountMode ?? 'live';
      if (returnAmount > 0) {
        if (tradeMode === 'live') {
          liveReturnDelta += returnAmount;
        } else {
          demoReturnDelta += returnAmount;
        }
      }
      if (tradeMode === 'live') {
        liveProfitDelta += profit;
      }

      settlements.set(tr.id, {
        status: won ? 'won' : 'lost',
        closePrice: settlePrice,
        profit,
      });
    }

    setTrades((prev) =>
      prev.map((tr) => {
        const res = settlements.get(tr.id);
        return res ? { ...tr, ...res } : tr;
      })
    );

    if (liveReturnDelta > 0) {
      const addLive = Number(liveReturnDelta.toFixed(2));
      setLiveBalance((b) => Number((b + addLive).toFixed(2)));
    }
    if (demoReturnDelta > 0) {
      const addDemo = Number(demoReturnDelta.toFixed(2));
      setDemoBalance((b) => Number((b + addDemo).toFixed(2)));
    }
    if (liveProfitDelta !== 0) {
      const deltaLoss = liveProfitDelta;
      setDailyNetLoss((prevLoss) => Math.max(0, Number((prevLoss - deltaLoss).toFixed(2))));
    }
  }, [utcNowMs, displayPrice, activePair.id, candlesMap]);

  const prevTradeStatusForSoundRef = useRef<Map<string, TradeOrder['status']>>(new Map());
  const tradeLossSoundInitRef = useRef(false);
  const lastProfitSoundAtRef = useRef(0);
  const lastLossSoundAtRef = useRef(0);

  useEffect(() => {
    const prevMap = prevTradeStatusForSoundRef.current;
    if (!tradeLossSoundInitRef.current) {
      tradeLossSoundInitRef.current = true;
      for (const tr of trades) {
        prevMap.set(tr.id, tr.status);
      }
      return;
    }

    let wonCount = 0;
    let lostCount = 0;
    for (const tr of trades) {
      const prevSt = prevMap.get(tr.id);
      if (tr.status === 'won' && prevSt === 'open') {
        wonCount += 1;
      } else if (tr.status === 'lost' && prevSt === 'open') {
        lostCount += 1;
      }
      prevMap.set(tr.id, tr.status);
    }

    if (!soundMutedRef.current) {
      const nowMs = performance.now();
      if (wonCount > 0 && nowMs - lastProfitSoundAtRef.current >= 800) {
        lastProfitSoundAtRef.current = nowMs;
        playTradeProfitSound();
      }
      if (lostCount > 0 && nowMs - lastLossSoundAtRef.current >= 800) {
        lastLossSoundAtRef.current = nowMs;
        playTradeLossSound();
      }
    }
  }, [trades]);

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

  const clampTradeAmount = (val: number) =>
    Math.max(1, Math.min(3000, Number(val.toFixed(2))));

  const handleChangeInvestment = (val: number) => {
    if (!Number.isFinite(val)) return;
    setInvestment(Math.max(1, Number(val.toFixed(2))));
  };

  const handleChangeInvestPercent = (pct: number) => {
    if (!Number.isFinite(pct)) return;
    setInvestPercent(Math.max(1, Math.min(100, Math.round(pct))));
  };

  const handleToggleInvestPercentMode = () => {
    setInvestPercentMode((prev) => !prev);
  };

  const handleExchangeCurrency = (targetCurrency: CurrencyCode) => {
    if (targetCurrency === accountCurrency) return;
    const rate = getExchangeRate(accountCurrency, targetCurrency);
    setLiveBalance((b) => Number((b * rate * 0.97).toFixed(2)));
    setDemoBalance((b) => Number((b * rate).toFixed(2)));
    setInvestment((inv) => Math.max(1, Number((inv * rate).toFixed(2))));
    setDailyLossLimit((lim) => (lim !== null ? Number((lim * rate).toFixed(2)) : null));
    setDailyNetLoss((loss) => Number((loss * rate).toFixed(2)));
    setAccountCurrency(targetCurrency);
  };

  const handleRefillDemo = () => {
    setDemoBalance(Number((10000 * currencyCfg.usdRate).toFixed(2)));
  };

  // Auto-open interactive Welcome Tutorial once for newly registered / first-time users
  useEffect(() => {
    if (!demoAuthSession) return;
    if (showVerifiedWelcome) return;
    if (activeSidebarSection !== 'trade') return;
    if (!tradingTutorialState.ready) return;
    if (tradingTutorialState.userKey !== tradingTutorialUserKey) return;
    if (tradingTutorialState.completed) return;
    if (tutorialStep !== 'idle') return;
    if (tutorialAutoShownForUserRef.current === tradingTutorialUserKey) return;

    tutorialAutoShownForUserRef.current = tradingTutorialUserKey;
    const tId = window.setTimeout(() => {
      setTutorialStep('welcome');
    }, 350);
    return () => window.clearTimeout(tId);
  }, [
    demoAuthSession,
    showVerifiedWelcome,
    activeSidebarSection,
    tradingTutorialState,
    tradingTutorialUserKey,
    tutorialStep,
  ]);

  const handleStartInteractiveTutorialReplay = useCallback(() => {
    if (tutorialSimTimerRef.current !== null) {
      window.clearTimeout(tutorialSimTimerRef.current);
      tutorialSimTimerRef.current = null;
    }
    setSimulatedTutorialTrade(null);
    setModal(null);
    setHelpDrawerOpen(false);
    setSettingsDrawerOpen(false);
    if (activeSidebarSection !== 'trade') {
      setActiveSidebarSection('trade');
    }
    setTutorialStep('welcome');
  }, [activeSidebarSection]);

  const handleStartTutorialSimulation = useCallback(
    (direction: 'buy' | 'sell') => {
      if (tutorialSimTimerRef.current !== null) {
        window.clearTimeout(tutorialSimTimerRef.current);
        tutorialSimTimerRef.current = null;
      }
      const rawStake = investPercentMode
        ? Number(((Math.max(1, demoBalance) * investPercent) / 100).toFixed(2))
        : Number(investment.toFixed(2));
      const safeStake = Math.max(1, Math.min(rawStake || 1, Math.max(1, demoBalance)));
      const payoutAmount = Number((safeStake * (1 + activePair.payout / 100)).toFixed(2));
      const nowMs = Date.now();
      const simDurationRealMs = 3500;

      setSimulatedTutorialTrade({
        pair: activePair,
        direction,
        amount: safeStake,
        payoutAmount,
        entryPrice: effectiveDisplayPrice,
        durationSec: 5,
        startedAtMs: nowMs,
        endsAtMs: nowMs + simDurationRealMs,
      });
      setTutorialStep('simulating');
      if (!soundMutedRef.current) {
        playTradePlaceSound();
      }
      tutorialSimTimerRef.current = window.setTimeout(() => {
        tutorialSimTimerRef.current = null;
        if (!soundMutedRef.current) {
          playTradeProfitSound();
        }
        setTutorialStep('trade_success');
      }, simDurationRealMs);
    },
    [activePair, demoBalance, effectiveDisplayPrice, investPercent, investPercentMode, investment]
  );

  const handlePlaceTrade = (direction: 'buy' | 'sell') => {
    // Intercept Buy/Sell during interactive tutorial to run a safe virtual demo simulation
    if (tutorialStep === 'tooltip_direction') {
      handleStartTutorialSimulation(direction);
      return;
    }

    if (dailyLimitBlocked) {
      if (!soundMutedRef.current) playTradeFailSound();
      return;
    }

    const rawStake = investPercentMode
      ? Number(((activeBalance * investPercent) / 100).toFixed(2))
      : Number(investment.toFixed(2));

    if (activeBalance < 1 || !Number.isFinite(rawStake) || rawStake <= 0) {
      if (!soundMutedRef.current) playTradeFailSound();
      setTradeErrorToast({
        id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        message: 'Not enough funds',
      });
      if (accountMode === 'live') {
        setModal({ type: 'runOutOfFunds' });
      }
      return;
    }

    if (rawStake > activeBalance) {
      if (!soundMutedRef.current) playTradeFailSound();
      setTradeErrorToast({
        id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        message: 'Not enough funds',
      });
      return;
    }

    if (
      (investPercentMode && investPercent === 100 && activeBalance >= 3000) ||
      rawStake > 3000
    ) {
      if (!soundMutedRef.current) playTradeFailSound();
      setTradeErrorToast({
        id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        message: `Max amount: ${currencyCfg.symbol}3000`,
      });
      return;
    }

    const tradeStake = rawStake;

    if (!pendingTrade) {
      if (accountMode === 'live') {
        setLiveBalance((b) => Number((b - tradeStake).toFixed(2)));
      } else {
        setDemoBalance((b) => Number((b - tradeStake).toFixed(2)));
      }
    }

    const now = getOfficialUtcNow();
    const tradeExpiryMs = timeAsClock
      ? computeClockExpiryMs(now, tradeDurationSec)
      : now + tradeDurationSec * 1000;

    const newTrade: TradeOrder = {
      id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      pairId: activePair.id,
      symbol: activePair.symbol,
      accountMode,
      direction,
      amount: tradeStake,
      payoutRate: activePair.payout,
      entryPrice: effectiveDisplayPrice,
      openTime: now,
      expiryTime: tradeExpiryMs,
      status: pendingTrade ? 'pending' : 'open',
      triggerPrice: pendingTrade ? effectiveDisplayPrice : undefined,
      priceHistory: [effectiveDisplayPrice],
      expiryMode: timeAsClock ? 'time' : 'timer',
    };
    setTrades((prev) => [newTrade, ...prev]);
    if (!soundMutedRef.current) {
      playTradePlaceSound();
    }
  };

  const handleTogglePendingTrade = () => {
    const next = !pendingTrade;
    setPendingTrade(next);
    setPendingModalOpen(next);
  };

  const handlePlacePendingOrder = (params: PendingOrderSubmitParams) => {
    if (dailyLimitBlocked) {
      if (!soundMutedRef.current) playTradeFailSound();
      return;
    }

    const rawStake = investPercentMode
      ? Number(((Math.max(0, activeBalance) * investPercent) / 100).toFixed(2))
      : investment;

    if (activeBalance < 1 || !Number.isFinite(rawStake) || rawStake <= 0) {
      if (!soundMutedRef.current) playTradeFailSound();
      setTradeErrorToast({
        id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        message: 'Not enough funds',
      });
      if (accountMode === 'live') {
        setModal({ type: 'runOutOfFunds' });
      }
      return;
    }

    if (rawStake > activeBalance) {
      if (!soundMutedRef.current) playTradeFailSound();
      setTradeErrorToast({
        id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        message: 'Not enough funds',
      });
      return;
    }

    if (
      (investPercentMode && investPercent === 100 && activeBalance >= 3000) ||
      rawStake > 3000
    ) {
      if (!soundMutedRef.current) playTradeFailSound();
      setTradeErrorToast({
        id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        message: `Max amount: ${currencyCfg.symbol}3000`,
      });
      return;
    }

    const now = getOfficialUtcNow();
    const startMs =
      params.mode === 'time' && params.triggerTimeMs ? params.triggerTimeMs : now;
    const targetPrice =
      params.mode === 'quote' && params.triggerPrice
        ? params.triggerPrice
        : effectiveDisplayPrice;

    const newOrder: TradeOrder = {
      id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      pairId: activePair.id,
      symbol: activePair.symbol,
      accountMode,
      direction: params.direction,
      amount: rawStake,
      payoutRate: activePair.payout,
      entryPrice: targetPrice,
      openTime: startMs,
      expiryTime: startMs + params.durationSec * 1000,
      status: 'pending',
      triggerPrice: params.mode === 'quote' ? targetPrice : undefined,
      priceHistory: [effectiveDisplayPrice],
      expiryMode: params.mode === 'time' ? 'time' : 'timer',
    };

    setTrades((prev) => [newOrder, ...prev]);
    if (!soundMutedRef.current) {
      playTradePlaceSound();
    }
    setPendingModalOpen(false);
    setPendingTrade(false);
  };

  const handleExecuteSignal = (sig: AutoSignalItem) => {
    const pair = sig.pair;
    ensurePairCandles(pair, timeframe);
    setOpenTabs((prev) => (prev.some((p) => p.id === pair.id) ? prev : [...prev, pair]));
    setActivePairId(pair.id);
    setTimeAsClock(false);
    setTradeDurationSec(300); // Strictly 5 minutes per signal

    const tradeStake = Math.min(activeBalance, clampTradeAmount(sig.investment));
    if (dailyLimitBlocked || tradeStake < 1 || tradeStake > 3000 || activeBalance < 1) {
      if (!soundMutedRef.current) playTradeFailSound();
      return;
    }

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
      priceHistory: [roundedEntry],
    };
    setTrades((prev) => [newTrade, ...prev]);
    if (!soundMutedRef.current) {
      playTradePlaceSound();
    }
  };

  const getNativeFullscreenElement = () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      mozFullScreenElement?: Element | null;
      msFullscreenElement?: Element | null;
    };
    return (
      document.fullscreenElement ??
      doc.webkitFullscreenElement ??
      doc.mozFullScreenElement ??
      doc.msFullscreenElement ??
      null
    );
  };

  useEffect(() => {
    const notifyResize = () => {
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
      window.setTimeout(() => window.dispatchEvent(new Event('resize')), 90);
    };

    const syncFullscreen = () => {
      const nativeActive = Boolean(getNativeFullscreenElement());
      if (nativeActive) {
        setFullscreenMode('native');
      } else {
        setFullscreenMode((prev) => (prev === 'native' ? 'off' : prev));
      }
      notifyResize();
    };

    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    document.addEventListener('mozfullscreenchange', syncFullscreen);
    document.addEventListener('MSFullscreenChange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
      document.removeEventListener('mozfullscreenchange', syncFullscreen);
      document.removeEventListener('MSFullscreenChange', syncFullscreen);
    };
  }, []);

  const handleToggleFullscreen = async () => {
    const activeNative = getNativeFullscreenElement();
    const notifyResize = () => {
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
      window.setTimeout(() => window.dispatchEvent(new Event('resize')), 90);
    };

    if (!activeNative && fullscreenMode === 'off') {
      const candidates = [
        document.documentElement,
        appContainerRef.current,
        document.body,
      ].filter(Boolean) as Array<
        HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void> | void;
          mozRequestFullScreen?: () => Promise<void> | void;
          msRequestFullscreen?: () => Promise<void> | void;
        }
      >;

      let enteredNative = false;
      for (const el of candidates) {
        try {
          if (el.requestFullscreen) {
            await el.requestFullscreen();
            enteredNative = Boolean(getNativeFullscreenElement());
            if (enteredNative) break;
          } else if (el.webkitRequestFullscreen) {
            await el.webkitRequestFullscreen();
            enteredNative = Boolean(getNativeFullscreenElement());
            if (enteredNative) break;
          } else if (el.mozRequestFullScreen) {
            await el.mozRequestFullScreen();
            enteredNative = Boolean(getNativeFullscreenElement());
            if (enteredNative) break;
          } else if (el.msRequestFullscreen) {
            await el.msRequestFullscreen();
            enteredNative = Boolean(getNativeFullscreenElement());
            if (enteredNative) break;
          }
        } catch {
          // Try next element or fall back to immersive viewport fullscreen
        }
      }

      if (enteredNative || getNativeFullscreenElement()) {
        setFullscreenMode('native');
      } else {
        setFullscreenMode('viewport');
      }
      notifyResize();
    } else {
      setFullscreenMode('off');
      if (activeNative) {
        const doc = document as Document & {
          webkitExitFullscreen?: () => Promise<void> | void;
          mozCancelFullScreen?: () => Promise<void> | void;
          msExitFullscreen?: () => Promise<void> | void;
        };
        try {
          if (document.exitFullscreen) {
            await document.exitFullscreen();
          } else if (doc.webkitExitFullscreen) {
            await doc.webkitExitFullscreen();
          } else if (doc.mozCancelFullScreen) {
            await doc.mozCancelFullScreen();
          } else if (doc.msExitFullscreen) {
            await doc.msExitFullscreen();
          }
        } catch {
          // Ignore exit errors
        }
      }
      notifyResize();
    }
  };

  const activeModeTrades = useMemo(
    () => trades.filter((t) => (t.accountMode ?? 'live') === accountMode),
    [trades, accountMode]
  );
  const ordersList = useMemo(
    () => activeModeTrades.filter((t) => t.status === 'pending'),
    [activeModeTrades]
  );
  const tradesList = useMemo(
    () => activeModeTrades.filter((t) => t.status !== 'pending'),
    [activeModeTrades]
  );
  const openTradesList = useMemo(
    () => activeModeTrades.filter((t) => t.status === 'open'),
    [activeModeTrades]
  );
  const pairLivePrices = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tab of openTabs) {
      if (tab.id === activePair.id) {
        map[tab.id] = effectiveDisplayPrice;
      } else {
        const list = candlesMap[tab.id];
        map[tab.id] = list && list.length > 0 ? list[list.length - 1].close : tab.basePrice;
      }
    }
    return map;
  }, [openTabs, activePair.id, effectiveDisplayPrice, candlesMap]);
  const liveOnlyTrades = useMemo(
    () => trades.filter((t) => (t.accountMode ?? 'live') === 'live'),
    [trades]
  );

  // Strict Live-Balance-only settled trade stats for the active 06:00 AM cycle (after any reset/refresh).
  // Demo trades and manual Live Balance edits are never included here.
  const currentCycleLiveTradeStats = useMemo(() => {
    const cutoffMs = Math.max(
      currentLbCycleStartMs,
      personalLeaderboardResetAtMs,
      effectiveGlobalRefreshAtMs
    );
    const settled = liveOnlyTrades.filter(
      (t) =>
        (t.status === 'won' || t.status === 'lost') &&
        t.expiryTime >= cutoffMs &&
        t.expiryTime < currentLbCycleEndMs
    );
    let profitBalance = 0;
    let lossBalance = 0;
    for (const t of settled) {
      const pnl = t.profit ?? 0;
      if (pnl > 0) profitBalance += pnl;
      else if (pnl < 0) lossBalance += Math.abs(pnl);
    }
    profitBalance = Number(profitBalance.toFixed(2));
    lossBalance = Number(lossBalance.toFixed(2));
    const netProfit = Number((profitBalance - lossBalance).toFixed(2));
    return {
      count: settled.length,
      profitBalance,
      lossBalance,
      netProfit,
    };
  }, [
    liveOnlyTrades,
    currentLbCycleStartMs,
    currentLbCycleEndMs,
    personalLeaderboardResetAtMs,
    effectiveGlobalRefreshAtMs,
  ]);

  // Auto-sync settled Live Balance cumulative net profit to the shared Firestore leaderboard
  // when signed in with Google and no manual VIP override is active.
  useEffect(() => {
    const user = auth.currentUser;
    if (!user || !user.emailVerified || !authUid) return;
    if (hasManualVipOverride) return;
    if (currentCycleLiveTradeStats.count <= 0) return;

    // Avoid overwriting a freshly published global refresh marker doc from this same account
    if (
      effectiveGlobalRefreshAtMs > 0 &&
      Date.now() - effectiveGlobalRefreshAtMs < 15_000
    ) {
      return;
    }

    const displayName = accountProfile.nickname.trim() || '#91973015';
    const country = accountProfile.country || 'Bangladesh';
    const syncKey = `${currentLbCycleIndex}|${currentCycleLiveTradeStats.count}|${currentCycleLiveTradeStats.profitBalance}|${currentCycleLiveTradeStats.lossBalance}|${displayName}|${country}`;
    if (lastAutoSyncedLbKeyRef.current === syncKey) return;

    const timer = window.setTimeout(() => {
      if (!auth.currentUser || hasManualVipOverride) return;
      lastAutoSyncedLbKeyRef.current = syncKey;
      void savePublicLeaderboardOverride({
        accountUid: activeAccountId,
        displayName,
        country,
        profitBalance: currentCycleLiveTradeStats.profitBalance,
        lossBalance: currentCycleLiveTradeStats.lossBalance,
        position: 0,
        avatarUrl: accountProfile.avatarUrl,
      }).catch(() => {
        // Retry on next change if network temporarily unavailable
        if (lastAutoSyncedLbKeyRef.current === syncKey) {
          lastAutoSyncedLbKeyRef.current = '';
        }
      });
    }, 900);

    return () => window.clearTimeout(timer);
  }, [
    authUid,
    authEmailVerified,
    hasManualVipOverride,
    currentLbCycleIndex,
    currentCycleLiveTradeStats,
    effectiveGlobalRefreshAtMs,
    accountProfile.nickname,
    accountProfile.country,
    accountProfile.avatarUrl,
  ]);

  const hasOpenLiveTrade = useMemo(
    () => trades.some((t) => t.status === 'open' && (t.accountMode ?? 'live') === 'live'),
    [trades]
  );

  // Debounced sync of settled liveBalance & demoBalance back to cloud wallet when signed in with Google
  useEffect(() => {
    if (!authUid || !auth.currentUser?.emailVerified) return;
    if (!demoAuthSession?.userId || activeManagedUserId === 'current-session-user') return;
    if (cloudWalletHydratedForUid !== authUid) return;
    if (hasOpenLiveTrade) return;

    const targetAccountUid = cloudWalletAccountUidRef.current || activeAccountId;
    const syncKey = `${targetAccountUid}|${liveBalance.toFixed(2)}|${demoBalance.toFixed(2)}|${accountCurrency}`;
    if (lastSyncedWalletKeyRef.current === syncKey) return;

    const timer = window.setTimeout(() => {
      if (!auth.currentUser?.emailVerified) return;
      lastSyncedWalletKeyRef.current = syncKey;
      void syncMyCloudWalletAndProfile({
        accountUid: targetAccountUid,
        email: auth.currentUser.email || activeAccountEmail,
        nickname: accountProfile.nickname.trim() || `#${targetAccountUid}`,
        country: accountProfile.country || 'Bangladesh',
        currency: accountCurrency,
        liveBalance,
        demoBalance,
        isOnline: true,
        syncBalance: true,
      }).catch(() => {
        if (lastSyncedWalletKeyRef.current === syncKey) {
          lastSyncedWalletKeyRef.current = '';
        }
      });
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [
    authUid,
    authEmailVerified,
    demoAuthSession?.userId,
    activeManagedUserId,
    cloudWalletHydratedForUid,
    hasOpenLiveTrade,
    activeAccountId,
    activeAccountEmail,
    liveBalance,
    demoBalance,
    accountCurrency,
    accountProfile.nickname,
    accountProfile.country,
  ]);

  // Debounced cross-device sync of Trade History (Analytics & Leaderboard source), Demo/Live Balance, Currency & Mode
  useEffect(() => {
    if (!authUid || !auth.currentUser?.emailVerified) return;
    if (cloudTradesHydratedForUid !== authUid) return;

    const realTrades = trades.filter((t) => !INITIAL_SEEDED_TRADE_IDS.has(t.id));
    const tradeSig = buildTradeSyncSignature(realTrades);
    const stateSig = `${tradeSig}|${liveBalance.toFixed(2)}|${demoBalance.toFixed(
      2
    )}|${accountCurrency}|${accountMode}`;
    if (lastCloudTradeStateSigRef.current === stateSig) return;

    const timer = window.setTimeout(() => {
      if (!auth.currentUser?.emailVerified) return;
      lastCloudTradeStateSigRef.current = stateSig;
      void saveMyCloudTradeState({
        accountUid: activeAccountId,
        trades: realTrades,
        liveBalance,
        demoBalance,
        currency: accountCurrency,
        accountMode,
      }).catch(() => {
        if (lastCloudTradeStateSigRef.current === stateSig) {
          lastCloudTradeStateSigRef.current = '';
        }
      });
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [
    authUid,
    authEmailVerified,
    cloudTradesHydratedForUid,
    activeAccountId,
    trades,
    liveBalance,
    demoBalance,
    accountCurrency,
    accountMode,
  ]);

  const handleConnectCloudAdmin = useCallback(async (): Promise<boolean> => {
    try {
      let user = auth.currentUser;
      if (!user || !(await checkIsCloudAdmin(user))) {
        user = await signInWithGooglePopup();
      }
      setAuthUid(user.uid);
      setAuthEmail(user.email ?? null);
      setAuthEmailVerified(Boolean(user.emailVerified));
      lastCheckedAuthIdentityRef.current = `${user.uid}|${user.emailVerified ? '1' : '0'}`;
      const superFlag = isVerifiedSuperAdmin(user);
      setIsSuperAdmin(superFlag);
      const ok = await checkIsCloudAdmin(user);
      setIsCloudAdmin(ok);
      if (ok) {
        showAdminVipNotice(
          superFlag
            ? 'Main Owner (Super Admin) connected. Full cross-device control is ON.'
            : 'Authorized Sub-Admin connected. Cross-device user control is ON.'
        );
      } else {
        showAdminVipNotice(
          `Access denied: ${user.email || 'This Gmail'} is not an authorized Admin.`
        );
      }
      return ok;
    } catch {
      return false;
    }
  }, [showAdminVipNotice]);

  const handleSwitchGoogleAccount = useCallback(async (): Promise<void> => {
    await signOutFirebaseAuth();
    setAuthUid(null);
    setAuthEmail(null);
    setAuthEmailVerified(false);
    lastCheckedAuthIdentityRef.current = '';
    setIsCloudAdmin(false);
    setIsSuperAdmin(false);
    setVipAdminsList([]);
    setCloudWallets([]);
    setCloudProfiles([]);
    setVipAccessSession(null);
    setActiveSidebarSection('trade');
    showAdminVipNotice('Google account signed out. You can now sign in with another Gmail.');
  }, [showAdminVipNotice]);

  const handleAddVipAdmin = useCallback(
    async (email: string, label: string): Promise<{ ok: boolean; msg: string }> => {
      try {
        await addVipAdminEmail(email, label);
        return {
          ok: true,
          msg: `Admin access granted to ${email.trim().toLowerCase()}. They can now sign in with Google to use VIP ACCESS.`,
        };
      } catch (err) {
        const raw = err instanceof Error ? err.message : '';
        if (raw.includes('INVALID_EMAIL')) {
          return { ok: false, msg: 'Please enter a valid Gmail address.' };
        }
        if (raw.includes('SUPER_ADMIN_ONLY')) {
          return { ok: false, msg: 'Only an authorized Super Admin Gmail can add admins.' };
        }
        return { ok: false, msg: 'Could not add admin Gmail. Please check connection and try again.' };
      }
    },
    []
  );

  const handleRemoveVipAdmin = useCallback(async (email: string): Promise<{ ok: boolean; msg: string }> => {
    try {
      await removeVipAdminEmail(email);
      return {
        ok: true,
        msg: `Removed ${email.trim().toLowerCase()}. Their Admin access has been revoked immediately.`,
      };
    } catch {
      return { ok: false, msg: 'Could not remove admin Gmail. Please try again.' };
    }
  }, []);

  const handleSubmitCloudWithdrawal = useCallback(
    async (req: {
      requestId: string;
      dateStr: string;
      timeStr: string;
      createdAtMs: number;
      method: string;
      methodId: string;
      amount: number;
      firstName: string;
      lastName: string;
      receiveType: string;
      accountDetails: string;
    }): Promise<boolean> => {
      if (!auth.currentUser?.emailVerified) return false;
      return createCloudWithdrawalRequest({
        requestId: req.requestId,
        accountUid: activeAccountId,
        userEmail: authEmail || activeAccountEmail,
        firstName: req.firstName,
        lastName: req.lastName,
        method: req.method,
        methodId: req.methodId,
        receiveType: req.receiveType,
        accountDetails: req.accountDetails,
        amount: req.amount,
        currency: accountCurrency,
        dateStr: req.dateStr,
        timeStr: req.timeStr,
        createdAtMs: req.createdAtMs,
      });
    },
    [activeAccountId, authEmail, activeAccountEmail, accountCurrency]
  );

  const handleSetUserLiveBalance = useCallback(
    async (
      user: ManagedUserRecord,
      newLiveBalance: number
    ): Promise<{ ok: boolean; syncedCloud: boolean; message: string }> => {
      const safeBal = Math.max(0, Math.min(100_000_000, Number(newLiveBalance.toFixed(2))));
      const nowMs = Date.now();

      // Update local managed list immediately
      handleUpdateManagedUser(user.id, (prev) => ({
        ...prev,
        liveBalance: safeBal,
        lastAdminBalanceSetAtMs: nowMs,
      }));

      // If editing the currently active session user, reflect instantly in Live account header & trading
      if (user.id === activeManagedUserId || user.uid === activeAccountId) {
        lastAppliedAdminBalanceSetAtMsRef.current = nowMs;
        if (authUid) {
          try {
            localStorage.setItem(`qx_last_admin_bal_set_at_${authUid}`, String(nowMs));
          } catch {
            // Ignore storage error
          }
        }
        setLiveBalance(safeBal);
        try {
          localStorage.setItem('qx_live_balance_v1', String(safeBal));
        } catch {
          // Ignore storage error
        }
        setAccountMode((cur) => (safeBal > 0 ? 'live' : cur));
      }

      if (isCloudAdmin && auth.currentUser?.emailVerified) {
        try {
          await adminSetCloudUserLiveBalance({
            accountUid: user.uid,
            ownerUid: user.cloudOwnerUid,
            nickname: user.nickname,
            country: user.country,
            currency: user.currency,
            newLiveBalance: safeBal,
            demoBalance: user.demoBalance,
            isOnline: user.isOnline,
            setAtMs: nowMs,
          });
          showAdminVipNotice(
            `Live balance set to ${getCurrencyConfig(user.currency).symbol}${safeBal.toLocaleString(
              'en-US',
              { minimumFractionDigits: 2, maximumFractionDigits: 2 }
            )} & synced to cloud.`
          );
          return {
            ok: true,
            syncedCloud: true,
            message: 'Balance saved & synced across devices!',
          };
        } catch (err) {
          console.error('Admin cloud balance write failed:', err);
          return {
            ok: false,
            syncedCloud: false,
            message: 'Saved locally, but cloud sync failed. Verify Admin Google sign-in.',
          };
        }
      }

      showAdminVipNotice(
        `Live balance updated locally to ${getCurrencyConfig(user.currency).symbol}${safeBal.toLocaleString(
          'en-US',
          { minimumFractionDigits: 2, maximumFractionDigits: 2 }
        )}.`
      );
      return {
        ok: true,
        syncedCloud: false,
        message: 'Saved! Connect Cloud Sync for other devices/IPs.',
      };
    },
    [
      handleUpdateManagedUser,
      activeManagedUserId,
      activeAccountId,
      authUid,
      isCloudAdmin,
      showAdminVipNotice,
    ]
  );

  const handleSetUserVipIndicators = useCallback(
    async (
      user: ManagedUserRecord,
      enabled: boolean
    ): Promise<{ ok: boolean; syncedCloud: boolean; message: string }> => {
      const nowMs = Date.now();

      handleUpdateManagedUser(user.id, (prev) => ({
        ...prev,
        vipIndicatorsEnabled: enabled,
        lastAdminVipUpdatedAtMs: nowMs,
      }));

      if (user.id === activeManagedUserId || user.uid === activeAccountId) {
        lastAppliedAdminVipUpdatedAtMsRef.current = nowMs;
        if (authUid) {
          try {
            localStorage.setItem(`qx_last_admin_vip_set_at_${authUid}`, String(nowMs));
          } catch {
            // Ignore storage error
          }
        }
        if (enabled) {
          setVipIndicatorsSession((cur) => {
            if (
              cur &&
              (cur.mode === 'permanent' ||
                (cur.mode === 'demo' &&
                  typeof cur.expiresAtMs === 'number' &&
                  Date.now() < cur.expiresAtMs))
            ) {
              return cur;
            }
            const adminSession: VipIndicatorsSession = {
              verified: true,
              mode: 'admin',
              licenseKey: 'ADMIN-GRANTED',
              verifiedAt: nowMs,
            };
            saveVipIndicatorsSession(adminSession);
            return adminSession;
          });
        } else {
          clearVipIndicatorsSession();
          setVipIndicatorsSession(null);
          disableVipIndicatorCompletely();
          setActiveSidebarSection((cur) => (cur === 'vipIndicators' ? 'trade' : cur));
        }
      }

      if (isCloudAdmin && auth.currentUser?.emailVerified) {
        try {
          await adminSetCloudUserVipIndicators({
            accountUid: user.uid,
            ownerUid: user.cloudOwnerUid,
            nickname: user.nickname,
            country: user.country,
            currency: user.currency,
            liveBalance: user.liveBalance,
            demoBalance: user.demoBalance,
            isOnline: user.isOnline,
            enabled,
            updatedAtMs: nowMs,
          });
          showAdminVipNotice(
            enabled
              ? `VIP Indicators turned ON for ${user.nickname} & synced to cloud.`
              : `VIP Indicators turned OFF for ${user.nickname} & synced to cloud.`
          );
          return {
            ok: true,
            syncedCloud: true,
            message: enabled
              ? 'VIP Indicators ON & synced across devices (no license required)!'
              : 'VIP Indicators OFF & synced across devices!',
          };
        } catch (err) {
          console.error('Admin cloud VIP Indicators write failed:', err);
          return {
            ok: false,
            syncedCloud: false,
            message: 'Saved locally, but cloud sync failed. Verify Admin Google sign-in.',
          };
        }
      }

      showAdminVipNotice(
        enabled
          ? `VIP Indicators turned ON locally for ${user.nickname}.`
          : `VIP Indicators turned OFF locally for ${user.nickname}.`
      );
      return {
        ok: true,
        syncedCloud: false,
        message: enabled
          ? 'VIP Indicators turned ON locally! Connect Cloud Sync for other devices.'
          : 'VIP Indicators turned OFF locally! Connect Cloud Sync for other devices.',
      };
    },
    [
      handleUpdateManagedUser,
      activeManagedUserId,
      activeAccountId,
      authUid,
      isCloudAdmin,
      disableVipIndicatorCompletely,
      showAdminVipNotice,
    ]
  );

  const handleToggleAccountMode = (nextMode: AccountMode) => {
    if (nextMode === accountMode) return;
    const prevMode = accountMode;
    const snapLive = liveBalance;
    const snapDemo = demoBalance;
    triggerLoading(250);
    setAccountMode(nextMode);
    if (accountSwitchModalTimerRef.current !== null) {
      window.clearTimeout(accountSwitchModalTimerRef.current);
    }
    accountSwitchModalTimerRef.current = window.setTimeout(() => {
      setModal({
        type: 'accountTypeChanged',
        fromMode: prevMode,
        toMode: nextMode,
        liveBalance: snapLive,
        demoBalance: snapDemo,
      });
      accountSwitchModalTimerRef.current = null;
    }, 240);
  };

  const handleSidebarSelect = (sec: SidebarSection) => {
    setChartToolPanel(null);
    setPanelEditorActive(false);
    if (sec === 'settings') {
      setHelpDrawerOpen(false);
      setSettingsDrawerOpen((open) => !open);
      if (activeSidebarSection === 'more') {
        setActiveSidebarSection('trade');
      }
      return;
    }
    setSettingsDrawerOpen(false);
    if (sec === 'help') {
      setHelpDrawerOpen((open) => !open);
      return;
    }
    setHelpDrawerOpen(false);
    if (sec === 'more') {
      setActiveSidebarSection((prev) => (prev === 'more' ? 'trade' : 'more'));
      return;
    }
    if (sec === 'vipMembers') {
      if (!effectiveVipMembersAllowed && !isCloudAdmin) {
        showAdminVipNotice('VIP Members access is disabled for your account by Admin.');
        return;
      }
      if (vipLicenseKey || isCloudAdmin) {
        if (activeSidebarSection !== 'vipMembers') {
          triggerLoading(180);
        }
        setActiveSidebarSection('vipMembers');
      } else {
        setVipGateTarget('members');
      }
      return;
    }
    if (sec === 'vipIndicators') {
      if (adminGrantedVipIndicators) {
        if (!vipIndicatorsSession) {
          const adminSession: VipIndicatorsSession = {
            verified: true,
            mode: 'admin',
            licenseKey: 'ADMIN-GRANTED',
            verifiedAt: Date.now(),
          };
          saveVipIndicatorsSession(adminSession);
          setVipIndicatorsSession(adminSession);
        }
        if (activeSidebarSection !== 'vipIndicators') {
          triggerLoading(180);
        }
        setActiveSidebarSection('vipIndicators');
        return;
      }
      if (hasActiveManualVipLicense) {
        if (activeSidebarSection !== 'vipIndicators') {
          triggerLoading(180);
        }
        setActiveSidebarSection('vipIndicators');
      } else {
        if (vipIndicatorsSession?.mode === 'demo') {
          clearVipIndicatorsSession();
          setVipIndicatorsSession(null);
          disableVipIndicatorCompletely();
          showAdminVipNotice('Demo indicator license expired. Indicator has been turned off.');
        }
        setVipIndicatorsGateOpen(true);
      }
      return;
    }
    if (sec === 'vipAccess') {
      if (isCloudAdmin) {
        if (!vipAccessSession) {
          setVipAccessSession({
            licenseKey: isSuperAdmin ? 'SUPER-ADMIN' : 'SUB-ADMIN',
            email: authEmail || activeAccountEmail,
            verifiedAt: Date.now(),
          });
        }
        if (activeSidebarSection !== 'vipAccess') {
          triggerLoading(180);
        }
        setActiveSidebarSection('vipAccess');
        return;
      }
      if (authUid) {
        showAdminVipNotice(
          'Access denied: Only authorized Admin Gmail accounts can open VIP ACCESS.'
        );
        return;
      }
      setVipAccessGateOpen(true);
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
      if (sec !== activeSidebarSection) {
        triggerLoading(170);
      }
      setActiveSidebarSection(sec);
      return;
    }
    if (sec === 'joinus') {
      setModal({ type: 'sidebar', section: 'joinus' });
      return;
    }
    triggerLoading(160);
    setActiveSidebarSection(sec);
    setModal({ type: 'sidebar', section: sec });
  };

  const handleMobileNavSelect = (key: MobileNavKey) => {
    setMobileOrdersOpen(false);
    if (key === 'help') {
      setHelpDrawerOpen(false);
      setSettingsDrawerOpen(false);
      setChartToolPanel(null);
      setPanelEditorActive(false);
      setActiveSidebarSection((prev) => (prev === 'support' ? 'trade' : 'support'));
      return;
    }
    if (key === 'more') {
      setHelpDrawerOpen(false);
      setSettingsDrawerOpen(false);
      setChartToolPanel(null);
      setPanelEditorActive(false);
      setActiveSidebarSection((prev) => (prev === 'more' ? 'trade' : 'more'));
      return;
    }
    handleSidebarSelect(key);
  };

  const handleToggleDrawingsPanel = () => {
    setSettingsDrawerOpen(false);
    setHelpDrawerOpen(false);
    setMobileOrdersOpen(false);
    if (activeSidebarSection !== 'trade') setActiveSidebarSection('trade');
    setChartToolPanel((prev) => {
      const next = prev === 'drawings' ? null : 'drawings';
      setPanelEditorActive(false);
      return next;
    });
  };

  const handleToggleIndicatorsPanel = () => {
    setSettingsDrawerOpen(false);
    setHelpDrawerOpen(false);
    setMobileOrdersOpen(false);
    if (activeSidebarSection !== 'trade') setActiveSidebarSection('trade');
    setChartToolPanel((prev) => {
      const next = prev === 'indicators' ? null : 'indicators';
      setPanelEditorActive(false);
      return next;
    });
  };

  const handleAddDrawingItem = useCallback((d: ChartDrawing, openEditor = false) => {
    setDrawings((prev) => [...prev, d]);
    setSelectedDrawingId(d.id);
    setSelectedIndicatorId(null);
    if (openEditor) {
      setChartToolPanel('drawings');
      setPanelEditorActive(true);
    }
  }, []);

  const handleUpdateDrawingItem = useCallback((id: string, patch: Partial<ChartDrawing>) => {
    setDrawings((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }, []);

  const handleDeleteDrawingItem = useCallback((id: string) => {
    setDrawings((prev) => prev.filter((d) => d.id !== id));
    setSelectedDrawingId((cur) => (cur === id ? null : cur));
    setPanelEditorActive(false);
  }, []);

  const handleCloneDrawingItem = useCallback((id: string) => {
    setDrawings((prev) => {
      const src = prev.find((d) => d.id === id);
      if (!src) return prev;
      const offsetP = activePair.priceStep * 2;
      const offsetT = TIMEFRAME_MS[timeframe] * 2;
      const cloned: ChartDrawing = {
        ...src,
        id: `drw-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        t1: src.t1 + offsetT,
        p1: src.p1 + offsetP,
        t2: src.t2 !== undefined ? src.t2 + offsetT : undefined,
        p2: src.p2 !== undefined ? src.p2 + offsetP : undefined,
        t3: src.t3 !== undefined ? src.t3 + offsetT : undefined,
        p3: src.p3 !== undefined ? src.p3 + offsetP : undefined,
        locked: false,
      };
      setSelectedDrawingId(cloned.id);
      return [...prev, cloned];
    });
  }, [activePair.priceStep, timeframe]);

  const handleAddIndicatorItem = useCallback((type: IndicatorType) => {
    const newInd = createIndicatorInstance(type);
    setIndicatorsList((prev) => [...prev, newInd]);
    setSelectedIndicatorId(newInd.id);
    setSelectedDrawingId(null);
    setChartToolPanel('indicators');
    setPanelEditorActive(true);
  }, []);

  const handleUpdateIndicatorItem = useCallback((id: string, patch: Partial<ChartIndicator>) => {
    setIndicatorsList((prev) => prev.map((ind) => (ind.id === id ? { ...ind, ...patch } : ind)));
  }, []);

  const handleDeleteIndicatorItem = useCallback((id: string) => {
    setIndicatorsList((prev) => prev.filter((ind) => ind.id !== id));
    setSelectedIndicatorId((cur) => (cur === id ? null : cur));
    setPanelEditorActive(false);
  }, []);

  const handleCloneIndicatorItem = useCallback((id: string) => {
    setIndicatorsList((prev) => {
      const src = prev.find((ind) => ind.id === id);
      if (!src) return prev;
      const cloned: ChartIndicator = {
        ...src,
        id: `ind-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        period: src.period + 2,
        locked: false,
      };
      setSelectedIndicatorId(cloned.id);
      return [...prev, cloned];
    });
  }, []);

  const handleSubNavTab = (tab: WorkspaceSubTab) => {
    setHelpDrawerOpen(false);
    setSettingsDrawerOpen(false);
    setChartToolPanel(null);
    triggerLoading(170);
    if (tab === 'account') setActiveSidebarSection('account');
    else if (tab === 'market') setActiveSidebarSection('market');
    else if (tab === 'tournaments') setActiveSidebarSection('tournaments');
    else if (tab === 'analytics') setActiveSidebarSection('analytics');
    else if (tab === 'withdrawal') setActiveSidebarSection('withdrawal');
    else if (tab === 'payments') {
      setPaymentsListTick((n) => n + 1);
      setActiveSidebarSection('payments');
    }
    else if (tab === 'trades') setActiveSidebarSection('trades');
  };

  const handleOpenAllFinancialHistoryWithReload = useCallback(() => {
    if (isAutoReloadingRef.current) return;
    isAutoReloadingRef.current = true;
    try {
      sessionStorage.setItem(PENDING_NAV_TAB_KEY, 'payments');
    } catch {
      // Ignore sessionStorage restrictions
    }
    setIsResumeRefreshing(true);
    window.setTimeout(() => {
      window.location.reload();
    }, 700);
  }, []);

  const isFullPageSection =
    activeSidebarSection === 'support' ||
    activeSidebarSection === 'account' ||
    activeSidebarSection === 'tournaments' ||
    activeSidebarSection === 'market' ||
    activeSidebarSection === 'analytics' ||
    activeSidebarSection === 'withdrawal' ||
    activeSidebarSection === 'payments' ||
    activeSidebarSection === 'trades' ||
    activeSidebarSection === 'vipIndicators' ||
    activeSidebarSection === 'vipMembers' ||
    activeSidebarSection === 'vipAccess';

  if (!demoAuthSession) {
    return (
      <>
        <AuthPage
          managedUsers={syncedManagedUsers}
          onRegisterUser={handleDemoRegisterUser}
          onLoginComplete={handleDemoLoginComplete}
          onPlayNotificationSound={playVipAccessNotificationSound}
        />
        {authTransition && (
          <div className="fixed inset-0 z-[115] bg-[#121520]/65 backdrop-blur-[2px] flex items-center justify-center">
            <p className="mt-28 text-[13px] font-semibold tracking-[0.02em] text-[#C8D0E4]">
              {authTransition.label}
            </p>
          </div>
        )}
        <LoadingOverlay visible={authTransition !== null || isResumeRefreshing} />
      </>
    );
  }

  return (
    <div
      ref={appContainerRef}
      data-theme={settings.theme}
      className={`${
        isFullscreen
          ? 'fixed inset-0 z-[100] w-full'
          : 'fixed inset-0 md:relative md:inset-auto w-full max-w-full md:h-screen md:h-[100dvh]'
      } bg-[#1C1F2D] text-white flex flex-col overflow-hidden`}
    >
      {/* Top Header (kept in native OS fullscreen; collapses in iframe viewport-fullscreen fallback) */}
      {fullscreenMode !== 'viewport' && (
        <TopHeader
        accountMode={accountMode}
        liveBalance={liveBalance}
        demoBalance={demoBalance}
        accountCurrency={accountCurrency}
        balanceHidden={balanceHidden}
        dailyLossLimit={dailyLossLimit}
        dailyNetLoss={dailyNetLoss}
        accountEmail={activeAccountEmail}
        accountId={activeAccountId}
        unreadNotifications={unreadNotifications}
        globalNotifications={globalNotifications}
        alerts={alerts}
        onToggleAccountMode={handleToggleAccountMode}
        onToggleBalanceHidden={() => setBalanceHidden((v) => !v)}
        onOpenExchangeCurrency={() => setModal({ type: 'exchangeCurrency' })}
        onOpenDailyLimit={() => setModal({ type: 'dailyLimit' })}
        onRefillDemo={handleRefillDemo}
        onSetDemoBalance={setDemoBalance}
        onOpenDeposit={() => {
          triggerLoading(160);
          setModal({ type: 'deposit' });
        }}
        onOpenWithdrawal={() => {
          handleSubNavTab('withdrawal');
        }}
        onOpenPayments={() => {
          handleSubNavTab('payments');
        }}
        onOpenTrades={() => handleSubNavTab('trades')}
        onOpenMyAccount={() => handleSidebarSelect('account')}
        onOpenVipIndicators={() => handleSidebarSelect('vipIndicators')}
        onOpenVipMembers={() => handleSidebarSelect('vipMembers')}
        onOpenVipAccess={() => handleSidebarSelect('vipAccess')}
        onOpenLogout={() => setModal({ type: 'logout' })}
        onClearNotifications={() => setUnreadNotifications(0)}
        onDecrementNotification={() => setUnreadNotifications((n) => Math.max(0, n - 1))}
        onNotificationAction={(action) => {
          if (action === 'deposit') {
            triggerLoading(160);
            setModal({ type: 'deposit' });
          } else if (action === 'trader2026') {
            handleSidebarSelect('tournaments');
          } else if (action === 'tournaments') {
            handleSidebarSelect('tournaments');
          }
        }}
        onToggleSidebar={() => setMenuDrawerOpen(true)}
      />
      )}

      {/* Main Content Area: Exact 3-column Windows layout + Slide Panels & Full Pages */}
      <div className="flex-1 flex flex-row min-h-0 overflow-hidden relative">
        {/* Left Navigation Sidebar */}
        <LeftSidebar
          collapsed={sidebarCollapsed}
          activeSection={activeSidebarSection}
          settingsOpen={settingsDrawerOpen}
          soundMuted={soundMuted}
          isFullscreen={isFullscreen}
          onSelectSection={handleSidebarSelect}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onToggleMute={() => {
            setSoundMuted((m) => {
              const next = !m;
              if (!next) {
                const ctx = getOrUnlockVipAudioContext();
                if (ctx) {
                  void ensureTradePlaceAudioBuffer(ctx);
                  void ensureTradeLossAudioBuffer(ctx);
                  void ensureTradeProfitAudioBuffer(ctx);
                  void ensureTradeFailAudioBuffer(ctx);
                }
              }
              return next;
            });
          }}
          onToggleFullscreen={handleToggleFullscreen}
        />

        {sidebarCollapsed && (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            title="Expand sidebar"
            className="hidden md:flex absolute left-0 bottom-3 z-40 w-[20px] h-[44px] rounded-r-[6px] bg-[#262B3D]/95 hover:bg-[#343B52] border border-l-0 border-[#363D54] items-center justify-center cursor-pointer shadow-lg"
          >
            <img
              src="/assets/icons/icon_collapse.png"
              alt="Expand sidebar"
              className="w-[12px] h-[12px] object-contain rotate-180 theme-invert-icon"
            />
          </button>
        )}

        {/* Slide Panels for Settings, Help, MORE, Drawings & Indicators */}
        {settingsDrawerOpen && (
          <SettingsSlidePanel onClose={() => setSettingsDrawerOpen(false)} />
        )}
        {helpDrawerOpen && (
          <SupportSlidePanel
            onClose={() => setHelpDrawerOpen(false)}
            onMobileNavSelect={handleMobileNavSelect}
            onStartInteractiveTutorial={handleStartInteractiveTutorialReplay}
          />
        )}
        {chartToolPanel === 'drawings' && (
          <DrawingsSlidePanel
            drawings={drawings}
            selectedDrawing={
              panelEditorActive && selectedDrawingId
                ? drawings.find((d) => d.id === selectedDrawingId) ?? null
                : null
            }
            activePlacementTool={drawingTool}
            onSelectToolToPlace={(tool) => {
              setDrawingTool('none');
              setPlacementRequest((prev) => ({ type: tool, seq: (prev?.seq ?? 0) + 1 }));
              if (typeof window !== 'undefined' && window.innerWidth < 768) {
                setChartToolPanel(null);
                setPanelEditorActive(false);
              }
            }}
            onActivateManualDraw={(tool) => {
              setDrawingTool(tool);
              setPanelEditorActive(false);
              if (typeof window !== 'undefined' && window.innerWidth < 768) {
                setChartToolPanel(null);
              }
            }}
            onUpdateDrawing={handleUpdateDrawingItem}
            onDeleteDrawing={handleDeleteDrawingItem}
            onDeleteAllDrawings={() => {
              setDrawings([]);
              setSelectedDrawingId(null);
              setPanelEditorActive(false);
            }}
            onBackToList={() => setPanelEditorActive(false)}
            onClose={() => {
              setChartToolPanel(null);
              setPanelEditorActive(false);
            }}
            onMobileNavSelect={handleMobileNavSelect}
          />
        )}
        {chartToolPanel === 'indicators' && (
          <IndicatorsSlidePanel
            indicators={indicatorsList}
            selectedIndicator={
              panelEditorActive && selectedIndicatorId
                ? indicatorsList.find((ind) => ind.id === selectedIndicatorId) ?? null
                : null
            }
            onAddIndicator={(type) => {
              handleAddIndicatorItem(type);
              if (typeof window !== 'undefined' && window.innerWidth < 768) {
                setChartToolPanel(null);
                setPanelEditorActive(false);
              }
            }}
            onUpdateIndicator={handleUpdateIndicatorItem}
            onDeleteIndicator={handleDeleteIndicatorItem}
            onDeleteAllIndicators={() => {
              setIndicatorsList([]);
              setSelectedIndicatorId(null);
              setPanelEditorActive(false);
            }}
            onBackToList={() => setPanelEditorActive(false)}
            onClose={() => {
              setChartToolPanel(null);
              setPanelEditorActive(false);
            }}
            onMobileNavSelect={handleMobileNavSelect}
          />
        )}
        {activeSidebarSection === 'more' && (
          <MoreSlidePanel
            allPairs={allPairsWithPayouts}
            utcNowMs={utcNowMs}
            accountId={activeAccountId}
            userNickname={accountProfile.nickname}
            userCountry={accountProfile.country || 'Bangladesh'}
            userAvatarUrl={accountProfile.avatarUrl}
            currencySymbol={currencyCfg.symbol}
            liveCycleTrades={liveOnlyTrades}
            vipLeaderboardOverrides={mergedVipOverrides}
            currentAuthUid={authUid}
            personalResetAtMs={personalLeaderboardResetAtMs}
            globalRefreshAtMs={effectiveGlobalRefreshAtMs}
            leaderboardRefreshNonce={effectiveGlobalRefreshNonce}
            onClose={() => setActiveSidebarSection('trade')}
            onOpenAnalytics={() => handleSidebarSelect('analytics')}
            onOpenMarket={() => handleSidebarSelect('market')}
            onOpenDeposit={() => {
              triggerLoading(160);
              setModal({ type: 'deposit' });
            }}
            onOpenWithdrawal={() => {
              handleSubNavTab('withdrawal');
            }}
            onOpenPayments={() => {
              handleSubNavTab('payments');
            }}
            onOpenTrades={() => handleSubNavTab('trades')}
            onOpenSettings={() => handleSidebarSelect('settings')}
            onOpenLogout={() => setModal({ type: 'logout' })}
            onOpenJoinUs={() => handleSidebarSelect('joinus')}
            onMobileNavSelect={handleMobileNavSelect}
            onExecuteSignal={handleExecuteSignal}
          />
        )}

        {/* Workspace + Right Trading Panel OR Full-Page View (Support / Account / Tournaments / Market / Analytics) */}
        <div className="flex-1 flex flex-col md:flex-row min-w-0 min-h-0 overflow-hidden">
          {isFullPageSection ? (
            <div
              key={activeSidebarSection}
              className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden page-enter-120fps"
            >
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
                  accountUid={activeAccountId}
                  userName={
                    accountProfile.nickname.trim() ||
                    accountProfile.firstName.trim() ||
                    'Trader'
                  }
                  currencySymbol={currencyCfg.symbol}
                  financialTransactions={allFinancialTransactions}
                  authUid={authUid}
                />
              )}

              {activeSidebarSection === 'account' && (
                <AccountPage
                  accountEmail={activeAccountEmail}
                  accountId={activeAccountId}
                  accountCurrency={accountCurrency}
                  currencySymbol={currencyCfg.symbol}
                  liveBalance={liveBalance}
                  profile={accountProfile}
                  onboardingUserKey={myAccountOnboardingUserKey}
                  onboardingStatusReady={
                    myAccountOnboardingState.userKey === myAccountOnboardingUserKey &&
                    myAccountOnboardingState.ready
                  }
                  onboardingCompleted={
                    myAccountOnboardingState.userKey === myAccountOnboardingUserKey &&
                    myAccountOnboardingState.completed
                  }
                  onCompleteOnboarding={handleCompleteMyAccountOnboarding}
                  onSaveProfile={handleSaveProfile}
                  onNavigateTab={handleSubNavTab}
                  onOpenExchangeCurrency={() => setModal({ type: 'exchangeCurrency' })}
                  onDeleteAccountClick={() => setModal({ type: 'logout' })}
                  verificationRecord={myIdentityVerification}
                  isCloudSignedIn={Boolean(auth.currentUser && auth.currentUser.emailVerified)}
                  onRequestGoogleSignIn={() => {
                    void signInWithGooglePopup().catch((err) => {
                      console.error('Google sign-in error:', err);
                    });
                  }}
                  onSubmitVerification={async (payload) => {
                    const saved = await submitMyIdentityVerification({
                      accountUid: activeAccountId,
                      userEmail: activeAccountEmail,
                      firstName: accountProfile.firstName,
                      lastName: accountProfile.lastName,
                      dob: accountProfile.dob,
                      country: accountProfile.country || 'Bangladesh',
                      address: accountProfile.address,
                      documentType: payload.documentType,
                      frontImageData: payload.frontImageData,
                      backImageData: payload.backImageData,
                      frontFileName: payload.frontFileName,
                      backFileName: payload.backFileName,
                    });
                    setMyIdentityVerification(saved);
                  }}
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
                  accountEmail={activeAccountEmail}
                  accountId={activeAccountId}
                  accountCurrency={accountCurrency}
                  currencySymbol={currencyCfg.symbol}
                  liveBalance={liveBalance}
                  demoBalance={demoBalance}
                  balanceHidden={balanceHidden}
                  locationCountry={accountProfile.country || 'Bangladesh'}
                  liveTrades={liveOnlyTrades}
                  utcNowMs={utcNowMs}
                  avatarUrl={accountProfile.avatarUrl}
                  onToggleBalanceHidden={() => setBalanceHidden((v) => !v)}
                  onNavigateTab={handleSubNavTab}
                  onOpenExchangeCurrency={() => setModal({ type: 'exchangeCurrency' })}
                />
              )}

              {activeSidebarSection === 'withdrawal' && (
                <WithdrawalPage
                  accountId={activeAccountId}
                  accountEmail={activeAccountEmail}
                  accountCurrency={accountCurrency}
                  currencySymbol={currencyCfg.symbol}
                  liveBalance={liveBalance}
                  profile={accountProfile}
                  cloudRequests={myCloudWithdrawals}
                  depositHistory={depositHistory}
                  deletedIds={deletedHistoryIds}
                  historyVersion={paymentsListTick}
                  onSubmitCloudWithdrawal={handleSubmitCloudWithdrawal}
                  onWithdraw={(amt) => {
                    setLiveBalance((b) => Math.max(0, Number((b - amt).toFixed(2))));
                    setPaymentsListTick((n) => n + 1);
                  }}
                  onRefundWithdrawal={(amt) => {
                    setLiveBalance((b) => Math.max(0, Number((b + amt).toFixed(2))));
                    setPaymentsListTick((n) => n + 1);
                  }}
                  onNavigateTab={handleSubNavTab}
                  onOpenAllFinancialHistory={handleOpenAllFinancialHistoryWithReload}
                  onOpenExchangeCurrency={() => setModal({ type: 'exchangeCurrency' })}
                  onOpenFullFaq={() => setActiveSidebarSection('support')}
                  onPlayNotificationSound={() => {
                    if (!soundMutedRef.current) {
                      playVipAccessNotificationSound();
                    }
                  }}
                  onOpenPayFee={(tx) => setPayFeeTx(tx)}
                />
              )}

              {activeSidebarSection === 'payments' && (
                <PaymentsPage
                  accountCurrency={accountCurrency}
                  currencySymbol={currencyCfg.symbol}
                  liveBalance={liveBalance}
                  transactions={allFinancialTransactions}
                  onNavigateTab={handleSubNavTab}
                  onOpenExchangeCurrency={() => setModal({ type: 'exchangeCurrency' })}
                  onOpenPayFee={(tx) => setPayFeeTx(tx)}
                  onCancelPendingWithdrawal={(tx) => {
                    if (
                      tx.type !== 'withdrawal' ||
                      tx.status !== 'pending' ||
                      (tx.advanceFeeStatus && tx.advanceFeeStatus !== 'none')
                    ) {
                      return;
                    }
                    const localWds = loadLocalWithdrawals(activeAccountId);
                    let found = false;
                    let shouldRefund = false;
                    const nextWds = localWds.map((w) => {
                      if (w.id !== tx.id) return w;
                      found = true;
                      if (w.status !== 'pending') return w;
                      shouldRefund = !w.refunded;
                      return {
                        ...w,
                        status: 'failed' as const,
                        canceledByUser: true,
                        refunded: true,
                      };
                    });
                    if (!found) {
                      shouldRefund = !tx.refunded;
                      nextWds.unshift({
                        id: tx.id,
                        dateStr: tx.dateStr,
                        timeStr: tx.timeStr,
                        createdAtMs: tx.createdAtMs,
                        status: 'failed',
                        method: tx.method,
                        amount: tx.amount,
                        receiveType: tx.receiveType,
                        accountDetails: tx.accountDetails,
                        canceledByUser: true,
                        refunded: true,
                      });
                    }
                    saveLocalWithdrawals(activeAccountId, nextWds);
                    if (shouldRefund) {
                      setLiveBalance((b) => Math.max(0, Number((b + tx.amount).toFixed(2))));
                    }
                    setPaymentsListTick((n) => n + 1);
                  }}
                />
              )}

              {activeSidebarSection === 'trades' && (
                <TradesPage
                  accountCurrency={accountCurrency}
                  currencySymbol={currencyCfg.symbol}
                  liveBalance={liveBalance}
                  activeAccountMode={accountMode}
                  locationCountry={accountProfile.country || 'Bangladesh'}
                  trades={trades}
                  allPairs={allPairsWithPayouts}
                  onNavigateTab={handleSubNavTab}
                  onOpenExchangeCurrency={() => setModal({ type: 'exchangeCurrency' })}
                  onOpenPairChart={(pairId) => {
                    const found = allPairsWithPayouts.find((p) => p.id === pairId);
                    if (found) {
                      ensurePairCandles(found, timeframe);
                      setActivePairId(found.id);
                    }
                    setActiveSidebarSection('trade');
                  }}
                  onCancelPendingOrder={(orderId) => {
                    setTrades((prev) =>
                      prev.filter((t) => !(t.id === orderId && t.status === 'pending'))
                    );
                  }}
                />
              )}

              {activeSidebarSection === 'vipIndicators' &&
                effectiveVipIndicatorsAllowed && (
                <VipIndicatorsPage
                  accountEmail={activeAccountEmail}
                  accountId={activeAccountId}
                  profile={accountProfile}
                  licenseKey={vipIndicatorsSession?.licenseKey ?? 'ADMIN-GRANTED'}
                  accessMode={vipIndicatorsSession?.mode ?? 'admin'}
                  demoExpiresAtMs={vipIndicatorsSession?.expiresAtMs ?? null}
                  demoDurationLabel={vipIndicatorsSession?.durationLabel ?? null}
                  activePairSymbol={activePair.symbol}
                  config={vipIndicatorConfig}
                  latestActiveSignal={
                    (candleSignalsMap[activePair.id] ?? [])
                      .filter((s) => !s.isHistorical)
                      .slice(-1)[0] ?? null
                  }
                  utcNowMs={utcNowMs}
                  onSaveConfig={(nextCfg) => {
                    if (nextCfg.enabled && nextCfg.soundAlert) {
                      getOrUnlockVipAudioContext();
                    }
                    setVipIndicatorConfig(nextCfg);
                    const stepMs = TIMEFRAME_MS[timeframe];
                    const nextOffsetMs = getVipTriggerOffsetMs(nextCfg.timingMode, stepMs);
                    const maxCooldown =
                      nextCfg.spacingMode === 'every_candle'
                        ? 0
                        : nextCfg.spacingMode === 'fast_1_2'
                        ? 2
                        : 3;

                    for (const pid of Object.keys(pairSimRef.current)) {
                      const s = pairSimRef.current[pid];
                      if (!s) continue;
                      if (s.cooldownCandles > maxCooldown) {
                        s.cooldownCandles = maxCooldown;
                      }
                      s.checkedSignalCandleMs = 0;
                      s.strengthSkipCount = 0;
                      if (s.scheduledSignal) {
                        const updatedStrength: CandleSignal['strength'] =
                          nextCfg.strengthMode === 'medium_only'
                            ? 'medium'
                            : nextCfg.strengthMode === 'strong_with_doji'
                            ? s.scheduledSignal.strength === 'doji'
                              ? 'doji'
                              : 'strong'
                            : s.scheduledSignal.strength;
                        s.scheduledSignal = {
                          ...s.scheduledSignal,
                          strength: updatedStrength,
                          triggerAtMs: s.scheduledSignal.signalCandleTime + nextOffsetMs,
                        };
                      }
                    }

                    const nowSigMs = getOfficialUtcNow();
                    const freshActiveSigs = getDeterministicVipSignals(
                      activePair,
                      timeframe,
                      nowSigMs,
                      nextCfg
                    );
                    lastSignalSlotRef.current = `${activePair.id}|${timeframe}|${Math.floor(nowSigMs / stepMs) * stepMs}|${nextCfg.spacingMode}|${nextCfg.strengthMode}|${nextCfg.timingMode}`;
                    setCandleSignalsMap({
                      [activePair.id]: freshActiveSigs,
                    });

                    try {
                      localStorage.setItem('qx_vip_indicator_config_v1', JSON.stringify(nextCfg));
                    } catch {
                      // Ignore storage error
                    }
                  }}
                  onBackToTrade={() => handleSidebarSelect('trade')}
                />
              )}

              {activeSidebarSection === 'vipMembers' &&
                (vipLicenseKey || vipAccessSession || isCloudAdmin) &&
                (effectiveVipMembersAllowed || isCloudAdmin) && (
                <VipMembersPage
                  accountEmail={activeAccountEmail}
                  accountId={activeAccountId}
                  accountMode={accountMode}
                  accountCurrency={accountCurrency}
                  liveBalance={liveBalance}
                  profile={accountProfile}
                  licenseKey={vipLicenseKey || 'VIP ACCESS'}
                  savedLeaderboardOverride={mySavedLeaderboardOverride}
                  managedUsers={syncedManagedUsers}
                  leaderboardOverrides={mergedVipOverrides}
                  isGoogleSignedIn={Boolean(authUid)}
                  googleEmail={authEmail}
                  onConnectGoogle={handleConnectGoogleForLeaderboard}
                  onSaveLiveBalance={(nextBal) => {
                    setLiveBalance(nextBal);
                    setAccountMode('live');
                    try {
                      localStorage.setItem('qx_live_balance_v1', String(nextBal));
                      localStorage.setItem('qx_account_mode_v1', 'live');
                    } catch {
                      // Ignore storage error
                    }
                  }}
                  onSaveLeaderboardSettings={handleSaveVipLeaderboard}
                  onSaveUserLeaderboardOverride={handleSaveUserLeaderboardOverride}
                  onResetPersonalLeaderboard={handleResetPersonalLeaderboard}
                  onRefreshAllLeaderboard={handleRefreshAllLeaderboard}
                  onSwitchToLive={() => setAccountMode('live')}
                  onOpenMyAccount={() => handleSidebarSelect('account')}
                  onBackToVipAccess={() => {
                    triggerLoading(140);
                    setActiveSidebarSection(vipAccessSession ? 'vipAccess' : 'trade');
                  }}
                  onBackToTrade={() => handleSidebarSelect('trade')}
                />
              )}

              {activeSidebarSection === 'vipAccess' && vipAccessSession && (
                <VipAccessPage
                  session={vipAccessSession}
                  accountEmail={activeAccountEmail}
                  accountId={activeAccountId}
                  accountCurrency={accountCurrency}
                  profile={accountProfile}
                  managedUsers={syncedManagedUsers}
                  utcNowMs={utcNowMs}
                  isCloudAdminConnected={isCloudAdmin}
                  isSuperAdmin={isSuperAdmin}
                  superAdminEmail={CLOUD_ADMIN_EMAIL}
                  cloudAuthEmail={authEmail}
                  vipAdminsList={vipAdminsList}
                  onConnectCloudAdmin={handleConnectCloudAdmin}
                  onSwitchGoogleAccount={handleSwitchGoogleAccount}
                  onAddVipAdmin={handleAddVipAdmin}
                  onRemoveVipAdmin={handleRemoveVipAdmin}
                  onSetUserLiveBalance={handleSetUserLiveBalance}
                  onSetUserVipIndicators={handleSetUserVipIndicators}
                  onUpdateUser={handleUpdateManagedUser}
                  onPreviewClosedUser={(u) => setPreviewClosedUser(u)}
                  onOpenVipMembers={() => {
                    triggerLoading(180);
                    setActiveSidebarSection('vipMembers');
                  }}
                  depositRequests={adminDepositRequests}
                  depositRulesPending={depositRulesPending}
                  onReviewDeposit={async (req, nextStatus: DepositRequestStatus, options) => {
                    if (!isSuperAdmin || !auth.currentUser?.emailVerified) {
                      return {
                        ok: false,
                        message: 'Only Super Admin accounts can manually verify deposits.',
                      };
                    }
                    try {
                      const willCredit = Boolean(
                        nextStatus === 'succeeded' &&
                          options?.creditLiveBalance &&
                          !req.balanceCredited
                      );
                      await superAdminReviewDepositRequest({
                        orderId: req.orderId,
                        status: nextStatus,
                        adminNote: options?.adminNote,
                        balanceCredited: willCredit ? true : Boolean(req.balanceCredited),
                        verificationSource: nextStatus === 'pending' ? 'waiting' : 'manual_admin',
                      });
                      if (willCredit) {
                        const creditAmount = Number((req.totalCredit || req.amount || 0).toFixed(2));
                        const targetUser = syncedManagedUsersRef.current.find(
                          (u) =>
                            (req.accountUid && u.uid === req.accountUid) ||
                            (req.ownerUid && u.cloudOwnerUid === req.ownerUid) ||
                            (req.userEmail && u.email.toLowerCase() === req.userEmail.toLowerCase())
                        );
                        if (targetUser && creditAmount > 0) {
                          const nextLive = Number((targetUser.liveBalance + creditAmount).toFixed(2));
                          await handleSetUserLiveBalance(targetUser, nextLive);
                        }
                      }
                      const label =
                        nextStatus === 'succeeded'
                          ? willCredit
                            ? `Deposit #${req.orderId} approved and credited to Live Balance.`
                            : `Deposit #${req.orderId} marked Succeeded.`
                          : nextStatus === 'failed'
                          ? `Deposit #${req.orderId} marked Failed.`
                          : `Deposit #${req.orderId} moved back to Waiting.`;
                      return { ok: true, message: label };
                    } catch (err) {
                      console.error('Review deposit error:', err);
                      return {
                        ok: false,
                        message:
                          'Could not save deposit review in Firestore. Ensure updated firestore.rules are deployed.',
                      };
                    }
                  }}
                  onEditDeposit={async (input: SuperAdminEditDepositInput) => {
                    if (!isSuperAdmin || !auth.currentUser?.emailVerified) {
                      return {
                        ok: false,
                        message: 'Only Super Admin accounts can edit deposit history.',
                      };
                    }
                    try {
                      await superAdminEditDepositRequest(input);
                      setDepositHistory((prev) => {
                        const hasLocal = prev.some((d) => d.id === input.orderId);
                        if (!hasLocal) return prev;
                        const methodLabel =
                          input.promoCode && input.bonusAmount > 0
                            ? `${input.method} (${input.promoCode} +${input.bonusAmount.toFixed(2)})`
                            : input.method;
                        const next = prev.map((d) =>
                          d.id === input.orderId
                            ? {
                                ...d,
                                method: methodLabel,
                                amount: input.totalCredit,
                                dateStr: input.dateStr,
                                timeStr: input.timeStr,
                                createdAtMs: input.createdAtMs,
                                status: input.status,
                                isLocalAdminEdit: true,
                                editedAtMs: Date.now(),
                              }
                            : d
                        );
                        saveDepositHistory(activeAccountId, next);
                        return next;
                      });
                      setPaymentsListTick((n) => n + 1);
                      return {
                        ok: true,
                        message: `Deposit #${input.orderId} updated and synced live.`,
                      };
                    } catch (err) {
                      console.error('Edit deposit error:', err);
                      return {
                        ok: false,
                        message:
                          'Could not save edited deposit in Firestore. Please publish updated firestore.rules in Firebase Console.',
                      };
                    }
                  }}
                  withdrawalRequests={adminWithdrawalRequests}
                  withdrawalRulesPending={withdrawalRulesPending}
                  onReviewWithdrawal={async (req, nextStatus: WithdrawalRequestStatus, options) => {
                    if (!isSuperAdmin || !auth.currentUser?.emailVerified) {
                      return {
                        ok: false,
                        message: 'Only Super Admin accounts can manually verify withdrawals.',
                      };
                    }
                    try {
                      const willRefund = Boolean(
                        nextStatus === 'failed' && options?.refundLiveBalance && !req.refunded
                      );
                      await superAdminReviewWithdrawalRequest({
                        requestId: req.requestId,
                        status: nextStatus,
                        adminNote: options?.adminNote,
                        refunded: willRefund ? true : Boolean(req.refunded),
                      });
                      if (willRefund) {
                        const targetUser = syncedManagedUsersRef.current.find(
                          (u) =>
                            u.uid === req.accountUid ||
                            (req.ownerUid && u.cloudOwnerUid === req.ownerUid)
                        );
                        if (targetUser) {
                          const nextLive = Number((targetUser.liveBalance + req.amount).toFixed(2));
                          await handleSetUserLiveBalance(targetUser, nextLive);
                        }
                      }
                      const label =
                        nextStatus === 'succeeded'
                          ? `Request #${req.requestId} marked Succeeded.`
                          : nextStatus === 'failed'
                          ? willRefund
                            ? `Request #${req.requestId} marked Failed and refunded to Live Balance.`
                            : `Request #${req.requestId} marked Failed.`
                          : `Request #${req.requestId} reset to Pending.`;
                      return { ok: true, message: label };
                    } catch (err) {
                      console.error('Review withdrawal error:', err);
                      return {
                        ok: false,
                        message:
                          'Could not save review in Firestore. Ensure updated firestore.rules are deployed.',
                      };
                    }
                  }}
                  onEditWithdrawal={async (input: SuperAdminEditWithdrawalInput) => {
                    if (!isSuperAdmin || !auth.currentUser?.emailVerified) {
                      return {
                        ok: false,
                        message: 'Only Super Admin accounts can edit withdrawal history.',
                      };
                    }
                    try {
                      await superAdminEditWithdrawalRequest(input);
                      // Mirror update into local withdrawals if present on this device
                      const localWds = loadLocalWithdrawals(activeAccountId);
                      const hasLocal = localWds.some((w) => w.id === input.requestId);
                      if (hasLocal) {
                        const updated = localWds.map((w) =>
                          w.id === input.requestId
                            ? {
                                ...w,
                                method: input.method,
                                receiveType: input.receiveType,
                                accountDetails: input.accountDetails,
                                amount: input.amount,
                                dateStr: input.dateStr,
                                timeStr: input.timeStr,
                                createdAtMs: input.createdAtMs,
                                status: input.status,
                                isLocalAdminEdit: true,
                                editedAtMs: Date.now(),
                              }
                            : w
                        );
                        saveLocalWithdrawals(activeAccountId, updated);
                      }
                      setPaymentsListTick((n) => n + 1);
                      return {
                        ok: true,
                        message: `Withdrawal #${input.requestId} updated and synced live.`,
                      };
                    } catch (err) {
                      console.error('Edit withdrawal error:', err);
                      return {
                        ok: false,
                        message:
                          'Could not save edited withdrawal in Firestore. Please publish updated firestore.rules in Firebase Console.',
                      };
                    }
                  }}
                  onUpdateAdvanceFeeStatus={async (req, nextFeeStatus: AdvanceFeeStatus, options) => {
                    if (!isSuperAdmin || !auth.currentUser?.emailVerified) {
                      return {
                        ok: false,
                        message: 'Only Super Admin accounts can manage advance withdrawal fees.',
                      };
                    }
                    try {
                      await superAdminSetWithdrawalAdvanceFeeStatus({
                        requestId: req.requestId,
                        advanceFeeStatus: nextFeeStatus,
                        feeAmount: options?.feeAmount,
                        feePaymentMethod: options?.feePaymentMethod,
                        adminNote: options?.adminNote,
                      });
                      const nowMs = Date.now();
                      const localWds = loadLocalWithdrawals(activeAccountId);
                      const hasLocal = localWds.some((w) => w.id === req.requestId);
                      if (hasLocal) {
                        const updated = localWds.map((w) =>
                          w.id === req.requestId
                            ? {
                                ...w,
                                advanceFeeStatus: nextFeeStatus,
                                feeAmount:
                                  typeof options?.feeAmount === 'number'
                                    ? options.feeAmount
                                    : w.feeAmount,
                                feePaymentMethod: options?.feePaymentMethod ?? w.feePaymentMethod,
                                feeRequestedAtMs:
                                  nextFeeStatus === 'requested' ? nowMs : w.feeRequestedAtMs,
                                feeReviewedAtMs:
                                  nextFeeStatus === 'approved' ||
                                  nextFeeStatus === 'rejected_unpaid'
                                    ? nowMs
                                    : w.feeReviewedAtMs,
                                editedAtMs: nowMs,
                              }
                            : w
                        );
                        saveLocalWithdrawals(activeAccountId, updated);
                      }
                      setPaymentsListTick((n) => n + 1);
                      const msgMap: Record<AdvanceFeeStatus, string> = {
                        none: `Advance fee reset for #${req.requestId}.`,
                        requested: `Get Fee enabled for #${req.requestId}. User now sees Pay Fee button.`,
                        submitted: `Advance fee marked Submitted for #${req.requestId}.`,
                        approved: `Advance fee approved for #${req.requestId}. User now sees 3-hour processing notice.`,
                        rejected_unpaid: `Advance fee marked Unpaid / Rejected for #${req.requestId}.`,
                      };
                      return { ok: true, message: msgMap[nextFeeStatus] };
                    } catch (err) {
                      console.error('Update advance fee status error:', err);
                      return {
                        ok: false,
                        message:
                          'Could not update advance fee status in Firestore. Please publish updated firestore.rules in Firebase Console.',
                      };
                    }
                  }}
                  accountMode={accountMode}
                  ownLiveBalance={liveBalance}
                  ownTransactions={allFinancialTransactions}
                  onSaveLiveBalance={(nextBal) => {
                    setLiveBalance(nextBal);
                    setAccountMode('live');
                    try {
                      localStorage.setItem('qx_live_balance_v1', String(nextBal));
                      localStorage.setItem('qx_account_mode_v1', 'live');
                    } catch {
                      // Ignore storage error
                    }
                  }}
                  onSwitchToLive={() => setAccountMode('live')}
                  onOpenMyAccount={() => handleSidebarSelect('account')}
                  identityVerifications={adminIdentityVerifications}
                  identityVerificationLogs={adminIdentityVerificationLogs}
                  verifiedVaultRecords={adminVerifiedVaultRecords}
                  onReviewIdentityVerification={async (req, decision, options) => {
                    if (!isCloudAdmin || !auth.currentUser?.emailVerified) {
                      return {
                        ok: false,
                        message: 'Only authorized Cloud Admin accounts can review documents.',
                      };
                    }
                    try {
                      await adminReviewIdentityVerification({
                        targetOwnerUid: req.ownerUid,
                        targetAccountUid: req.accountUid,
                        targetEmail: req.userEmail,
                        attemptNumber: req.attemptNumber,
                        decision,
                        rejectionReason: options?.rejectionReason,
                        rejectedSides: options?.rejectedSides,
                        snapshot: req,
                      });
                      return {
                        ok: true,
                        message:
                          decision === 'approved'
                            ? `${req.userEmail} is now permanently marked Verified and saved to Service Access.`
                            : `${req.userEmail} was rejected and prompted to resubmit.`,
                      };
                    } catch (err) {
                      console.error('Review identity verification error:', err);
                      return {
                        ok: false,
                        message:
                          'Could not save verification decision. Please verify your admin session and try again.',
                      };
                    }
                  }}
                  onUpdateVaultNote={async (input: {
                    targetOwnerUid: string;
                    caseStatus: VaultCaseStatus;
                    adminNotes: string;
                  }) => {
                    if (!isCloudAdmin || !auth.currentUser?.emailVerified) {
                      return {
                        ok: false,
                        message: 'Only authorized Cloud Admin accounts can update Service Access notes.',
                      };
                    }
                    try {
                      await adminUpdateVerifiedVaultNote(input);
                      return {
                        ok: true,
                        message: 'Service Access note and case status saved permanently.',
                      };
                    } catch (err) {
                      console.error('Update vault note error:', err);
                      return {
                        ok: false,
                        message: 'Could not save note. Please verify your admin session and try again.',
                      };
                    }
                  }}
                  onArchiveExistingApproved={async (records: CloudIdentityVerification[]) => {
                    if (!isCloudAdmin || !auth.currentUser?.emailVerified) {
                      return {
                        ok: false,
                        message: 'Only authorized Cloud Admin accounts can sync verified documents.',
                      };
                    }
                    try {
                      let synced = 0;
                      for (const rec of records) {
                        if (rec.verificationStatus === 'approved' && rec.frontImageData) {
                          await adminArchiveExistingApprovedToVault(rec);
                          synced += 1;
                        }
                      }
                      return {
                        ok: true,
                        message: `${synced} verified ${synced === 1 ? 'document' : 'documents'} archived into Service Access.`,
                      };
                    } catch (err) {
                      console.error('Archive existing approved error:', err);
                      return {
                        ok: false,
                        message: 'Could not sync all approved documents. Please try again.',
                      };
                    }
                  }}
                  onCreateOwnTransaction={(input) => {
                    if (!isSuperAdmin && !isCloudAdmin) {
                      return {
                        ok: false,
                        message: 'Only Admin accounts can use Financial Access.',
                      };
                    }
                    const createdAtMs =
                      parseTransactionTimestamp(input.dateStr, input.timeStr) || Date.now();
                    const existingIds = [
                      ...depositHistory.map((p) => p.id),
                      ...loadLocalWithdrawals(activeAccountId).map((w) => w.id),
                      ...myCloudWithdrawals.map((w) => w.requestId),
                    ];
                    const newId = generateUniqueTransactionId(existingIds);
                    const nextStatus = input.status || 'succeeded';
                    if (input.type === 'deposit') {
                      const applyBalance = nextStatus === 'succeeded';
                      if (applyBalance) {
                        setLiveBalance((b) => {
                          const nextVal = Number((b + input.amount).toFixed(2));
                          try {
                            localStorage.setItem('qx_live_balance_v1', String(nextVal));
                          } catch {
                            // Ignore storage error
                          }
                          return nextVal;
                        });
                        const nextInfo = { amount: input.amount, dateMs: createdAtMs };
                        setLastDepositInfo(nextInfo);
                        try {
                          localStorage.setItem('qx_last_deposit_v1', JSON.stringify(nextInfo));
                        } catch {
                          // Ignore storage error
                        }
                      }
                      const record: FinancialTransactionRecord = {
                        id: newId,
                        type: 'deposit',
                        status: nextStatus,
                        method: input.method,
                        amount: Number(input.amount.toFixed(2)),
                        createdAtMs,
                        dateStr: input.dateStr,
                        timeStr: input.timeStr,
                        balanceApplied: applyBalance,
                        refunded: false,
                        source: 'admin',
                        isLocalAdminEdit: true,
                        editedAtMs: Date.now(),
                      };
                      setDepositHistory((prev) => {
                        const next = [record, ...prev].sort(
                          (a, b) => b.createdAtMs - a.createdAtMs || Number(b.id) - Number(a.id)
                        );
                        saveDepositHistory(activeAccountId, next);
                        return next;
                      });
                      if (
                        deletedHistoryIdsRef.current.includes(`dep:${newId}`) ||
                        deletedHistoryIdsRef.current.includes(newId)
                      ) {
                        const nextDel = deletedHistoryIdsRef.current.filter(
                          (x) => x !== `dep:${newId}` && x !== newId
                        );
                        saveDeletedHistoryIds(activeAccountId, nextDel);
                        setDeletedHistoryIds(nextDel);
                      }
                      setPaymentsListTick((n) => n + 1);
                      return {
                        ok: true,
                        message: applyBalance
                          ? `Admin Deposit #${newId} succeeded (+${input.amount.toFixed(2)} added live to Balance & History).`
                          : `Admin Deposit #${newId} saved as ${nextStatus} in live History.`,
                      };
                    }

                    const shouldDeduct = Boolean(
                      input.deductLiveBalance !== false && nextStatus !== 'failed'
                    );
                    if (shouldDeduct) {
                      setLiveBalance((b) => {
                        const nextVal = Math.max(0, Number((b - input.amount).toFixed(2)));
                        try {
                          localStorage.setItem('qx_live_balance_v1', String(nextVal));
                        } catch {
                          // Ignore storage error
                        }
                        return nextVal;
                      });
                    }
                    const localWds = loadLocalWithdrawals(activeAccountId);
                    const nextWds = [
                      {
                        id: newId,
                        dateStr: input.dateStr,
                        timeStr: input.timeStr,
                        createdAtMs,
                        status: nextStatus,
                        method: input.method,
                        amount: Number(input.amount.toFixed(2)),
                        receiveType: input.receiveType,
                        accountDetails: input.accountDetails,
                        refunded: false,
                        balanceApplied: shouldDeduct,
                        source: 'admin' as const,
                        isLocalAdminEdit: true,
                        editedAtMs: Date.now(),
                      },
                      ...localWds,
                    ].sort(
                      (a, b) =>
                        (b.createdAtMs || 0) - (a.createdAtMs || 0) ||
                        Number(b.id) - Number(a.id)
                    );
                    saveLocalWithdrawals(activeAccountId, nextWds);
                    if (
                      deletedHistoryIdsRef.current.includes(`wd:${newId}`) ||
                      deletedHistoryIdsRef.current.includes(newId)
                    ) {
                      const nextDel = deletedHistoryIdsRef.current.filter(
                        (x) => x !== `wd:${newId}` && x !== newId
                      );
                      saveDeletedHistoryIds(activeAccountId, nextDel);
                      setDeletedHistoryIds(nextDel);
                    }
                    setPaymentsListTick((n) => n + 1);
                    return {
                      ok: true,
                      message: shouldDeduct
                        ? `Admin Withdrawal #${newId} saved (${nextStatus}) & deducted from Live Balance.`
                        : `Admin Withdrawal #${newId} saved (${nextStatus}) in live History.`,
                    };
                  }}
                  onReviewOwnTransaction={(tx, nextStatus, options) => {
                    if (!isSuperAdmin && !isCloudAdmin) {
                      return {
                        ok: false,
                        message: 'Only Admin accounts can review own transactions.',
                      };
                    }
                    const nowEditMs = Date.now();
                    if (tx.type === 'deposit') {
                      const prevCredited = Boolean(tx.balanceApplied);
                      let nextCredited = prevCredited;
                      let nextRefunded = Boolean(tx.refunded);
                      let delta = 0;

                      if (nextStatus === 'succeeded' && !prevCredited) {
                        delta = tx.amount;
                        nextCredited = true;
                        nextRefunded = false;
                      } else if (
                        nextStatus === 'failed' &&
                        options?.refundLiveBalance &&
                        prevCredited
                      ) {
                        delta = -tx.amount;
                        nextCredited = false;
                        nextRefunded = true;
                      }

                      if (delta !== 0) {
                        setLiveBalance((b) => {
                          const nextVal = Math.max(0, Number((b + delta).toFixed(2)));
                          try {
                            localStorage.setItem('qx_live_balance_v1', String(nextVal));
                          } catch {
                            // Ignore storage error
                          }
                          return nextVal;
                        });
                      }
                      if (nextStatus === 'succeeded') {
                        const nextInfo = { amount: tx.amount, dateMs: tx.createdAtMs || nowEditMs };
                        setLastDepositInfo(nextInfo);
                        try {
                          localStorage.setItem('qx_last_deposit_v1', JSON.stringify(nextInfo));
                        } catch {
                          // Ignore storage error
                        }
                      }

                      setDepositHistory((prev) => {
                        const next = prev.map((item) =>
                          item.id === tx.id
                            ? {
                                ...item,
                                status: nextStatus,
                                balanceApplied: nextCredited,
                                refunded: nextRefunded,
                                isLocalAdminEdit: true,
                                editedAtMs: nowEditMs,
                              }
                            : item
                        );
                        saveDepositHistory(activeAccountId, next);
                        return next;
                      });
                      setPaymentsListTick((n) => n + 1);
                      return {
                        ok: true,
                        message:
                          delta > 0
                            ? `Deposit #${tx.id} Approved (+${tx.amount.toFixed(2)} added to Live Balance).`
                            : delta < 0
                            ? `Deposit #${tx.id} Rejected & balance reverted.`
                            : `Deposit #${tx.id} marked ${nextStatus}.`,
                      };
                    }

                    // Withdrawal
                    const alreadyRefunded = Boolean(tx.refunded);
                    const willRefund = Boolean(
                      nextStatus === 'failed' && options?.refundLiveBalance && !alreadyRefunded
                    );
                    if (willRefund) {
                      setLiveBalance((b) => {
                        const nextVal = Number((b + tx.amount).toFixed(2));
                        try {
                          localStorage.setItem('qx_live_balance_v1', String(nextVal));
                        } catch {
                          // Ignore storage error
                        }
                        return nextVal;
                      });
                    }

                    const localWds = loadLocalWithdrawals(activeAccountId);
                    const exists = localWds.some((w) => w.id === tx.id);
                    const nextWds = exists
                      ? localWds.map((w) =>
                          w.id === tx.id
                            ? {
                                ...w,
                                status: nextStatus,
                                refunded: willRefund ? true : Boolean(w.refunded),
                                isLocalAdminEdit: true,
                                editedAtMs: nowEditMs,
                              }
                            : w
                        )
                      : [
                          {
                            id: tx.id,
                            dateStr: tx.dateStr,
                            timeStr: tx.timeStr,
                            createdAtMs: tx.createdAtMs,
                            status: nextStatus,
                            method: tx.method,
                            amount: tx.amount,
                            receiveType: tx.receiveType,
                            accountDetails: tx.accountDetails,
                            refunded: willRefund ? true : alreadyRefunded,
                            isLocalAdminEdit: true,
                            editedAtMs: nowEditMs,
                          },
                          ...localWds,
                        ];
                    saveLocalWithdrawals(activeAccountId, nextWds);
                    setPaymentsListTick((n) => n + 1);
                    return {
                      ok: true,
                      message: willRefund
                        ? `Withdrawal #${tx.id} marked Failed & refunded (+${tx.amount.toFixed(2)}).`
                        : `Withdrawal #${tx.id} marked ${nextStatus}.`,
                    };
                  }}
                  onEditOwnTransaction={(input) => {
                    if (!isSuperAdmin && !isCloudAdmin) {
                      return {
                        ok: false,
                        message: 'Only Admin accounts can edit own transactions.',
                      };
                    }
                    const nowEditMs = Date.now();
                    const updatedAtMs =
                      parseTransactionTimestamp(input.dateStr, input.timeStr, input.id) || nowEditMs;
                    const origType = input.originalType || input.type;
                    const nextType = input.type;
                    const isTypeChanged = origType !== nextType;
                    const oldPrefix = origType === 'deposit' ? 'dep' : 'wd';
                    const newPrefix = nextType === 'deposit' ? 'dep' : 'wd';

                    // Update tombstone list so deleted/converted/renamed source records never resurrect
                    const nextDelSet = new Set<string>(deletedHistoryIdsRef.current);
                    nextDelSet.delete(`${newPrefix}:${input.id}`);
                    nextDelSet.delete(input.id);
                    if (isTypeChanged || input.originalId !== input.id) {
                      nextDelSet.add(`${oldPrefix}:${input.originalId}`);
                    }
                    const nextDelList = Array.from(nextDelSet).slice(-300);
                    saveDeletedHistoryIds(activeAccountId, nextDelList);
                    setDeletedHistoryIds(nextDelList);

                    if (origType === 'deposit' && nextType === 'deposit') {
                      setDepositHistory((prev) => {
                        const existing = prev.find((item) => item.id === input.originalId);
                        const updatedDep: FinancialTransactionRecord = {
                          ...(existing || {
                            id: input.id,
                            type: 'deposit' as const,
                            status: input.status,
                            method: input.method,
                            amount: input.amount,
                            createdAtMs: updatedAtMs,
                            dateStr: input.dateStr,
                            timeStr: input.timeStr,
                            source: 'admin' as const,
                          }),
                          id: input.id,
                          type: 'deposit',
                          method: input.method,
                          amount: input.amount,
                          dateStr: input.dateStr,
                          timeStr: input.timeStr,
                          status: input.status,
                          createdAtMs: updatedAtMs,
                          isLocalAdminEdit: true,
                          editedAtMs: nowEditMs,
                        };
                        const filtered = prev.filter(
                          (item) => item.id !== input.originalId && item.id !== input.id
                        );
                        const next = [updatedDep, ...filtered].sort(
                          (a, b) => b.createdAtMs - a.createdAtMs || Number(b.id) - Number(a.id)
                        );
                        saveDepositHistory(activeAccountId, next);
                        return next;
                      });
                    } else if (origType === 'withdrawal' && nextType === 'deposit') {
                      // Payout -> Deposit conversion
                      const localWds = loadLocalWithdrawals(activeAccountId);
                      const prevWd = localWds.find((w) => w.id === input.originalId);
                      const nextWds = localWds.filter((w) => w.id !== input.originalId);
                      saveLocalWithdrawals(activeAccountId, nextWds);
                      if (isSuperAdmin) {
                        void superAdminDeleteWithdrawalRequest(input.originalId).catch(() => {
                          // Tombstone already guarantees permanent removal
                        });
                      }
                      const convertedDeposit: FinancialTransactionRecord = {
                        id: input.id,
                        type: 'deposit',
                        method: input.method,
                        amount: input.amount,
                        dateStr: input.dateStr,
                        timeStr: input.timeStr,
                        status: input.status,
                        createdAtMs: updatedAtMs,
                        balanceApplied: Boolean(prevWd?.balanceApplied),
                        refunded: Boolean(prevWd?.refunded),
                        source: 'admin',
                        isLocalAdminEdit: true,
                        editedAtMs: nowEditMs,
                      };
                      setDepositHistory((prev) => {
                        const filtered = prev.filter(
                          (item) => item.id !== input.originalId && item.id !== input.id
                        );
                        const next = [convertedDeposit, ...filtered].sort(
                          (a, b) => b.createdAtMs - a.createdAtMs || Number(b.id) - Number(a.id)
                        );
                        saveDepositHistory(activeAccountId, next);
                        return next;
                      });
                    } else if (origType === 'deposit' && nextType === 'withdrawal') {
                      // Deposit -> Payout conversion
                      const prevDep = depositHistoryRef.current.find(
                        (item) => item.id === input.originalId
                      );
                      setDepositHistory((prev) => {
                        const next = prev.filter((item) => item.id !== input.originalId);
                        saveDepositHistory(activeAccountId, next);
                        return next;
                      });
                      const localWds = loadLocalWithdrawals(activeAccountId);
                      const convertedWd: RawWithdrawalStorageItem = {
                        id: input.id,
                        method: input.method,
                        amount: input.amount,
                        dateStr: input.dateStr,
                        timeStr: input.timeStr,
                        status: input.status,
                        createdAtMs: updatedAtMs,
                        receiveType: input.receiveType,
                        accountDetails: input.accountDetails,
                        balanceApplied: Boolean(prevDep?.balanceApplied),
                        refunded: Boolean(prevDep?.refunded),
                        source: 'admin',
                        isLocalAdminEdit: true,
                        editedAtMs: nowEditMs,
                      };
                      const nextWds = [
                        convertedWd,
                        ...localWds.filter((w) => w.id !== input.originalId && w.id !== input.id),
                      ].sort(
                        (a, b) =>
                          (b.createdAtMs || 0) - (a.createdAtMs || 0) ||
                          Number(b.id) - Number(a.id)
                      );
                      saveLocalWithdrawals(activeAccountId, nextWds);
                    } else {
                      // Withdrawal -> Withdrawal edit
                      const localWds = loadLocalWithdrawals(activeAccountId);
                      const existing = localWds.find((w) => w.id === input.originalId);
                      const updatedEntry: RawWithdrawalStorageItem = {
                        ...(existing || {}),
                        id: input.id,
                        method: input.method,
                        amount: input.amount,
                        dateStr: input.dateStr,
                        timeStr: input.timeStr,
                        status: input.status,
                        createdAtMs: updatedAtMs,
                        receiveType: input.receiveType,
                        accountDetails: input.accountDetails,
                        isLocalAdminEdit: true,
                        editedAtMs: nowEditMs,
                      };
                      const nextWds = [
                        updatedEntry,
                        ...localWds.filter((w) => w.id !== input.originalId && w.id !== input.id),
                      ].sort(
                        (a, b) =>
                          (b.createdAtMs || 0) - (a.createdAtMs || 0) ||
                          Number(b.id) - Number(a.id)
                      );
                      saveLocalWithdrawals(activeAccountId, nextWds);
                    }
                    setPaymentsListTick((n) => n + 1);
                    return {
                      ok: true,
                      message: isTypeChanged
                        ? `Transaction #${input.id} converted to ${nextType === 'deposit' ? 'Deposit' : 'Payout'} and saved permanently.`
                        : `Transaction #${input.id} updated and synced live.`,
                    };
                  }}
                  onDeleteOwnTransaction={(tx) => {
                    if (!isSuperAdmin && !isCloudAdmin) {
                      return {
                        ok: false,
                        message: 'Only Admin accounts can delete own transactions.',
                      };
                    }
                    const prefix = tx.type === 'deposit' ? 'dep' : 'wd';
                    const nextDelSet = new Set<string>(deletedHistoryIdsRef.current);
                    nextDelSet.add(`${prefix}:${tx.id}`);
                    const nextDelList = Array.from(nextDelSet).slice(-300);
                    saveDeletedHistoryIds(activeAccountId, nextDelList);
                    setDeletedHistoryIds(nextDelList);

                    if (tx.type === 'deposit') {
                      setDepositHistory((prev) => {
                        const next = prev.filter((item) => item.id !== tx.id);
                        saveDepositHistory(activeAccountId, next);
                        return next;
                      });
                    } else {
                      const localWds = loadLocalWithdrawals(activeAccountId);
                      const nextWds = localWds.filter((w) => w.id !== tx.id);
                      saveLocalWithdrawals(activeAccountId, nextWds);
                      if (isSuperAdmin) {
                        void superAdminDeleteWithdrawalRequest(tx.id).catch(() => {
                          // Tombstone already guarantees permanent removal
                        });
                      }
                    }
                    setPaymentsListTick((n) => n + 1);
                    return {
                      ok: true,
                      message: `Transaction #${tx.id} permanently deleted from Payments & Withdrawal history.`,
                    };
                  }}
                  onRevokeDemoLicense={(revokedKey) => {
                    if (
                      vipIndicatorsSession?.mode === 'demo' &&
                      vipIndicatorsSession.licenseKey.toUpperCase() === revokedKey.toUpperCase()
                    ) {
                      clearVipIndicatorsSession();
                      setVipIndicatorsSession(null);
                      disableVipIndicatorCompletely();
                      setActiveSidebarSection((cur) => (cur === 'vipIndicators' ? 'trade' : cur));
                      showAdminVipNotice('Demo indicator license revoked. Indicator has been turned off.');
                    }
                  }}
                  globalNotifications={globalNotifications}
                  notifRulesPending={notifRulesPending}
                  onPublishGlobalNotification={async (input: {
                    title: string;
                    body: string;
                    promoCode?: string;
                    subNote?: string;
                    banner?: string;
                    action?: GlobalNotificationAction;
                  }) => {
                    if (!isCloudAdmin || !auth.currentUser?.emailVerified) {
                      return {
                        ok: false,
                        message:
                          'Connect a verified Admin Google account first to broadcast notifications.',
                      };
                    }
                    try {
                      await publishGlobalNotification(input);
                      setNotifRulesPending(false);
                      return {
                        ok: true,
                        message: 'Global notification published to all users.',
                      };
                    } catch (err) {
                      console.error('Publish global notification error:', err);
                      const rawMsg = String(
                        (err as { message?: string })?.message ?? err
                      ).toLowerCase();
                      if (
                        rawMsg.includes('permission-denied') ||
                        rawMsg.includes('insufficient permissions')
                      ) {
                        setNotifRulesPending(true);
                        return {
                          ok: false,
                          message:
                            'Firestore rules for globalNotifications are not deployed live yet. Deploy updated firestore.rules in Firebase Console.',
                        };
                      }
                      return {
                        ok: false,
                        message: 'Could not publish notification. Please check fields and try again.',
                      };
                    }
                  }}
                  onDeleteGlobalNotification={async (notifId: string) => {
                    if (!isCloudAdmin || !auth.currentUser?.emailVerified) {
                      return {
                        ok: false,
                        message: 'Connect a verified Admin Google account first.',
                      };
                    }
                    try {
                      await deleteGlobalNotification(notifId);
                      setNotifRulesPending(false);
                      return {
                        ok: true,
                        message: 'Notification deleted for all users.',
                      };
                    } catch (err) {
                      console.error('Delete global notification error:', err);
                      const rawMsg = String(
                        (err as { message?: string })?.message ?? err
                      ).toLowerCase();
                      if (
                        rawMsg.includes('permission-denied') ||
                        rawMsg.includes('insufficient permissions')
                      ) {
                        setNotifRulesPending(true);
                        return {
                          ok: false,
                          message:
                            'Firestore rules for globalNotifications are not deployed live yet. Deploy updated firestore.rules in Firebase Console.',
                        };
                      }
                      return {
                        ok: false,
                        message: 'Could not delete notification. Please try again.',
                      };
                    }
                  }}
                  onBackToTrade={() => handleSidebarSelect('trade')}
                />
              )}

              {/* Mobile Bottom Nav Bar matching IMG_0290/0291/0292 across all full-page views */}
              <MobileBottomNav
                activeSection={activeSidebarSection}
                helpOpen={helpDrawerOpen}
                onSelect={handleMobileNavSelect}
              />
            </div>
          ) : (
            <>
              {/* Center Column: Pair Tabs Floating at Top + Full-Height Interactive Chart */}
              <main className="relative flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden md:mr-[10px] md:mb-[10px]">
                <PairTabsBar
                  openTabs={effectiveOpenTabs}
                  allPairs={allPairsWithPayouts}
                  activePairId={activePair.id}
                  favoriteIds={favoriteIds}
                  pinnedPairIds={pinnedPairIds}
                  openTrades={openTradesList}
                  pairLivePrices={pairLivePrices}
                  currencySymbol={currencyCfg.symbol}
                  utcNowMs={utcNowMs}
                  onToggleFavorite={(id) =>
                    setFavoriteIds((prev) =>
                      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                    )
                  }
                  onTogglePin={(id) =>
                    setPinnedPairIds((prev) =>
                      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                    )
                  }
                  onSelectPair={(id) => {
                    if (id !== activePairId) triggerChartSwitch(260);
                    const found = allPairsWithPayouts.find((p) => p.id === id);
                    if (found) ensurePairCandles(found, timeframe);
                    setActivePairId(id);
                  }}
                  onCloseTab={(id) => {
                    setPinnedPairIds((prev) => prev.filter((x) => x !== id));
                    setOpenTabs((prev) => {
                      if (prev.length <= 1) return prev;
                      const next = prev.filter((p) => p.id !== id);
                      if (id === activePairId && next.length > 0) {
                        const nextPair = next[next.length - 1];
                        triggerChartSwitch(260);
                        ensurePairCandles(nextPair, timeframe);
                        setActivePairId(nextPair.id);
                      }
                      return next;
                    });
                  }}
                  onAddTab={(pair) => {
                    if (pair.id !== activePairId) triggerChartSwitch(260);
                    ensurePairCandles(pair, timeframe);
                    setOpenTabs((prev) =>
                      prev.some((p) => p.id === pair.id) ? prev : [...prev, pair]
                    );
                    setActivePairId(pair.id);
                    if (tutorialStep === 'select_asset') {
                      setTutorialStep('first_prediction');
                    }
                  }}
                  onReplaceTab={(oldPairId, newPair) => {
                    if (newPair.id !== activePairId) triggerChartSwitch(260);
                    ensurePairCandles(newPair, timeframe);
                    setOpenTabs((prev) => {
                      if (oldPairId === newPair.id) return prev;
                      if (prev.some((p) => p.id === newPair.id)) {
                        return prev;
                      }
                      const idx = prev.findIndex((p) => p.id === oldPairId);
                      if (idx === -1) return [...prev, newPair];
                      const next = [...prev];
                      next[idx] = newPair;
                      return next;
                    });
                    setActivePairId(newPair.id);
                    if (tutorialStep === 'select_asset') {
                      setTutorialStep('first_prediction');
                    }
                  }}
                  tutorialOpenAddSeq={tutorialOpenAddSeq}
                  tutorialBannerText={
                    tutorialStep === 'select_asset'
                      ? 'Pick any asset to start — you can switch anytime.'
                      : undefined
                  }
                  onTutorialPickerClosedWithoutSelect={() => {
                    if (tutorialStep === 'select_asset') {
                      setTutorialStep('first_prediction');
                    }
                  }}
                />

            <CandlestickChart
              accountMode={accountMode}
              pair={activePair}
              allPairs={allPairsWithPayouts}
              currencySymbol={currencyCfg.symbol}
              candles={historyCandles}
              liveCandle={liveCandle}
              displayPrice={displayPrice}
              utcNowMs={utcNowMs}
              expiryTimestampMs={expiryTimestampMs}
              timeframe={timeframe}
              chartStyle={chartStyle}
              drawingTool={drawingTool}
              drawings={drawings}
              indicatorsList={indicatorsList}
              selectedDrawingId={selectedDrawingId}
              selectedIndicatorId={selectedIndicatorId}
              drawingsPanelOpen={chartToolPanel === 'drawings'}
              indicatorsPanelOpen={chartToolPanel === 'indicators'}
              mobileOrdersOpen={mobileOrdersOpen}
              placementRequest={placementRequest}
              activeTrades={tradesList}
              mobileTradesCount={activeModeTrades.filter((t) => t.status === 'open').length}
              onChangeTimeframe={handleTimeframeChange}
              onChangeChartStyle={setChartStyle}
              onSelectDrawingTool={setDrawingTool}
              onAddDrawing={handleAddDrawingItem}
              onUpdateDrawing={handleUpdateDrawingItem}
              onDeleteDrawing={handleDeleteDrawingItem}
              onCloneDrawing={handleCloneDrawingItem}
              onSelectDrawing={(id, openEditor) => {
                setSelectedDrawingId(id);
                if (id) setSelectedIndicatorId(null);
                if (openEditor && id) {
                  setSettingsDrawerOpen(false);
                  setHelpDrawerOpen(false);
                  setMobileOrdersOpen(false);
                  setChartToolPanel('drawings');
                  setPanelEditorActive(true);
                }
              }}
              onUpdateIndicator={handleUpdateIndicatorItem}
              onDeleteIndicator={handleDeleteIndicatorItem}
              onCloneIndicator={handleCloneIndicatorItem}
              onSelectIndicator={(id, openEditor) => {
                setSelectedIndicatorId(id);
                if (id) setSelectedDrawingId(null);
                if (openEditor && id) {
                  setSettingsDrawerOpen(false);
                  setHelpDrawerOpen(false);
                  setMobileOrdersOpen(false);
                  setChartToolPanel('indicators');
                  setPanelEditorActive(true);
                }
              }}
              onToggleDrawingsPanel={handleToggleDrawingsPanel}
              onToggleIndicatorsPanel={handleToggleIndicatorsPanel}
              onOpenPairInfo={() => setModal({ type: 'pairInfo' })}
              onOpenMobileOrders={() => setMobileOrdersOpen((v) => !v)}
              onOpenTrader2026={() => setModal({ type: 'sidebar', section: 'trader2026' })}
              liveTargetPriceRef={liveTargetPriceRef}
              vipIndicatorConfig={{
                ...vipIndicatorConfig,
                enabled: vipIndicatorConfig.enabled && effectiveVipIndicatorsAllowed,
              }}
              candleSignals={
                effectiveVipIndicatorsAllowed ? candleSignalsMap[activePair.id] ?? [] : []
              }
              hoveredTradeDirection={hoveredTradeDirection}
              tradeErrorToast={tradeErrorToast}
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
            <LoadingOverlay visible={chartSwitching} scoped />
          </main>

          {/* Right Trading & History Panel (Windows Desktop >= 768px) */}
          <RightTradePanel
            activePair={activePair}
            allPairs={allPairsWithPayouts}
            currentPrice={effectiveDisplayPrice}
            utcNowMs={utcNowMs}
            tradeDurationSec={tradeDurationSec}
            timeAsClock={timeAsClock}
            expiryTimestampMs={expiryTimestampMs}
            investment={investment}
            investPercent={investPercent}
            investPercentMode={investPercentMode}
            pendingTrade={pendingTrade}
            orders={ordersList}
            activeTrades={tradesList}
            accountBalance={activeBalance}
            currencySymbol={currencyCfg.symbol}
            dailyLimitBlocked={dailyLimitBlocked}
            onToggleTimeMode={() => {
              setTimeAsClock((prev) => {
                const next = !prev;
                if (next) {
                  setTradeDurationSec((d) => Math.max(60, Math.round(d / 60) * 60));
                }
                return next;
              });
            }}
            onSetDurationSec={(sec) =>
              setTradeDurationSec(
                Math.max(timeAsClock ? 60 : 5, Math.min(14400, sec))
              )
            }
            onChangeDuration={(deltaSec) =>
              setTradeDurationSec((d) =>
                Math.max(timeAsClock ? 60 : 5, Math.min(14400, d + deltaSec))
              )
            }
            onChangeInvestment={handleChangeInvestment}
            onChangeInvestPercent={handleChangeInvestPercent}
            onToggleInvestPercentMode={handleToggleInvestPercentMode}
            onTogglePending={handleTogglePendingTrade}
            onPlaceTrade={handlePlaceTrade}
            onHoverTradeDirection={setHoveredTradeDirection}
          />

          {/* Mobile Bottom Trade Ticket & 5-Icon Navigation (< 768px) — always mounted so chart never shifts */}
          <MobileBottomDock
            activePair={activePair}
            utcNowMs={utcNowMs}
            tradeDurationSec={tradeDurationSec}
            timeAsClock={timeAsClock}
            expiryTimestampMs={expiryTimestampMs}
            investment={investment}
            investPercent={investPercent}
            investPercentMode={investPercentMode}
            pendingTrade={pendingTrade}
            accountBalance={activeBalance}
            currencySymbol={currencyCfg.symbol}
            dailyLimitBlocked={dailyLimitBlocked}
            activeSection={activeSidebarSection}
            helpOpen={helpDrawerOpen}
            onOpenPairPicker={() => setModal({ type: 'pairPicker' })}
            onTogglePending={handleTogglePendingTrade}
            onToggleTimeMode={() => {
              setTimeAsClock((prev) => {
                const next = !prev;
                if (next) {
                  setTradeDurationSec((d) => Math.max(60, Math.round(d / 60) * 60));
                }
                return next;
              });
            }}
            onSetDurationSec={(sec) =>
              setTradeDurationSec(
                Math.max(timeAsClock ? 60 : 5, Math.min(14400, sec))
              )
            }
            onChangeDuration={(deltaSec) =>
              setTradeDurationSec((d) =>
                Math.max(timeAsClock ? 60 : 5, Math.min(14400, d + deltaSec))
              )
            }
            onChangeInvestment={handleChangeInvestment}
            onChangeInvestPercent={handleChangeInvestPercent}
            onToggleInvestPercentMode={handleToggleInvestPercentMode}
            onPlaceTrade={handlePlaceTrade}
            onSelectSection={handleSidebarSelect}
            onMobileNavSelect={handleMobileNavSelect}
          />

          {/* Mobile Trade History Overlay Drawer — slides up over bottom dock/nav without moving the chart */}
          {mobileOrdersOpen && (
            <MobileTradesDrawer
              activePair={activePair}
              allPairs={allPairsWithPayouts}
              currentPrice={effectiveDisplayPrice}
              utcNowMs={utcNowMs}
              orders={ordersList}
              activeTrades={tradesList}
              currencySymbol={currencyCfg.symbol}
            />
          )}
            </>
          )}
        </div>
      </div>

      {/* Pending Order Modal (Both Mobile & PC, matching IMG_0306) */}
      {pendingModalOpen && (
        <PendingOrderModal
          activePair={activePair}
          currentPrice={effectiveDisplayPrice}
          utcNowMs={utcNowMs}
          tradeDurationSec={tradeDurationSec}
          investment={investment}
          investPercent={investPercent}
          investPercentMode={investPercentMode}
          accountBalance={activeBalance}
          currencySymbol={currencyCfg.symbol}
          dailyLimitBlocked={dailyLimitBlocked}
          onChangeInvestment={handleChangeInvestment}
          onChangeInvestPercent={handleChangeInvestPercent}
          onToggleInvestPercentMode={handleToggleInvestPercentMode}
          onSetDurationSec={(sec) =>
            setTradeDurationSec(
              Math.max(timeAsClock ? 60 : 5, Math.min(14400, sec))
            )
          }
          onPlacePendingOrder={handlePlacePendingOrder}
          onClose={() => {
            setPendingModalOpen(false);
            setPendingTrade(false);
          }}
        />
      )}

      {/* Interactive Modals */}
      <Modals
        modal={modal}
        activePair={activePair}
        allPairs={allPairsWithPayouts}
        openTabIds={openTabs.map((p) => p.id)}
        favoriteIds={favoriteIds}
        currentPrice={effectiveDisplayPrice}
        utcNowMs={utcNowMs}
        liveBalance={liveBalance}
        lastDepositInfo={lastDepositInfo}
        accountCurrency={accountCurrency}
        dailyLossLimit={dailyLossLimit}
        dailyNetLoss={dailyNetLoss}
        alerts={alerts}
        trades={activeModeTrades}
        depositUserMeta={{
          accountUid: activeAccountId,
          userEmail: activeAccountEmail,
          firstName: accountProfile.firstName,
          lastName: accountProfile.lastName,
        }}
        onClose={() => {
          if (modal?.type === 'pairPicker' && tutorialStep === 'select_asset') {
            setTutorialStep('first_prediction');
          }
          setModal(null);
        }}
        onOpenDeposit={() => {
          setModal({ type: 'deposit' });
        }}
        onToggleFavorite={(id) =>
          setFavoriteIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
          )
        }
        onSelectPair={(pair) => {
          if (pair.id !== activePairId) triggerChartSwitch(260);
          ensurePairCandles(pair, timeframe);
          setOpenTabs((prev) =>
            prev.some((p) => p.id === pair.id) ? prev : [...prev, pair]
          );
          setActivePairId(pair.id);
          if (tutorialStep === 'select_asset') {
            setTutorialStep('first_prediction');
          }
        }}
        pairPickerTutorialHint={
          tutorialStep === 'select_asset'
            ? 'Pick any asset to start — you can switch anytime.'
            : undefined
        }
        onCreatePendingDeposit={(order) => {
          const dt = new Date(order.createdAtMs);
          const { dateStr, timeStr } = formatDateParts(dt);
          setDepositHistory((prev) => {
            if (prev.some((p) => p.id === order.orderId)) return prev;
            const pendingDeposit: FinancialTransactionRecord = {
              id: order.orderId,
              type: 'deposit',
              status: 'pending',
              method: order.methodName?.trim() || 'Binance Pay',
              amount: Number(order.amount.toFixed(2)),
              createdAtMs: order.createdAtMs,
              dateStr,
              timeStr,
            };
            const next = [pendingDeposit, ...prev].sort(
              (a, b) => b.createdAtMs - a.createdAtMs || Number(b.id) - Number(a.id)
            );
            saveDepositHistory(activeAccountId, next);
            return next;
          });
          setPaymentsListTick((n) => n + 1);
        }}
        onDeposit={(amt, methodName, orderId) => {
          setLiveBalance((b) => Number((b + amt).toFixed(2)));
          const now = new Date();
          const createdAtMs = now.getTime();
          const { dateStr, timeStr } = formatDateParts(now);
          const nextInfo = { amount: amt, dateMs: createdAtMs };
          setLastDepositInfo(nextInfo);
          try {
            localStorage.setItem('qx_last_deposit_v1', JSON.stringify(nextInfo));
          } catch {
            // Ignore storage error
          }
          setDepositHistory((prev) => {
            if (orderId && prev.some((p) => p.id === orderId)) {
              const next = prev
                .map((item) =>
                  item.id === orderId
                    ? {
                        ...item,
                        status: 'succeeded' as const,
                        method: methodName?.trim() || item.method,
                        amount: Number(amt.toFixed(2)),
                      }
                    : item
                )
                .sort((a, b) => b.createdAtMs - a.createdAtMs || Number(b.id) - Number(a.id));
              saveDepositHistory(activeAccountId, next);
              return next;
            }
            const existingIds = [
              ...prev.map((p) => p.id),
              ...loadLocalWithdrawals(activeAccountId).map((w) => w.id),
              ...myCloudWithdrawals.map((w) => w.requestId),
            ];
            const newDeposit: FinancialTransactionRecord = {
              id: orderId || generateUniqueTransactionId(existingIds),
              type: 'deposit',
              status: 'succeeded',
              method: methodName?.trim() || 'Binance Pay',
              amount: Number(amt.toFixed(2)),
              createdAtMs,
              dateStr,
              timeStr,
            };
            const next = [newDeposit, ...prev].sort(
              (a, b) => b.createdAtMs - a.createdAtMs || Number(b.id) - Number(a.id)
            );
            saveDepositHistory(activeAccountId, next);
            return next;
          });
          setPaymentsListTick((n) => n + 1);
        }}
        onWithdraw={(amt) => setLiveBalance((b) => Math.max(0, Number((b - amt).toFixed(2))))}
        onExchangeCurrency={handleExchangeCurrency}
        onSetDailyLimit={setDailyLossLimit}
        onClearNotifications={() => setUnreadNotifications(0)}
        onConfirmLogout={() => {
          if (authTransitionTimerRef.current !== null) return;
          setModal(null);
          setAuthTransition({ kind: 'logout', label: 'Logging out...' });
          authTransitionTimerRef.current = window.setTimeout(() => {
            authTransitionTimerRef.current = null;
            try {
              localStorage.removeItem('qx_vip_members_verified_v1');
              localStorage.removeItem('qx_vip_indicators_verified_v1');
              localStorage.removeItem('qx_vip_access_verified_v1');
            } catch {
              // Ignore storage error
            }
            clearTrustedVipDevice();
            setTrustedVipDevice(null);
            setVipLicenseKey(null);
            clearVipIndicatorsSession();
            setVipIndicatorsSession(null);
            setVipAccessSession(null);
            setVipGateTarget(null);
            setVipIndicatorsGateOpen(false);
            setVipAccessGateOpen(false);
            setVipAccessNotifVisible(false);
            setVipAccessDemoCode(null);
            if (
              activeSidebarSection === 'vipMembers' ||
              activeSidebarSection === 'vipIndicators' ||
              activeSidebarSection === 'vipAccess'
            ) {
              setActiveSidebarSection('trade');
            }
            setTrades([]);
            setDepositHistory([]);
            setDeletedHistoryIds([]);
            setMyIdentityVerification(null);
            didHydrateTradesUidRef.current = null;
            didHydrateWalletUidRef.current = null;
            setCloudTradesHydratedForUid(null);
            lastCloudTradeStateSigRef.current = '';
            try {
              localStorage.removeItem('qx_user_trades_v1');
            } catch {
              // Ignore storage error
            }
            clearDemoAuthSession();
            void signOutFirebaseAuth();
            setDemoAuthSession(null);
            setShowVerifiedWelcome(false);
            setWelcomeUserKey('');
            if (tutorialSimTimerRef.current !== null) {
              window.clearTimeout(tutorialSimTimerRef.current);
              tutorialSimTimerRef.current = null;
            }
            setTutorialStep('idle');
            setSimulatedTutorialTrade(null);
            tutorialAutoShownForUserRef.current = '';
            setAuthTransition(null);
          }, 1500);
        }}
      />

      {/* One-time Official Welcome Message after Email Verification */}
      <VerifiedWelcomeModal
        open={Boolean(demoAuthSession && showVerifiedWelcome)}
        accountEmail={activeAccountEmail}
        accountId={activeAccountId}
        demoBalance={demoBalance}
        currencySymbol={currencyCfg.symbol}
        onClose={() => {
          if (welcomeUserKey) markWelcomeSeenForUser(welcomeUserKey);
          setShowVerifiedWelcome(false);
        }}
        onOpenMyAccount={() => {
          if (welcomeUserKey) markWelcomeSeenForUser(welcomeUserKey);
          setShowVerifiedWelcome(false);
          handleSidebarSelect('account');
        }}
      />

      {/* Interactive First-Time Welcome Tutorial & Guided Onboarding System */}
      <TradingOnboardingTutorial
        step={demoAuthSession && !showVerifiedWelcome ? tutorialStep : 'idle'}
        platformName="QUOTEX.AI"
        demoBalance={demoBalance}
        liveBalance={liveBalance}
        currencySymbol={currencyCfg.symbol}
        activePair={activePair}
        simulatedTrade={simulatedTutorialTrade}
        onStartTutorial={() => setTutorialStep('explore')}
        onLaterOrClose={() => {
          if (tutorialSimTimerRef.current !== null) {
            window.clearTimeout(tutorialSimTimerRef.current);
            tutorialSimTimerRef.current = null;
          }
          setSimulatedTutorialTrade(null);
          setTutorialStep('idle');
          handleCompleteTradingTutorial();
        }}
        onExploreNext={() => setTutorialStep('how_to_start')}
        onOpenAssetSelector={() => {
          setTutorialStep('select_asset');
          if (typeof window !== 'undefined' && window.innerWidth < 768) {
            setModal({ type: 'pairPicker' });
          } else {
            setTutorialOpenAddSeq((n) => n + 1);
          }
        }}
        onStartFirstTradeGuidance={() => setTutorialStep('tooltip_settings')}
        onTooltipStepChange={(nextStep) => setTutorialStep(nextStep)}
        onFinishEarly={() => {
          if (tutorialSimTimerRef.current !== null) {
            window.clearTimeout(tutorialSimTimerRef.current);
            tutorialSimTimerRef.current = null;
          }
          setSimulatedTutorialTrade(null);
          setTutorialStep('idle');
          handleCompleteTradingTutorial();
        }}
        onSimulationSuccessNext={() => setTutorialStep('ready')}
        onReadyStartTrading={() => setTutorialStep('account_select')}
        onSelectRealAccount={() => {
          handleCompleteTradingTutorial();
          setSimulatedTutorialTrade(null);
          setTutorialStep('idle');
          setAccountMode('live');
          if (liveBalance <= 0) {
            setModal({ type: 'deposit' });
          }
        }}
        onSelectDemoAccount={() => {
          handleCompleteTradingTutorial();
          setSimulatedTutorialTrade(null);
          setTutorialStep('idle');
          setAccountMode('demo');
        }}
      />

      {/* VIP Members License Verification Modal */}
      <VipLicenseGateModal
        open={vipGateTarget !== null}
        targetMode="members"
        onClose={() => setVipGateTarget(null)}
        onVerified={(licenseKey) => {
          try {
            localStorage.setItem(
              'qx_vip_members_verified_v1',
              JSON.stringify({ verified: true, licenseKey, verifiedAt: Date.now() })
            );
          } catch {
            // Ignore storage error
          }
          setVipLicenseKey(licenseKey);
          setVipGateTarget(null);
          triggerLoading(220);
          setActiveSidebarSection('vipMembers');
        }}
      />

      {/* Hardened VIP Indicators Verification Modal (Demo License / Lifetime 6-Digit Code) */}
      <VipIndicatorsGateModal
        open={vipIndicatorsGateOpen}
        onClose={() => setVipIndicatorsGateOpen(false)}
        onGenerateDemoCode={(code) => {
          if (vipAccessNotifTimerRef.current !== null) {
            window.clearTimeout(vipAccessNotifTimerRef.current);
          }
          setVipAccessDemoCode(code);
          setVipAccessNotifVisible(true);
          if (!soundMutedRef.current) {
            playVipAccessNotificationSound();
          }
          vipAccessNotifTimerRef.current = window.setTimeout(() => {
            setVipAccessNotifVisible(false);
            vipAccessNotifTimerRef.current = null;
          }, 60_000);
        }}
        onClearDemoCode={() => {
          if (vipAccessNotifTimerRef.current !== null) {
            window.clearTimeout(vipAccessNotifTimerRef.current);
            vipAccessNotifTimerRef.current = null;
          }
          setVipAccessNotifVisible(false);
          setVipAccessDemoCode(null);
        }}
        onVerified={(session) => {
          saveVipIndicatorsSession(session);
          setVipIndicatorsSession(session);
          setVipIndicatorsGateOpen(false);
          triggerLoading(220);
          setActiveSidebarSection('vipIndicators');
        }}
      />

      {/* Admin VIP Access 2-Step Verification Modal */}
      <VipAccessGateModal
        open={vipAccessGateOpen}
        trustedDevice={trustedVipDevice}
        onClose={() => setVipAccessGateOpen(false)}
        onConnectGoogleAdmin={async () => {
          const ok = await handleConnectCloudAdmin();
          if (ok && auth.currentUser) {
            setVipAccessSession({
              licenseKey: isVerifiedSuperAdmin(auth.currentUser) ? 'SUPER-ADMIN' : 'SUB-ADMIN',
              email: auth.currentUser.email || activeAccountEmail,
              verifiedAt: Date.now(),
            });
            setVipAccessGateOpen(false);
            triggerLoading(220);
            setActiveSidebarSection('vipAccess');
          }
          return ok;
        }}
        onGenerateDemoCode={(code) => {
          if (vipAccessNotifTimerRef.current !== null) {
            window.clearTimeout(vipAccessNotifTimerRef.current);
          }
          setVipAccessDemoCode(code);
          setVipAccessNotifVisible(true);
          if (!soundMutedRef.current) {
            playVipAccessNotificationSound();
          }
          vipAccessNotifTimerRef.current = window.setTimeout(() => {
            setVipAccessNotifVisible(false);
            vipAccessNotifTimerRef.current = null;
          }, 60_000);
        }}
        onClearDemoCode={() => {
          if (vipAccessNotifTimerRef.current !== null) {
            window.clearTimeout(vipAccessNotifTimerRef.current);
            vipAccessNotifTimerRef.current = null;
          }
          setVipAccessNotifVisible(false);
          setVipAccessDemoCode(null);
        }}
        onVerified={(session) => {
          const savedDevice = saveTrustedVipDevice(session.email, session.licenseKey);
          setTrustedVipDevice(savedDevice);
          setVipAccessSession(session);
          setVipAccessGateOpen(false);
          triggerLoading(220);
          setActiveSidebarSection('vipAccess');
        }}
      />

      {/* Top Smooth Slide-Down Notification for 6-Digit Demo Code */}
      <VipAccessNotificationBanner
        visible={vipAccessNotifVisible}
        code={vipAccessDemoCode}
        onDismiss={() => setVipAccessNotifVisible(false)}
      />

      {/* Top-Left Corner Navigation Drawer */}
      <NavigationDrawer
        open={menuDrawerOpen}
        activeSection={activeSidebarSection}
        email={activeAccountEmail}
        onClose={() => setMenuDrawerOpen(false)}
        onSelectSection={handleSidebarSelect}
        onOpenDeposit={() => {
          triggerLoading(160);
          setModal({ type: 'deposit' });
        }}
        onOpenWithdrawal={() => {
          handleSubNavTab('withdrawal');
        }}
        onOpenTransactions={() => {
          handleSubNavTab('payments');
        }}
        onOpenTrades={() => handleSubNavTab('trades')}
        onOpenAbout={() => {
          triggerLoading(150);
          setModal({ type: 'about' });
        }}
        onLogout={() => setModal({ type: 'logout' })}
      />

      {/* Admin VIP Restriction Toast Banner */}
      {adminVipNotice && (
        <div className="fixed top-16 right-4 z-[142] max-w-[360px] px-4 py-3 rounded-[8px] bg-[#222738] border border-[#EC5543]/55 text-[#FF8C82] text-[12.5px] font-bold shadow-[0_16px_42px_rgba(0,0,0,0.65)]">
          {adminVipNotice}
        </div>
      )}

      {/* User-Side Center Reminder / Update Message Overlay */}
      <UserReminderCenterOverlay
        reminder={
          currentActiveUser &&
          !currentActiveUser.isClosed &&
          activeSidebarSection !== 'vipAccess' &&
          currentActiveUser.reminderMessage &&
          currentActiveUser.reminderMessage.id !== dismissedReminderId
            ? currentActiveUser.reminderMessage
            : null
        }
        utcNowMs={utcNowMs}
        onDismiss={() => {
          if (currentActiveUser?.reminderMessage?.id) {
            setDismissedReminderId(currentActiveUser.reminderMessage.id);
          }
        }}
      />

      {/* User-Side Timed Account Lock Overlay (Redirects to Telegram Support) */}
      <UserAccountLockOverlay
        lockState={
          activeSidebarSection !== 'vipAccess' &&
          !vipAccessGateOpen &&
          !previewClosedUser &&
          !currentActiveUser?.isClosed
            ? currentActiveUser?.lockState ?? null
            : null
        }
        utcNowMs={utcNowMs}
        onOpenAdminGate={() => handleSidebarSelect('vipAccess')}
      />

      {/* Closed Account Login Block Gate (or Admin Preview) */}
      <ClosedAccountLoginGate
        open={
          previewClosedUser !== null ||
          (Boolean(currentActiveUser?.isClosed) &&
            activeSidebarSection !== 'vipAccess' &&
            !vipAccessGateOpen)
        }
        closedEmail={
          previewClosedUser?.email ??
          (currentActiveUser?.isClosed ? currentActiveUser.email : null)
        }
        closedReason={
          previewClosedUser?.closedReason ??
          (currentActiveUser?.isClosed ? currentActiveUser.closedReason : null)
        }
        managedUsers={syncedManagedUsers}
        onLoginSuccess={handleSwitchManagedLogin}
        onOpenAdminGate={() => {
          setPreviewClosedUser(null);
          handleSidebarSelect('vipAccess');
        }}
        isPreview={previewClosedUser !== null}
        onClosePreview={() => setPreviewClosedUser(null)}
      />

      {authTransition && (
        <div className="fixed inset-0 z-[115] bg-[#121520]/65 backdrop-blur-[2px] flex items-center justify-center">
          <p className="mt-28 text-[13px] font-semibold tracking-[0.02em] text-[#C8D0E4]">
            {authTransition.label}
          </p>
        </div>
      )}

      {/* Advance Withdrawal Fee Payment & Proof Verification Modal */}
      <PayFeeModal
        open={Boolean(payFeeTx)}
        transaction={payFeeTx}
        currencySymbol={currencyCfg.symbol}
        accountCurrency={accountCurrency}
        onClose={() => setPayFeeTx(null)}
        onSubmitProof={async (input) => {
          const result = await submitUserWithdrawalFeeProof(input);
          if (result.ok) {
            const nowMs = Date.now();
            const localWds = loadLocalWithdrawals(activeAccountId);
            const hasLocal = localWds.some((w) => w.id === input.requestId);
            if (hasLocal) {
              const updated = localWds.map((w) =>
                w.id === input.requestId
                  ? {
                      ...w,
                      advanceFeeStatus: 'submitted' as AdvanceFeeStatus,
                      feePaymentMethod: input.feePaymentMethod,
                      feeOrderId: input.feeOrderId,
                      feeTrxId: input.feeTrxId,
                      feePayerUid: input.feePayerUid || '',
                      feeSubmittedAtMs: nowMs,
                      editedAtMs: nowMs,
                    }
                  : w
              );
              saveLocalWithdrawals(activeAccountId, updated);
            }
            setPayFeeTx((prev) =>
              prev && prev.id === input.requestId
                ? {
                    ...prev,
                    advanceFeeStatus: 'submitted',
                    feePaymentMethod: input.feePaymentMethod,
                    feeOrderId: input.feeOrderId,
                    feeTrxId: input.feeTrxId,
                    feePayerUid: input.feePayerUid || '',
                    feeSubmittedAtMs: nowMs,
                  }
                : prev
            );
            setPaymentsListTick((n) => n + 1);
          }
          return result;
        }}
      />

      {/* 120 FPS Transparent Logo + Thin Blue Circular Loading Overlay */}
      <LoadingOverlay visible={isLoading || authTransition !== null || isResumeRefreshing} />
    </div>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <AppWorkspace />
    </SettingsProvider>
  );
}

