import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Loader2,
  Ticket,
  X,
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import {
  DEPOSIT_CATEGORIES,
  DEPOSIT_METHODS_BY_CATEGORY,
  DEPOSIT_PROMO_CODES,
  DepositCategoryId,
  DepositPaymentMethod,
  DepositPromoCode,
} from '../data/depositMethods';
import { CurrencyCode } from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';
import { CompletePaymentPage } from './CompletePaymentPage';
import {
  CloudPaymentPolicy,
  CryptoWalletRecord,
  DEFAULT_CRYPTO_WALLETS,
  DEFAULT_PAYMENT_POLICY,
  createDepositRequestInCloud,
  markDepositRequestSucceeded,
  subscribeCryptoWallets,
  subscribePaymentPolicy,
} from '../firebase';
import { getDepositMethodAvailability } from '../utils/paymentAvailability';

interface DepositModalProps {
  accountCurrency: CurrencyCode;
  depositUserMeta?: {
    accountUid?: string;
    userEmail?: string;
    firstName?: string;
    lastName?: string;
  };
  onClose: () => void;
  onDeposit: (amount: number, methodName?: string, orderId?: string) => void;
  onCreatePendingDeposit?: (order: {
    orderId: string;
    amount: number;
    methodName: string;
    createdAtMs: number;
  }) => void;
}

const QUICK_AMOUNT_PRESETS = [150, 200, 300, 500];

const CategoryIcon: React.FC<{ id: DepositCategoryId; className?: string }> = ({
  id,
  className = 'w-[18px] h-[18px]',
}) => {
  if (id === 'popular') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <path d="M13.5 2.2c.2 2.4-1.2 4.3-2.7 5.7-.9.8-1.5 1.9-1.5 3.1 0 .5.1 1 .3 1.4-1.2-.8-1.9-2.2-1.8-3.8C5.4 10.6 4 13.2 4 15.8 4 19.8 7.5 22 12 22s8-2.6 8-7.1c0-3.4-2.1-6.5-4.3-8.6-.9-.9-1.6-2.4-2.2-4.1zm-1.4 16.5c-1.8 0-3.1-1.1-3.1-2.7 0-1.2.8-2.3 1.8-3.2.4 1.1 1.1 1.8 2 2.2.3-1.1.9-2 1.7-2.6.8 1.2 1.3 2.4 1.3 3.5 0 1.7-1.6 2.8-3.7 2.8z" />
      </svg>
    );
  }
  if (id === 'epay') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <path d="M4.5 5A2.5 2.5 0 0 0 2 7.5v9A2.5 2.5 0 0 0 4.5 19h14a2.5 2.5 0 0 0 2.5-2.5V15h-4.2a2.8 2.8 0 0 1 0-5.6H21V7.5A2.5 2.5 0 0 0 18.5 5h-14zm12.3 5.9a1.3 1.3 0 0 0 0 2.6h4.7v-2.6h-4.7zm.2 1.3a.8.8 0 1 1 1.6 0 .8.8 0 0 1-1.6 0z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2.5 3.7 7.25v9.5L12 21.5l8.3-4.75v-9.5L12 2.5z" />
    </svg>
  );
};

export const DepositModal: React.FC<DepositModalProps> = ({
  accountCurrency,
  depositUserMeta,
  onClose,
  onDeposit,
  onCreatePendingDeposit,
}) => {
  const [activeCategory, setActiveCategory] = useState<DepositCategoryId>('popular');
  const [selectedMethod, setSelectedMethod] = useState<DepositPaymentMethod | null>(null);
  const [showBonusTerms, setShowBonusTerms] = useState(false);
  const [amountInput, setAmountInput] = useState('100');
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [mobileCompactTabs, setMobileCompactTabs] = useState(false);
  const [mobileBanksTabActive, setMobileBanksTabActive] = useState(false);
  const [isProceeding, setIsProceeding] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<{
    orderId: string;
    amount: number;
    totalReceive: number;
    bonusAmount: number;
    promoCode?: string;
    createdAtMs: number;
  } | null>(null);

  // Bonus Code state
  const [bonusExpanded, setBonusExpanded] = useState(false);
  const [promoDropdownOpen, setPromoDropdownOpen] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<DepositPromoCode | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [paymentPolicy, setPaymentPolicy] = useState<CloudPaymentPolicy>(DEFAULT_PAYMENT_POLICY);
  const [cryptoWallets, setCryptoWallets] = useState<CryptoWalletRecord[]>(DEFAULT_CRYPTO_WALLETS);

  useEffect(() => {
    const unsub = subscribePaymentPolicy(
      (nextPolicy) => setPaymentPolicy(nextPolicy),
      () => {
        // Fallback smoothly to default policy
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = subscribeCryptoWallets(
      (list) => setCryptoWallets(list),
      () => {
        // Keep current wallets on transient listener error
      }
    );
    return () => unsub();
  }, []);

  const policyMinDeposit = Math.max(1, Number(paymentPolicy.minDepositAmount) || 10);
  const policyMaxDeposit = Math.max(
    policyMinDeposit,
    Number(paymentPolicy.maxDepositAmount) || 50000
  );

  const desktopScrollRef = useRef<HTMLDivElement>(null);
  const mobileScrollRef = useRef<HTMLDivElement>(null);
  const desktopPromoBoxRef = useRef<HTMLDivElement>(null);
  const mobilePromoBoxRef = useRef<HTMLDivElement>(null);
  const proceedTimerRef = useRef<number | null>(null);
  const creditedOrdersRef = useRef<Set<string>>(new Set());
  const usedTxIdsRef = useRef<Set<string>>(new Set());
  const desktopSectionRefs = useRef<Record<DepositCategoryId, HTMLDivElement | null>>({
    popular: null,
    epay: null,
    crypto: null,
  });
  const mobileSectionRefs = useRef<Record<DepositCategoryId, HTMLDivElement | null>>({
    popular: null,
    epay: null,
    crypto: null,
  });
  const programScrollLockRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (proceedTimerRef.current !== null) {
        window.clearTimeout(proceedTimerRef.current);
      }
    };
  }, []);

  const currencyCfg = getCurrencyConfig(accountCurrency);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (completedOrder) return;
      if (e.key === 'Escape') {
        if (promoDropdownOpen) {
          setPromoDropdownOpen(false);
        } else if (showBonusTerms) {
          setShowBonusTerms(false);
        } else if (selectedMethod) {
          if (proceedTimerRef.current !== null) {
            window.clearTimeout(proceedTimerRef.current);
            proceedTimerRef.current = null;
          }
          setIsProceeding(false);
          setSelectedMethod(null);
          setDoneMessage(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, selectedMethod, showBonusTerms, promoDropdownOpen, completedOrder]);

  useEffect(() => {
    if (!promoDropdownOpen) return;
    const onClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      const insideDesktop = desktopPromoBoxRef.current?.contains(target) ?? false;
      const insideMobile = mobilePromoBoxRef.current?.contains(target) ?? false;
      if (!insideDesktop && !insideMobile) {
        setPromoDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('touchstart', onClickOutside);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('touchstart', onClickOutside);
    };
  }, [promoDropdownOpen]);

  const parsedAmount = useMemo(() => {
    const n = Number(amountInput);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [amountInput]);

  const formatMoney = (val: number) =>
    `${currencyCfg.symbol}${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const handleSelectMethod = (method: DepositPaymentMethod, _isMobileView: boolean) => {
    if (proceedTimerRef.current !== null) {
      window.clearTimeout(proceedTimerRef.current);
      proceedTimerRef.current = null;
    }
    const defaultAmt = Math.min(policyMaxDeposit, Math.max(policyMinDeposit, 100));
    setSelectedMethod(method);
    setAmountInput(String(defaultAmt));
    setShowBonusTerms(false);
    setDoneMessage(null);
    setIsProceeding(false);
    setCompletedOrder(null);
    setBonusExpanded(false);
    setPromoDropdownOpen(false);
    setPromoInput('');
    setAppliedPromo(null);
    setPromoError(null);
  };

  const applyPromoCode = (rawCode: string, autoBumpAmount = false) => {
    const cleaned = rawCode.trim().toUpperCase();
    if (!cleaned) {
      setPromoError('Please select or enter a promo code.');
      return;
    }
    const found = DEPOSIT_PROMO_CODES.find((p) => p.code.toUpperCase() === cleaned);
    if (!found) {
      setPromoError('Invalid promo code. Please choose QUOTEXVIP30, QUOTEXVIP50, or QUOTEXVIP100.');
      return;
    }
    setPromoError(null);
    setPromoInput(found.code);
    setAppliedPromo(found);
    setBonusExpanded(true);
    setPromoDropdownOpen(false);
    if (autoBumpAmount && parsedAmount < found.minDeposit) {
      setAmountInput(String(found.minDeposit));
    }
  };

  const clearPromoCode = () => {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoError(null);
  };

  const scrollDesktopTo = (catId: DepositCategoryId) => {
    setActiveCategory(catId);
    const container = desktopScrollRef.current;
    const section = desktopSectionRefs.current[catId];
    if (!container || !section) return;
    programScrollLockRef.current = Date.now() + 550;
    const targetTop = Math.max(0, section.offsetTop - 4);
    container.scrollTo({ top: targetTop, behavior: 'smooth' });
  };

  const scrollMobileTo = (catId: DepositCategoryId) => {
    setActiveCategory(catId);
    const container = mobileScrollRef.current;
    const section = mobileSectionRefs.current[catId];
    if (!container || !section) return;
    programScrollLockRef.current = Date.now() + 550;
    const stickyOffset = 58;
    const targetTop = Math.max(0, section.offsetTop - stickyOffset);
    container.scrollTo({ top: targetTop, behavior: 'smooth' });
  };

  const handleDesktopScroll = () => {
    if (Date.now() < programScrollLockRef.current) return;
    const container = desktopScrollRef.current;
    if (!container) return;
    const scrollTop = container.scrollTop;
    const cryptoEl = desktopSectionRefs.current.crypto;
    const epayEl = desktopSectionRefs.current.epay;
    if (cryptoEl && scrollTop >= cryptoEl.offsetTop - 60) {
      setActiveCategory('crypto');
    } else if (epayEl && scrollTop >= epayEl.offsetTop - 60) {
      setActiveCategory('epay');
    } else {
      setActiveCategory('popular');
    }
  };

  const handleMobileScroll = () => {
    const container = mobileScrollRef.current;
    if (!container) return;
    const scrollTop = container.scrollTop;
    setMobileCompactTabs(scrollTop > 48);
    if (Date.now() < programScrollLockRef.current) return;
    const cryptoEl = mobileSectionRefs.current.crypto;
    const epayEl = mobileSectionRefs.current.epay;
    if (cryptoEl && scrollTop >= cryptoEl.offsetTop - 95) {
      setActiveCategory('crypto');
    } else if (epayEl && scrollTop >= epayEl.offsetTop - 95) {
      setActiveCategory('epay');
    } else {
      setActiveCategory('popular');
    }
  };

  const renderMethodCard = (
    method: DepositPaymentMethod,
    isMobileView: boolean
  ) => {
    const availability = getDepositMethodAvailability(method, paymentPolicy, cryptoWallets);
    const isChannelDisabled = !availability.available;
    const minLabel = isChannelDisabled
      ? 'Temporarily unavailable'
      : `Min. ${formatMoney(policyMinDeposit)}`;

    return (
      <button
        key={`${isMobileView ? 'm' : 'd'}-${method.id}`}
        type="button"
        onClick={() => handleSelectMethod(method, isMobileView)}
        className={`w-full transition-all text-left flex items-center justify-between gap-2 cursor-pointer select-none shadow-[0_1px_2px_rgba(0,0,0,0.08)] ${
          isChannelDisabled
            ? 'bg-[#EEF1F6] hover:bg-[#E7EBF2] opacity-85'
            : 'bg-white hover:bg-[#F7F9FC] active:scale-[0.992]'
        } ${
          isMobileView
            ? 'h-[clamp(48px,6.8svh,56px)] min-h-[48px] px-3 py-1.5 rounded-[7px]'
            : method.lastUsed
            ? 'h-[56px] px-[10px] rounded-[4px]'
            : 'h-[52px] px-[10px] rounded-[4px]'
        }`}
      >
        <div className={`flex items-center min-w-0 flex-1 ${isMobileView ? 'gap-2.5' : 'gap-[9px]'}`}>
          <div
            className={`shrink-0 flex items-center justify-center ${
              method.isWideIcon
                ? isMobileView
                  ? 'w-[38px] h-[26px]'
                  : 'w-[34px] h-[24px]'
                : isMobileView
                ? 'w-[30px] h-[30px]'
                : 'w-[28px] h-[28px]'
            }`}
          >
            <img
              src={method.icon}
              alt={method.name}
              draggable={false}
              className="max-w-full max-h-full object-contain select-none"
            />
          </div>

          <div className="min-w-0 flex flex-col justify-center">
            <span
              className={`font-semibold text-[#1E2334] leading-[1.15] truncate ${
                isMobileView ? 'text-[14.5px]' : 'text-[12.5px]'
              }`}
            >
              {method.name}
            </span>

            {isChannelDisabled ? (
              <span
                className={`mt-[1px] text-[#C2410C] font-semibold leading-[1.15] truncate ${
                  isMobileView ? 'text-[11px]' : 'text-[9.8px]'
                }`}
              >
                Temporarily unavailable
              </span>
            ) : method.lastUsed ? (
              <span
                className={`inline-flex items-center gap-1 rounded-[4px] bg-[#E8ECF2] text-[#4C556A] font-semibold leading-none w-fit ${
                  isMobileView ? 'mt-[3px] px-1.5 py-[2.5px] text-[10px]' : 'mt-1 px-1.5 py-[3px] text-[10px]'
                }`}
              >
                <Clock className={isMobileView ? 'w-[10px] h-[10px]' : 'w-[10px] h-[10px]'} />
                <span>Last used</span>
              </span>
            ) : (
              <span
                className={`mt-[1px] text-[#8E96A9] font-medium leading-[1.15] tabular-nums ${
                  isMobileView ? 'text-[11px]' : 'text-[10.5px]'
                }`}
              >
                {minLabel}
              </span>
            )}
          </div>
        </div>

        {method.repeat && !isChannelDisabled ? (
          <span
            className={`keep-light-text shrink-0 rounded-[4px] bg-[#0FAF59] hover:bg-[#13C264] text-white font-bold flex items-center justify-center leading-none transition-colors ${
              isMobileView
                ? 'h-[32px] px-3.5 text-[13px]'
                : 'h-[29px] px-[12px] text-[11.5px]'
            }`}
          >
            Repeat
          </span>
        ) : (
          <ChevronRight
            className={`shrink-0 text-[#B4BAC9] stroke-[2.2] ${
              isMobileView ? 'w-[16px] h-[16px]' : 'w-[14px] h-[14px]'
            }`}
          />
        )}
      </button>
    );
  };

  /* ============================================================================
     DEPOSIT BONUS TERMS VIEW (Exact match to Image 1)
     ============================================================================ */
  const renderBonusTermsView = (isMobileView: boolean) => (
    <div className={`flex flex-col flex-1 min-h-0 ${isMobileView ? 'px-4 py-4' : 'px-0 pt-2 pb-2'}`}>
      <div className="bg-[#343A4A] border border-[#454D63] rounded-[8px] p-5 sm:p-6 text-[#D2D7E5] text-[13.5px] sm:text-[14.5px] leading-[1.58] flex flex-col gap-4">
        <p>
          A bonus is virtual money that is credited to your balance upon deposit. Depending on the
          promo code, the bonus can be from 10% to 100%.
        </p>

        <div>
          <h4 className="font-bold text-white mb-2">Bonus wagering rules</h4>
          <p>
            Bonus funds can be used for trading together with deposited funds. To become eligible
            for withdrawing profit generated while using bonus funds, complete a trading turnover
            from non-hedging transactions of up to 100 times the bonus amount. The exact turnover
            requirement depends on the bonus offer.
          </p>
        </div>

        <p>The progress of wagering the bonus can be seen in the account selection panel.</p>

        <div>
          <h4 className="font-bold text-white mb-2">
            Canceling a bonus or withdrawal funds with a valid bonus
          </h4>
          <p>
            You can cancel the bonus at any time. If the bonus is cancelled or a withdrawal is
            requested while the bonus is active, the bonus funds and the portion of trading profit
            generated using bonus funds will be removed from your balance.
          </p>
        </div>
      </div>

      <div className="mt-5">
        <button
          type="button"
          onClick={() => setShowBonusTerms(false)}
          className="keep-light-text h-[42px] px-4 rounded-[6px] bg-[#0088FF] hover:bg-[#1496FF] active:scale-[0.99] text-white text-[13.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all"
        >
          <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
          <span>Back to Deposit</span>
        </button>
      </div>
    </div>
  );

  /* ============================================================================
     PAYMENT METHOD DETAIL & PROMO CODE STEP (Exact match to Images 2, 3, 4)
     ============================================================================ */
  const renderCheckoutStep = (isMobileView: boolean) => {
    if (!selectedMethod) return null;
    const minVal = policyMinDeposit;
    const maxVal = policyMaxDeposit;
    const methodAvailability = getDepositMethodAvailability(
      selectedMethod,
      paymentPolicy,
      cryptoWallets
    );
    const isDepositsBlocked = !methodAvailability.available;
    const blockMessage =
      methodAvailability.reason === 'maintenance'
        ? paymentPolicy.paymentNotice || 'Deposits are temporarily under maintenance. Please wait.'
        : methodAvailability.reason === 'deposits_paused'
        ? 'Deposits are currently paused by Payment Policy.'
        : methodAvailability.reason === 'binance_disabled'
        ? 'Binance Pay deposits are currently disabled by Payment Policy.'
        : methodAvailability.reason === 'not_configured'
        ? `${selectedMethod.name} is temporarily unavailable. Please choose Binance Pay, USDT (BEP-20 / TRC-20 / ERC-20), Bitcoin (BTC), bKash, or Nagad.`
        : null;

    const isBelowMethodMin = parsedAmount < minVal;
    const isAboveMethodMax = parsedAmount > maxVal;
    const isOrderBlocked =
      isDepositsBlocked || isBelowMethodMin || isAboveMethodMax || parsedAmount <= 0;
    const isPromoEligible = Boolean(appliedPromo && parsedAmount >= appliedPromo.minDeposit);
    const bonusAmount =
      appliedPromo && isPromoEligible
        ? Number(Math.min(appliedPromo.maxBonus, (parsedAmount * appliedPromo.percent) / 100).toFixed(2))
        : 0;
    const totalReceive = Number((parsedAmount + bonusAmount).toFixed(2));

    if (doneMessage) {
      return (
        <div className={`flex flex-col items-center justify-center text-center ${isMobileView ? 'p-6' : 'py-10 px-6'} gap-3`}>
          <CheckCircle2 className="w-12 h-12 text-[#0FAF59]" />
          <p className="text-[15px] font-bold text-white max-w-[440px]">{doneMessage}</p>
          <button
            type="button"
            onClick={() => {
              setSelectedMethod(null);
              setDoneMessage(null);
              onClose();
            }}
            className="keep-light-text mt-3 px-6 py-2.5 rounded-[6px] bg-[#0088FF] hover:bg-[#1496FF] text-white font-bold text-[13.5px] cursor-pointer transition-colors"
          >
            Back to Chart
          </button>
        </div>
      );
    }

    return (
      <div
        className={`w-full flex flex-col md:flex-row gap-5 md:gap-6 items-start ${
          isMobileView ? 'p-4 pb-10' : 'pt-4 pb-4'
        }`}
      >
        {/* LEFT COLUMN: White Method Summary Card */}
        <div className="w-full md:w-[228px] shrink-0 bg-white rounded-[8px] p-5 text-[#1F2937] shadow-[0_6px_22px_rgba(0,0,0,0.22)]">
          <div className="flex items-center gap-3 pb-4 border-b border-dashed border-[#DDE2EC]">
            <div
              className={`shrink-0 flex items-center justify-center ${
                selectedMethod.isWideIcon ? 'w-[38px] h-[26px]' : 'w-[30px] h-[30px]'
              }`}
            >
              <img
                src={selectedMethod.icon}
                alt={selectedMethod.name}
                draggable={false}
                className="max-w-full max-h-full object-contain"
              />
            </div>
            <span className="text-[14.5px] font-semibold text-[#1F2937] leading-tight">
              {selectedMethod.name}
            </span>
          </div>

          <div className="py-4 flex flex-col gap-2 text-[12.5px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8E96A9] font-medium">Min amount:</span>
              <span className="font-bold text-[#1F2937] tabular-nums">
                {formatMoney(minVal)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8E96A9] font-medium">Max amount:</span>
              <span className="font-bold text-[#1F2937] tabular-nums">
                {formatMoney(maxVal)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (proceedTimerRef.current !== null) {
                window.clearTimeout(proceedTimerRef.current);
                proceedTimerRef.current = null;
              }
              setIsProceeding(false);
              setSelectedMethod(null);
              setShowBonusTerms(false);
              setDoneMessage(null);
            }}
            className="inline-flex items-center gap-2 text-[#0088FF] hover:text-[#1A96FF] text-[13px] font-semibold cursor-pointer transition-colors"
          >
            <span className="w-[20px] h-[20px] rounded-full bg-[#0088FF] text-white flex items-center justify-center shrink-0">
              <ChevronLeft className="w-3.5 h-3.5 stroke-[2.6]" />
            </span>
            <span>Change method</span>
          </button>
        </div>

        {/* RIGHT COLUMN: Deposit Form + Bonus Code + Totals */}
        <div className="w-full flex-1 min-w-0 flex flex-col gap-3.5">
          {/* Warning Strip 1: Minimum Amount */}
          <div className="rounded-[6px] bg-[#3C332F] px-3.5 py-2.5 flex items-center gap-2.5 text-[12.5px] text-white font-medium">
            <span className="w-[16px] h-[16px] rounded-full bg-[#F59E0B] text-[#1F2433] flex items-center justify-center shrink-0 font-black text-[11px] leading-none">
              !
            </span>
            <span className="leading-snug">
              <strong className="font-bold">
                Minimum amount – {minVal} {currencyCfg.symbol}.
              </strong>{' '}
              Smaller payments won&apos;t be credited.
            </span>
          </div>

          {/* Floating-Label Deposit Amount Input */}
          <div className="relative pt-2">
            <label
              htmlFor={`deposit-amt-${isMobileView ? 'm' : 'd'}`}
              className="absolute left-3 top-[1px] z-10 px-1 bg-[#2B3040] text-[11px] font-medium text-[#9DA5BC] leading-none"
            >
              Deposit amount
            </label>
            <div className="h-[46px] rounded-[6px] border border-[#565E76] focus-within:border-[#0088FF] bg-[#2B3040] flex items-center px-3.5 transition-colors">
              <input
                id={`deposit-amt-${isMobileView ? 'm' : 'd'}`}
                type="number"
                min={minVal}
                max={maxVal}
                step="any"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder={String(minVal)}
                className="w-full bg-transparent text-[15px] font-semibold text-white tabular-nums focus:outline-none"
              />
              <span className="text-[14.5px] font-semibold text-[#8E96A9] ml-2 shrink-0">
                {currencyCfg.symbol}
              </span>
            </div>
            {(blockMessage || isBelowMethodMin || isAboveMethodMax) && (
              <div className="mt-2 flex items-start gap-1.5 text-[11.5px] font-semibold text-[#FF8C82] leading-snug">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-[1px]" />
                <span>
                  {blockMessage
                    ? blockMessage
                    : isBelowMethodMin
                    ? `Minimum deposit amount is ${formatMoney(minVal)}.`
                    : `Maximum deposit amount is ${formatMoney(maxVal)}.`}
                </span>
              </div>
            )}
          </div>

          {/* Quick Amount Preset Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_AMOUNT_PRESETS.map((val) => {
              const isSelected = parsedAmount === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmountInput(String(val))}
                  className={`h-[34px] px-4 rounded-[5px] text-[13px] font-bold tabular-nums cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#465069] text-white border border-[#0088FF]/70'
                      : 'bg-[#383E50] hover:bg-[#424A60] text-[#E6EBF5] border border-transparent'
                  }`}
                >
                  {val} {currencyCfg.symbol}
                </button>
              );
            })}
          </div>

          {/* Bonus Code Collapsible Card */}
          <div
            ref={isMobileView ? mobilePromoBoxRef : desktopPromoBoxRef}
            className={`rounded-[6px] border transition-colors ${
              bonusExpanded || appliedPromo
                ? 'border-[#454D64] bg-[#242938]'
                : 'border-[#3B4256] bg-[#242938]'
            }`}
          >
            {/* Header Toggle */}
            <button
              type="button"
              onClick={() => {
                setBonusExpanded((v) => !v);
                if (bonusExpanded) setPromoDropdownOpen(false);
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-[20px] h-[15px] rounded-[3px] bg-[#E84C68] text-white flex items-center justify-center shrink-0">
                  <Ticket className="w-3 h-3" />
                </span>
                <span className="text-[13.5px] font-bold text-white truncate">
                  Bonus Code
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {appliedPromo ? (
                  <span className="px-2.5 py-[4px] rounded-[4px] bg-[#163C31] border border-[#1E6E52] text-[#26D07C] text-[10.5px] font-extrabold uppercase tracking-[0.03em]">
                    +{appliedPromo.percent}% BONUS · WAGER ×{appliedPromo.wager}
                  </span>
                ) : !bonusExpanded ? (
                  <span className="px-2.5 py-[4px] rounded-[4px] bg-[#193556] text-[#269BFF] text-[10.5px] font-extrabold uppercase tracking-[0.03em]">
                    ACTIVATE
                  </span>
                ) : null}

                {bonusExpanded ? (
                  <ChevronUp className="w-4 h-4 text-[#0088FF]" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-[#0088FF]" />
                )}
              </div>
            </button>

            {/* Expanded Bonus Content */}
            {bonusExpanded && (
              <div className="px-3.5 pb-3.5 pt-1 flex flex-col gap-2.5">
                <div className="relative">
                  <label className="absolute left-3 -top-[7px] z-10 px-1 bg-[#242938] text-[11px] font-medium text-[#9DA5BC] leading-none">
                    Your promo code
                  </label>
                  <div className="h-[46px] rounded-[6px] border border-[#5C657D] focus-within:border-[#0088FF] bg-[#242938] flex items-center pl-3 pr-2 transition-colors">
                    <span className="w-[20px] h-[15px] rounded-[3px] bg-[#0088FF] text-white flex items-center justify-center shrink-0 mr-2.5">
                      <Ticket className="w-3 h-3" />
                    </span>
                    <input
                      type="text"
                      value={promoInput}
                      onFocus={() => setPromoDropdownOpen(true)}
                      onClick={() => setPromoDropdownOpen(true)}
                      onChange={(e) => {
                        setPromoInput(e.target.value.toUpperCase());
                        setPromoError(null);
                        setPromoDropdownOpen(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          applyPromoCode(promoInput);
                        }
                      }}
                      placeholder="Select or enter code"
                      className="flex-1 min-w-0 bg-transparent text-[14px] font-bold text-white placeholder-[#7C849B] focus:outline-none uppercase tracking-[0.02em]"
                    />

                    {appliedPromo && promoInput.trim().toUpperCase() === appliedPromo.code ? (
                      <button
                        type="button"
                        onClick={clearPromoCode}
                        aria-label="Remove promo code"
                        className="w-[24px] h-[24px] rounded-full bg-[#4A5268] hover:bg-[#5B647D] text-white flex items-center justify-center cursor-pointer transition-colors shrink-0 mr-1"
                      >
                        <X className="w-3.5 h-3.5 stroke-[2.4]" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => applyPromoCode(promoInput)}
                        className="h-[28px] pl-3 pr-2 border-l border-[#3E465E] text-[#1D94FF] hover:text-[#4BB0FF] text-[13px] font-bold cursor-pointer transition-colors shrink-0"
                      >
                        Apply
                      </button>
                    )}
                  </div>

                  {/* Promo Dropdown List (Exact 3 new codes) */}
                  {promoDropdownOpen && (
                    <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 rounded-[6px] bg-[#363C4D] border border-[#4D556E] shadow-[0_18px_40px_rgba(0,0,0,0.55)] overflow-hidden max-h-[240px] overflow-y-auto dark-scroll">
                      {DEPOSIT_PROMO_CODES.map((promo, idx) => (
                        <button
                          key={promo.code}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => applyPromoCode(promo.code, true)}
                          className={`w-full px-4 py-3 text-left hover:bg-[#41485D] transition-colors cursor-pointer ${
                            idx !== DEPOSIT_PROMO_CODES.length - 1 ? 'border-b border-[#454D63]' : ''
                          } ${appliedPromo?.code === promo.code ? 'bg-[#3D465C]' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13.5px] font-extrabold text-white tracking-[0.02em]">
                              {promo.code}
                            </span>
                            <span className="text-[10.5px] font-bold text-[#2CE07F]">
                              Max {formatMoney(promo.maxBonus)}
                            </span>
                          </div>
                          <div className="text-[11.5px] text-[#C5CCDF] mt-0.5 leading-snug">
                            <strong className="text-white">+{promo.percent}% BONUS</strong> if you
                            deposit more than{' '}
                            <strong className="text-white">{formatMoney(promo.minDeposit)}</strong>.
                            Wager ×{promo.wager}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Terms & Conditions Caption */}
                <div className="text-[11px] text-[#8E96A9] leading-snug">
                  By using the bonus, you agree to the{' '}
                  <button
                    type="button"
                    onClick={() => setShowBonusTerms(true)}
                    className="text-[#0095FF] hover:text-[#33AAFF] font-semibold cursor-pointer hover:underline"
                  >
                    Terms &amp; Conditions
                  </button>
                </div>

                {/* Error Message */}
                {promoError && (
                  <div className="rounded-[6px] bg-[#3E2428] border border-[#733840] px-3 py-2 text-[11.5px] font-semibold text-[#FF8C82] flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{promoError}</span>
                  </div>
                )}

                {/* Applied Promo Success Green Box (Exact Requested Copy) */}
                {appliedPromo && isPromoEligible && (
                  <div className="rounded-[6px] bg-[#163432] border border-[#1E5C4B] px-3.5 py-3 flex items-start gap-2.5 text-[12.5px] text-[#E6FFF2] font-semibold leading-snug">
                    <span className="w-[16px] h-[16px] rounded-full bg-[#19C37D] text-[#0E261F] flex items-center justify-center shrink-0 mt-[1px] font-black text-[11px] leading-none">
                      !
                    </span>
                    <span>
                      Promo code applied successfully. You&rsquo;ll get a {appliedPromo.percent}%
                      bonus (up to {formatMoney(appliedPromo.maxBonus)} max). Wager ×
                      {appliedPromo.wager}
                    </span>
                  </div>
                )}

                {/* Applied Promo Below Minimum Warning */}
                {appliedPromo && !isPromoEligible && (
                  <div className="rounded-[6px] bg-[#3C332F] border border-[#6E5332] px-3.5 py-2.5 flex items-start justify-between gap-2.5 text-[12px] text-[#FFD48A] font-semibold leading-snug">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="w-[16px] h-[16px] rounded-full bg-[#F59E0B] text-[#1F2433] flex items-center justify-center shrink-0 mt-[1px] font-black text-[11px] leading-none">
                        !
                      </span>
                      <span>
                        <strong>{appliedPromo.code}</strong> requires a minimum deposit of{' '}
                        {formatMoney(appliedPromo.minDeposit)} to activate the {appliedPromo.percent}%
                        bonus (up to {formatMoney(appliedPromo.maxBonus)} max).
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAmountInput(String(appliedPromo.minDeposit))}
                      className="shrink-0 px-2.5 py-1 rounded-[4px] bg-[#F59E0B] hover:bg-[#FBBF24] text-[#1F2433] text-[11px] font-extrabold cursor-pointer transition-colors whitespace-nowrap"
                    >
                      Set {currencyCfg.symbol}{appliedPromo.minDeposit}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Warning Strip 2: New Address Notice */}
          <div className="rounded-[6px] bg-[#3C332F] px-3.5 py-2.5 flex items-center gap-2.5 text-[12.5px] text-white font-medium">
            <span className="w-[16px] h-[16px] rounded-full bg-[#F59E0B] text-[#1F2433] flex items-center justify-center shrink-0 font-black text-[11px] leading-none">
              !
            </span>
            <span className="leading-snug">
              A new address is generated for each transaction. Do not reuse.
            </span>
          </div>

          {/* Summary Dotted Lines */}
          <div className="flex flex-col gap-2 pt-1">
            {appliedPromo && isPromoEligible && bonusAmount > 0 && (
              <div className="flex items-end gap-2 text-[13px]">
                <span className="inline-flex items-center gap-1.5 text-[#9DA5BC] font-medium shrink-0">
                  <span className="w-[16px] h-[12px] rounded-[2px] bg-[#0088FF] text-white flex items-center justify-center">
                    <Ticket className="w-2.5 h-2.5" />
                  </span>
                  <span>Bonus {appliedPromo.percent}%</span>
                </span>
                <span className="flex-1 border-b border-dotted border-[#505870] mb-[4px]" />
                <span className="font-bold text-white tabular-nums shrink-0">
                  +{formatMoney(bonusAmount)}
                </span>
              </div>
            )}

            <div className="flex items-end gap-2 text-[14px]">
              <span className="text-[#9DA5BC] font-medium shrink-0">You will receive</span>
              <span className="flex-1 border-b border-dotted border-[#505870] mb-[4px]" />
              <span className="font-extrabold text-white text-[15px] tabular-nums shrink-0">
                {formatMoney(totalReceive)}
              </span>
            </div>
          </div>

          {/* Primary Action Button: Proceed to Pay */}
          <button
            type="button"
            disabled={isOrderBlocked || isProceeding}
            onClick={() => {
              if (isOrderBlocked || isProceeding) return;
              setIsProceeding(true);
              const snapAmount = Number(parsedAmount.toFixed(2));
              const snapTotal = totalReceive;
              const snapBonus = bonusAmount;
              const snapPromo = isPromoEligible ? appliedPromo?.code : undefined;
              const newOrderId = String(100000000 + Math.floor(Math.random() * 899999999));
              const createdAtMs = Date.now();
              const isCryptoOrUsd =
                selectedMethod.name.toLowerCase().includes('binance') ||
                selectedMethod.category === 'crypto' ||
                accountCurrency === 'USD';

              const methodLabel = snapPromo
                ? `${selectedMethod.name} (${snapPromo} +${formatMoney(snapBonus)})`
                : selectedMethod.name;

              onCreatePendingDeposit?.({
                orderId: newOrderId,
                amount: snapTotal,
                methodName: methodLabel,
                createdAtMs,
              });

              void createDepositRequestInCloud({
                orderId: newOrderId,
                accountUid: depositUserMeta?.accountUid,
                userEmail: depositUserMeta?.userEmail,
                firstName: depositUserMeta?.firstName,
                lastName: depositUserMeta?.lastName,
                method: selectedMethod.name,
                methodId: selectedMethod.id,
                amount: snapAmount,
                bonusAmount: snapBonus,
                totalCredit: snapTotal,
                promoCode: snapPromo,
                currency: isCryptoOrUsd ? 'USDT' : accountCurrency,
                createdAtMs,
              });

              if (proceedTimerRef.current !== null) {
                window.clearTimeout(proceedTimerRef.current);
              }
              proceedTimerRef.current = window.setTimeout(() => {
                proceedTimerRef.current = null;
                setIsProceeding(false);
                setCompletedOrder({
                  orderId: newOrderId,
                  amount: snapAmount,
                  totalReceive: snapTotal,
                  bonusAmount: snapBonus,
                  promoCode: snapPromo,
                  createdAtMs,
                });
              }, 1500);
            }}
            aria-busy={isProceeding}
            className={`keep-light-text w-full h-[46px] mt-1 rounded-[6px] bg-[#0088FF] hover:bg-[#1496FF] disabled:cursor-not-allowed active:scale-[0.99] transition-all text-white font-bold text-[15px] shadow-[0_8px_22px_rgba(0,136,255,0.28)] cursor-pointer flex items-center justify-center gap-2.5 ${
              isOrderBlocked ? 'disabled:opacity-45' : 'disabled:opacity-95'
            }`}
          >
            {isProceeding ? (
              <Loader2 className="w-[20px] h-[20px] animate-spin text-white" />
            ) : (
              'Proceed to Pay'
            )}
          </button>
        </div>
      </div>
    );
  };

  if (completedOrder && selectedMethod) {
    return (
      <AnimatePresence mode="wait">
        <CompletePaymentPage
          key={completedOrder.orderId}
          method={selectedMethod}
          amount={completedOrder.amount}
          totalReceive={completedOrder.totalReceive}
          bonusAmount={completedOrder.bonusAmount}
          promoCode={completedOrder.promoCode}
          accountCurrency={accountCurrency}
          orderId={completedOrder.orderId}
          createdAtMs={completedOrder.createdAtMs}
          excludeTxIds={Array.from(usedTxIdsRef.current)}
          userMeta={depositUserMeta}
          onConfirmDeposit={(matchedTxId) => {
            if (creditedOrdersRef.current.has(completedOrder.orderId)) return;
            if (matchedTxId && usedTxIdsRef.current.has(matchedTxId)) return;
            creditedOrdersRef.current.add(completedOrder.orderId);
            if (matchedTxId) {
              usedTxIdsRef.current.add(matchedTxId);
              void markDepositRequestSucceeded(completedOrder.orderId, matchedTxId);
            }
            const methodLabel = completedOrder.promoCode
              ? `${selectedMethod.name} (${completedOrder.promoCode} +${formatMoney(completedOrder.bonusAmount)})`
              : selectedMethod.name;
            onDeposit(completedOrder.totalReceive, methodLabel, completedOrder.orderId);
          }}
          onBack={() => setCompletedOrder(null)}
          onCloseAll={() => {
            setCompletedOrder(null);
            setSelectedMethod(null);
            onClose();
          }}
        />
      </AnimatePresence>
    );
  }

  return (
    <div
      className="backdrop-fade-120fps fixed inset-0 z-50 bg-[#1B1F2E]/78 backdrop-blur-[5px] flex items-center justify-center md:p-4 font-['Roboto',Arial,Helvetica,sans-serif]"
      onClick={onClose}
    >
      {/* ====================================================================
          DESKTOP / WINDOWS VERSION (>= 768px)
         ==================================================================== */}
      <div
        className={`hidden md:flex flex-col w-full ${
          selectedMethod ? 'max-w-[820px] min-h-[480px] max-h-[calc(100vh-32px)]' : 'max-w-[904px] h-[min(600px,calc(100vh-32px))]'
        } p-[26px] sm:p-[30px] bg-[#2B3040] rounded-[8px] shadow-[0_28px_70px_rgba(0,0,0,0.65)] overflow-hidden modal-pop-120fps select-none relative`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close deposit modal"
          className="absolute top-[26px] right-[28px] p-1 text-[#9DA5BC] hover:text-white transition-colors cursor-pointer z-10"
        >
          <X className="w-[18px] h-[18px] stroke-[2]" />
        </button>

        {/* Header */}
        <div
          className={`shrink-0 flex items-center gap-3 ${
            selectedMethod
              ? 'pb-4 mb-2 border-b border-dashed border-[#495066]'
              : 'h-[65px] items-start'
          }`}
        >
          {selectedMethod && (
            <button
              type="button"
              onClick={() => {
                if (showBonusTerms) {
                  setShowBonusTerms(false);
                } else {
                  if (proceedTimerRef.current !== null) {
                    window.clearTimeout(proceedTimerRef.current);
                    proceedTimerRef.current = null;
                  }
                  setIsProceeding(false);
                  setSelectedMethod(null);
                  setDoneMessage(null);
                }
              }}
              aria-label="Back"
              className="w-[28px] h-[28px] rounded-full bg-[#3A4155] hover:bg-[#495169] text-[#D8DFEE] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
            >
              <ChevronLeft className="w-4 h-4 stroke-[2.3]" />
            </button>
          )}
          <h2 className="text-[20px] font-bold text-white leading-[24px] tracking-[-0.01em]">
            {showBonusTerms ? 'Deposit Bonus Terms' : 'Deposit'}
          </h2>
        </div>

        {/* Body */}
        {selectedMethod ? (
          <div className="flex-1 min-h-0 overflow-y-auto dark-scroll pr-1">
            {showBonusTerms ? renderBonusTermsView(false) : renderCheckoutStep(false)}
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex gap-[20px]">
            {/* Left Category Sidebar */}
            <div
              role="radiogroup"
              aria-label="Payment methods"
              className="w-[260px] h-full shrink-0 flex flex-col gap-[6px]"
            >
              {DEPOSIT_CATEGORIES.map((cat) => {
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => scrollDesktopTo(cat.id)}
                    className={`w-full h-[94px] shrink-0 text-left rounded-[6px] px-[14px] py-[12px] transition-all cursor-pointer flex items-start gap-[10px] ${
                      isActive
                        ? 'keep-light-text bg-[#0FAF59] border border-[#0FAF59]'
                        : 'bg-[#363B4A] hover:bg-[#3D4354] border border-[#454B5E]'
                    }`}
                  >
                    <div
                      className={`mt-[1px] shrink-0 ${
                        isActive ? 'text-white' : 'text-[#E3E7F2]'
                      }`}
                    >
                      <CategoryIcon id={cat.id} className="w-[15px] h-[15px]" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-extrabold text-white tracking-[0.02em] leading-[1.2] uppercase">
                        {cat.tabLabel}
                      </div>
                      <div
                        className={`text-[11px] font-medium mt-[2px] leading-[1.2] ${
                          isActive ? 'text-white/85' : 'text-[#9DA5BC]'
                        }`}
                      >
                        {cat.countLabel}
                      </div>

                      <div className="flex items-center gap-[5px] mt-[10px]">
                        {cat.previewIcons.map((iconSrc, idx) => (
                          <span
                            key={`${cat.id}-prev-${idx}`}
                            className="w-[18px] h-[18px] flex items-center justify-center shrink-0"
                          >
                            <img
                              src={iconSrc}
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="max-w-full max-h-full object-contain"
                            />
                          </span>
                        ))}
                        {cat.moreCount && (
                          <span
                            className={`h-[17px] px-[4px] rounded-[3px] text-[9.5px] font-bold flex items-center justify-center leading-none tabular-nums ${
                              isActive
                                ? 'bg-white text-[#1E2334]'
                                : 'bg-[#2B3040] border border-[#525A70] text-white'
                            }`}
                          >
                            +{cat.moreCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Scrollable Payment Methods List */}
            <div
              ref={desktopScrollRef}
              onScroll={handleDesktopScroll}
              className="flex-1 min-w-0 h-full overflow-y-auto pr-[10px] deposit-desktop-scroll"
            >
              <div className="flex flex-col gap-[20px] pb-4">
                {DEPOSIT_CATEGORIES.map((cat) => {
                  const methods = DEPOSIT_METHODS_BY_CATEGORY[cat.id];
                  return (
                    <div
                      key={cat.id}
                      ref={(el) => {
                        desktopSectionRefs.current[cat.id] = el;
                      }}
                    >
                      <h3 className="text-[14.5px] font-bold text-white mb-[10px] leading-[18px]">
                        {cat.sectionTitle} ({cat.count})
                      </h3>
                      <div className="grid grid-cols-2 gap-[8px]">
                        {methods.map((method) => renderMethodCard(method, false))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ====================================================================
          MOBILE VERSION (< 768px)
         ==================================================================== */}
      <div
        className="mob-slide-up flex md:hidden flex-col w-full h-full bg-[#2B3040] overflow-hidden select-none"
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`shrink-0 flex items-center justify-between px-3.5 transition-all duration-150 ${
            mobileCompactTabs && !selectedMethod
              ? 'h-0 opacity-0 overflow-hidden py-0 border-b-0'
              : 'h-[50px] opacity-100 border-b border-dashed border-[#495066]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedMethod && (
              <button
                type="button"
                onClick={() => {
                  if (showBonusTerms) {
                    setShowBonusTerms(false);
                  } else {
                    if (proceedTimerRef.current !== null) {
                      window.clearTimeout(proceedTimerRef.current);
                      proceedTimerRef.current = null;
                    }
                    setIsProceeding(false);
                    setSelectedMethod(null);
                    setDoneMessage(null);
                  }
                }}
                aria-label="Back"
                className="mob-press w-[28px] h-[28px] rounded-full bg-[#3A4155] text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 stroke-[2.3]" />
              </button>
            )}
            <h2 className="text-[20px] font-bold text-white leading-none tracking-[-0.01em] truncate">
              {showBonusTerms ? 'Deposit Bonus Terms' : 'Deposit'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close deposit"
            className="mob-press p-1.5 -mr-1.5 text-[#9DA5BC] hover:text-white transition-all cursor-pointer shrink-0"
          >
            <X className="w-[21px] h-[21px] stroke-[2.2]" />
          </button>
        </div>

        {selectedMethod ? (
          <div className="flex-1 min-h-0 overflow-y-auto dark-scroll">
            {showBonusTerms ? renderBonusTermsView(true) : renderCheckoutStep(true)}
          </div>
        ) : (
          <div
            ref={mobileScrollRef}
            onScroll={handleMobileScroll}
            className="flex-1 min-h-0 overflow-y-auto no-scrollbar"
          >
            <div
              className={`sticky top-0 z-20 bg-[#2B3040] px-2.5 transition-all duration-150 ${
                mobileCompactTabs ? 'py-2 shadow-[0_6px_16px_rgba(0,0,0,0.28)]' : 'pt-2.5 pb-1.5'
              }`}
            >
              <div className="grid grid-cols-4 gap-[6px]">
                {(['popular', 'epay', 'banks', 'crypto'] as const).map((tabId) => {
                  const isActive =
                    tabId === 'banks'
                      ? mobileBanksTabActive
                      : !mobileBanksTabActive && activeCategory === tabId;
                  const tabLabel =
                    tabId === 'popular'
                      ? 'POPULAR'
                      : tabId === 'epay'
                      ? 'E-PAY'
                      : tabId === 'banks'
                      ? 'BANKS'
                      : 'CRYPTO';

                  return (
                    <button
                      key={`m-tab-${tabId}`}
                      type="button"
                      onClick={() => {
                        if (tabId === 'banks') {
                          setMobileBanksTabActive(true);
                          mobileScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                          return;
                        }
                        setMobileBanksTabActive(false);
                        scrollMobileTo(tabId);
                      }}
                      className={`mob-press w-full rounded-[7px] flex flex-col items-center justify-center transition-all cursor-pointer ${
                        mobileCompactTabs ? 'h-[34px] py-0' : 'h-[56px] py-1.5 gap-1'
                      } ${
                        isActive
                          ? 'keep-light-text bg-[#0FAF59] border border-[#14C466] text-white'
                          : 'bg-[#363A4A] border border-[#495066] text-white'
                      }`}
                    >
                      {!mobileCompactTabs &&
                        (tabId === 'banks' ? (
                          <svg
                            viewBox="0 0 24 24"
                            className="w-[19px] h-[19px]"
                            fill="currentColor"
                            aria-hidden="true"
                          >
                            <path d="M4 6.5A2 2 0 0 1 6 4.5h11a2 2 0 0 1 2 2V8H4V6.5Zm-1 3.7a2 2 0 0 1 2-1.7h13.5a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7.3Zm3 3.3h4.5v1.6H6v-1.6Z" />
                          </svg>
                        ) : (
                          <CategoryIcon id={tabId} className="w-[19px] h-[19px]" />
                        ))}
                      <span
                        className={`font-extrabold tracking-[0.02em] uppercase leading-none whitespace-nowrap ${
                          mobileCompactTabs ? 'text-[10.5px]' : 'text-[10.5px]'
                        }`}
                      >
                        {tabLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {mobileBanksTabActive ? (
              <div className="px-3 pt-4 pb-10">
                <h3 className="text-[17px] font-bold text-white mb-2.5 px-0.5 leading-tight tracking-[-0.01em]">
                  Banks (0)
                </h3>
                <div className="rounded-[8px] bg-[#363A4A] border border-[#495066] px-4 py-6 text-center">
                  <p className="text-[13.5px] font-semibold text-white mb-1">
                    No bank cards available right now
                  </p>
                  <p className="text-[12px] text-[#9DA5BC] leading-relaxed mb-4">
                    Please choose a method from Popular, E-Pay, or Crypto to continue your deposit.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileBanksTabActive(false);
                      scrollMobileTo('popular');
                    }}
                    className="keep-light-text h-[36px] px-5 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[13px] font-bold cursor-pointer transition-colors"
                  >
                    View Popular Methods
                  </button>
                </div>
              </div>
            ) : (
              <div className="px-2.5 pt-2 pb-6 flex flex-col gap-5">
                {DEPOSIT_CATEGORIES.map((cat) => {
                  const methods = DEPOSIT_METHODS_BY_CATEGORY[cat.id];
                  return (
                    <div
                      key={`m-sec-${cat.id}`}
                      ref={(el) => {
                        mobileSectionRefs.current[cat.id] = el;
                      }}
                    >
                      <h3 className="text-[17px] font-bold text-white mb-2 px-0.5 leading-tight tracking-[-0.01em]">
                        {cat.sectionTitle} ({cat.count})
                      </h3>
                      <div className="flex flex-col gap-[6px]">
                        {methods.map((method) => renderMethodCard(method, true))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
