export type AccountMode = 'live' | 'demo';

export type { CurrencyCode } from '../data/currencies';

export type ChartStyle = 'candles' | 'hollow' | 'bars' | 'area';

export type TimeframeKey = '5s' | '15s' | '1m' | '5m' | '15m';

export type DrawingTool = 'none' | 'trendline' | 'horizontal';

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
}

export interface ChartDrawing {
  id: string;
  type: 'trendline' | 'horizontal';
  t1: number;
  p1: number;
  t2?: number;
  p2?: number;
  color: string;
}

export interface IndicatorSettings {
  sma: boolean;
  bollinger: boolean;
  ema: boolean;
}
