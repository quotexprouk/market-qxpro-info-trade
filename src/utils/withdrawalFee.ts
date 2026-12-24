export const WITHDRAWAL_FEE_PERCENT = 10;

export interface WithdrawalFeeBreakdown {
  requestedAmount: number;
  feePercent: number;
  feeAmount: number;
  netReceiveAmount: number;
}

export function calculateWithdrawalFee(
  amount: number,
  feePercent: number = WITHDRAWAL_FEE_PERCENT
): WithdrawalFeeBreakdown {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? Number(amount.toFixed(2)) : 0;
  const safePercent =
    Number.isFinite(feePercent) && feePercent >= 0 && feePercent <= 100
      ? feePercent
      : WITHDRAWAL_FEE_PERCENT;
  const feeAmount = Number(((safeAmount * safePercent) / 100).toFixed(2));
  const netReceiveAmount = Math.max(0, Number((safeAmount - feeAmount).toFixed(2)));
  return {
    requestedAmount: safeAmount,
    feePercent: safePercent,
    feeAmount,
    netReceiveAmount,
  };
}

/**
 * Formats a fee amount concisely to match "(33$ fee i)" style:
 * Whole numbers omit ".00" (e.g. 100$), decimals show 2 digits (e.g. 33.50$).
 */
export function formatFeeCompact(feeAmount: number, currencySymbol: string = '$'): string {
  const safe = Number.isFinite(feeAmount) && feeAmount > 0 ? Number(feeAmount.toFixed(2)) : 0;
  const isWhole = Math.abs(safe - Math.round(safe)) < 0.001;
  const numStr = isWhole
    ? Math.round(safe).toLocaleString('en-US')
    : safe.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
  return `${numStr}${currencySymbol}`;
}

export function formatCurrencyFull(amount: number, currencySymbol: string = '$'): string {
  const safe = Number.isFinite(amount) ? Number(amount.toFixed(2)) : 0;
  return `${currencySymbol}${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
