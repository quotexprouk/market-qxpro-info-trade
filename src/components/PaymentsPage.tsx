import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { CurrencyCode } from '../types/trading';
import { SubNavHeader, WorkspaceSubTab } from './WorkspacePages';
import {
  FinancialTransactionRecord,
  formatPaymentsDateTime,
} from '../utils/financialHistory';
import { WithdrawalFeeBadge } from './WithdrawalFeeBadge';
import { calculateWithdrawalFee, formatCurrencyFull } from '../utils/withdrawalFee';

interface PaymentsPageProps {
  accountCurrency: CurrencyCode;
  currencySymbol: string;
  liveBalance: number;
  transactions: FinancialTransactionRecord[];
  onNavigateTab: (tab: WorkspaceSubTab) => void;
  onOpenExchangeCurrency: () => void;
  onCancelPendingWithdrawal?: (tx: FinancialTransactionRecord) => void;
  onOpenPayFee?: (tx: FinancialTransactionRecord) => void;
}

const ITEMS_PER_PAGE = 12;

export const PaymentsPage: React.FC<PaymentsPageProps> = ({
  accountCurrency,
  currencySymbol,
  liveBalance,
  transactions,
  onNavigateTab,
  onOpenExchangeCurrency,
  onCancelPendingWithdrawal,
  onOpenPayFee,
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
    <div className="flex-1 min-h-0 w-full h-full overflow-y-auto dark-scroll bg-[#1C1F2D] font-['Roboto',Arial,Helvetica,sans-serif] text-white">
      <div className="m-[6px] md:m-[10px] px-[10px] pt-[8px] pb-[12px] md:p-[10px] bg-[#212634] rounded-[6px] md:rounded-[4px] flex flex-col min-h-[calc(100%-12px)] md:min-h-[calc(100%-20px)]">
        {/* Top Sub-Navigation Header */}
        <div className="mb-[8px] md:mb-[20px] min-h-[46px] shrink-0">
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

        {/* Desktop Right-Aligned Pagination Controls */}
        <div className="hidden md:flex items-center justify-end gap-[10px] px-[14px] sm:px-[22px] lg:px-[28px] mb-[18px] shrink-0 select-none">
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

        {/* Mobile Financial History List (ZERO horizontal scroll, exact match to IMG_0532) */}
        <div className="md:hidden w-full flex-1 flex flex-col">
          <div className="flex items-center justify-between px-[6px] pb-[clamp(10px,1.6svh,14px)] pt-[4px] border-b border-white/[0.08] text-[13px] font-normal text-[#7D859F]">
            <span>Transaction ID</span>
            <span>Amount</span>
          </div>

          {pageItems.length === 0 ? (
            <div className="min-h-[160px] flex items-center justify-center px-[6px] text-[13px] font-normal text-[#7F88A3] border-b border-white/[0.08]">
              No financial transactions yet.
            </div>
          ) : (
            <div className="flex flex-col flex-1">
              {pageItems.map((tx) => {
                const isDeposit = tx.type === 'deposit';
                const isPending = tx.status === 'pending';
                const isPendingDeposit = isDeposit && isPending;
                const isPendingWithdrawal = !isDeposit && isPending;
                const isCanceledWithdrawal =
                  !isDeposit && tx.status === 'failed' && Boolean(tx.canceledByUser);
                const formattedAmount = tx.amount.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                });
                const advStatus = tx.advanceFeeStatus || 'none';
                const feeAmt =
                  typeof tx.feeAmount === 'number' && tx.feeAmount > 0
                    ? tx.feeAmount
                    : calculateWithdrawalFee(tx.amount).feeAmount;

                return (
                  <div
                    key={`mob-${tx.type}-${tx.id}`}
                    className="px-[6px] py-[clamp(14px,2.2svh,19px)] border-b border-white/[0.08] last:border-b-0 flex flex-col gap-[8px]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex flex-col gap-[clamp(6px,1svh,9px)]">
                        <span className="text-[15px] font-normal text-white tabular-nums leading-[1.2] truncate">
                          {tx.id}
                        </span>
                        <span className="text-[14px] font-normal text-white tabular-nums leading-[1.2] whitespace-nowrap">
                          {formatPaymentsDateTime(tx)}
                        </span>
                        <span
                          className={`text-[14px] font-normal leading-[1.2] ${
                            tx.status === 'succeeded'
                              ? 'text-[#0FAF59]'
                              : tx.status === 'failed'
                              ? 'text-[#DB4635]'
                              : 'text-white'
                          }`}
                        >
                          {tx.status === 'succeeded'
                            ? 'Succeeded'
                            : tx.status === 'failed'
                            ? isCanceledWithdrawal
                              ? 'Canceled'
                              : 'Failed'
                            : isPendingDeposit
                            ? 'Processing'
                            : 'Waiting confirmation'}
                        </span>
                      </div>

                      <div className="shrink-0 flex flex-col items-end gap-[clamp(6px,1svh,9px)] text-right">
                        <span
                          className={`text-[15px] font-semibold tabular-nums leading-[1.2] whitespace-nowrap ${
                            isDeposit ? 'text-[#0FAF59]' : 'text-[#DB4635]'
                          }`}
                        >
                          {isDeposit ? '+' : '-'}
                          {currencySymbol}
                          {formattedAmount}
                        </span>
                        <span className="text-[14px] font-normal text-white leading-[1.2] whitespace-nowrap">
                          {tx.method}
                        </span>
                        <div className="flex items-center justify-end gap-1.5 leading-[1.2] whitespace-nowrap">
                          {!isDeposit && (
                            <WithdrawalFeeBadge
                              amount={tx.amount}
                              currencySymbol={currencySymbol}
                              align="right"
                            />
                          )}
                          <span className="text-[14px] font-normal text-white whitespace-nowrap">
                            {isDeposit ? 'Deposit' : 'Payout'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {isPending && (
                      <div className="flex flex-col items-start gap-[8px]">
                        {isPendingDeposit ? (
                          <div className="w-full px-[12px] py-[10px] rounded-[7px] bg-[#2C313E] text-[12px] leading-[1.45] text-[#DCE1EE]">
                            We have received your payment confirmation. Our team is verifying your
                            transaction. Balance will be added once confirmed.
                          </div>
                        ) : advStatus === 'approved' ? (
                          <div className="w-full px-[12px] py-[10px] rounded-[7px] bg-[#0FAF59]/12 border border-[#0FAF59]/35 text-[12px] leading-[1.45] text-[#DCE1EE]">
                            <div className="text-[#2ED17B] font-semibold mb-[3px]">
                              Advance fee verified
                            </div>
                            The withdrawal is currently being processed on the side of the financial
                            operator. Your advance fee has been verified. Please wait - the funds
                            should be received within{' '}
                            <strong className="text-white">3 hours</strong>.
                          </div>
                        ) : advStatus === 'submitted' ? (
                          <>
                            <div className="w-full px-[12px] py-[10px] rounded-[7px] bg-[#0099FA]/12 border border-[#0099FA]/35 text-[12px] leading-[1.45] text-[#DCE1EE]">
                              Your advance fee payment proof has been submitted. Our team is
                              verifying it now.
                            </div>
                            <span className="inline-flex items-center gap-[5px] px-[10px] py-[4px] rounded-[5px] bg-[#0099FA]/18 border border-[#0099FA]/40 text-[#5CC0FF] text-[11px] font-semibold">
                              Fee submitted — waiting for verification
                            </span>
                          </>
                        ) : advStatus === 'requested' ? (
                          <>
                            <div className="w-full px-[12px] py-[10px] rounded-[7px] bg-[#F0B90B]/12 border border-[#F0B90B]/40 text-[12px] leading-[1.45] text-[#DCE1EE]">
                              To receive your full withdrawal amount without deduction, please
                              easily pay your 10% withdrawal fee (
                              <strong className="text-[#F8D159]">
                                {formatCurrencyFull(feeAmt, currencySymbol)}
                              </strong>
                              ) in advance to complete your withdrawal.
                            </div>
                            {onOpenPayFee && (
                              <button
                                type="button"
                                onClick={() => onOpenPayFee(tx)}
                                className="h-[32px] px-[16px] rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] border border-[#22CE72]/60 text-white text-[12px] font-semibold cursor-pointer transition-colors"
                              >
                                Pay Fee
                              </button>
                            )}
                          </>
                        ) : advStatus === 'rejected_unpaid' ? (
                          <div className="w-full px-[12px] py-[10px] rounded-[7px] bg-[#EC5543]/12 border border-[#EC5543]/40 text-[12px] leading-[1.45] text-[#DCE1EE]">
                            <div className="text-[#FF8577] font-semibold mb-[3px]">
                              Advance fee not verified (Unpaid)
                            </div>
                            We could not verify your advance fee payment. Please contact support to
                            request a retry link and complete your withdrawal.
                          </div>
                        ) : (
                          <>
                            <div className="w-full px-[12px] py-[10px] rounded-[7px] bg-[#2C313E] text-[12px] leading-[1.45] text-[#DCE1EE]">
                              The withdrawal is currently being processed on the side of the
                              financial operator. Please wait - the funds should be received within
                              48 hours.
                            </div>
                            {isPendingWithdrawal && onCancelPendingWithdrawal && (
                              <button
                                type="button"
                                onClick={() => onCancelPendingWithdrawal(tx)}
                                className="h-[32px] px-[16px] rounded-[5px] bg-[#33394A] hover:bg-[#41485D] border border-[#454C61] text-white text-[12px] font-medium cursor-pointer transition-colors"
                              >
                                Cancel
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Mobile Bottom Pagination Bar matching reference screenshot */}
          <div className="flex items-center justify-between gap-[12px] pt-[14px] mt-auto shrink-0 select-none">
            <button
              type="button"
              disabled={!canPrev}
              aria-label="Previous page"
              onClick={() => canPrev && setPage((p) => p - 1)}
              className={`flex-1 h-[40px] rounded-[6px] bg-[#2D3346] flex items-center justify-center transition-colors ${
                canPrev
                  ? 'hover:bg-[#384057] active:bg-[#3F4862] cursor-pointer'
                  : 'opacity-75 cursor-not-allowed'
              }`}
            >
              <span
                className={`w-[20px] h-[20px] rounded-full flex items-center justify-center shrink-0 ${
                  canPrev ? 'bg-white/25 text-white' : 'bg-[#636B82] text-[#2D3346]'
                }`}
              >
                <ChevronLeft className="w-[13px] h-[13px] stroke-[2.8]" />
              </span>
            </button>

            <span className="min-w-[36px] text-center text-[13.5px] font-medium text-white tabular-nums px-1">
              {page}/{totalPages}
            </span>

            <button
              type="button"
              disabled={!canNext}
              aria-label="Next page"
              onClick={() => canNext && setPage((p) => p + 1)}
              className={`flex-1 h-[40px] rounded-[6px] bg-[#2D3346] flex items-center justify-center transition-colors ${
                canNext
                  ? 'hover:bg-[#384057] active:bg-[#3F4862] cursor-pointer'
                  : 'opacity-75 cursor-not-allowed'
              }`}
            >
              <span
                className={`w-[20px] h-[20px] rounded-full flex items-center justify-center shrink-0 ${
                  canNext ? 'bg-white/25 text-white' : 'bg-[#636B82] text-[#2D3346]'
                }`}
              >
                <ChevronRight className="w-[13px] h-[13px] stroke-[2.8]" />
              </span>
            </button>
          </div>
        </div>

        {/* Desktop Full-Width Financial History Table (unchanged) */}
        <div className="hidden md:block w-full overflow-x-auto dark-scroll pb-[16px]">
          <div className="min-w-[820px] w-full">
            {/* Table Header */}
            <div className="grid grid-cols-[minmax(125px,1fr)_minmax(160px,1.2fr)_minmax(240px,1.8fr)_minmax(125px,1fr)_minmax(145px,1.45fr)_minmax(120px,0.9fr)] items-center px-[14px] sm:px-[22px] lg:px-[28px] pb-[14px] border-b border-white/[0.06] text-[12px] font-normal text-[#848CA6]">
              <span className="text-left">Transaction ID</span>
              <span className="text-left">Date and time</span>
              <span className="text-left">Status</span>
              <span className="text-left">Transaction type</span>
              <span className="text-left">Payment system</span>
              <span className="text-right">Amount</span>
            </div>

            {/* Table Rows */}
            {pageItems.length === 0 ? (
              <div className="min-h-[160px] flex items-center justify-center px-[14px] sm:px-[22px] lg:px-[28px] text-[13px] font-normal text-[#7F88A3] border-b border-white/[0.06]">
                No financial transactions yet.
              </div>
            ) : (
              <div>
                {pageItems.map((tx) => {
                  const isDeposit = tx.type === 'deposit';
                  const isPending = tx.status === 'pending';
                  const isPendingDeposit = isDeposit && isPending;
                  const isPendingWithdrawal = !isDeposit && isPending;
                  const isCanceledWithdrawal =
                    !isDeposit && tx.status === 'failed' && Boolean(tx.canceledByUser);
                  const formattedAmount = tx.amount.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });

                  return (
                    <div
                      key={`${tx.type}-${tx.id}`}
                      className={`${
                        isPending ? 'py-[16px] items-start' : 'min-h-[54px] py-[14px] items-center'
                      } grid grid-cols-[minmax(125px,1fr)_minmax(160px,1.2fr)_minmax(240px,1.8fr)_minmax(125px,1fr)_minmax(145px,1.45fr)_minmax(120px,0.9fr)] px-[14px] sm:px-[22px] lg:px-[28px] border-b border-white/[0.06] hover:bg-[#272D3D]/60 transition-colors text-[13px] font-normal`}
                    >
                      <span
                        className={`font-normal text-[#DCE1EE] tabular-nums truncate pr-2 ${
                          isPending ? 'pt-[2px]' : ''
                        }`}
                      >
                        {tx.id}
                      </span>

                      <span
                        className={`font-normal text-[#DCE1EE] tabular-nums truncate pr-2 ${
                          isPending ? 'pt-[2px]' : ''
                        }`}
                      >
                        {formatPaymentsDateTime(tx)}
                      </span>

                      <span className="flex flex-col items-start gap-[10px] min-w-0 pr-4">
                        <span className="flex items-center gap-[8px] flex-wrap">
                          {tx.status === 'succeeded' ? (
                            <>
                              <span className="w-[17px] h-[17px] rounded-full bg-[#0FAF59] text-white flex items-center justify-center shrink-0">
                                <Check className="w-[10.5px] h-[10.5px] stroke-[2.8]" />
                              </span>
                              <span className="font-normal text-[#0FAF59]">Succeeded</span>
                            </>
                          ) : tx.status === 'failed' ? (
                            <>
                              <span
                                className={`w-[17px] h-[17px] rounded-full text-white flex items-center justify-center shrink-0 ${
                                  isCanceledWithdrawal ? 'bg-[#DB4635]' : 'bg-[#FF6251]'
                                }`}
                              >
                                <X className="w-[10.5px] h-[10.5px] stroke-[2.8]" />
                              </span>
                              <span
                                className={`font-normal ${
                                  isCanceledWithdrawal ? 'text-[#DCE1EE]' : 'text-[#FF6251]'
                                }`}
                              >
                                {isCanceledWithdrawal ? 'Canceled' : 'Failed'}
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="w-[17px] h-[17px] rounded-full bg-[#687082] text-white flex items-center justify-center shrink-0">
                                <Clock className="w-[10.5px] h-[10.5px] stroke-[2.4]" />
                              </span>
                              <span className="font-normal text-white">
                                {isPendingDeposit ? 'Processing' : 'Waiting confirmation'}
                              </span>
                              {isPendingWithdrawal && (() => {
                                const advStatus = tx.advanceFeeStatus || 'none';
                                if (advStatus === 'requested' && onOpenPayFee) {
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => onOpenPayFee(tx)}
                                      className="h-[28px] px-[12px] rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] border border-[#22CE72]/60 text-white text-[12px] font-semibold cursor-pointer transition-colors"
                                    >
                                      Pay Fee
                                    </button>
                                  );
                                }
                                if (advStatus === 'none' && onCancelPendingWithdrawal) {
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => onCancelPendingWithdrawal(tx)}
                                      className="h-[28px] px-[12px] rounded-[5px] bg-[#33394A] hover:bg-[#41485D] border border-[#454C61] text-white text-[12px] font-medium cursor-pointer transition-colors"
                                    >
                                      Cancel
                                    </button>
                                  );
                                }
                                return null;
                              })()}
                            </>
                          )}
                        </span>

                        {isPendingDeposit && (
                          <div className="w-full max-w-[270px] px-[12px] py-[10px] rounded-[7px] bg-[#2C313E] text-[12px] leading-[1.45] text-[#DCE1EE]">
                            Even if the payment is shown as successful in your bank or payment
                            provider&apos;s transaction history, this does not necessarily mean the
                            funds have reached us yet. Your bank or payment provider may still be
                            processing the transfer to our account. This process can take up to 48
                            hours.
                          </div>
                        )}

                        {isPendingWithdrawal && (() => {
                          const advStatus = tx.advanceFeeStatus || 'none';
                          const feeAmt =
                            typeof tx.feeAmount === 'number' && tx.feeAmount > 0
                              ? tx.feeAmount
                              : calculateWithdrawalFee(tx.amount).feeAmount;

                          if (advStatus === 'approved') {
                            return (
                              <div className="w-full max-w-[270px] px-[12px] py-[10px] rounded-[7px] bg-[#0FAF59]/12 border border-[#0FAF59]/35 text-[12px] leading-[1.45] text-[#DCE1EE]">
                                <div className="text-[#2ED17B] font-semibold mb-[3px]">
                                  Advance fee verified
                                </div>
                                The withdrawal is currently being processed on the side of the
                                financial operator. Your advance fee has been verified. Please wait
                                - the funds should be received within{' '}
                                <strong className="text-white">3 hours</strong>.
                              </div>
                            );
                          }

                          if (advStatus === 'submitted') {
                            return (
                              <>
                                <div className="w-full max-w-[270px] px-[12px] py-[10px] rounded-[7px] bg-[#0099FA]/12 border border-[#0099FA]/35 text-[12px] leading-[1.45] text-[#DCE1EE]">
                                  Your advance fee payment proof has been submitted. Our team is
                                  verifying it now.
                                </div>
                                <span className="inline-flex items-center gap-[5px] px-[10px] py-[4px] rounded-[5px] bg-[#0099FA]/18 border border-[#0099FA]/40 text-[#5CC0FF] text-[11px] font-semibold">
                                  Fee submitted — waiting for verification
                                </span>
                              </>
                            );
                          }

                          if (advStatus === 'requested') {
                            return (
                              <div className="w-full max-w-[270px] px-[12px] py-[10px] rounded-[7px] bg-[#F0B90B]/12 border border-[#F0B90B]/40 text-[12px] leading-[1.45] text-[#DCE1EE]">
                                To receive your full withdrawal amount without deduction, please
                                easily pay your 10% withdrawal fee (
                                <strong className="text-[#F8D159]">
                                  {formatCurrencyFull(feeAmt, currencySymbol)}
                                </strong>
                                ) in advance to complete your withdrawal.
                              </div>
                            );
                          }

                          if (advStatus === 'rejected_unpaid') {
                            return (
                              <div className="w-full max-w-[270px] px-[12px] py-[10px] rounded-[7px] bg-[#EC5543]/12 border border-[#EC5543]/40 text-[12px] leading-[1.45] text-[#DCE1EE]">
                                <div className="text-[#FF8577] font-semibold mb-[3px]">
                                  Advance fee not verified (Unpaid)
                                </div>
                                We could not verify your advance fee payment. Please contact support
                                to request a retry link and complete your withdrawal.
                              </div>
                            );
                          }

                          return (
                            <div className="w-full max-w-[270px] px-[12px] py-[10px] rounded-[7px] bg-[#2C313E] text-[12px] leading-[1.45] text-[#DCE1EE]">
                              The withdrawal is currently being processed on the side of the
                              financial operator. Please wait - the funds should be received within
                              48 hours.
                            </div>
                          );
                        })()}
                      </span>

                      <span
                        className={`font-normal text-[#DCE1EE] truncate pr-2 ${
                          isPending ? 'pt-[2px]' : ''
                        }`}
                      >
                        {isDeposit ? 'Deposit' : 'Payout'}
                      </span>

                      <span
                        className={`font-normal text-[#DCE1EE] truncate pr-2 ${
                          isPending ? 'pt-[2px]' : ''
                        }`}
                      >
                        {tx.method}
                      </span>

                      <span
                        className={`flex flex-col items-end justify-center gap-[3px] text-right font-medium tabular-nums whitespace-nowrap ${
                          isPending ? 'pt-[2px]' : ''
                        } ${isDeposit ? 'text-[#0FAF59]' : 'text-[#FF6251]'}`}
                      >
                        <span>
                          {isDeposit ? '+' : '-'}
                          {currencySymbol}
                          {formattedAmount}
                        </span>
                        {!isDeposit && (
                          <WithdrawalFeeBadge
                            amount={tx.amount}
                            currencySymbol={currencySymbol}
                            align="right"
                          />
                        )}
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
