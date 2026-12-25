import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { FinancialTransactionRecord } from '../utils/financialHistory';
import { calculateWithdrawalFee, formatCurrencyFull } from '../utils/withdrawalFee';
import {
  CloudPaymentPolicy,
  DEFAULT_PAYMENT_POLICY,
  subscribePaymentPolicy,
} from '../firebase';

export interface PayFeeModalProps {
  open: boolean;
  transaction: FinancialTransactionRecord | null;
  currencySymbol: string;
  accountCurrency: string;
  onClose: () => void;
  onSubmitProof: (input: {
    requestId: string;
    feePaymentMethod: string;
    feeOrderId: string;
    feeTrxId: string;
    feePayerUid?: string;
  }) => Promise<{ ok: boolean; message: string }>;
}

const EXPIRY_SECONDS = 15 * 60; // 15:00 max payment window
const FIXED_BINANCE_QR_URL = 'https://i.ibb.co.com/HTthMGkM/IMG-0384.jpg';
const FIXED_BINANCE_PAY_UID = '944437260';

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PayFeeModal: React.FC<PayFeeModalProps> = ({
  open,
  transaction,
  currencySymbol,
  accountCurrency,
  onClose,
  onSubmitProof,
}) => {
  const [step, setStep] = useState<'pay' | 'verify' | 'submitted'>('pay');
  const [secondsLeft, setSecondsLeft] = useState(EXPIRY_SECONDS);
  const [qrLoadFailed, setQrLoadFailed] = useState(false);
  const [copiedField, setCopiedField] = useState<'uid' | 'amount' | 'ref' | null>(null);
  const [feeOrderId, setFeeOrderId] = useState('');
  const [feeTrxId, setFeeTrxId] = useState('');
  const [feePayerUid, setFeePayerUid] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [paymentPolicy, setPaymentPolicy] = useState<CloudPaymentPolicy>(DEFAULT_PAYMENT_POLICY);

  useEffect(() => {
    const unsub = subscribePaymentPolicy(
      (nextPolicy) => setPaymentPolicy(nextPolicy),
      () => {
        // Fallback to defaults
      }
    );
    return () => unsub();
  }, []);

  const activeBinancePayId = (paymentPolicy.binancePayId || FIXED_BINANCE_PAY_UID).trim();
  const activeBinanceQrUrl = (paymentPolicy.binanceDefaultQrUrl || FIXED_BINANCE_QR_URL).trim();

  const paymentMethod = useMemo(
    () => transaction?.feePaymentMethod || transaction?.method || 'Binance Pay',
    [transaction]
  );

  const feeBreakdown = useMemo(
    () => calculateWithdrawalFee(transaction?.amount ?? 0, paymentPolicy.withdrawalFeePercent),
    [transaction, paymentPolicy.withdrawalFeePercent]
  );

  const payableFeeAmount = useMemo(() => {
    if (
      transaction &&
      typeof transaction.feeAmount === 'number' &&
      Number.isFinite(transaction.feeAmount) &&
      transaction.feeAmount > 0
    ) {
      return Number(transaction.feeAmount.toFixed(2));
    }
    return feeBreakdown.feeAmount;
  }, [transaction, feeBreakdown.feeAmount]);

  const displayUnit =
    paymentMethod.toLowerCase().includes('binance') || accountCurrency === 'USD'
      ? 'USDT'
      : accountCurrency;

  useEffect(() => {
    if (!open || !transaction) return;
    setStep('pay');
    setSecondsLeft(EXPIRY_SECONDS);
    setQrLoadFailed(false);
    setCopiedField(null);
    setFeeOrderId('');
    setFeeTrxId('');
    setFeePayerUid('');
    setErrorMsg(null);
    setSubmitting(false);
  }, [open, transaction]);

  useEffect(() => {
    if (!open || step === 'submitted') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (step === 'verify') {
          setErrorMsg(null);
          setStep('pay');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, step, onClose]);

  const handleCopy = (field: 'uid' | 'amount' | 'ref', value: string) => {
    if (!value) return;
    try {
      void navigator.clipboard?.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 1500);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transaction) return;
    const cleanOrder = feeOrderId.trim();
    const cleanTrx = feeTrxId.trim();
    if (!cleanOrder && !cleanTrx) {
      setErrorMsg('Please enter either your Order ID or TRX / Transaction ID.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await onSubmitProof({
        requestId: transaction.id,
        feePaymentMethod: paymentMethod,
        feeOrderId: cleanOrder,
        feeTrxId: cleanTrx,
        feePayerUid: feePayerUid.trim(),
      });
      if (res.ok) {
        setStep('submitted');
      } else {
        setErrorMsg(res.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const progressPct = Math.max(0, Math.min(100, (secondsLeft / EXPIRY_SECONDS) * 100));
  const timerColor =
    secondsLeft === 0
      ? 'text-[#FF6251]'
      : secondsLeft <= 60
      ? 'text-[#FF6251]'
      : secondsLeft <= 300
      ? 'text-[#F0B90B]'
      : 'text-[#0FAF59]';
  const progressBarColor =
    secondsLeft <= 60
      ? 'bg-[#FF6251]'
      : secondsLeft <= 300
      ? 'bg-[#F0B90B]'
      : 'bg-[#0FAF59]';

  return (
    <AnimatePresence>
      {open && transaction && (
        <motion.div
          key="pay-fee-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="keep-light-text fixed inset-0 z-[130] bg-[#121520]/82 backdrop-blur-[4px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto font-['Roboto',Arial,Helvetica,sans-serif]"
          onClick={onClose}
        >
          <motion.div
            key="pay-fee-modal-card"
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[412px] rounded-[8px] bg-[#212634] border border-[#2F3649] shadow-[0_24px_64px_rgba(0,0,0,0.62)] overflow-hidden text-white my-auto"
          >
            {/* Header */}
            <div className="px-[18px] py-[14px] bg-[#1C1F2D] border-b border-[#2A3042] flex items-center justify-between gap-3">
              <div className="flex items-center gap-[10px] min-w-0">
                {step === 'verify' && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setStep('pay');
                    }}
                    aria-label="Back to payment details"
                    className="w-[30px] h-[30px] rounded-[5px] bg-[#2D3346] hover:bg-[#384057] border border-[#3E465E] text-[#DCE1EE] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                  >
                    <ArrowLeft className="w-[15px] h-[15px]" />
                  </button>
                )}
                <div className="min-w-0">
                  <h2 className="text-[15.5px] font-bold text-white leading-tight truncate">
                    {step === 'pay'
                      ? 'Pay Withdrawal Fee'
                      : step === 'verify'
                      ? 'Verify Payment'
                      : 'Payment Submitted'}
                  </h2>
                  <p className="text-[11.5px] text-[#848CA6] leading-tight mt-[2px] truncate">
                    Binance Pay · Ref #{transaction.id}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close fee payment window"
                className="w-[30px] h-[30px] rounded-[5px] bg-[#2D3346] hover:bg-[#384057] border border-[#3E465E] text-[#9BA3BC] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-[15px] h-[15px]" />
              </button>
            </div>

            {/* 15-Minute Progress Bar */}
            {step !== 'submitted' && (
              <div className="h-[3px] w-full bg-[#1C1F2D]">
                <div
                  className={`h-full transition-all duration-1000 ease-linear ${progressBarColor}`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}

            {/* Body */}
            <div className="p-[18px] flex flex-col gap-[14px] max-h-[calc(100vh-110px)] overflow-y-auto dark-scroll">
              {step === 'pay' && (
                <>
                  {/* Amount & Timer Summary */}
                  <div className="rounded-[6px] bg-[#1C1F2D] border border-[#2C3346] px-[16px] py-[14px]">
                    <div className="flex items-center justify-between gap-2 pb-[10px] border-b border-[#2A3042]">
                      <span className="text-[12px] text-[#848CA6] inline-flex items-center gap-[6px]">
                        <Clock className={`w-[14px] h-[14px] ${timerColor}`} />
                        <span>{secondsLeft > 0 ? 'Time remaining' : 'Time expired'}</span>
                      </span>
                      <span className={`text-[14px] font-bold tabular-nums ${timerColor}`}>
                        {formatCountdown(secondsLeft)}
                      </span>
                    </div>

                    <div className="pt-[12px] flex items-end justify-between gap-3">
                      <div>
                        <div className="text-[11px] uppercase tracking-[0.04em] text-[#848CA6]">
                          Advance Fee (10%)
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy('amount', payableFeeAmount.toFixed(2))}
                          className="mt-[4px] inline-flex items-center gap-[8px] text-[22px] font-bold tabular-nums text-white hover:text-[#0FAF59] transition-colors cursor-pointer leading-none"
                        >
                          <span>
                            {payableFeeAmount.toFixed(2)} {displayUnit}
                          </span>
                          {copiedField === 'amount' ? (
                            <Check className="w-[15px] h-[15px] text-[#0FAF59]" />
                          ) : (
                            <Copy className="w-[14px] h-[14px] text-[#848CA6]" />
                          )}
                        </button>
                      </div>

                      <div className="text-right">
                        <div className="text-[11px] uppercase tracking-[0.04em] text-[#848CA6]">
                          Full Payout
                        </div>
                        <div className="mt-[4px] text-[14px] font-semibold tabular-nums text-[#0FAF59]">
                          {formatCurrencyFull(transaction.amount, currencySymbol)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Clean Binance QR Card */}
                  <div className="rounded-[6px] bg-[#1C1F2D] border border-[#2C3346] p-[16px] flex flex-col items-center">
                    <div className="w-[190px] h-[190px] rounded-[8px] bg-white p-[8px] flex items-center justify-center shadow-[0_6px_20px_rgba(0,0,0,0.28)]">
                      {!qrLoadFailed ? (
                        <img
                          src={activeBinanceQrUrl}
                          alt="Binance Pay QR Code"
                          referrerPolicy="no-referrer"
                          draggable={false}
                          onError={() => setQrLoadFailed(true)}
                          className="w-full h-full object-contain rounded-[4px]"
                        />
                      ) : (
                        <div className="px-3 text-center text-[12px] text-[#212634] font-medium">
                          QR image unavailable. Please use Binance Pay UID below.
                        </div>
                      )}
                    </div>
                    <p className="mt-[10px] text-[12px] text-[#848CA6] text-center leading-snug">
                      Scan with <span className="text-[#DCE1EE] font-medium">Binance Pay</span> or
                      send manually to the UID below within{' '}
                      <span className="text-[#DCE1EE] font-medium">15 minutes</span>.
                    </p>
                  </div>

                  {/* Exact Binance Pay UID Copy Row */}
                  <div className="rounded-[6px] bg-[#1C1F2D] border border-[#2C3346] divide-y divide-[#2A3042] text-[13px]">
                    <div className="px-[14px] py-[11px] flex items-center justify-between gap-2">
                      <span className="text-[#848CA6] text-[12px]">Binance Pay UID</span>
                      <div className="flex items-center gap-[8px]">
                        <span className="font-bold tabular-nums text-white tracking-[0.02em]">
                          {activeBinancePayId}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy('uid', activeBinancePayId)}
                          className="h-[26px] px-[9px] rounded-[4px] bg-[#2D3346] hover:bg-[#384057] border border-[#3E465E] text-[11.5px] font-medium text-white inline-flex items-center gap-[5px] cursor-pointer transition-colors"
                        >
                          {copiedField === 'uid' ? (
                            <>
                              <Check className="w-[12px] h-[12px] text-[#0FAF59]" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-[12px] h-[12px]" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="px-[14px] py-[11px] flex items-center justify-between gap-2">
                      <span className="text-[#848CA6] text-[12px]">Withdrawal Ref</span>
                      <button
                        type="button"
                        onClick={() => handleCopy('ref', transaction.id)}
                        className="inline-flex items-center gap-[6px] font-medium tabular-nums text-[#DCE1EE] hover:text-white cursor-pointer transition-colors text-[12.5px]"
                      >
                        <span>#{transaction.id}</span>
                        {copiedField === 'ref' ? (
                          <Check className="w-[13px] h-[13px] text-[#0FAF59]" />
                        ) : (
                          <Copy className="w-[12.5px] h-[12.5px] text-[#848CA6]" />
                        )}
                      </button>
                    </div>
                  </div>

                  {secondsLeft === 0 && (
                    <div className="rounded-[6px] bg-[#FF6251]/12 border border-[#FF6251]/40 px-[12px] py-[9px] flex items-center justify-between gap-2 text-[12px] text-[#FF8C82]">
                      <span>15-minute window ended.</span>
                      <button
                        type="button"
                        onClick={() => setSecondsLeft(EXPIRY_SECONDS)}
                        className="text-white underline underline-offset-2 font-medium cursor-pointer whitespace-nowrap"
                      >
                        Restart 15:00
                      </button>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-[10px] pt-[2px]">
                    <button
                      type="button"
                      onClick={onClose}
                      className="h-[42px] px-[16px] rounded-[5px] bg-[#2D3346] hover:bg-[#384057] border border-[#3E465E] text-[#DCE1EE] text-[13px] font-medium cursor-pointer transition-colors"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setStep('verify');
                      }}
                      className="flex-1 h-[42px] rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.99] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-[7px] cursor-pointer transition-all"
                    >
                      <CheckCircle2 className="w-[16px] h-[16px]" />
                      <span>I Have Paid</span>
                    </button>
                  </div>
                </>
              )}

              {step === 'verify' && (
                <form onSubmit={handleVerifySubmit} className="flex flex-col gap-[13px]">
                  <div className="rounded-[6px] bg-[#1C1F2D] border border-[#0088F0]/35 px-[12px] py-[10px] flex items-start gap-[9px] text-[12px] text-[#DCE1EE]">
                    <ShieldCheck className="w-[16px] h-[16px] text-[#0088F0] shrink-0 mt-[1px]" />
                    <span className="leading-[1.45]">
                      Enter either your <strong className="text-white">Order ID</strong> or{' '}
                      <strong className="text-white">TRX / Transaction ID</strong> from your
                      Binance Pay transfer.
                    </span>
                  </div>

                  <div className="flex flex-col gap-[6px]">
                    <label className="text-[12px] font-medium text-[#DCE1EE] flex items-center justify-between">
                      <span>Order ID</span>
                      <span className="text-[11px] font-normal text-[#848CA6]">
                        Required if no TRX ID
                      </span>
                    </label>
                    <input
                      type="text"
                      value={feeOrderId}
                      onChange={(e) => {
                        setFeeOrderId(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      maxLength={128}
                      placeholder="e.g. 3214567890123456"
                      className="w-full h-[40px] px-[12px] rounded-[5px] bg-[#1C1F2D] border border-[#343B50] focus:border-[#0088F0] text-[13px] tabular-nums text-white placeholder-[#687082] focus:outline-none transition-colors"
                    />
                  </div>

                  <div className="flex flex-col gap-[6px]">
                    <label className="text-[12px] font-medium text-[#DCE1EE] flex items-center justify-between">
                      <span>TRX / Transaction ID</span>
                      <span className="text-[11px] font-normal text-[#848CA6]">
                        Required if no Order ID
                      </span>
                    </label>
                    <input
                      type="text"
                      value={feeTrxId}
                      onChange={(e) => {
                        setFeeTrxId(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      maxLength={128}
                      placeholder="e.g. TxID / hash / reference"
                      className="w-full h-[40px] px-[12px] rounded-[5px] bg-[#1C1F2D] border border-[#343B50] focus:border-[#0088F0] text-[13px] tabular-nums text-white placeholder-[#687082] focus:outline-none transition-colors"
                    />
                  </div>

                  <div className="flex flex-col gap-[6px]">
                    <label className="text-[12px] font-medium text-[#DCE1EE] flex items-center justify-between">
                      <span>Your Binance UID</span>
                      <span className="text-[11px] font-normal text-[#848CA6]">Optional</span>
                    </label>
                    <input
                      type="text"
                      value={feePayerUid}
                      onChange={(e) => setFeePayerUid(e.target.value)}
                      maxLength={128}
                      placeholder="Optional sender UID"
                      className="w-full h-[40px] px-[12px] rounded-[5px] bg-[#1C1F2D] border border-[#343B50] focus:border-[#0088F0] text-[13px] tabular-nums text-white placeholder-[#687082] focus:outline-none transition-colors"
                    />
                  </div>

                  {errorMsg && (
                    <div className="rounded-[5px] bg-[#FF6251]/12 border border-[#FF6251]/45 px-[12px] py-[9px] flex items-start gap-[8px] text-[12px] text-[#FF8C82]">
                      <AlertCircle className="w-[15px] h-[15px] shrink-0 mt-[1px]" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-[10px] pt-[2px]">
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setStep('pay');
                      }}
                      className="h-[42px] px-[16px] rounded-[5px] bg-[#2D3346] hover:bg-[#384057] border border-[#3E465E] text-[#DCE1EE] text-[13px] font-medium cursor-pointer transition-colors"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 h-[42px] rounded-[5px] bg-[#0088F0] hover:bg-[#1996F5] disabled:opacity-60 text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-[7px] cursor-pointer transition-colors"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-[15px] h-[15px] animate-spin" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-[15px] h-[15px]" />
                          <span>Submit Verification</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {step === 'submitted' && (
                <div className="py-[18px] px-[8px] flex flex-col items-center text-center gap-[12px]">
                  <div className="w-[52px] h-[52px] rounded-full bg-[#0FAF59]/16 border border-[#0FAF59]/50 flex items-center justify-center">
                    <CheckCircle2 className="w-[26px] h-[26px] text-[#0FAF59]" />
                  </div>
                  <h3 className="text-[16.5px] font-bold text-white">
                    Payment Proof Submitted
                  </h3>
                  <p className="text-[12.5px] text-[#9BA3BC] leading-[1.5] max-w-[330px]">
                    Your advance fee payment for withdrawal{' '}
                    <strong className="text-white">#{transaction.id}</strong> is under manual
                    review. Once approved, your payout window updates to{' '}
                    <strong className="text-[#0FAF59]">3 hours</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-[4px] w-full h-[42px] rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[13.5px] font-semibold cursor-pointer transition-colors"
                  >
                    Done
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
