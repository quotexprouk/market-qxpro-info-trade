import React, { useEffect, useRef, useState } from 'react';
import {
  calculateWithdrawalFee,
  formatCurrencyFull,
  formatFeeCompact,
  WITHDRAWAL_FEE_PERCENT,
} from '../utils/withdrawalFee';

interface WithdrawalFeeBadgeProps {
  amount: number;
  currencySymbol?: string;
  feePercent?: number;
  align?: 'left' | 'right';
  className?: string;
  showPrefix?: boolean;
}

/**
 * Compact "(33$ fee i)" badge matching the exact uploaded reference screenshot.
 * Clicking or hovering the blue info icon displays the full 10% breakdown.
 */
export const WithdrawalFeeBadge: React.FC<WithdrawalFeeBadgeProps> = ({
  amount,
  currencySymbol = '$',
  feePercent = WITHDRAWAL_FEE_PERCENT,
  align = 'right',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement | null>(null);

  const breakdown = calculateWithdrawalFee(amount, feePercent);
  const compactFee = formatFeeCompact(breakdown.feeAmount, currencySymbol);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <span
      ref={rootRef}
      className={`relative inline-flex items-center gap-[3px] text-[10.5px] leading-none text-[#DCE1EE] font-normal tabular-nums select-none ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <span className="inline-flex items-center gap-[3px] whitespace-nowrap">
        <span>({compactFee} fee</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((prev) => !prev);
          }}
          aria-label={`Withdrawal fee details: ${breakdown.feePercent}% fee (${formatCurrencyFull(breakdown.feeAmount, currencySymbol)})`}
          className="w-[12.5px] h-[12.5px] rounded-full bg-[#3DA9FC] hover:bg-[#52B5FF] text-white inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors focus:outline-none"
        >
          <span className="text-[8.5px] font-bold leading-none font-serif italic pr-[0.5px]">
            i
          </span>
        </button>
        <span>)</span>
      </span>

      {open && (
        <div
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          className={`absolute top-full mt-[6px] z-[160] w-[212px] p-[10px] rounded-[7px] bg-[#161A26] border border-[#323A52] shadow-[0_14px_34px_rgba(0,0,0,0.75)] text-left text-[11px] leading-[1.45] text-[#C8D0E4] ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="font-bold text-white mb-[5px]">
            {breakdown.feePercent}% Withdrawal Commission
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#8E96B0]">Withdrawal amount</span>
            <span className="font-semibold text-white tabular-nums">
              {formatCurrencyFull(breakdown.requestedAmount, currencySymbol)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 mt-[2px]">
            <span className="text-[#8E96B0]">Fee ({breakdown.feePercent}%)</span>
            <span className="font-semibold text-[#FFC470] tabular-nums">
              -{formatCurrencyFull(breakdown.feeAmount, currencySymbol)}
            </span>
          </div>
          <div className="my-[6px] border-t border-[#2A3147]" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#9BA3BC] font-semibold">You receive</span>
            <span className="font-extrabold text-[#2CE07F] tabular-nums">
              {formatCurrencyFull(breakdown.netReceiveAmount, currencySymbol)}
            </span>
          </div>
        </div>
      )}
    </span>
  );
};
