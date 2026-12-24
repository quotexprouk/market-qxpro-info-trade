import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  MoreVertical,
  Printer,
  Reply,
  Smile,
  Star,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';

const QUOTEX_OFFICIAL_LOGO =
  '/assets/aistudio/quotex-io-logo-png_seeklogo-431725_172db27a.png';
const OTP_SECURITY_SHIELD_ICON = '/assets/icons/otp_security_shield.png';

function formatLiveTimeLabel(date: Date = new Date()): string {
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${hours}:${minutes} ${suffix}`;
}

function formatEmailHeaderClock(date: Date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function formatRelativeAgo(createdAtMs: number, nowMs: number): string {
  const diffMinutes = Math.max(0, Math.floor((nowMs - createdAtMs) / 60000));
  if (diffMinutes === 0) return '0 minutes ago';
  if (diffMinutes === 1) return '1 minute ago';
  return `${diffMinutes} minutes ago`;
}

function formatEmailFullDate(date: Date): string {
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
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
  createdAtMs?: number;
  onOpenDetails?: () => void;
  onCopyFromBanner?: () => void;
  onDismissAfterCopy: () => void;
}

export const WithdrawalOtpNotificationBanner: React.FC<
  WithdrawalOtpNotificationBannerProps
> = ({ visible, code, timeLabel, createdAtMs, onOpenDetails, onCopyFromBanner, onDismissAfterCopy }) => {
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const dismissTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!visible) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 10000);
    return () => window.clearInterval(id);
  }, [visible, createdAtMs]);

  const displayTime = createdAtMs
    ? formatLiveTimeLabel(new Date(createdAtMs))
    : timeLabel || formatLiveTimeLabel(new Date(nowMs));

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

  const handleCopyClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!code) return;
    onCopyFromBanner?.();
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

  const handleOpenDetails = () => {
    if (!onOpenDetails) return;
    onOpenDetails();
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
            <div
              role="button"
              tabIndex={0}
              onClick={handleOpenDetails}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenDetails();
                }
              }}
              aria-label="Open verification email details"
              className="w-full rounded-[22px] bg-[#191B1F] hover:bg-[#1E2126] border border-[#2F333B] hover:border-[#424856] px-[16px] sm:px-[18px] py-[14px] sm:py-[16px] shadow-[0_22px_58px_rgba(0,0,0,0.72)] flex items-start gap-[14px] cursor-pointer transition-colors"
            >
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

interface WithdrawalOtpEmailDetailsPageProps {
  open: boolean;
  code: string | null;
  recipientEmail: string;
  createdAtMs: number;
  autoCloseSeconds?: number;
  onClose: () => void;
}

export const WithdrawalOtpEmailDetailsPage: React.FC<WithdrawalOtpEmailDetailsPageProps> = ({
  open,
  code,
  recipientEmail,
  createdAtMs,
  autoCloseSeconds = 30,
  onClose,
}) => {
  const [copiedCard, setCopiedCard] = useState(false);
  const [copiedBody, setCopiedBody] = useState(false);
  const [starred, setStarred] = useState(false);
  const [senderInfoOpen, setSenderInfoOpen] = useState(false);
  const [feedbackVote, setFeedbackVote] = useState<'up' | 'down' | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [secondsLeft, setSecondsLeft] = useState<number>(autoCloseSeconds);
  const copyTimerRef = useRef<number | null>(null);
  const bodyCopyTimerRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setCopiedCard(false);
    setCopiedBody(false);
    setSenderInfoOpen(false);
    setNowMs(Date.now());
    setSecondsLeft(autoCloseSeconds);

    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15000);

    const countdownInterval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(countdownInterval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const autoCloseTimeout = window.setTimeout(() => {
      onCloseRef.current();
    }, autoCloseSeconds * 1000);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearInterval(interval);
      window.clearInterval(countdownInterval);
      window.clearTimeout(autoCloseTimeout);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, code, autoCloseSeconds]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (bodyCopyTimerRef.current !== null) window.clearTimeout(bodyCopyTimerRef.current);
    };
  }, []);

  const handleCopyCard = () => {
    if (!code) return;
    copyTextSafe(code);
    setCopiedCard(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      copyTimerRef.current = null;
      setCopiedCard(false);
    }, 2200);
  };

  const handleCopyBody = () => {
    if (!code) return;
    copyTextSafe(code);
    setCopiedBody(true);
    if (bodyCopyTimerRef.current !== null) window.clearTimeout(bodyCopyTimerRef.current);
    bodyCopyTimerRef.current = window.setTimeout(() => {
      bodyCopyTimerRef.current = null;
      setCopiedBody(false);
    }, 2200);
  };

  const digits = (code ?? '000000').slice(0, 6).split('');
  const safeDate = new Date(createdAtMs || nowMs);
  const exactClock = formatEmailHeaderClock(safeDate);
  const relativeAgo = formatRelativeAgo(safeDate.getTime(), nowMs);
  const fullDateLabel = formatEmailFullDate(safeDate);

  return (
    <AnimatePresence>
      {open && code && (
        <motion.div
          key="otp-email-details-overlay"
          initial={{ opacity: 0, y: -56, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.45, ease: 'easeInOut' } }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[185] bg-white text-[#1F1F1F] overflow-y-auto dark-scroll flex flex-col font-['Roboto',Arial,Helvetica,sans-serif] origin-top"
          role="dialog"
          aria-modal="true"
          aria-label="Authentication pincode email details"
        >
          {/* Subtle top auto-close progress bar (30s → 0s) */}
          <div className="sticky top-0 left-0 right-0 h-[3px] bg-[#E8EEF6] z-20 overflow-hidden shrink-0">
            <motion.div
              key={`otp-bar-${code}`}
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: autoCloseSeconds, ease: 'linear' }}
              className="h-full w-full bg-[#005B8E] origin-left"
            />
          </div>

          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.35, ease: 'easeOut' } }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="w-full min-h-full flex flex-col bg-white"
          >
            {/* Top Subject Header + Code Card Container */}
            <div className="w-full bg-white px-4 sm:px-8 pt-4 sm:pt-6 pb-4">
              <div className="max-w-[1320px] mx-auto">
                {/* Subject Line Row */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-wrap">
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Back to verification"
                      className="w-[34px] h-[34px] -ml-1.5 rounded-full flex items-center justify-center text-[#444746] hover:bg-[#F1F3F4] transition-colors cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="w-[19px] h-[19px]" />
                    </button>
                    <h1 className="text-[20px] sm:text-[23px] font-normal text-[#1F1F1F] leading-[1.25] tracking-[-0.01em] truncate">
                      Authentication pincode
                    </h1>
                    <button
                      type="button"
                      onClick={onClose}
                      title="Close Inbox view"
                      className="inline-flex items-center gap-1 h-[21px] px-[7px] rounded-[4px] bg-[#E8EAED] hover:bg-[#DADCE0] text-[#444746] text-[11.5px] font-normal leading-none cursor-pointer transition-colors shrink-0"
                    >
                      <span>Inbox</span>
                      <X className="w-[11px] h-[11px] stroke-[2]" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 text-[#444746]">
                    <span
                      className="px-2.5 py-1 rounded-full bg-[#EFF4FA] text-[#005B8E] text-[11.5px] font-semibold tabular-nums shrink-0"
                      title={`Closes automatically in ${secondsLeft}s`}
                    >
                      {secondsLeft}s
                    </span>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      aria-label="Print email"
                      className="hidden sm:flex w-[34px] h-[34px] rounded-full items-center justify-center hover:bg-[#F1F3F4] transition-colors cursor-pointer"
                    >
                      <Printer className="w-[18px] h-[18px] stroke-[1.8]" />
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close email details"
                      className="h-[34px] px-2.5 sm:px-3 rounded-full flex items-center gap-1 bg-[#F1F3F4] hover:bg-[#E2E5E8] text-[#1F1F1F] text-[12.5px] font-medium transition-colors cursor-pointer"
                    >
                      <X className="w-[16px] h-[16px] stroke-[2.2]" />
                      <span>Cancel</span>
                    </button>
                  </div>
                </div>

                {/* Gmail "Code requested" Card */}
                <div className="mt-4 sm:ml-[38px] max-w-[960px]">
                  <div className="rounded-[14px] bg-[#EFF4FA] px-5 sm:px-6 pt-4 pb-5">
                    <div className="text-[13px] sm:text-[13.5px] font-medium text-[#1F1F1F]">
                      Code requested
                    </div>

                    <div className="mt-3 flex items-center gap-[8px] sm:gap-[10px]">
                      {digits.map((digit, index) => (
                        <div
                          key={`${index}-${digit}`}
                          className="w-[34px] h-[39px] sm:w-[36px] sm:h-[42px] rounded-[7px] bg-white border border-[#E3E7ED] flex items-center justify-center text-[19px] sm:text-[21px] font-medium text-[#1F1F1F] tabular-nums shadow-[0_1px_1px_rgba(0,0,0,0.03)] select-all"
                        >
                          {digit}
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 flex items-center gap-2.5 flex-wrap">
                      <button
                        type="button"
                        onClick={handleCopyCard}
                        className={`h-[38px] px-[22px] rounded-full text-[13.5px] sm:text-[14px] font-medium inline-flex items-center gap-2 transition-all active:scale-[0.97] cursor-pointer ${
                          copiedCard
                            ? 'bg-[#0E6E43] text-white'
                            : 'bg-[#005B8E] hover:bg-[#004A75] text-white'
                        }`}
                      >
                        {copiedCard ? (
                          <>
                            <Check className="w-[15px] h-[15px] stroke-[2.5]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <span>Copy code</span>
                        )}
                      </button>

                      {copiedCard && (
                        <button
                          type="button"
                          onClick={onClose}
                          className="h-[38px] px-[18px] rounded-full bg-white hover:bg-[#E8EEF6] border border-[#C6D2E1] text-[#005B8E] text-[13.5px] font-medium inline-flex items-center gap-1.5 transition-all active:scale-[0.97] cursor-pointer"
                        >
                          <ArrowLeft className="w-[15px] h-[15px]" />
                          <span>Back to Verify</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Feedback Line */}
                  <div className="mt-2.5 flex items-center justify-between gap-3 px-0.5 text-[12px] text-[#5F6368]">
                    <span>Based on this email</span>
                    <div className="flex items-center gap-2.5">
                      <span>Correct?</span>
                      <button
                        type="button"
                        onClick={() => setFeedbackVote('up')}
                        aria-label="Helpful"
                        className={`p-1 rounded-full hover:bg-[#F1F3F4] cursor-pointer transition-colors ${
                          feedbackVote === 'up' ? 'text-[#005B8E]' : 'text-[#5F6368]'
                        }`}
                      >
                        <ThumbsUp className="w-[15px] h-[15px] stroke-[1.8]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setFeedbackVote('down')}
                        aria-label="Not helpful"
                        className={`p-1 rounded-full hover:bg-[#F1F3F4] cursor-pointer transition-colors ${
                          feedbackVote === 'down' ? 'text-[#B3261E]' : 'text-[#5F6368]'
                        }`}
                      >
                        <ThumbsDown className="w-[15px] h-[15px] stroke-[1.8]" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Email Sender Info Row */}
                <div className="mt-5 sm:mt-6 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 sm:gap-3.5 min-w-0">
                    {/* Default Blue Avatar Circle matching screenshot */}
                    <div className="w-[40px] h-[40px] rounded-full bg-[#92B8F8] flex items-center justify-center shrink-0 overflow-hidden mt-0.5">
                      <svg
                        viewBox="0 0 40 40"
                        className="w-full h-full"
                        aria-hidden="true"
                      >
                        <circle cx="20" cy="15.5" r="6.5" fill="#5D8CE0" />
                        <path
                          d="M7 36c0-6.8 5.8-11.5 13-11.5S33 29.2 33 36"
                          fill="#5D8CE0"
                        />
                      </svg>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5 flex-wrap leading-tight">
                        <span className="text-[14px] font-bold text-[#1F1F1F]">Quotex</span>
                        <span className="text-[12.5px] font-normal text-[#5F6368] break-all">
                          &lt;noreply@quotex.com&gt;
                        </span>
                      </div>

                      <div className="relative mt-0.5">
                        <button
                          type="button"
                          onClick={() => setSenderInfoOpen((prev) => !prev)}
                          className="inline-flex items-center gap-0.5 text-[12px] text-[#5F6368] hover:text-[#1F1F1F] cursor-pointer"
                        >
                          <span>to me</span>
                          <ChevronDown className="w-[13px] h-[13px]" />
                        </button>

                        {senderInfoOpen && (
                          <div className="mt-1.5 z-10 w-[290px] sm:w-[340px] rounded-[8px] bg-white border border-[#DADCE0] shadow-[0_6px_20px_rgba(0,0,0,0.12)] px-4 py-3 text-[12px] text-[#444746] space-y-1.5">
                            <div className="flex gap-2">
                              <span className="w-[54px] text-right text-[#5F6368] shrink-0">
                                from:
                              </span>
                              <span className="text-[#1F1F1F] break-all">
                                Quotex &lt;noreply@quotex.com&gt;
                              </span>
                            </div>
                            <div className="flex gap-2">
                              <span className="w-[54px] text-right text-[#5F6368] shrink-0">
                                to:
                              </span>
                              <span className="text-[#1F1F1F] break-all">{recipientEmail}</span>
                            </div>
                            <div className="flex gap-2">
                              <span className="w-[54px] text-right text-[#5F6368] shrink-0">
                                date:
                              </span>
                              <span className="text-[#1F1F1F]">{fullDateLabel}</span>
                            </div>
                            <div className="flex gap-2">
                              <span className="w-[54px] text-right text-[#5F6368] shrink-0">
                                subject:
                              </span>
                              <span className="text-[#1F1F1F]">Authentication pincode</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Time & Email Action Icons */}
                  <div className="flex items-center gap-1 sm:gap-2 shrink-0 text-[#5F6368] pt-0.5">
                    <span className="text-[12px] font-normal text-[#5F6368] tabular-nums mr-1 whitespace-nowrap">
                      {exactClock} ({relativeAgo})
                    </span>
                    <button
                      type="button"
                      onClick={() => setStarred((prev) => !prev)}
                      aria-label="Star email"
                      className="hidden sm:flex w-[30px] h-[30px] rounded-full items-center justify-center hover:bg-[#F1F3F4] cursor-pointer transition-colors"
                    >
                      <Star
                        className={`w-[16px] h-[16px] stroke-[1.8] ${
                          starred ? 'fill-[#F4B400] text-[#F4B400]' : ''
                        }`}
                      />
                    </button>
                    <span className="hidden sm:flex w-[30px] h-[30px] rounded-full items-center justify-center">
                      <Smile className="w-[16px] h-[16px] stroke-[1.8]" />
                    </span>
                    <span className="hidden sm:flex w-[30px] h-[30px] rounded-full items-center justify-center">
                      <Reply className="w-[16px] h-[16px] stroke-[1.8]" />
                    </span>
                    <span className="hidden sm:flex w-[30px] h-[30px] rounded-full items-center justify-center">
                      <MoreVertical className="w-[16px] h-[16px] stroke-[1.8]" />
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Combined Email Body Canvas (Screenshot 1 + Screenshot 2) */}
            <div className="flex-1 w-full bg-[#F3F3F3] px-4 sm:px-8 pt-9 sm:pt-10 pb-14 sm:pb-20">
              <div className="max-w-[580px] mx-auto">
                {/* Centered Brand Header with Red Official Logo */}
                <div className="flex items-center justify-center gap-2.5 sm:gap-3">
                  <img
                    src={QUOTEX_OFFICIAL_LOGO}
                    alt="Quotex"
                    draggable={false}
                    className="w-[38px] h-[40px] sm:w-[42px] sm:h-[44px] object-contain select-none"
                  />
                  <span className="text-[26px] sm:text-[29px] font-extrabold tracking-[0.02em] text-[#2C313D] leading-none">
                    QUOTEX
                  </span>
                </div>

                {/* Centered White PIN-Code Card */}
                <div className="mt-7 sm:mt-8 bg-white px-7 sm:px-14 py-9 sm:py-11">
                  <h2 className="text-[18px] sm:text-[19px] font-bold text-[#1F2329] leading-[1.3]">
                    Hello!
                  </h2>

                  <p className="mt-4 text-[15.5px] sm:text-[16px] font-normal text-[#3B3F46] leading-[1.45]">
                    Your authentication PIN-code:
                  </p>

                  <div className="mt-4 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleCopyBody}
                      title="Click to copy PIN-code"
                      className="text-[20px] sm:text-[22px] font-bold text-[#1F2329] tracking-[0.02em] tabular-nums select-all hover:text-[#005B8E] transition-colors cursor-pointer text-left"
                    >
                      {code}
                    </button>
                    {copiedBody && (
                      <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0E6E43]">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Copied</span>
                      </span>
                    )}
                  </div>

                  <p className="mt-5 text-[15px] sm:text-[15.5px] font-normal text-[#3B3F46] leading-[1.45]">
                    Please do not reply to this email.
                  </p>

                  <p className="mt-4 text-[11px] font-normal text-[#8E939D] leading-[1.55]">
                    You received this email because your email address was specified during on the
                    Quotex website during the signup process. If you did not sign up, please ignore
                    this email.
                  </p>
                </div>

                {/* Footer Brand + Social Row (Screenshot 2) */}
                <div className="mt-10 sm:mt-14 pb-5 border-b border-[#3D424D] flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 opacity-60">
                    <img
                      src={QUOTEX_OFFICIAL_LOGO}
                      alt="Quotex"
                      draggable={false}
                      className="w-[24px] h-[25px] object-contain grayscale select-none"
                    />
                    <span className="text-[17px] sm:text-[18px] font-extrabold tracking-[0.02em] text-[#5C6372] leading-none">
                      QUOTEX
                    </span>
                  </div>

                  <div className="flex items-center gap-3.5 text-[#383D47]">
                    {/* Facebook Icon */}
                    <svg
                      viewBox="0 0 24 24"
                      className="w-[21px] h-[21px] fill-current"
                      aria-hidden="true"
                    >
                      <path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7v-7h-2v-3h2V9.5C12 7.57 13.57 6 15.5 6H18v3h-2c-.55 0-1 .45-1 1v1h3v3h-3v7h4a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z" />
                    </svg>
                    {/* Instagram Icon */}
                    <svg
                      viewBox="0 0 24 24"
                      className="w-[21px] h-[21px] fill-current"
                      aria-hidden="true"
                    >
                      <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 2A3.75 3.75 0 0 0 4 7.75v8.5A3.75 3.75 0 0 0 7.75 20h8.5A3.75 3.75 0 0 0 20 16.25v-8.5A3.75 3.75 0 0 0 16.25 4h-8.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm5.25-3.25a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5z" />
                    </svg>
                  </div>
                </div>

                {/* Risk Warning Footer Text */}
                <p className="mt-5 text-[11px] font-normal text-[#7D8597] leading-[1.55]">
                  General warning: financial transactions offered on this website are very risky
                  and may result in the loss of all your capital. You should not invest such amount
                  of money that you are not ready to lose.
                </p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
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
  expectedCode,
  onVerifySuccess,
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
          className="keep-light-text fixed inset-0 z-[150] bg-[#161A26]/78 backdrop-blur-[2px] flex items-start justify-center px-4 pt-[174px] sm:pt-[184px] pb-6 overflow-y-auto font-['Roboto',Arial,Helvetica,sans-serif]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[448px] rounded-[8px] bg-[#2B3040] shadow-[0_24px_64px_rgba(0,0,0,0.62)] text-white relative overflow-hidden"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close verification"
              className="absolute top-[18px] right-[18px] p-1 text-[#7D859A] hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-[18px] h-[18px] stroke-[1.8]" />
            </button>

            <form onSubmit={handleVerifySubmit}>
              <div className="px-[28px] sm:px-[32px] pt-[28px] sm:pt-[32px] pb-[26px]">
                <div className="flex items-center gap-[18px] sm:gap-[20px] pr-6">
                  <img
                    src={OTP_SECURITY_SHIELD_ICON}
                    alt="Security"
                    draggable={false}
                    className="w-[62px] h-[62px] sm:w-[66px] sm:h-[66px] rounded-[11px] object-cover shrink-0 select-none"
                  />
                  <div className="min-w-0">
                    <div className="text-[14.5px] sm:text-[15.5px] font-medium text-[#7C8396] leading-[1.2]">
                      Security
                    </div>
                    <h3 className="text-[21px] sm:text-[23.5px] font-bold text-white leading-[1.22] tracking-[-0.01em] mt-[3px]">
                      2-step verification
                    </h3>
                  </div>
                </div>

                <p className="mt-[22px] text-[14.5px] sm:text-[15.5px] font-normal text-[#8E95A8] leading-[1.45]">
                  Please enter the PIN-code we&apos;ve just sent to your email
                </p>

                <div className="relative mt-[24px]">
                  <label
                    htmlFor="withdrawal-otp-input"
                    className="absolute -top-[7px] left-[13px] bg-[#2B3040] px-[5px] text-[12px] font-bold text-white leading-none pointer-events-none z-[1]"
                  >
                    Code:
                  </label>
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
                    placeholder="Enter 6-digit code..."
                    className={`w-full h-[50px] px-[14px] rounded-[5px] bg-[#2B3040] border text-[15px] font-medium text-white placeholder:text-[#72788A] placeholder:font-normal tabular-nums tracking-[0.04em] focus:outline-none transition-colors ${
                      error ? 'border-[#FF6251]' : 'border-[#6B6E7A] focus:border-[#8D95AA]'
                    }`}
                  />
                </div>

                {error && (
                  <p className="mt-2 text-[12px] font-medium text-[#FF7A70] leading-snug">
                    {error}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-[8px] px-[6px] pb-[6px]">
                <button
                  type="submit"
                  className="h-[42px] rounded-[4px] bg-[#0FAF59] hover:bg-[#13BF63] active:scale-[0.99] text-white text-[14.5px] font-bold inline-flex items-center justify-center gap-[8px] transition-all cursor-pointer"
                >
                  <Check className="w-[15px] h-[15px] stroke-[3]" />
                  <span>Confirm</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-[42px] rounded-[4px] bg-[#414553] hover:bg-[#4E5363] active:scale-[0.99] text-white text-[14.5px] font-bold inline-flex items-center justify-center transition-all cursor-pointer"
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
