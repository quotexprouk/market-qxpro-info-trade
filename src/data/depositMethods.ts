export type DepositCategoryId = 'popular' | 'epay' | 'crypto';

export interface DepositPaymentMethod {
  id: string;
  name: string;
  icon: string;
  minAmount: number;
  maxAmount?: number;
  mobileMinAmount?: number;
  lastUsed?: boolean;
  repeat?: boolean;
  isWideIcon?: boolean;
  category: 'epay' | 'crypto';
}

export interface DepositPromoCode {
  code: string;
  percent: number;
  minDeposit: number;
  maxBonus: number;
  wager: number;
}

export const DEPOSIT_PROMO_CODES: DepositPromoCode[] = [
  {
    code: 'QUOTEXVIP30',
    percent: 30,
    minDeposit: 100,
    maxBonus: 1000,
    wager: 100,
  },
  {
    code: 'QUOTEXVIP50',
    percent: 50,
    minDeposit: 150,
    maxBonus: 5000,
    wager: 100,
  },
  {
    code: 'QUOTEXVIP100',
    percent: 100,
    minDeposit: 300,
    maxBonus: 10000,
    wager: 100,
  },
];

export interface DepositCategoryMeta {
  id: DepositCategoryId;
  tabLabel: string;
  sectionTitle: string;
  count: number;
  countLabel: string;
  previewIcons: string[];
  moreCount?: number;
}

export const POPULAR_DEPOSIT_METHODS: DepositPaymentMethod[] = [
  {
    id: 'pop-binance-last',
    name: 'Binance Pay',
    icon: '/assets/icons/payments/binance_pay.png',
    minAmount: 10,
    lastUsed: true,
    repeat: true,
    category: 'crypto',
  },
  {
    id: 'pop-binance',
    name: 'Binance Pay',
    icon: '/assets/icons/payments/binance_pay.png',
    minAmount: 10,
    category: 'crypto',
  },
  {
    id: 'pop-bkash',
    name: 'Bkash (P2C)',
    icon: '/assets/icons/payments/bkash.png',
    minAmount: 10,
    category: 'epay',
  },
  {
    id: 'pop-nagad',
    name: 'Nagad (P2C)',
    icon: '/assets/icons/payments/nagad.png',
    minAmount: 10,
    category: 'epay',
  },
  {
    id: 'pop-usdt-bep20',
    name: 'USDT (BEP-20)',
    icon: '/assets/icons/payments/usdt_bep20.png',
    minAmount: 20,
    isWideIcon: true,
    category: 'crypto',
  },
  {
    id: 'pop-bybit',
    name: 'Bybit Pay',
    icon: '/assets/icons/payments/bybit_pay.png',
    minAmount: 10,
    category: 'crypto',
  },
  {
    id: 'pop-usdt-trc20-1',
    name: 'USDT (TRC-20)',
    icon: '/assets/icons/payments/usdt_trc20.png',
    minAmount: 10,
    isWideIcon: true,
    category: 'crypto',
  },
  {
    id: 'pop-usdt-trc20-2',
    name: 'USDT (TRC-20)',
    icon: '/assets/icons/payments/usdt_trc20.png',
    minAmount: 10,
    isWideIcon: true,
    category: 'crypto',
  },
  {
    id: 'pop-usdc-erc20',
    name: 'USDC (USDC ERC-20)',
    icon: '/assets/icons/payments/usdc_erc20.png',
    minAmount: 50,
    isWideIcon: true,
    category: 'crypto',
  },
];

export const EPAY_DEPOSIT_METHODS: DepositPaymentMethod[] = [
  {
    id: 'epay-bkash',
    name: 'Bkash (P2C)',
    icon: '/assets/icons/payments/bkash.png',
    minAmount: 10,
    category: 'epay',
  },
  {
    id: 'epay-nagad',
    name: 'Nagad (P2C)',
    icon: '/assets/icons/payments/nagad.png',
    minAmount: 10,
    category: 'epay',
  },
];

export const CRYPTO_DEPOSIT_METHODS: DepositPaymentMethod[] = [
  {
    id: 'crypto-bybit',
    name: 'Bybit Pay',
    icon: '/assets/icons/payments/bybit_pay.png',
    minAmount: 10,
    category: 'crypto',
  },
  {
    id: 'crypto-binance',
    name: 'Binance Pay',
    icon: '/assets/icons/payments/binance_pay.png',
    minAmount: 10,
    category: 'crypto',
  },
  {
    id: 'crypto-usdt-trc20',
    name: 'USDT (TRC-20)',
    icon: '/assets/icons/payments/usdt_trc20.png',
    minAmount: 10,
    isWideIcon: true,
    category: 'crypto',
  },
  {
    id: 'crypto-usdt-erc20',
    name: 'USDT (ERC-20)',
    icon: '/assets/icons/payments/usdt_erc20.png',
    minAmount: 10,
    isWideIcon: true,
    category: 'crypto',
  },
  {
    id: 'crypto-usdt-polygon',
    name: 'USDT (Polygon)',
    icon: '/assets/icons/payments/usdt_polygon.png',
    minAmount: 10,
    isWideIcon: true,
    category: 'crypto',
  },
  {
    id: 'crypto-usdc-erc20',
    name: 'USDC (ERC-20)',
    icon: '/assets/icons/payments/usdc_erc20.png',
    minAmount: 10,
    isWideIcon: true,
    category: 'crypto',
  },
  {
    id: 'crypto-usdc-polygon',
    name: 'USDC (Polygon)',
    icon: '/assets/icons/payments/usdc_polygon.png',
    minAmount: 10,
    isWideIcon: true,
    category: 'crypto',
  },
  {
    id: 'crypto-usdc-bep20',
    name: 'USDC (BEP-20)',
    icon: '/assets/icons/payments/usdc_bep20.png',
    minAmount: 10,
    category: 'crypto',
  },
  {
    id: 'crypto-usdt-bep20',
    name: 'USDT (BEP-20)',
    icon: '/assets/icons/payments/usdt_bep20.png',
    minAmount: 20,
    isWideIcon: true,
    category: 'crypto',
  },
  {
    id: 'crypto-btc',
    name: 'Bitcoin (BTC)',
    icon: '/assets/icons/payments/btc.png',
    minAmount: 50,
    category: 'crypto',
  },
  {
    id: 'crypto-eth',
    name: 'Ethereum (ETH)',
    icon: '/assets/icons/payments/eth.png',
    minAmount: 50,
    category: 'crypto',
  },
  {
    id: 'crypto-ltc',
    name: 'Litecoin (LTC)',
    icon: '/assets/icons/payments/ltc.png',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-bch',
    name: 'Bitcoin Cash',
    icon: '/assets/icons/payments/bch.png',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-trx',
    name: 'Tron (TRX)',
    icon: '/assets/icons/payments/trx.png',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-dash',
    name: 'Dash',
    icon: '/assets/icons/payments/dash.svg',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-matic',
    name: 'Polygon (MATIC)',
    icon: '/assets/icons/payments/matic.svg',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-sol',
    name: 'Solana (SOL)',
    icon: '/assets/icons/payments/sol.svg',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-xrp',
    name: 'Ripple (XRP)',
    icon: '/assets/icons/payments/xrp.svg',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-doge',
    name: 'Dogecoin (DOGE)',
    icon: '/assets/icons/payments/doge.svg',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-ton',
    name: 'Toncoin (TON)',
    icon: '/assets/icons/payments/ton.svg',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-bnb',
    name: 'BNB (BEP-20)',
    icon: '/assets/icons/payments/bnb.svg',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-ada',
    name: 'Cardano (ADA)',
    icon: '/assets/icons/payments/ada.svg',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-dot',
    name: 'Polkadot (DOT)',
    icon: '/assets/icons/payments/dot.svg',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-link',
    name: 'Chainlink (LINK)',
    icon: '/assets/icons/payments/link.svg',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-avax',
    name: 'Avalanche (AVAX)',
    icon: '/assets/icons/payments/avax.svg',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-etc',
    name: 'Ethereum Classic (ETC)',
    icon: '/assets/icons/payments/etc.svg',
    minAmount: 15,
    category: 'crypto',
  },
  {
    id: 'crypto-zec',
    name: 'Zcash (ZEC)',
    icon: '/assets/icons/payments/zec.svg',
    minAmount: 15,
    category: 'crypto',
  },
];

export const DEPOSIT_CATEGORIES: DepositCategoryMeta[] = [
  {
    id: 'popular',
    tabLabel: 'POPULAR',
    sectionTitle: 'Popular in your region',
    count: POPULAR_DEPOSIT_METHODS.length,
    countLabel: `${POPULAR_DEPOSIT_METHODS.length} methods`,
    previewIcons: [
      '/assets/icons/payments/binance_pay.png',
      '/assets/icons/payments/binance_pay.png',
      '/assets/icons/payments/bkash.png',
      '/assets/icons/payments/nagad.png',
      '/assets/icons/payments/usdt_bep20.png',
    ],
    moreCount: 4,
  },
  {
    id: 'epay',
    tabLabel: 'E-PAY',
    sectionTitle: 'E-Pay',
    count: EPAY_DEPOSIT_METHODS.length,
    countLabel: `${EPAY_DEPOSIT_METHODS.length} methods`,
    previewIcons: [
      '/assets/icons/payments/bkash.png',
      '/assets/icons/payments/nagad.png',
    ],
  },
  {
    id: 'crypto',
    tabLabel: 'CRYPTO',
    sectionTitle: 'Crypto',
    count: CRYPTO_DEPOSIT_METHODS.length,
    countLabel: `${CRYPTO_DEPOSIT_METHODS.length} methods`,
    previewIcons: [
      '/assets/icons/payments/bybit_pay.png',
      '/assets/icons/payments/binance_pay.png',
      '/assets/icons/payments/usdt_trc20.png',
      '/assets/icons/payments/usdt_erc20.png',
      '/assets/icons/payments/usdt_polygon.png',
    ],
    moreCount: 22,
  },
];

export const DEPOSIT_METHODS_BY_CATEGORY: Record<DepositCategoryId, DepositPaymentMethod[]> = {
  popular: POPULAR_DEPOSIT_METHODS,
  epay: EPAY_DEPOSIT_METHODS,
  crypto: CRYPTO_DEPOSIT_METHODS,
};
