import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { CurrencyCode } from '../types/trading';
import { SubNavHeader, WorkspaceSubTab } from './WorkspacePages';
import {
  FinancialTransactionRecord,
  formatPaymentsDateTime,
} from '../utils/financialHistory';

interface PaymentsPageProps {
  accountCurrency: CurrencyCode;
  currencySymbol: string;
  liveBalance: number;
  transactions: FinancialTransactionRecord[];
  onNavigateTab: (tab: WorkspaceSubTab) => void;
  onOpenExchangeCurrency: () => void;
}

const ITEMS_PER_PAGE = 12;

export const PaymentsPage: React.FC<PaymentsPageProps> = ({
  accountCurrency,
  currencySymbol,
  liveBalance,
  transactions,
  onNavigateTab,
  onOpenExchangeCurrency,
}) => {
  const [page, setPage] = useState<number>(1);

  const sortedTransactions = useMemo(
    () =>
      [...transactions].sort(
        (a, b) => b.createdAtMs - a.createdAtMs || Number(b.id) - Number(a.id)
      ),
    [transactions]
  );

  const totalPages = Math.max(1, Math.ceil(sortedTransactions.length / ITEMS_PER_PAGE));

  useEffect(() => {
    setPage((prev) => Math.min(Math.max(1, prev), totalPages));
  }, [totalPages]);

  const pageItems = useMemo(() => {
    const start = (page - 1) * ITEMS_PER_PAGE;
    return sortedTransactions.slice(start, start + ITEMS_PER_PAGE);
  }, [sortedTransactions, page]);

  const canPrev = page > 1;
  const canNext = page < totalPages;

  return (
    <div className="flex-1 w-full h-full overflow-y-auto dark-scroll bg-[#1C1F2D] font-['Roboto',Arial,Helvetica,sans-serif] text-white">
      <div className="w-full max-w-none mx-auto px-[14px] sm:px-[20px] lg:px-[18px] xl:px-[22px] pt-[12px] sm:pt-[14px] lg:pt-[10px] xl:pt-[14px] pb-[28px] flex flex-col min-h-full">
        {/* Top Sub-Navigation Header */}
        <div className="mb-[18px] lg:mb-[22px] min-h-[46px] shrink-0">
          <SubNavHeader
            activeTab="payments"
            accountCurrency={accountCurrency}
            currencySymbol={currencySymbol}
            liveBalance={liveBalance}
            onSelectTab={onNavigateTab}
            onOpenExchangeCurrency={onOpenExchangeCurrency}
            showRightBalances={false}
          />
        </div>

        {/* Right-Aligned Pagination Controls */}
        <div className="flex items-center justify-end gap-[10px] mb-[18px] shrink-0 select-none">
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => canPrev && setPage((p) => p - 1)}
            className={`h-[40px] px-[14px] sm:px-[16px] rounded-[6px] bg-[#2D3346] flex items-center gap-[8px] text-[13.5px] font-normal transition-colors ${
              canPrev
                ? 'text-white hover:bg-[#384057] cursor-pointer'
                : 'text-[#6E768E] opacity-75 cursor-not-allowed'
            }`}
          >
            <span
              className={`w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0 ${
                canPrev ? 'bg-white/20 text-white' : 'bg-[#5A627A] text-[#2D3346]'
              }`}
            >
              <ChevronLeft className="w-[12px] h-[12px] stroke-[2.6]" />
            </span>
            <span>Prev</span>
          </button>

          <span className="min-w-[34px] text-center text-[13.5px] font-normal text-white tabular-nums px-[2px]">
            {page}/{totalPages}
          </span>

          <button
            type="button"
            disabled={!canNext}
            onClick={() => canNext && setPage((p) => p + 1)}
            className={`h-[40px] px-[14px] sm:px-[16px] rounded-[6px] bg-[#2D3346] flex items-center gap-[8px] text-[13.5px] font-normal transition-colors ${
              canNext
                ? 'text-white hover:bg-[#384057] cursor-pointer'
                : 'text-[#6E768E] opacity-75 cursor-not-allowed'
            }`}
          >
            <span>Next</span>
            <span
              className={`w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0 ${
                canNext ? 'bg-white/20 text-white' : 'bg-[#5A627A] text-[#2D3346]'
              }`}
            >
              <ChevronRight className="w-[12px] h-[12px] stroke-[2.6]" />
            </span>
          </button>
        </div>

        {/* Full-Width Financial History Table */}
        <div className="w-full overflow-x-auto dark-scroll">
          <div className="min-w-[780px] w-full">
            {/* Table Header */}
            <div className="grid grid-cols-[minmax(130px,1.05fr)_minmax(175px,1.25fr)_minmax(145px,1.05fr)_minmax(140px,1.05fr)_minmax(160px,1.75fr)_minmax(120px,0.85fr)] items-center pb-[14px] border-b border-[#2C3346] text-[12px] font-normal text-[#848CA6]">
              <span className="text-left">Transaction ID</span>
              <span className="text-left">Date and time</span>
              <span className="text-left">Status</span>
              <span className="text-left">Transaction type</span>
              <span className="text-left">Payment system</span>
              <span className="text-right">Amount</span>
            </div>

            {/* Table Rows */}
            {pageItems.length === 0 ? (
              <div className="min-h-[160px] flex items-center justify-center text-[13px] font-normal text-[#7F88A3] border-b border-[#2C3346]">
                No financial transactions yet.
              </div>
            ) : (
              <div>
                {pageItems.map((tx) => {
                  const isDeposit = tx.type === 'deposit';
                  const formattedAmount = tx.amount.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });

                  return (
                    <div
                      key={`${tx.type}-${tx.id}`}
                      className="h-[54px] grid grid-cols-[minmax(130px,1.05fr)_minmax(175px,1.25fr)_minmax(145px,1.05fr)_minmax(140px,1.05fr)_minmax(160px,1.75fr)_minmax(120px,0.85fr)] items-center border-b border-[#2C3346] hover:bg-[#232838]/65 transition-colors text-[13px] font-normal"
                    >
                      <span className="font-normal text-[#DCE1EE] tabular-nums truncate pr-2">
                        {tx.id}
                      </span>

                      <span className="font-normal text-[#DCE1EE] tabular-nums truncate pr-2">
                        {formatPaymentsDateTime(tx)}
                      </span>

                      <span className="flex items-center gap-[8px] min-w-0 pr-2">
                        {tx.status === 'succeeded' ? (
                          <>
                            <span className="w-[17px] h-[17px] rounded-full bg-[#0FAF59] text-white flex items-center justify-center shrink-0">
                              <Check className="w-[10.5px] h-[10.5px] stroke-[2.8]" />
                            </span>
                            <span className="font-normal text-[#0FAF59]">Succeeded</span>
                          </>
                        ) : tx.status === 'failed' ? (
                          <>
                            <span className="w-[17px] h-[17px] rounded-full bg-[#FF6251] text-white flex items-center justify-center shrink-0">
                              <X className="w-[10.5px] h-[10.5px] stroke-[2.8]" />
                            </span>
                            <span className="font-normal text-[#FF6251]">Failed</span>
                          </>
                        ) : (
                          <>
                            <span className="w-[17px] h-[17px] rounded-full bg-[#F5A623] text-white flex items-center justify-center shrink-0">
                              <Clock className="w-[10.5px] h-[10.5px] stroke-[2.5]" />
                            </span>
                            <span className="font-normal text-[#F5A623]">Pending</span>
                          </>
                        )}
                      </span>

                      <span className="font-normal text-[#DCE1EE] truncate pr-2">
                        {isDeposit ? 'Deposit' : 'Payout'}
                      </span>

                      <span className="font-normal text-[#DCE1EE] truncate pr-2">
                        {tx.method}
                      </span>

                      <span
                        className={`text-right font-medium tabular-nums ${
                          isDeposit ? 'text-[#0FAF59]' : 'text-[#FF6251]'
                        }`}
                      >
                        {isDeposit ? '+' : '-'}
                        {currencySymbol}
                        {formattedAmount}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
