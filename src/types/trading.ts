export type AccountMode = 'live' | 'demo';

import type { CurrencyCode } from '../data/currencies';
export type { CurrencyCode };

export type ChartStyle = 'candles' | 'hollow' | 'bars' | 'area' | 'heiken';

export type TimeframeKey =
  | '5s'
  | '10s'
  | '15s'
  | '30s'
  | '1m'
  | '2m'
  | '3m'
  | '5m'
  | '10m'
  | '15m'
  | '30m'
  | '1h'
  | '4h'
  | '1d';

export type DrawingToolType =
  | 'arc'
  | 'cross_line'
  | 'curve'
  | 'cyclic_lines'
  | 'date_price_range'
  | 'date_range'
  | 'disjoint_channel'
  | 'extended_line'
  | 'fibonacci_fan'
  | 'fibonacci_retracement'
  | 'flat_top_bottom'
  | 'gann_box'
  | 'horizontal'
  | 'parallel_channel'
  | 'pitchfan'
  | 'pitchfork'
  | 'price_range'
  | 'ray'
  | 'rectangle'
  | 'trend_angle'
  | 'trendline'
  | 'triangle'
  | 'vertical';

export type DrawingTool = 'none' | DrawingToolType;

export type DrawingLineStyle = 'solid' | 'dashed' | 'dotted';

export type PairCategory = 'currencies' | 'crypto' | 'commodities' | 'stocks';

export interface AssetPair {
  id: string;
  symbol: string;
  shortLabel: string;
  category: PairCategory;
  payout: number;
  payout5m: number;
  change24h: number;
  icon: string;
  largeIcon?: string;
  basePrice: number;
  decimals: number;
  priceStep: number;
  volatility: number;
  sentimentBuy: number;
  isOtc: boolean;
}

export interface Candle {
  time: number; // Unix ms timestamp (open time)
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface TradeOrder {
  id: string;
  pairId: string;
  symbol: string;
  accountMode?: AccountMode;
  direction: 'buy' | 'sell';
  amount: number;
  payoutRate: number;
  entryPrice: number;
  openTime: number;
  expiryTime: number;
  status: 'open' | 'pending' | 'won' | 'lost';
  triggerPrice?: number;
  closePrice?: number;
  profit?: number;
  priceHistory?: number[];
  expiryMode?: 'time' | 'timer';
}

export interface ChartDrawing {
  id: string;
  type: DrawingToolType;
  t1: number;
  p1: number;
  t2?: number;
  p2?: number;
  t3?: number;
  p3?: number;
  color: string;
  lineWidth: number;
  lineStyle?: DrawingLineStyle;
  visible?: boolean;
  locked?: boolean;
}

export type TrendIndicatorType =
  | 'alligator'
  | 'bollinger_bands'
  | 'envelopes'
  | 'fractal'
  | 'ichimoku_cloud'
  | 'keltner_channel'
  | 'donchian_channel'
  | 'supertrend'
  | 'moving_average'
  | 'parabolic_sar'
  | 'zig_zag';

export type OscillatorIndicatorType =
  | 'adx'
  | 'aroon'
  | 'awesome_oscillator'
  | 'bears_power'
  | 'bulls_power'
  | 'cci'
  | 'demarker'
  | 'atr'
  | 'macd'
  | 'momentum'
  | 'rsi';

export type IndicatorType = TrendIndicatorType | OscillatorIndicatorType;

export interface ChartIndicator {
  id: string;
  type: IndicatorType;
  category: 'trend' | 'oscillator';
  name: string;
  period: number;
  period2?: number;
  period3?: number;
  multiplier?: number;
  color: string;
  secondaryColor?: string;
  tertiaryColor?: string;
  lineWidth: number;
  lineStyle?: DrawingLineStyle;
  visible: boolean;
  locked?: boolean;
  priceOffset?: number;
  barOffset?: number;
  levelHigh?: number;
  levelLow?: number;
}

export interface IndicatorSettings {
  sma: boolean;
  bollinger: boolean;
  ema: boolean;
}

export type ThemeMode = 'light' | 'twilight' | 'night';

export type LanguageCode =
  | 'en'
  | 'bn'
  | 'hi'
  | 'es'
  | 'pt'
  | 'id'
  | 'ru'
  | 'ar'
  | 'tr'
  | 'vi';

export interface PlatformSettings {
  language: LanguageCode;
  timezoneOffsetMin: number;
  theme: ThemeMode;
  gridOpacity: number; // 0 - 100 (default 8)
  autoScrolling: boolean;
  oneClickTrade: boolean;
  performanceMode: boolean;
  shortOrderLabel: boolean;
  hideTradeResults: boolean;
  skipSignalConfirmation: boolean;
  upCandleColor: string;
  downCandleColor: string;
  chartBackgroundImage: string | null;
  chartBackgroundName?: string | null;
  chartBackgroundOpacity: number; // 1 - 100 (default 35)
}

export type VipSignalSpacingMode = 'random_1_3' | 'fast_1_2' | 'every_candle';
export type VipSignalStrengthMode = 'all_candles' | 'medium_only' | 'strong_with_doji';
export type VipSignalTimingMode = 'exact_20' | 'exact_30' | 'before_1m';

export interface VipIndicatorConfig {
  enabled: boolean;
  spacingMode: VipSignalSpacingMode;
  strengthMode: VipSignalStrengthMode;
  timingMode: VipSignalTimingMode;
  showHistoricalSignals: boolean;
  showDirectionText: boolean;
  soundAlert: boolean;
}

export interface CandleSignal {
  id: string;
  pairId: string;
  signalCandleTime: number;
  targetCandleTime: number;
  direction: 'buy' | 'sell';
  strength: 'doji' | 'medium' | 'strong';
  triggerAtMs: number;
  isHistorical?: boolean;
}

export interface UserReminderMessage {
  id: string;
  title: string;
  message: string;
  iconSrc: string;
  sentAtMs: number;
  expiresAtMs: number;
}

export interface UserLockState {
  locked: boolean;
  title: string;
  reason: string;
  lockedAtMs: number;
  unlockAtMs: number | null; // null = locked until admin unlocks
}

export interface ManagedUserRecord {
  id: string;
  isCurrentSession?: boolean;
  uid: string;
  nickname: string;
  email: string;
  firstName: string;
  lastName: string;
  dob: string;
  country: string;
  address: string;
  avatarUrl?: string | null;
  liveBalance: number;
  demoBalance: number;
  currency: CurrencyCode;
  isOnline: boolean;
  lastSeenLabel: string;
  licenseKey: string | null;
  vipIndicatorsEnabled: boolean;
  vipMembersEnabled: boolean;
  reminderMessage: UserReminderMessage | null;
  lockState: UserLockState | null;
  isClosed: boolean;
  closedReason: string;
  closedAtMs: number | null;
  cloudOwnerUid?: string;
  isCloudSynced?: boolean;
  lastAdminBalanceSetAtMs?: number;
  lastAdminVipUpdatedAtMs?: number;
  lastAdminMessageAtMs?: number;
  lastAdminLockUpdatedAtMs?: number;
  lastAdminCloseUpdatedAtMs?: number;
}

