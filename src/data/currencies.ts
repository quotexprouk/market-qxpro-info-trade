export type CurrencyCode = 'USD' | 'GBP' | 'BRL' | 'IDR' | 'MYR' | 'INR' | 'BDT';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  flag: string;
  /** Units per 1 USD */
  usdRate: number;
}

export const CURRENCIES: CurrencyConfig[] = [
  {
    code: 'USD',
    symbol: '$',
    name: 'US Dollar',
    flag: '/assets/icons/currencies/cur_usd.png',
    usdRate: 1,
  },
  {
    code: 'GBP',
    symbol: '£',
    name: 'British Pound',
    flag: '/assets/icons/currencies/cur_gbp.png',
    usdRate: 0.79,
  },
  {
    code: 'BRL',
    symbol: 'R$',
    name: 'Brazilian Real',
    flag: '/assets/icons/currencies/cur_brl.png',
    usdRate: 5.98,
  },
  {
    code: 'IDR',
    symbol: 'Rp',
    name: 'Indonesian Rupiah',
    flag: '/assets/icons/currencies/cur_idr.png',
    usdRate: 15920,
  },
  {
    code: 'MYR',
    symbol: 'RM',
    name: 'Malaysian Ringgit',
    flag: '/assets/icons/currencies/cur_myr.png',
    usdRate: 4.46,
  },
  {
    code: 'INR',
    symbol: '₹',
    name: 'Indian Rupee',
    flag: '/assets/icons/currencies/cur_inr.png',
    usdRate: 84.85,
  },
  {
    code: 'BDT',
    symbol: '৳',
    name: 'Bangladeshi Taka',
    flag: '/assets/icons/currencies/cur_bdt.png',
    usdRate: 128.04,
  },
];

export function getCurrencyConfig(code: CurrencyCode): CurrencyConfig {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function getExchangeRate(from: CurrencyCode, to: CurrencyCode): number {
  const fromCfg = getCurrencyConfig(from);
  const toCfg = getCurrencyConfig(to);
  return toCfg.usdRate / fromCfg.usdRate;
}

export function formatMoney(amount: number, symbol: string): string {
  return `${symbol}${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
