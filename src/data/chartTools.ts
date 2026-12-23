import {
  ChartIndicator,
  DrawingToolType,
  IndicatorType,
  TimeframeKey,
} from '../types/trading';

export const ALL_TIMEFRAMES: TimeframeKey[] = [
  '5s',
  '10s',
  '15s',
  '30s',
  '1m',
  '2m',
  '3m',
  '5m',
  '10m',
  '15m',
  '30m',
  '1h',
  '4h',
  '1d',
];

export const TIMEFRAME_MS: Record<TimeframeKey, number> = {
  '5s': 5_000,
  '10s': 10_000,
  '15s': 15_000,
  '30s': 30_000,
  '1m': 60_000,
  '2m': 120_000,
  '3m': 180_000,
  '5m': 300_000,
  '10m': 600_000,
  '15m': 900_000,
  '30m': 1_800_000,
  '1h': 3_600_000,
  '4h': 14_400_000,
  '1d': 86_400_000,
};

export interface TimeframeMotionProfile {
  loopIntervalMs: number;
  openTickDelayMs: number;
  tickMinMs: number;
  tickJitterMs: number;
  reactionAmp: number;
  fastFlipChance: number;
  followLerpRate: number;
}

export const TIMEFRAME_MOTION_PROFILE: Record<TimeframeKey, TimeframeMotionProfile> = {
  '5s':  { loopIntervalMs: 35,  openTickDelayMs: 40,   tickMinMs: 40,   tickJitterMs: 55,   reactionAmp: 1.76, fastFlipChance: 0.52, followLerpRate: 22.74 },
  '10s': { loopIntervalMs: 45,  openTickDelayMs: 60,   tickMinMs: 65,   tickJitterMs: 80,   reactionAmp: 1.52, fastFlipChance: 0.38, followLerpRate: 20.38 },
  '15s': { loopIntervalMs: 55,  openTickDelayMs: 80,   tickMinMs: 90,   tickJitterMs: 110,  reactionAmp: 1.36, fastFlipChance: 0.26, followLerpRate: 18.02 },
  '30s': { loopIntervalMs: 65,  openTickDelayMs: 100,  tickMinMs: 120,  tickJitterMs: 145,  reactionAmp: 1.23, fastFlipChance: 0.15, followLerpRate: 16.44 },
  '1m':  { loopIntervalMs: 60,  openTickDelayMs: 120,  tickMinMs: 140,  tickJitterMs: 180,  reactionAmp: 1.19, fastFlipChance: 0.08, followLerpRate: 15.29 },
  '2m':  { loopIntervalMs: 70,  openTickDelayMs: 160,  tickMinMs: 190,  tickJitterMs: 240,  reactionAmp: 1.06, fastFlipChance: 0.04, followLerpRate: 13.63 },
  '3m':  { loopIntervalMs: 75,  openTickDelayMs: 200,  tickMinMs: 240,  tickJitterMs: 290,  reactionAmp: 0.95, fastFlipChance: 0,    followLerpRate: 12.28 },
  '5m':  { loopIntervalMs: 80,  openTickDelayMs: 240,  tickMinMs: 310,  tickJitterMs: 360,  reactionAmp: 0.86, fastFlipChance: 0,    followLerpRate: 11.04 },
  '10m': { loopIntervalMs: 90,  openTickDelayMs: 300,  tickMinMs: 420,  tickJitterMs: 480,  reactionAmp: 0.75, fastFlipChance: 0,    followLerpRate: 9.80 },
  '15m': { loopIntervalMs: 100, openTickDelayMs: 360,  tickMinMs: 520,  tickJitterMs: 580,  reactionAmp: 0.66, fastFlipChance: 0,    followLerpRate: 9.01 },
  '30m': { loopIntervalMs: 100, openTickDelayMs: 440,  tickMinMs: 660,  tickJitterMs: 720,  reactionAmp: 0.57, fastFlipChance: 0,    followLerpRate: 7.77 },
  '1h':  { loopIntervalMs: 100, openTickDelayMs: 540,  tickMinMs: 850,  tickJitterMs: 880,  reactionAmp: 0.51, fastFlipChance: 0,    followLerpRate: 6.98 },
  '4h':  { loopIntervalMs: 100, openTickDelayMs: 700,  tickMinMs: 1150, tickJitterMs: 1100, reactionAmp: 0.42, fastFlipChance: 0,    followLerpRate: 5.74 },
  '1d':  { loopIntervalMs: 100, openTickDelayMs: 880,  tickMinMs: 1500, tickJitterMs: 1400, reactionAmp: 0.35, fastFlipChance: 0,    followLerpRate: 4.96 },
};

// Exact 10 color swatches from Screenshot_2026-12-15_092940_b981bf1a.png
export const TOOL_COLOR_SWATCHES: string[] = [
  '#EA5E18',
  '#E4890B',
  '#E8C118',
  '#26CA00',
  '#1ED4B5',
  '#1795FF',
  '#627EFF',
  '#B37CFF',
  '#DC58C8',
  '#D7463F',
];

export interface DrawingToolDefinition {
  type: DrawingToolType;
  label: string;
  anchorCount: 1 | 2 | 3;
}

// Exact 23 drawings matching Screenshot_2026-12-15_092848_de6066c5.png
export const DRAWING_TOOLS_LIST: DrawingToolDefinition[] = [
  { type: 'arc', label: 'Arc', anchorCount: 3 },
  { type: 'cross_line', label: 'Cross Line', anchorCount: 1 },
  { type: 'curve', label: 'Curve', anchorCount: 3 },
  { type: 'cyclic_lines', label: 'Cyclic Lines', anchorCount: 2 },
  { type: 'date_price_range', label: 'Date and Price Range', anchorCount: 2 },
  { type: 'date_range', label: 'Date Range', anchorCount: 2 },
  { type: 'disjoint_channel', label: 'Disjoint Channel', anchorCount: 3 },
  { type: 'extended_line', label: 'Extended Line', anchorCount: 2 },
  { type: 'fibonacci_fan', label: 'Fibonacci Fan', anchorCount: 2 },
  { type: 'fibonacci_retracement', label: 'Fibonacci Retracement', anchorCount: 2 },
  { type: 'flat_top_bottom', label: 'Flat Top/Bottom', anchorCount: 3 },
  { type: 'gann_box', label: 'Gann Box', anchorCount: 2 },
  { type: 'horizontal', label: 'Horizontal line', anchorCount: 1 },
  { type: 'parallel_channel', label: 'Parallel Channel', anchorCount: 3 },
  { type: 'pitchfan', label: 'Pitchfan', anchorCount: 3 },
  { type: 'pitchfork', label: 'Pitchfork', anchorCount: 3 },
  { type: 'price_range', label: 'Price Range', anchorCount: 2 },
  { type: 'ray', label: 'Ray', anchorCount: 2 },
  { type: 'rectangle', label: 'Rectangle', anchorCount: 2 },
  { type: 'trend_angle', label: 'Trend Angle', anchorCount: 2 },
  { type: 'trendline', label: 'Trend Line', anchorCount: 2 },
  { type: 'triangle', label: 'Triangle', anchorCount: 3 },
  { type: 'vertical', label: 'Vertical line', anchorCount: 1 },
];

export function getDrawingLabel(type: DrawingToolType): string {
  return DRAWING_TOOLS_LIST.find((d) => d.type === type)?.label ?? type;
}

export interface IndicatorDefinition {
  type: IndicatorType;
  category: 'trend' | 'oscillator';
  label: string;
  defaultPeriod: number;
  defaultPeriod2?: number;
  defaultPeriod3?: number;
  defaultMultiplier?: number;
  defaultColor: string;
  secondaryColor?: string;
  tertiaryColor?: string;
  paramLabel?: string;
  param2Label?: string;
  param3Label?: string;
  multLabel?: string;
  defaultLevelHigh?: number;
  defaultLevelLow?: number;
}

// Exact 11 Trend Indicators + 11 Oscillators matching Screenshot_2026-12-15_092924_61db7eb7.png
export const TREND_INDICATORS_LIST: IndicatorDefinition[] = [
  {
    type: 'alligator',
    category: 'trend',
    label: 'Alligator',
    defaultPeriod: 13,
    defaultPeriod2: 8,
    defaultPeriod3: 5,
    defaultColor: '#1795FF',
    secondaryColor: '#D7463F',
    tertiaryColor: '#26CA00',
    paramLabel: 'Jaw',
    param2Label: 'Teeth',
    param3Label: 'Lips',
  },
  {
    type: 'bollinger_bands',
    category: 'trend',
    label: 'Bollinger Bands',
    defaultPeriod: 20,
    defaultMultiplier: 2,
    defaultColor: '#B37CFF',
    secondaryColor: '#1795FF',
    paramLabel: 'Period',
    multLabel: 'Deviation',
  },
  {
    type: 'envelopes',
    category: 'trend',
    label: 'Envelopes',
    defaultPeriod: 14,
    defaultMultiplier: 0.1,
    defaultColor: '#1ED4B5',
    secondaryColor: '#EA5E18',
    paramLabel: 'Period',
    multLabel: 'Deviation %',
  },
  {
    type: 'fractal',
    category: 'trend',
    label: 'Fractal',
    defaultPeriod: 5,
    defaultColor: '#E8C118',
    secondaryColor: '#DC58C8',
    paramLabel: 'Period',
  },
  {
    type: 'ichimoku_cloud',
    category: 'trend',
    label: 'Ichimoku Cloud',
    defaultPeriod: 9,
    defaultPeriod2: 26,
    defaultPeriod3: 52,
    defaultColor: '#1795FF',
    secondaryColor: '#D7463F',
    tertiaryColor: '#26CA00',
    paramLabel: 'Tenkan',
    param2Label: 'Kijun',
    param3Label: 'Senkou B',
  },
  {
    type: 'keltner_channel',
    category: 'trend',
    label: 'Keltner channel',
    defaultPeriod: 20,
    defaultMultiplier: 1.5,
    defaultColor: '#627EFF',
    secondaryColor: '#1ED4B5',
    paramLabel: 'EMA Period',
    multLabel: 'ATR Mult',
  },
  {
    type: 'donchian_channel',
    category: 'trend',
    label: 'Donchian channel',
    defaultPeriod: 20,
    defaultColor: '#E4890B',
    secondaryColor: '#1795FF',
    paramLabel: 'Period',
  },
  {
    type: 'supertrend',
    category: 'trend',
    label: 'Supertrend',
    defaultPeriod: 10,
    defaultMultiplier: 3,
    defaultColor: '#26CA00',
    secondaryColor: '#D7463F',
    paramLabel: 'Period',
    multLabel: 'Multiplier',
  },
  {
    type: 'moving_average',
    category: 'trend',
    label: 'Moving Average',
    defaultPeriod: 14,
    defaultColor: '#26CA00',
    paramLabel: 'Period',
  },
  {
    type: 'parabolic_sar',
    category: 'trend',
    label: 'Parabolic SAR',
    defaultPeriod: 10,
    defaultMultiplier: 0.02,
    defaultColor: '#E8C118',
    paramLabel: 'Max Step %',
    multLabel: 'Accel',
  },
  {
    type: 'zig_zag',
    category: 'trend',
    label: 'Zig Zag',
    defaultPeriod: 5,
    defaultMultiplier: 1,
    defaultColor: '#DC58C8',
    paramLabel: 'Depth',
    multLabel: 'Deviation',
  },
];

export const OSCILLATOR_INDICATORS_LIST: IndicatorDefinition[] = [
  {
    type: 'adx',
    category: 'oscillator',
    label: 'ADX',
    defaultPeriod: 14,
    defaultColor: '#1795FF',
    secondaryColor: '#26CA00',
    tertiaryColor: '#D7463F',
    paramLabel: 'Period',
    defaultLevelHigh: 40,
    defaultLevelLow: 20,
  },
  {
    type: 'aroon',
    category: 'oscillator',
    label: 'Aroon',
    defaultPeriod: 14,
    defaultColor: '#26CA00',
    secondaryColor: '#D7463F',
    paramLabel: 'Period',
    defaultLevelHigh: 70,
    defaultLevelLow: 30,
  },
  {
    type: 'awesome_oscillator',
    category: 'oscillator',
    label: 'Awesome Oscillator',
    defaultPeriod: 5,
    defaultPeriod2: 34,
    defaultColor: '#26CA00',
    secondaryColor: '#D7463F',
    paramLabel: 'Fast',
    param2Label: 'Slow',
  },
  {
    type: 'bears_power',
    category: 'oscillator',
    label: 'Bears power',
    defaultPeriod: 13,
    defaultColor: '#D7463F',
    paramLabel: 'Period',
  },
  {
    type: 'bulls_power',
    category: 'oscillator',
    label: 'Bulls power',
    defaultPeriod: 13,
    defaultColor: '#26CA00',
    paramLabel: 'Period',
  },
  {
    type: 'cci',
    category: 'oscillator',
    label: 'CCI',
    defaultPeriod: 14,
    defaultColor: '#1ED4B5',
    paramLabel: 'Period',
    defaultLevelHigh: 100,
    defaultLevelLow: -100,
  },
  {
    type: 'demarker',
    category: 'oscillator',
    label: 'DeMarker',
    defaultPeriod: 14,
    defaultColor: '#E4890B',
    paramLabel: 'Period',
    defaultLevelHigh: 0.7,
    defaultLevelLow: 0.3,
  },
  {
    type: 'atr',
    category: 'oscillator',
    label: 'ATR',
    defaultPeriod: 14,
    defaultColor: '#627EFF',
    paramLabel: 'Period',
  },
  {
    type: 'macd',
    category: 'oscillator',
    label: 'MACD',
    defaultPeriod: 12,
    defaultPeriod2: 26,
    defaultPeriod3: 9,
    defaultColor: '#1795FF',
    secondaryColor: '#EA5E18',
    tertiaryColor: '#26CA00',
    paramLabel: 'Fast',
    param2Label: 'Slow',
    param3Label: 'Signal',
  },
  {
    type: 'momentum',
    category: 'oscillator',
    label: 'Momentum',
    defaultPeriod: 14,
    defaultColor: '#B37CFF',
    paramLabel: 'Period',
  },
  {
    type: 'rsi',
    category: 'oscillator',
    label: 'RSI',
    defaultPeriod: 14,
    defaultColor: '#B37CFF',
    paramLabel: 'Period',
    defaultLevelHigh: 70,
    defaultLevelLow: 30,
  },
];

export const ALL_INDICATORS_LIST: IndicatorDefinition[] = [
  ...TREND_INDICATORS_LIST,
  ...OSCILLATOR_INDICATORS_LIST,
];

export function createIndicatorInstance(type: IndicatorType): ChartIndicator {
  const def = ALL_INDICATORS_LIST.find((d) => d.type === type) ?? TREND_INDICATORS_LIST[8];
  return {
    id: `ind-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: def.type,
    category: def.category,
    name: def.label,
    period: def.defaultPeriod,
    period2: def.defaultPeriod2,
    period3: def.defaultPeriod3,
    multiplier: def.defaultMultiplier,
    color: def.defaultColor,
    secondaryColor: def.secondaryColor,
    tertiaryColor: def.tertiaryColor,
    lineWidth: 2,
    lineStyle: 'solid',
    visible: true,
    locked: false,
    priceOffset: 0,
    barOffset: 0,
    levelHigh: def.defaultLevelHigh,
    levelLow: def.defaultLevelLow,
  };
}
