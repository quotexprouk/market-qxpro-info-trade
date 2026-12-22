import { AssetPair, Candle, TimeframeKey } from '../types/trading';
import { TIMEFRAME_MS } from './chartTools';
import { createDualFlagIcon } from './pairFlags';

export const ASSET_PAIRS: AssetPair[] = [
  // CURRENCIES (matching uploaded Quotex pair list screenshots)
  {
    id: 'usd-brl',
    symbol: 'USD/BRL (OTC)',
    shortLabel: 'USD/BRL...',
    category: 'currencies',
    payout: 93,
    payout5m: 92,
    change24h: -0.02,
    icon: '/assets/icons/flag_usd_brl.png',
    basePrice: 5.842,
    decimals: 4,
    priceStep: 0.002,
    volatility: 0.0018,
    sentimentBuy: 49,
    isOtc: true,
  },
  {
    id: 'cad-chf',
    symbol: 'CAD/CHF (OTC)',
    shortLabel: 'CAD/CHF...',
    category: 'currencies',
    payout: 93,
    payout5m: 94,
    change24h: -0.27,
    icon: '/assets/icons/pairs/cad_chf.png',
    basePrice: 0.6284,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00018,
    sentimentBuy: 54,
    isOtc: true,
  },
  {
    id: 'nzd-cad',
    symbol: 'NZD/CAD (OTC)',
    shortLabel: 'NZD/CAD...',
    category: 'currencies',
    payout: 93,
    payout5m: 93,
    change24h: -1.46,
    icon: createDualFlagIcon('NZD', 'CAD'),
    basePrice: 0.8245,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00017,
    sentimentBuy: 46,
    isOtc: true,
  },
  {
    id: 'nzd-usd',
    symbol: 'NZD/USD (OTC)',
    shortLabel: 'NZD/USD...',
    category: 'currencies',
    payout: 93,
    payout5m: 93,
    change24h: 0.73,
    icon: '/assets/icons/pairs/nzd_usd.png',
    basePrice: 0.5842,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00016,
    sentimentBuy: 57,
    isOtc: true,
  },
  {
    id: 'gbp-nzd',
    symbol: 'GBP/NZD (OTC)',
    shortLabel: 'GBP/NZD...',
    category: 'currencies',
    payout: 92,
    payout5m: 92,
    change24h: 0.49,
    icon: createDualFlagIcon('GBP', 'NZD'),
    basePrice: 2.1542,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.0002,
    sentimentBuy: 56,
    isOtc: true,
  },
  {
    id: 'usd-ars',
    symbol: 'USD/ARS (OTC)',
    shortLabel: 'USD/ARS...',
    category: 'currencies',
    payout: 92,
    payout5m: 92,
    change24h: -1.37,
    icon: '/assets/icons/flag_usd_ars.png',
    basePrice: 1018.4,
    decimals: 2,
    priceStep: 0.2,
    volatility: 0.16,
    sentimentBuy: 41,
    isOtc: true,
  },
  {
    id: 'usd-bdt',
    symbol: 'USD/BDT (OTC)',
    shortLabel: 'USD/BDT...',
    category: 'currencies',
    payout: 92,
    payout5m: 93,
    change24h: -0.08,
    icon: '/assets/icons/flag_usd_bdt.png',
    largeIcon: '/assets/icons/flag_usd_bdt_lg.png',
    basePrice: 131.396,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.012,
    sentimentBuy: 44,
    isOtc: true,
  },
  {
    id: 'usd-dzd',
    symbol: 'USD/DZD (OTC)',
    shortLabel: 'USD/DZD...',
    category: 'currencies',
    payout: 92,
    payout5m: 90,
    change24h: 0,
    icon: '/assets/icons/pairs/usd_dzd.png',
    basePrice: 255.872,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.015,
    sentimentBuy: 50,
    isOtc: true,
  },
  {
    id: 'usd-egp',
    symbol: 'USD/EGP (OTC)',
    shortLabel: 'USD/EGP...',
    category: 'currencies',
    payout: 91,
    payout5m: 92,
    change24h: 0.14,
    icon: '/assets/icons/pairs/usd_egp.png',
    basePrice: 49.682,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.014,
    sentimentBuy: 48,
    isOtc: true,
  },
  {
    id: 'usd-jpy',
    symbol: 'USD/JPY',
    shortLabel: 'USD/JPY',
    category: 'currencies',
    payout: 91,
    payout5m: 90,
    change24h: -0.43,
    icon: createDualFlagIcon('USD', 'JPY'),
    basePrice: 153.842,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.015,
    sentimentBuy: 48,
    isOtc: false,
  },
  {
    id: 'usd-ngn',
    symbol: 'USD/NGN (OTC)',
    shortLabel: 'USD/NGN...',
    category: 'currencies',
    payout: 91,
    payout5m: 93,
    change24h: 0,
    icon: '/assets/icons/pairs/usd_ngn.png',
    basePrice: 1584.2,
    decimals: 2,
    priceStep: 0.5,
    volatility: 0.35,
    sentimentBuy: 51,
    isOtc: true,
  },
  {
    id: 'usd-zar',
    symbol: 'USD/ZAR (OTC)',
    shortLabel: 'USD/ZAR...',
    category: 'currencies',
    payout: 91,
    payout5m: 94,
    change24h: 0.07,
    icon: createDualFlagIcon('USD', 'ZAR'),
    basePrice: 18.142,
    decimals: 4,
    priceStep: 0.005,
    volatility: 0.004,
    sentimentBuy: 53,
    isOtc: true,
  },
  {
    id: 'usd-cop',
    symbol: 'USD/COP (OTC)',
    shortLabel: 'USD/COP...',
    category: 'currencies',
    payout: 90,
    payout5m: 93,
    change24h: 0.51,
    icon: createDualFlagIcon('USD', 'COP'),
    basePrice: 4382.5,
    decimals: 1,
    priceStep: 1,
    volatility: 0.85,
    sentimentBuy: 58,
    isOtc: true,
  },
  {
    id: 'aud-nzd',
    symbol: 'AUD/NZD (OTC)',
    shortLabel: 'AUD/NZD...',
    category: 'currencies',
    payout: 90,
    payout5m: 92,
    change24h: 1.01,
    icon: '/assets/icons/pairs/aud_nzd.png',
    basePrice: 1.1045,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00017,
    sentimentBuy: 58,
    isOtc: true,
  },
  {
    id: 'eur-jpy',
    symbol: 'EUR/JPY',
    shortLabel: 'EUR/JPY',
    category: 'currencies',
    payout: 88,
    payout5m: 90,
    change24h: -0.04,
    icon: '/assets/icons/pairs/eur_jpy.png',
    basePrice: 162.48,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.016,
    sentimentBuy: 49,
    isOtc: false,
  },
  {
    id: 'nzd-chf',
    symbol: 'NZD/CHF (OTC)',
    shortLabel: 'NZD/CHF...',
    category: 'currencies',
    payout: 88,
    payout5m: 84,
    change24h: 7.66,
    icon: '/assets/icons/flag_nzd_chf.png',
    basePrice: 0.5214,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00018,
    sentimentBuy: 61,
    isOtc: true,
  },
  {
    id: 'aud-jpy',
    symbol: 'AUD/JPY',
    shortLabel: 'AUD/JPY',
    category: 'currencies',
    payout: 87,
    payout5m: 90,
    change24h: 0.46,
    icon: createDualFlagIcon('AUD', 'JPY'),
    basePrice: 98.425,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.016,
    sentimentBuy: 55,
    isOtc: false,
  },
  {
    id: 'aud-usd',
    symbol: 'AUD/USD',
    shortLabel: 'AUD/USD',
    category: 'currencies',
    payout: 85,
    payout5m: 90,
    change24h: 0.9,
    icon: createDualFlagIcon('AUD', 'USD'),
    basePrice: 0.6384,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00016,
    sentimentBuy: 61,
    isOtc: false,
  },
  {
    id: 'aud-chf',
    symbol: 'AUD/CHF',
    shortLabel: 'AUD/CHF',
    category: 'currencies',
    payout: 84,
    payout5m: 90,
    change24h: 0.37,
    icon: createDualFlagIcon('AUD', 'CHF'),
    basePrice: 0.5692,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00016,
    sentimentBuy: 54,
    isOtc: false,
  },
  {
    id: 'eur-usd',
    symbol: 'EUR/USD',
    shortLabel: 'EUR/USD',
    category: 'currencies',
    payout: 84,
    payout5m: 90,
    change24h: 0.39,
    icon: '/assets/icons/flag_eur_usd.png',
    basePrice: 1.0842,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00016,
    sentimentBuy: 55,
    isOtc: false,
  },
  {
    id: 'cad-jpy',
    symbol: 'CAD/JPY',
    shortLabel: 'CAD/JPY',
    category: 'currencies',
    payout: 83,
    payout5m: 90,
    change24h: -0.18,
    icon: createDualFlagIcon('CAD', 'JPY'),
    basePrice: 108.42,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.016,
    sentimentBuy: 47,
    isOtc: false,
  },
  {
    id: 'eur-gbp',
    symbol: 'EUR/GBP',
    shortLabel: 'EUR/GBP',
    category: 'currencies',
    payout: 83,
    payout5m: 88,
    change24h: 0.03,
    icon: createDualFlagIcon('EUR', 'GBP'),
    basePrice: 0.8294,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00015,
    sentimentBuy: 51,
    isOtc: false,
  },
  {
    id: 'usd-inr',
    symbol: 'USD/INR (OTC)',
    shortLabel: 'USD/INR...',
    category: 'currencies',
    payout: 83,
    payout5m: 91,
    change24h: -0.23,
    icon: '/assets/icons/flag_usd_inr.png',
    basePrice: 84.562,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.015,
    sentimentBuy: 53,
    isOtc: true,
  },
  {
    id: 'usd-idr',
    symbol: 'USD/IDR (OTC)',
    shortLabel: 'USD/IDR...',
    category: 'currencies',
    payout: 82,
    payout5m: 84,
    change24h: 0.34,
    icon: '/assets/icons/pairs/usd_idr.png',
    basePrice: 15942.5,
    decimals: 1,
    priceStep: 2,
    volatility: 1.4,
    sentimentBuy: 45,
    isOtc: true,
  },
  {
    id: 'aud-cad',
    symbol: 'AUD/CAD',
    shortLabel: 'AUD/CAD',
    category: 'currencies',
    payout: 80,
    payout5m: 90,
    change24h: 0.65,
    icon: createDualFlagIcon('AUD', 'CAD'),
    basePrice: 0.9084,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00016,
    sentimentBuy: 57,
    isOtc: false,
  },
  {
    id: 'gbp-usd',
    symbol: 'GBP/USD',
    shortLabel: 'GBP/USD',
    category: 'currencies',
    payout: 80,
    payout5m: 90,
    change24h: 0.35,
    icon: createDualFlagIcon('GBP', 'USD'),
    basePrice: 1.2684,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00018,
    sentimentBuy: 56,
    isOtc: false,
  },
  {
    id: 'usd-mxn',
    symbol: 'USD/MXN (OTC)',
    shortLabel: 'USD/MXN...',
    category: 'currencies',
    payout: 78,
    payout5m: 80,
    change24h: 0.03,
    icon: '/assets/icons/flag_usd_mxn.png',
    basePrice: 20.184,
    decimals: 4,
    priceStep: 0.005,
    volatility: 0.004,
    sentimentBuy: 52,
    isOtc: true,
  },
  {
    id: 'nzd-jpy',
    symbol: 'NZD/JPY (OTC)',
    shortLabel: 'NZD/JPY...',
    category: 'currencies',
    payout: 77,
    payout5m: 77,
    change24h: 2.45,
    icon: '/assets/icons/flag_nzd_jpy.png',
    basePrice: 89.64,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.016,
    sentimentBuy: 47,
    isOtc: true,
  },
  {
    id: 'usd-php',
    symbol: 'USD/PHP (OTC)',
    shortLabel: 'USD/PHP...',
    category: 'currencies',
    payout: 77,
    payout5m: 77,
    change24h: 0,
    icon: createDualFlagIcon('USD', 'PHP'),
    basePrice: 58.642,
    decimals: 3,
    priceStep: 0.01,
    volatility: 0.009,
    sentimentBuy: 50,
    isOtc: true,
  },
  {
    id: 'usd-pkr',
    symbol: 'USD/PKR (OTC)',
    shortLabel: 'USD/PKR...',
    category: 'currencies',
    payout: 77,
    payout5m: 78,
    change24h: 0.1,
    icon: '/assets/icons/flag_usd_pkr.png',
    basePrice: 289.647,
    decimals: 3,
    priceStep: 0.01,
    volatility: 0.009,
    sentimentBuy: 92,
    isOtc: true,
  },
  {
    id: 'eur-usd-otc',
    symbol: 'EUR/USD (OTC)',
    shortLabel: 'EUR/USD...',
    category: 'currencies',
    payout: 77,
    payout5m: 81,
    change24h: 0.24,
    icon: '/assets/icons/flag_eur_usd.png',
    basePrice: 1.0865,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00019,
    sentimentBuy: 51,
    isOtc: true,
  },
  {
    id: 'eur-cad',
    symbol: 'EUR/CAD',
    shortLabel: 'EUR/CAD',
    category: 'currencies',
    payout: 76,
    payout5m: 90,
    change24h: 0.14,
    icon: createDualFlagIcon('EUR', 'CAD'),
    basePrice: 1.4982,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00018,
    sentimentBuy: 53,
    isOtc: false,
  },
  {
    id: 'gbp-aud',
    symbol: 'GBP/AUD',
    shortLabel: 'GBP/AUD',
    category: 'currencies',
    payout: 76,
    payout5m: 90,
    change24h: -0.54,
    icon: createDualFlagIcon('GBP', 'AUD'),
    basePrice: 1.9845,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.0002,
    sentimentBuy: 43,
    isOtc: false,
  },
  {
    id: 'eur-aud',
    symbol: 'EUR/AUD',
    shortLabel: 'EUR/AUD',
    category: 'currencies',
    payout: 75,
    payout5m: 90,
    change24h: -0.5,
    icon: createDualFlagIcon('EUR', 'AUD'),
    basePrice: 1.6542,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00019,
    sentimentBuy: 44,
    isOtc: false,
  },
  {
    id: 'usd-cad',
    symbol: 'USD/CAD',
    shortLabel: 'USD/CAD',
    category: 'currencies',
    payout: 75,
    payout5m: 90,
    change24h: -0.24,
    icon: createDualFlagIcon('USD', 'CAD'),
    basePrice: 1.4268,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00017,
    sentimentBuy: 46,
    isOtc: false,
  },
  {
    id: 'gbp-cad',
    symbol: 'GBP/CAD',
    shortLabel: 'GBP/CAD',
    category: 'currencies',
    payout: 74,
    payout5m: 90,
    change24h: 0.1,
    icon: createDualFlagIcon('GBP', 'CAD'),
    basePrice: 1.8065,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00019,
    sentimentBuy: 52,
    isOtc: false,
  },
  {
    id: 'chf-jpy',
    symbol: 'CHF/JPY',
    shortLabel: 'CHF/JPY',
    category: 'currencies',
    payout: 72,
    payout5m: 90,
    change24h: 0.11,
    icon: createDualFlagIcon('CHF', 'JPY'),
    basePrice: 172.84,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.017,
    sentimentBuy: 53,
    isOtc: false,
  },
  {
    id: 'eur-chf',
    symbol: 'EUR/CHF',
    shortLabel: 'EUR/CHF',
    category: 'currencies',
    payout: 72,
    payout5m: 90,
    change24h: -0.15,
    icon: createDualFlagIcon('EUR', 'CHF'),
    basePrice: 0.9342,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00015,
    sentimentBuy: 47,
    isOtc: false,
  },
  {
    id: 'usd-chf',
    symbol: 'USD/CHF',
    shortLabel: 'USD/CHF',
    category: 'currencies',
    payout: 72,
    payout5m: 90,
    change24h: -0.54,
    icon: createDualFlagIcon('USD', 'CHF'),
    basePrice: 0.8914,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.00016,
    sentimentBuy: 42,
    isOtc: false,
  },
  {
    id: 'eur-nzd',
    symbol: 'EUR/NZD (OTC)',
    shortLabel: 'EUR/NZD...',
    category: 'currencies',
    payout: 68,
    payout5m: 66,
    change24h: 2.56,
    icon: '/assets/icons/pairs/eur_nzd.png',
    basePrice: 1.8562,
    decimals: 5,
    priceStep: 0.0002,
    volatility: 0.0002,
    sentimentBuy: 60,
    isOtc: true,
  },

  // CRYPTO (matching Screenshot_2026-12-15_002813_3fd5e5ce.png)
  {
    id: 'axie-otc',
    symbol: 'Axie Infinity (OTC)',
    shortLabel: 'Axie Inf...',
    category: 'crypto',
    payout: 93,
    payout5m: 75,
    change24h: 3.24,
    icon: '/assets/icons/pairs/axie.png',
    basePrice: 7.425,
    decimals: 3,
    priceStep: 0.01,
    volatility: 0.008,
    sentimentBuy: 63,
    isOtc: true,
  },
  {
    id: 'btc-otc',
    symbol: 'Bitcoin (OTC)',
    shortLabel: 'Bitcoin...',
    category: 'crypto',
    payout: 92,
    payout5m: 91,
    change24h: 1.91,
    icon: '/assets/icons/pairs/btc.png',
    basePrice: 98420.5,
    decimals: 2,
    priceStep: 20,
    volatility: 14,
    sentimentBuy: 68,
    isOtc: true,
  },
  {
    id: 'dash-otc',
    symbol: 'Dash (OTC)',
    shortLabel: 'Dash (OTC)',
    category: 'crypto',
    payout: 92,
    payout5m: 65,
    change24h: -1.41,
    icon: '/assets/icons/pairs/dash.png',
    basePrice: 44.82,
    decimals: 2,
    priceStep: 0.05,
    volatility: 0.04,
    sentimentBuy: 43,
    isOtc: true,
  },
  {
    id: 'etc-otc',
    symbol: 'Ethereum Classic (OTC)',
    shortLabel: 'ETC (OTC)',
    category: 'crypto',
    payout: 92,
    payout5m: 91,
    change24h: 2.77,
    icon: '/assets/icons/pairs/etc.png',
    basePrice: 31.64,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.018,
    sentimentBuy: 59,
    isOtc: true,
  },
  {
    id: 'link-otc',
    symbol: 'Chainlink (OTC)',
    shortLabel: 'Chainlink...',
    category: 'crypto',
    payout: 92,
    payout5m: 60,
    change24h: 11.25,
    icon: '/assets/icons/pairs/link.png',
    basePrice: 24.85,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.016,
    sentimentBuy: 72,
    isOtc: true,
  },
  {
    id: 'zec-otc',
    symbol: 'Zcash (OTC)',
    shortLabel: 'Zcash (OTC)',
    category: 'crypto',
    payout: 92,
    payout5m: 92,
    change24h: -4.01,
    icon: '/assets/icons/pairs/zec.png',
    basePrice: 56.12,
    decimals: 2,
    priceStep: 0.05,
    volatility: 0.04,
    sentimentBuy: 39,
    isOtc: true,
  },
  {
    id: 'avax-otc',
    symbol: 'Avalanche (OTC)',
    shortLabel: 'Avalanche...',
    category: 'crypto',
    payout: 88,
    payout5m: 86,
    change24h: 12.51,
    icon: '/assets/icons/pairs/avax.png',
    basePrice: 46.92,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.019,
    sentimentBuy: 70,
    isOtc: true,
  },
  {
    id: 'bnb-otc',
    symbol: 'Binance Coin (OTC)',
    shortLabel: 'BNB (OTC)',
    category: 'crypto',
    payout: 85,
    payout5m: 81,
    change24h: -1.24,
    icon: '/assets/icons/pairs/bnb.png',
    basePrice: 704.2,
    decimals: 2,
    priceStep: 0.5,
    volatility: 0.35,
    sentimentBuy: 46,
    isOtc: true,
  },
  {
    id: 'eth-otc',
    symbol: 'Ethereum (OTC)',
    shortLabel: 'ETH (OTC)',
    category: 'crypto',
    payout: 85,
    payout5m: 79,
    change24h: -3.34,
    icon: '/assets/icons/pairs/eth.png',
    basePrice: 3684.5,
    decimals: 2,
    priceStep: 2,
    volatility: 1.5,
    sentimentBuy: 42,
    isOtc: true,
  },
  {
    id: 'dot-otc',
    symbol: 'Polkadot (OTC)',
    shortLabel: 'Polkadot...',
    category: 'crypto',
    payout: 80,
    payout5m: 65,
    change24h: 30.76,
    icon: '/assets/icons/pairs/dot.png',
    basePrice: 9.842,
    decimals: 3,
    priceStep: 0.01,
    volatility: 0.008,
    sentimentBuy: 76,
    isOtc: true,
  },
  {
    id: 'bch-otc',
    symbol: 'Bitcoin Cash (OTC)',
    shortLabel: 'BCH (OTC)',
    category: 'crypto',
    payout: 79,
    payout5m: 89,
    change24h: -2.29,
    icon: '/assets/icons/pairs/bch.png',
    basePrice: 512.4,
    decimals: 2,
    priceStep: 0.5,
    volatility: 0.3,
    sentimentBuy: 44,
    isOtc: true,
  },
  {
    id: 'trump-otc',
    symbol: 'Trump (OTC)',
    shortLabel: 'Trump...',
    category: 'crypto',
    payout: 78,
    payout5m: 73,
    change24h: -2.25,
    icon: '/assets/icons/pairs/trump.png',
    basePrice: 18.42,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.015,
    sentimentBuy: 48,
    isOtc: true,
  },
  {
    id: 'ton-otc',
    symbol: 'Toncoin (OTC)',
    shortLabel: 'Toncoin...',
    category: 'crypto',
    payout: 72,
    payout5m: 40,
    change24h: 11.31,
    icon: '/assets/icons/pairs/ton.png',
    basePrice: 6.418,
    decimals: 3,
    priceStep: 0.005,
    volatility: 0.004,
    sentimentBuy: 67,
    isOtc: true,
  },
  {
    id: 'cosmos-otc',
    symbol: 'Cosmos (OTC)',
    shortLabel: 'Cosmos (OTC)',
    category: 'crypto',
    payout: 86,
    payout5m: 76,
    change24h: 1.28,
    icon: '/assets/icons/flag_cosmos.png',
    basePrice: 8.426,
    decimals: 3,
    priceStep: 0.01,
    volatility: 0.009,
    sentimentBuy: 64,
    isOtc: true,
  },

  // COMMODITIES
  {
    id: 'gold-otc',
    symbol: 'Gold (OTC)',
    shortLabel: 'Gold (OTC)',
    category: 'commodities',
    payout: 91,
    payout5m: 89,
    change24h: 0.48,
    icon: '/assets/icons/pairs/bnb.png',
    basePrice: 2684.5,
    decimals: 2,
    priceStep: 1,
    volatility: 0.85,
    sentimentBuy: 62,
    isOtc: true,
  },
  {
    id: 'silver-otc',
    symbol: 'Silver (OTC)',
    shortLabel: 'Silver...',
    category: 'commodities',
    payout: 87,
    payout5m: 85,
    change24h: -0.32,
    icon: '/assets/icons/pairs/eth.png',
    basePrice: 31.42,
    decimals: 3,
    priceStep: 0.02,
    volatility: 0.016,
    sentimentBuy: 51,
    isOtc: true,
  },
  {
    id: 'uscrude-otc',
    symbol: 'USCrude (OTC)',
    shortLabel: 'USCrude...',
    category: 'commodities',
    payout: 84,
    payout5m: 82,
    change24h: 1.15,
    icon: '/assets/icons/pairs/btc.png',
    basePrice: 71.24,
    decimals: 2,
    priceStep: 0.05,
    volatility: 0.04,
    sentimentBuy: 55,
    isOtc: true,
  },
  {
    id: 'ukbrent-otc',
    symbol: 'UKBrent (OTC)',
    shortLabel: 'UKBrent...',
    category: 'commodities',
    payout: 82,
    payout5m: 80,
    change24h: 0.89,
    icon: '/assets/icons/pairs/avax.png',
    basePrice: 74.68,
    decimals: 2,
    priceStep: 0.05,
    volatility: 0.04,
    sentimentBuy: 53,
    isOtc: true,
  },

  // STOCKS
  {
    id: 'apple-otc',
    symbol: 'Apple (OTC)',
    shortLabel: 'Apple...',
    category: 'stocks',
    payout: 90,
    payout5m: 88,
    change24h: 0.84,
    icon: '/assets/icons/pairs/nzd_usd.png',
    basePrice: 246.85,
    decimals: 2,
    priceStep: 0.2,
    volatility: 0.14,
    sentimentBuy: 65,
    isOtc: true,
  },
  {
    id: 'microsoft-otc',
    symbol: 'Microsoft (OTC)',
    shortLabel: 'Microsoft...',
    category: 'stocks',
    payout: 89,
    payout5m: 87,
    change24h: 1.12,
    icon: '/assets/icons/pairs/ton.png',
    basePrice: 448.12,
    decimals: 2,
    priceStep: 0.5,
    volatility: 0.3,
    sentimentBuy: 61,
    isOtc: true,
  },
  {
    id: 'tesla-otc',
    symbol: 'Tesla (OTC)',
    shortLabel: 'Tesla...',
    category: 'stocks',
    payout: 88,
    payout5m: 84,
    change24h: -1.46,
    icon: '/assets/icons/pairs/avax.png',
    basePrice: 412.4,
    decimals: 2,
    priceStep: 0.5,
    volatility: 0.35,
    sentimentBuy: 47,
    isOtc: true,
  },
  {
    id: 'boeing-otc',
    symbol: 'Boeing Company (OTC)',
    shortLabel: 'Boeing...',
    category: 'stocks',
    payout: 85,
    payout5m: 82,
    change24h: 0.34,
    icon: '/assets/icons/pairs/axie.png',
    basePrice: 172.35,
    decimals: 2,
    priceStep: 0.2,
    volatility: 0.15,
    sentimentBuy: 52,
    isOtc: true,
  },
];

// Initial 11 open tabs matching the exact order in the top tabs bar screenshot
export const INITIAL_OPEN_TAB_IDS = [
  'nzd-chf',
  'usd-brl',
  'usd-inr',
  'usd-pkr',
  'nzd-jpy',
  'usd-ars',
  'usd-bdt',
  'usd-mxn',
  'cosmos-otc',
  'eur-usd',
  'eur-usd-otc',
];

// Deterministic pseudo-random helper so initial pair charts look realistic & consistent
function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const HIST_SIZE_TIERS = [0.08, 0.28, 0.52, 0.76, 0.96, 1.14, 1.28];

function pickHistSizeFactor(rng: () => number): number {
  const r = rng();
  const base =
    r < 0.14
      ? HIST_SIZE_TIERS[0] // flat doji / micro body
      : r < 0.34
      ? HIST_SIZE_TIERS[1] // small body
      : r < 0.62
      ? HIST_SIZE_TIERS[2] // medium-small body
      : r < 0.82
      ? HIST_SIZE_TIERS[3] // medium body
      : r < 0.92
      ? HIST_SIZE_TIERS[4] // medium-strong body
      : r < 0.97
      ? HIST_SIZE_TIERS[5] // moderate strong body
      : HIST_SIZE_TIERS[6]; // capped upper-medium body (never max/giant)
  return base * (0.88 + rng() * 0.24);
}

function pickHistWick(rng: () => number, baseUnit: number, sizeFactor: number): number {
  const r = rng();
  if (sizeFactor >= 1.0) {
    // Tall/impulse candles in Quotex typically have zero, short, or modest wicks
    if (r < 0.36) return baseUnit * (0.0 + rng() * 0.08);
    if (r < 0.80) return baseUnit * (0.10 + rng() * 0.32);
    return baseUnit * (0.35 + rng() * 0.48);
  }
  if (sizeFactor <= 0.15) {
    // Doji/micro candles often carry medium to dramatic long wicks
    if (r < 0.15) return baseUnit * (0.05 + rng() * 0.15);
    if (r < 0.65) return baseUnit * (0.28 + rng() * 0.52);
    return baseUnit * (0.85 + rng() * 1.15);
  }
  // Small & medium candles: mix of tight, medium, and occasional long pin-bar wicks
  if (r < 0.28) return baseUnit * (0.0 + rng() * 0.12);
  if (r < 0.72) return baseUnit * (0.18 + rng() * 0.48);
  return baseUnit * (0.70 + rng() * 0.95);
}

function pickHistLegLength(rng: () => number): number {
  const r = rng();
  if (r < 0.62) return 1 + Math.floor(rng() * 3); // 1, 2, or 3 candles
  if (r < 0.88) return 4 + Math.floor(rng() * 3); // 4, 5, or 6 candles
  return 7 + Math.floor(rng() * 4); // 7 to 10 candles
}

/**
 * Generates initial historical candles (default 4,320 = 3 full days of 1m candles)
 * with randomized candle sizes (small to mega) and randomized small/big wicks per pair.
 * For USD/PKR (OTC) and USD/BDT (OTC), the most recent pattern candles stay exact.
 */
export function generateInitialCandles(
  pair: AssetPair,
  currentMinuteMs: number,
  count = 4320,
  timeframe: TimeframeKey = '1m',
  randomSeed?: number
): Candle[] {
  const candles: Candle[] = [];
  const stepMs = TIMEFRAME_MS[timeframe] ?? 60_000;
  const usePresetPattern = timeframe === '1m' && randomSeed === undefined;

  if (usePresetPattern && pair.id === 'usd-pkr') {
    const pattern: Array<[number, number, number, number]> = [
      [289.608, 289.627, 289.596, 289.616],
      [289.614, 289.617, 289.595, 289.599],
      [289.599, 289.603, 289.570, 289.602],
      [289.602, 289.603, 289.581, 289.589],
      [289.589, 289.601, 289.575, 289.594],
      [289.594, 289.611, 289.591, 289.610],
      [289.610, 289.648, 289.609, 289.632],
      [289.632, 289.658, 289.626, 289.648],
      [289.648, 289.649, 289.618, 289.622],
      [289.622, 289.639, 289.620, 289.634],
      [289.634, 289.643, 289.629, 289.638],
      [289.638, 289.648, 289.636, 289.646],
      [289.646, 289.676, 289.645, 289.659],
      [289.659, 289.667, 289.650, 289.652],
      [289.652, 289.673, 289.644, 289.670],
      [289.670, 289.681, 289.643, 289.647],
      [289.648, 289.657, 289.630, 289.647],
      [289.649, 289.650, 289.631, 289.633],
    ];

    const histCount = Math.max(0, count - pattern.length - 1);
    const rng = seededRand(44821);
    const reversedHist: Omit<Candle, 'time'>[] = [];
    let endPrice = pattern[0][0];
    let legDir = 1;
    let legLeft = 2;

    for (let i = 0; i < histCount; i++) {
      if (legLeft <= 0) {
        legDir *= -1;
        legLeft = pickHistLegLength(rng);
      }
      legLeft--;

      const candleDir = legLeft >= 2 && rng() < 0.16 ? -legDir : legDir;
      const sizeFactor = pickHistSizeFactor(rng);
      const bodySpan = 0.026 * sizeFactor;
      const meanPull = (289.62 - endPrice) * 0.015;
      const stepDelta = candleDir * bodySpan + meanPull;

      const open = Number(Math.max(289.20, Math.min(290.10, endPrice - stepDelta)).toFixed(3));
      const close = endPrice;
      const wickUp = pickHistWick(rng, 0.015, sizeFactor);
      const wickDown = pickHistWick(rng, 0.015, sizeFactor);
      const high = Number((Math.max(open, close) + wickUp).toFixed(3));
      const low = Number((Math.min(open, close) - wickDown).toFixed(3));
      reversedHist.push({ open, high, low, close });
      endPrice = open;
    }

    reversedHist.reverse();

    const totalCompleted = reversedHist.length + pattern.length;
    for (let i = 0; i < reversedHist.length; i++) {
      const t = currentMinuteMs - (totalCompleted - i) * stepMs;
      candles.push({ ...reversedHist[i], time: t });
    }
    for (let j = 0; j < pattern.length; j++) {
      const t = currentMinuteMs - (pattern.length - j) * stepMs;
      const [o, h, l, c] = pattern[j];
      candles.push({ time: t, open: o, high: h, low: l, close: c });
    }
    candles.push({
      time: currentMinuteMs,
      open: 289.635,
      high: 289.648,
      low: 289.634,
      close: 289.647,
    });
    return candles;
  }

  if (usePresetPattern && pair.id === 'usd-bdt') {
    const pattern: Array<[number, number, number, number]> = [
      [131.469, 131.472, 131.425, 131.459],
      [131.459, 131.488, 131.456, 131.461],
      [131.461, 131.463, 131.434, 131.435],
      [131.435, 131.448, 131.428, 131.432],
      [131.432, 131.445, 131.420, 131.439],
      [131.439, 131.449, 131.432, 131.436],
      [131.436, 131.438, 131.368, 131.372],
      [131.372, 131.404, 131.366, 131.401],
      [131.401, 131.456, 131.399, 131.453],
      [131.453, 131.482, 131.450, 131.475],
      [131.475, 131.485, 131.430, 131.433],
      [131.433, 131.461, 131.426, 131.458],
      [131.458, 131.460, 131.435, 131.438],
      [131.438, 131.442, 131.422, 131.425],
      [131.425, 131.463, 131.424, 131.459],
      [131.459, 131.476, 131.424, 131.425],
      [131.425, 131.428, 131.412, 131.416],
      [131.416, 131.448, 131.394, 131.418],
      [131.418, 131.449, 131.391, 131.446],
      [131.446, 131.464, 131.434, 131.461],
      [131.461, 131.491, 131.452, 131.455],
      [131.455, 131.480, 131.452, 131.474],
      [131.474, 131.488, 131.456, 131.459],
      [131.459, 131.463, 131.450, 131.452],
      [131.452, 131.458, 131.434, 131.453],
      [131.453, 131.483, 131.450, 131.481],
      [131.481, 131.484, 131.466, 131.469],
      [131.469, 131.471, 131.432, 131.433],
      [131.433, 131.492, 131.431, 131.489],
      [131.489, 131.495, 131.446, 131.449],
      [131.449, 131.456, 131.363, 131.366],
      [131.366, 131.377, 131.356, 131.369],
      [131.369, 131.384, 131.363, 131.377],
      [131.377, 131.398, 131.375, 131.395],
    ];

    const histCount = Math.max(0, count - pattern.length - 1);
    const rng = seededRand(90210);
    const reversedHist: Omit<Candle, 'time'>[] = [];
    let endPrice = pattern[0][0];
    let legDir = 1;
    let legLeft = 2;

    for (let i = 0; i < histCount; i++) {
      if (legLeft <= 0) {
        legDir *= -1;
        legLeft = pickHistLegLength(rng);
      }
      legLeft--;

      // Occasional minor counter-candle inside longer legs
      const candleDir = legLeft >= 2 && rng() < 0.16 ? -legDir : legDir;
      const sizeFactor = pickHistSizeFactor(rng);
      const bodySpan = 0.042 * sizeFactor;
      const meanPull = (131.45 - endPrice) * 0.014;
      const stepDelta = candleDir * bodySpan + meanPull;

      const open = Number(Math.max(131.02, Math.min(131.92, endPrice - stepDelta)).toFixed(3));
      const close = endPrice;
      const wickUp = pickHistWick(rng, 0.020, sizeFactor);
      const wickDown = pickHistWick(rng, 0.020, sizeFactor);
      const high = Number((Math.max(open, close) + wickUp).toFixed(3));
      const low = Number((Math.min(open, close) - wickDown).toFixed(3));
      reversedHist.push({ open, high, low, close });
      endPrice = open;
    }

    reversedHist.reverse();

    const totalCompleted = reversedHist.length + pattern.length;
    for (let i = 0; i < reversedHist.length; i++) {
      const t = currentMinuteMs - (totalCompleted - i) * stepMs;
      candles.push({ ...reversedHist[i], time: t });
    }
    for (let j = 0; j < pattern.length; j++) {
      const t = currentMinuteMs - (pattern.length - j) * stepMs;
      const [o, h, l, c] = pattern[j];
      candles.push({ time: t, open: o, high: h, low: l, close: c });
    }
    candles.push({
      time: currentMinuteMs,
      open: 131.395,
      high: 131.398,
      low: 131.360,
      close: 131.393,
    });
    return candles;
  }

  const tfOffset = timeframe
    .split('')
    .reduce((acc, ch) => acc * 17 + ch.charCodeAt(0), 13);
  const seedNum =
    randomSeed !== undefined
      ? randomSeed
      : pair.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7) ^ (tfOffset * 997);
  const rng = seededRand(seedNum);
  const tfScale = Math.max(0.55, Math.min(2.6, Math.pow(stepMs / 60_000, 0.25)));
  const temp: Omit<Candle, 'time'>[] = [];
  const anchorOffset =
    usePresetPattern ? 0 : (rng() - 0.5) * pair.volatility * 18 * tfScale;
  let p = Number(Math.max(pair.priceStep * 6, pair.basePrice + anchorOffset).toFixed(pair.decimals));
  let legDir = rng() < 0.5 ? 1 : -1;
  let legLeft = pickHistLegLength(rng);

  // Walk backwards from basePrice with independent per-pair/per-timeframe zigzag & mixed candle sizes
  const reversed: Omit<Candle, 'time'>[] = [];
  for (let i = 0; i < count; i++) {
    if (legLeft <= 0) {
      legDir *= -1;
      legLeft = pickHistLegLength(rng);
    }
    legLeft--;

    const candleDir = legLeft >= 2 && rng() < 0.16 ? -legDir : legDir;
    const sizeFactor = pickHistSizeFactor(rng);
    const bodySpan = pair.volatility * 3.1 * tfScale * sizeFactor;
    const meanPull = (pair.basePrice - p) * 0.012;
    const move = candleDir * bodySpan + meanPull;

    const open = Number(Math.max(pair.priceStep * 5, p - move).toFixed(pair.decimals));
    const close = p;
    const wickUp = pickHistWick(rng, pair.volatility * 1.1 * tfScale, sizeFactor);
    const wickDown = pickHistWick(rng, pair.volatility * 1.1 * tfScale, sizeFactor);
    const high = Number((Math.max(open, close) + wickUp).toFixed(pair.decimals));
    const low = Number((Math.min(open, close) - wickDown).toFixed(pair.decimals));
    reversed.push({ open, high, low, close });
    p = open;
  }

  reversed.reverse();
  temp.push(...reversed);

  for (let i = 0; i < temp.length; i++) {
    const t = currentMinuteMs - (temp.length - 1 - i) * stepMs;
    candles.push({ time: t, ...temp[i] });
  }
  return candles;
}

/**
 * Generates realistic forward OHLC candles between fromOpenMs and toOpenMs
 * (inclusive) anchored at startPrice so background/minimized tab gaps fill
 * seamlessly with natural bodies, wicks, higher highs, and lower lows.
 */
export function generateCatchUpCandles(
  pair: AssetPair,
  startPrice: number,
  fromOpenMs: number,
  toOpenMs: number,
  stepMs: number
): Candle[] {
  if (toOpenMs < fromOpenMs || stepMs <= 0) return [];
  const count = Math.min(5000, Math.floor((toOpenMs - fromOpenMs) / stepMs) + 1);
  if (count <= 0) return [];

  const pairHash = pair.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17);
  const seed = (Math.floor(fromOpenMs / stepMs) ^ (pairHash * 2654435761)) >>> 0;
  const rng = seededRand(seed);
  const tfScale = Math.max(0.55, Math.min(2.6, Math.pow(stepMs / 60_000, 0.25)));

  const out: Candle[] = [];
  let prevClose = Number(Math.max(pair.priceStep * 5, startPrice).toFixed(pair.decimals));
  let legDir = rng() < 0.5 ? 1 : -1;
  let legLeft = pickHistLegLength(rng);

  for (let i = 0; i < count; i++) {
    const t = fromOpenMs + i * stepMs;
    const isRunningBar = t === toOpenMs;

    if (legLeft <= 0) {
      legDir *= -1;
      legLeft = pickHistLegLength(rng);
    }
    legLeft--;

    const candleDir = legLeft >= 2 && rng() < 0.16 ? -legDir : legDir;
    const sizeFactor = pickHistSizeFactor(rng) * (isRunningBar ? 0.55 : 1);
    const bodySpan = pair.volatility * 3.1 * tfScale * sizeFactor;
    const meanPull = (pair.basePrice - prevClose) * 0.012;
    const move = candleDir * bodySpan + meanPull;

    const open = prevClose;
    const close = Number(Math.max(pair.priceStep * 5, open + move).toFixed(pair.decimals));
    const wickUnit = pair.volatility * 1.1 * tfScale * (isRunningBar ? 0.55 : 1);
    const wickUp = pickHistWick(rng, wickUnit, sizeFactor);
    const wickDown = pickHistWick(rng, wickUnit, sizeFactor);
    const high = Number((Math.max(open, close) + wickUp).toFixed(pair.decimals));
    const low = Number((Math.min(open, close) - wickDown).toFixed(pair.decimals));

    out.push({ time: t, open, high, low, close });
    prevClose = close;
  }

  return out;
}

