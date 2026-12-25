import type { DepositPaymentMethod } from '../data/depositMethods';
import type { CloudPaymentPolicy, CryptoWalletRecord } from '../firebase';

export function isEpaySupportMethod(method: Pick<DepositPaymentMethod, 'id' | 'name'>): boolean {
  const key = `${method.id} ${method.name}`.toLowerCase();
  return key.includes('bkash') || key.includes('nagad');
}

export function isBinancePayMethod(method: Pick<DepositPaymentMethod, 'id' | 'name'>): boolean {
  const key = `${method.id} ${method.name}`.toLowerCase();
  return key.includes('binance');
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Matches a deposit method card against live active crypto wallets configured in
 * Payment Policy -> Crypto Payment System (including any newly added wallet).
 */
export function matchActiveCryptoWallet(
  method: Pick<DepositPaymentMethod, 'id' | 'name' | 'category'>,
  activeWallets: CryptoWalletRecord[]
): CryptoWalletRecord | null {
  if (isBinancePayMethod(method) || isEpaySupportMethod(method)) return null;
  const key = `${method.id} ${method.name}`.toLowerCase();
  const enabled = activeWallets.filter((w) => w.enabled && w.address.trim().length > 0);
  if (enabled.length === 0) return null;

  // Explicit popular crypto matches
  if (key.includes('usdt') && (key.includes('bep') || key.includes('bsc'))) {
    return (
      enabled.find(
        (w) =>
          w.asset.toUpperCase() === 'USDT' &&
          (w.network.toUpperCase() === 'BSC' ||
            normalizeToken(w.network).includes('bep') ||
            normalizeToken(w.networkLabel).includes('bep20'))
      ) || null
    );
  }
  if (key.includes('usdt') && (key.includes('trc') || key.includes('trx'))) {
    return (
      enabled.find(
        (w) =>
          w.asset.toUpperCase() === 'USDT' &&
          (w.network.toUpperCase() === 'TRX' ||
            normalizeToken(w.network).includes('trc') ||
            normalizeToken(w.networkLabel).includes('trc20'))
      ) || null
    );
  }
  if (key.includes('usdt') && (key.includes('erc') || key.includes('eth'))) {
    return (
      enabled.find(
        (w) =>
          w.asset.toUpperCase() === 'USDT' &&
          (w.network.toUpperCase() === 'ETH' ||
            normalizeToken(w.network).includes('erc') ||
            normalizeToken(w.networkLabel).includes('erc20'))
      ) || null
    );
  }
  if (key.includes('bitcoin cash') || key.includes('bch')) {
    return enabled.find((w) => w.asset.toUpperCase() === 'BCH') || null;
  }
  if (key.includes('bitcoin') || (key.includes('btc') && !key.includes('bch'))) {
    return enabled.find((w) => w.asset.toUpperCase() === 'BTC') || null;
  }

  // Dynamic match for any custom asset/network added later by Super Admin
  const normalizedKey = normalizeToken(key);
  for (const w of enabled) {
    const assetTok = normalizeToken(w.asset);
    const netTok = normalizeToken(w.network);
    const labelTok = normalizeToken(w.networkLabel);
    if (!assetTok) continue;
    if (!normalizedKey.includes(assetTok)) continue;

    // Avoid matching 'btc' against 'bch' or 'usdt' against 'usdc'
    if (assetTok === 'usdt' || assetTok === 'usdc') {
      const hasNetMatch =
        (netTok.length >= 2 && normalizedKey.includes(netTok)) ||
        (labelTok.includes('polygon') && normalizedKey.includes('polygon')) ||
        (labelTok.includes('matic') && normalizedKey.includes('polygon')) ||
        (labelTok.includes('trc20') && normalizedKey.includes('trc20')) ||
        (labelTok.includes('bep20') && normalizedKey.includes('bep20')) ||
        (labelTok.includes('erc20') && normalizedKey.includes('erc20')) ||
        (labelTok.includes('sol') && normalizedKey.includes('sol')) ||
        (labelTok.includes('arb') && normalizedKey.includes('arb'));
      if (hasNetMatch) return w;
      continue;
    }

    // For single-chain coins (ETH, LTC, TRX, DASH, etc.), match exact asset token
    const isEthOnUsdt = assetTok === 'eth' && (key.includes('usdt') || key.includes('usdc'));
    const isTrxOnUsdt = assetTok === 'trx' && (key.includes('usdt') || key.includes('usdc'));
    if (!isEthOnUsdt && !isTrxOnUsdt) {
      return w;
    }
  }

  return null;
}

export interface MethodAvailabilityStatus {
  available: boolean;
  reason: 'maintenance' | 'deposits_paused' | 'binance_disabled' | 'not_configured' | null;
  label: string;
  matchedWallet: CryptoWalletRecord | null;
}

export function getDepositMethodAvailability(
  method: DepositPaymentMethod,
  policy: CloudPaymentPolicy,
  activeWallets: CryptoWalletRecord[]
): MethodAvailabilityStatus {
  const isBinance = isBinancePayMethod(method);
  const isEpay = isEpaySupportMethod(method);
  const matchedWallet = matchActiveCryptoWallet(method, activeWallets);

  if (policy.maintenanceMode) {
    return {
      available: false,
      reason: 'maintenance',
      label: 'Temporarily unavailable',
      matchedWallet,
    };
  }
  if (!policy.depositsEnabled) {
    return {
      available: false,
      reason: 'deposits_paused',
      label: 'Temporarily unavailable',
      matchedWallet,
    };
  }
  if (isEpay) {
    return { available: true, reason: null, label: 'Available', matchedWallet: null };
  }
  if (isBinance) {
    if (!policy.binancePayEnabled) {
      return {
        available: false,
        reason: 'binance_disabled',
        label: 'Temporarily unavailable',
        matchedWallet: null,
      };
    }
    return { available: true, reason: null, label: 'Available', matchedWallet: null };
  }
  if (matchedWallet) {
    return { available: true, reason: null, label: 'Available', matchedWallet };
  }
  return {
    available: false,
    reason: 'not_configured',
    label: 'Temporarily unavailable',
    matchedWallet: null,
  };
}
