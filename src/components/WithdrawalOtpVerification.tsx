import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ClipboardPaste, RotateCcw, ShieldCheck, Star, X } from 'lucide-react';

const QUOTEX_OFFICIAL_LOGO =
  '/assets/aistudio/quotex-io-logo-png_seeklogo-431725_172db27a.png';

function formatLiveTimeLabel(date: Date = new Date()): string {
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${hours}:${minutes} ${suffix}`;
}

function copyTextSafe(text: string): void {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(text).catch(() => {
      fallbackCopy(text);
    });
    return;
  }
  fallbackCopy(text);
}

function fallbackCopy(text: string): void {
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
  } catch {
    // Ignore copy failures in restricted contexts
  }
}

interface WithdrawalOtpNotificationBannerProps {
  visible: boolean;
  code: string | null;
  timeLabel?: string;
  onDismissAfterCopy: () => void;
}

export const WithdrawalOtpNotificationBanner: React.FC<
  WithdrawalOtpNotificationBannerProps
> = ({ visible, code, timeLabel, onDismissAfterCopy }) => {
  const [copied, setCopied] = useState(false);
  const dismissTimerRef = useRef<number | null>(null);
  const displayTime = timeLabel || formatLiveTimeLabel();

  useEffect(() => {
    setCopied(false);
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    return () => {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
    };
  }, [code, visible]);

  const handleCopyClick = () => {
    if (!code) return;
    copyTextSafe(code);
    setCopied(true);
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
    }
    // Automatically hide 2.5 seconds after user clicks Copy code
    dismissTimerRef.current = window.setTimeout(() => {
      dismissTimerRef.current = null;
      onDismissAfterCopy();
    }, 2500);
  };

  return (
    <div
      className="keep-light-text fixed inset-x-0 top-4 sm:top-5 z-[165] flex justify-center px-3 pointer-events-none select-none"
      role="alert"
      aria-live="assertive"
    >
      <AnimatePresence>
        {visible && code && (
          <motion.div
            key={`otp-notif-${code}`}
            initial={{ y: -150, opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -150, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28, mass: 0.85 }}
            className="w-full max-w-[450px] pointer-events-auto"
          >
            <div className="w-full rounded-[22px] bg-[#191B1F] border border-[#2F333B] px-[16px] sm:px-[18px] py-[14px] sm:py-[16px] shadow-[0_22px_58px_rgba(0,0,0,0.72)] flex items-start gap-[14px]">
              {/* Official Quotex Round Logo (larger, replacing plain red "Q") */}
              <div className="w-[54px] h-[54px] sm:w-[58px] sm:h-[58px] rounded-full bg-white p-[7px] flex items-center justify-center shrink-0 shadow-[0_4px_14px_rgba(0,0,0,0.35)]">
                <img
                  src={QUOTEX_OFFICIAL_LOGO}
                  alt="Quotex"
                  draggable={false}
                  className="w-full h-full object-contain select-none"
                />
              </div>

              {/* Notification Content */}
              <div className="flex-1 min-w-0 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[16px] sm:text-[17px] font-bold text-[#F1F3F4] leading-[1.2] truncate">
                    Quotex
                  </span>
                  <div className="flex items-center gap-[8px] shrink-0">
                    <span className="text-[13.5px] font-semibold text-[#E8EAED] tabular-nums">
                      {displayTime}
                    </span>
                    <span
                      className="w-[9px] h-[9px] rounded-full bg-[#A8C7FA] shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="text-[15px] sm:text-[16px] font-semibold text-[#E8EAED] leading-[1.25] mt-[2px]">
                  Authentication pincode
                </div>

                <div className="mt-[12px] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleCopyClick}
                    className={`h-[38px] px-[18px] rounded-full text-[14.5px] sm:text-[15px] font-medium tracking-[0.01em] inline-flex items-center gap-[8px] cursor-pointer transition-all active:scale-[0.97] ${
                      copied
                        ? 'bg-[#0E5E3A] border border-[#1EC977]/45 text-[#C6F9DF]'
                        : 'bg-[#0B4A6E] hover:bg-[#0D5B87] text-[#BDE3FA]'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-[15px] h-[15px] stroke-[2.8] shrink-0" />
                        <span className="tabular-nums">Copied: {code}</span>
                      </>
                    ) : (
                      <span className="tabular-nums">Copy code: {code}</span>
                    )}
                  </button>

                  <Star
                    className="w-[19px] h-[19px] text-[#8E939C] shrink-0 stroke-[1.7]"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface WithdrawalOtpModalProps {
  open: boolean;
  email: string;
  amount: number;
  currencySymbol: string;
  methodName: string;
  expectedCode: string;
  onVerifySuccess: () => void;
  onResendCode: () => void;
  onClose: () => void;
}

export const WithdrawalOtpModal: React.FC<WithdrawalOtpModalProps> = ({
  open,
  email,
  amount,
  currencySymbol,
  methodName,
  expectedCode,
  onVerifySuccess,
  onResendCode,
  onClose,
}) => {
  const [inputCode, setInputCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setInputCode('');
    setError(null);
    const t = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(t);
  }, [open, expectedCode]);

  const handlePasteButton = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      const digits = txt.replace(/\D/g, '').slice(0, 6);
      if (digits) {
        setInputCode(digits);
        setError(null);
      }
    } catch {
      inputRef.current?.focus();
    }
  };

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = inputCode.replace(/\D/g, '');
    if (cleaned.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }
    if (cleaned !== expectedCode) {
      setError('Invalid verification code. Please check the code and try again.');
      return;
    }
    onVerifySuccess();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="keep-light-text fixed inset-0 z-[150] bg-[#0E111B]/72 backdrop-blur-[4px] flex items-center justify-center p-4 pt-28 sm:pt-24 font-['Roboto',Arial,Helvetica,sans-serif]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] rounded-[10px] bg-[#24293A] border border-[#38405A] shadow-[0_24px_64px_rgba(0,0,0,0.68)] p-5 sm:p-6 text-white relative"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close verification"
              className="absolute top-4 right-4 p-1.5 text-[#8E96B0] hover:text-white rounded-[6px] hover:bg-[#32394E] transition-colors cursor-pointer"
            >
              <X className="w-[18px] h-[18px]" />
            </button>

            <div className="flex items-center gap-3 pr-8">
              <div className="w-[44px] h-[44px] rounded-full bg-[#0088F0]/18 border border-[#0088F0]/45 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-[22px] h-[22px] text-[#3AA8FF]" />
              </div>
              <div>
                <h3 className="text-[16.5px] font-bold text-white leading-tight">
                  2-Step Verification
                </h3>
                <p className="text-[12px] text-[#9BA3BC] mt-0.5 leading-snug">
                  Enter the 6-digit code sent for your withdrawal.
                </p>
              </div>
            </div>

            <div className="mt-4 px-3.5 py-2.5 rounded-[7px] bg-[#1B1F2D] border border-[#32394E] flex items-center justify-between gap-2 text-[12px]">
              <div className="min-w-0">
                <div className="text-[#848CA6] truncate">{email}</div>
                <div className="text-[#DCE1EE] font-medium mt-0.5 truncate">{methodName}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10.5px] text-[#848CA6]">Amount</div>
                <div className="text-[14px] font-medium text-[#0FAF59] tabular-nums">
                  {currencySymbol}
                  {amount.toFixed(2)}
                </div>
              </div>
            </div>

            <form onSubmit={handleVerifySubmit} className="mt-4 flex flex-col gap-3">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="withdrawal-otp-input"
                    className="text-[11.5px] text-[#9BA3BC] font-medium"
                  >
                    6-Digit Verification Code
                  </label>
                  <button
                    type="button"
                    onClick={() => void handlePasteButton()}
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#3AA8FF] hover:text-[#66C0FF] cursor-pointer"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>Paste</span>
                  </button>
                </div>

                <input
                  id="withdrawal-otp-input"
                  ref={inputRef}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={inputCode}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setInputCode(digits);
                    if (error) setError(null);
                  }}
                  placeholder="• • • • • •"
                  className={`w-full h-[52px] px-4 rounded-[6px] bg-[#181C29] border text-center text-[22px] font-semibold tracking-[0.42em] text-white placeholder:text-[#4D556E] placeholder:tracking-[0.3em] tabular-nums focus:outline-none transition-colors ${
                    error ? 'border-[#FF6251]' : 'border-[#3E455C] focus:border-[#0088F0]'
                  }`}
                />
              </div>

              {error && (
                <p className="text-[12px] font-medium text-[#FF7A70] leading-snug">{error}</p>
              )}

              <button
                type="submit"
                disabled={inputCode.length !== 6}
                className="w-full h-[44px] mt-1 rounded-[6px] bg-gradient-to-r from-[#0082EE] to-[#0094FF] hover:from-[#0E8FF6] hover:to-[#1DA1FF] disabled:opacity-50 disabled:cursor-not-allowed text-white text-[14px] font-bold transition-all cursor-pointer shadow-[0_6px_18px_rgba(0,130,238,0.28)]"
              >
                Verify &amp; Confirm Withdrawal
              </button>

              <div className="flex items-center justify-between pt-1 text-[12px]">
                <button
                  type="button"
                  onClick={onResendCode}
                  className="inline-flex items-center gap-1.5 text-[#3AA8FF] hover:text-[#6BC2FF] font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Resend code</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-[#8E96B0] hover:text-white font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
