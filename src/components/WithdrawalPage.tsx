import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightCircle,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsRight,
  Clock,
  CreditCard,
  Landmark,
  Percent,
  X,
} from 'lucide-react';
import { CurrencyCode } from '../types/trading';
import {
  AccountProfileState,
  SubNavHeader,
  WorkspaceSubTab,
} from './WorkspacePages';
import {
  CloudPaymentPolicy,
  CloudWithdrawalRequest,
  DEFAULT_PAYMENT_POLICY,
  subscribePaymentPolicy,
} from '../firebase';
import {
  FinancialTransactionRecord,
  RawWithdrawalStorageItem,
  formatDateParts,
  generateUniqueTransactionId,
  isTransactionTombstoned,
  loadDeletedHistoryIds,
  loadLocalWithdrawals,
  mergeFinancialHistory,
  saveLocalWithdrawals,
} from '../utils/financialHistory';
import {
  CRYPTO_DEPOSIT_METHODS,
  EPAY_DEPOSIT_METHODS,
  POPULAR_DEPOSIT_METHODS,
} from '../data/depositMethods';
import { LoadingOverlay } from './LoadingOverlay';
import { WithdrawalFeeBadge } from './WithdrawalFeeBadge';
import { calculateWithdrawalFee, formatCurrencyFull } from '../utils/withdrawalFee';
import {
  WithdrawalOtpEmailDetailsPage,
  WithdrawalOtpModal,
  WithdrawalOtpNotificationBanner,
} from './WithdrawalOtpVerification';

export type WithdrawalRequestItem = RawWithdrawalStorageItem;

interface WithdrawalMethodOption {
  id: string;
  name: string;
  icon: string;
  isWideIcon?: boolean;
  receiveTypes: string[];
}

const WITHDRAWAL_METHODS: WithdrawalMethodOption[] = [
  {
    id: 'binance-pay',
    name: 'Binance Pay',
    icon: '/assets/icons/payments/binance_pay.png',
    receiveTypes: ['Binance account ID', 'Binance account email'],
  },
  {
    id: 'bybit-pay',
    name: 'Bybit Pay',
    icon: '/assets/icons/payments/bybit_pay.png',
    receiveTypes: ['Bybit UID', 'Email', 'Phone'],
  },
  {
    id: 'bkash',
    name: 'Bkash (P2C)',
    icon: '/assets/icons/payments/bkash.png',
    receiveTypes: ['Personal Number', 'Agent Number'],
  },
  {
    id: 'nagad',
    name: 'Nagad (P2C)',
    icon: '/assets/icons/payments/nagad.png',
    receiveTypes: ['Personal Number', 'Agent Number'],
  },
  {
    id: 'usdt-trc20',
    name: 'USDT (TRC-20)',
    icon: '/assets/icons/payments/usdt_trc20.png',
    isWideIcon: true,
    receiveTypes: ['TRC-20 Wallet Address'],
  },
  {
    id: 'usdt-erc20',
    name: 'USDT (ERC-20)',
    icon: '/assets/icons/payments/usdt_erc20.png',
    isWideIcon: true,
    receiveTypes: ['ERC-20 Wallet Address'],
  },
  {
    id: 'usdt-bep20',
    name: 'USDT (BEP-20)',
    icon: '/assets/icons/payments/usdt_bep20.png',
    isWideIcon: true,
    receiveTypes: ['BEP-20 Wallet Address'],
  },
  {
    id: 'usdt-polygon',
    name: 'USDT (Polygon)',
    icon: '/assets/icons/payments/usdt_polygon.png',
    isWideIcon: true,
    receiveTypes: ['Polygon Wallet Address'],
  },
  {
    id: 'usdc-erc20',
    name: 'USDC (ERC-20)',
    icon: '/assets/icons/payments/usdc_erc20.png',
    isWideIcon: true,
    receiveTypes: ['ERC-20 Wallet Address'],
  },
  {
    id: 'btc',
    name: 'Bitcoin (BTC)',
    icon: '/assets/icons/payments/btc.png',
    receiveTypes: ['BTC Wallet Address'],
  },
  {
    id: 'eth',
    name: 'Ethereum (ETH)',
    icon: '/assets/icons/payments/eth.png',
    receiveTypes: ['ETH Wallet Address'],
  },
  {
    id: 'ltc',
    name: 'Litecoin (LTC)',
    icon: '/assets/icons/payments/ltc.png',
    receiveTypes: ['LTC Wallet Address'],
  },
  {
    id: 'bch',
    name: 'Bitcoin Cash',
    icon: '/assets/icons/payments/bch.png',
    receiveTypes: ['BCH Wallet Address'],
  },
  {
    id: 'trx',
    name: 'Tron (TRX)',
    icon: '/assets/icons/payments/trx.png',
    receiveTypes: ['TRX Wallet Address'],
  },
];

const ALL_DEPOSIT_METHOD_CATALOG = [
  ...POPULAR_DEPOSIT_METHODS,
  ...EPAY_DEPOSIT_METHODS,
  ...CRYPTO_DEPOSIT_METHODS,
];

function matchDepositMethodToWithdrawal(rawName: string): WithdrawalMethodOption | null {
  const clean = String(rawName || '').trim().toLowerCase();
  if (!clean) return null;

  const exact = WITHDRAWAL_METHODS.find((m) => m.name.toLowerCase() === clean);
  if (exact) return exact;

  // Handle minor naming differences between Deposit modal and Withdrawal catalog
  if (clean.includes('binance')) {
    return WITHDRAWAL_METHODS.find((m) => m.id === 'binance-pay') ?? null;
  }
  if (clean.includes('bybit')) {
    return WITHDRAWAL_METHODS.find((m) => m.id === 'bybit-pay') ?? null;
  }
  if (clean.includes('bkash')) {
    return WITHDRAWAL_METHODS.find((m) => m.id === 'bkash') ?? null;
  }
  if (clean.includes('nagad')) {
    return WITHDRAWAL_METHODS.find((m) => m.id === 'nagad') ?? null;
  }
  if (clean.includes('usdc') && clean.includes('erc-20')) {
    return WITHDRAWAL_METHODS.find((m) => m.id === 'usdc-erc20') ?? null;
  }

  const fromDepositCatalog = ALL_DEPOSIT_METHOD_CATALOG.find(
    (d) => d.name.toLowerCase() === clean
  );
  if (fromDepositCatalog) {
    const slug = fromDepositCatalog.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    return {
      id: slug || fromDepositCatalog.id,
      name: fromDepositCatalog.name,
      icon: fromDepositCatalog.icon,
      isWideIcon: fromDepositCatalog.isWideIcon,
      receiveTypes:
        fromDepositCatalog.category === 'epay'
          ? ['Personal Number', 'Agent Number']
          : [`${fromDepositCatalog.name} Wallet Address`],
    };
  }

  return null;
}

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_LEFT: FaqItem[] = [
  {
    id: 'faq-1',
    question: 'How to withdraw money from the account?',
    answer:
      'Enter your withdrawal amount, choose your preferred payment method, confirm your personal name and receiving account details, then click Confirm.',
  },
  {
    id: 'faq-2',
    question: 'How long does it take to withdraw funds?',
    answer:
      'Withdrawal requests are typically processed within 1 to 3 business days depending on your selected payment method and verification status.',
  },
  {
    id: 'faq-3',
    question: 'What is the minimum withdrawal amount?',
    answer:
      'The minimum withdrawal amount is $10 (or equivalent in your selected account currency).',
  },
  {
    id: 'faq-4',
    question: 'Is there any fee for depositing or withdrawing funds from the account?',
    answer:
      'Deposits are commission-free. A fixed 10% commission fee applies to every withdrawal request (for both users and admins). For example, withdrawing $1,000 has a $100 fee and you receive $900.',
  },
  {
    id: 'faq-5',
    question: 'Do I need to provide any documents to make a withdrawal?',
    answer:
      'Basic withdrawals require standard account profile details. Additional identity verification documents may be requested for security compliance.',
  },
];

const FAQ_RIGHT: FaqItem[] = [
  {
    id: 'faq-6',
    question: 'What is account verification?',
    answer:
      'Account verification confirms your identity and protects your live balance against unauthorized access and fraudulent transfers.',
  },
  {
    id: 'faq-7',
    question: 'How to understand that I need to go through account verification?',
    answer:
      'You will receive a notification in your account profile and email whenever verification documents are required before processing a payout.',
  },
  {
    id: 'faq-8',
    question: 'How long does the verification process take?',
    answer:
      'Document review usually completes within 24 hours, and up to 5 business days during peak periods.',
  },
  {
    id: 'faq-9',
    question: 'How do I know that I successfully passed verification?',
    answer:
      'Once approved, your profile status updates to Verified in My Account and you receive a confirmation notice.',
  },
];

const TRUST_BADGES = [
  { src: '/assets/icons/withdrawal/badge_visa.png', alt: 'Verified by VISA' },
  { src: '/assets/icons/withdrawal/badge_secure_pay.png', alt: 'Secure Payment' },
  { src: '/assets/icons/withdrawal/badge_mastercard.png', alt: 'MasterCard SecureCode' },
  { src: '/assets/icons/withdrawal/badge_3d_secure.png', alt: '3D Secure Safer online payments' },
  { src: '/assets/icons/withdrawal/badge_ssl.png', alt: 'Secure SSL Encryption' },
];

interface PendingWithdrawalDraft {
  amount: number;
  methodName: string;
  methodId: string;
  firstName: string;
  lastName: string;
  receiveType: string;
  accountDetails: string;
}

interface WithdrawalPageProps {
  accountId: string;
  accountEmail?: string;
  accountCurrency: CurrencyCode;
  currencySymbol: string;
  liveBalance: number;
  profile: AccountProfileState;
  cloudRequests?: CloudWithdrawalRequest[];
  depositHistory?: FinancialTransactionRecord[];
  deletedIds?: string[];
  historyVersion?: number;
  onSubmitCloudWithdrawal?: (req: {
    requestId: string;
    dateStr: string;
    timeStr: string;
    createdAtMs: number;
    method: string;
    methodId: string;
    amount: number;
    firstName: string;
    lastName: string;
    receiveType: string;
    accountDetails: string;
  }) => Promise<boolean>;
  onWithdraw: (amount: number) => void;
  onRefundWithdrawal?: (amount: number) => void;
  onNavigateTab: (tab: WorkspaceSubTab) => void;
  onOpenAllFinancialHistory?: () => void;
  onOpenExchangeCurrency: () => void;
  onOpenFullFaq: () => void;
  onPlayNotificationSound?: () => void;
  onOpenPayFee?: (tx: FinancialTransactionRecord) => void;
}

function formatOtpTimestamp(timestampMs: number = Date.now()): string {
  const now = new Date(timestampMs);
  let h = now.getHours();
  const m = String(now.getMinutes()).padStart(2, '0');
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${suffix}`;
}

export const WithdrawalPage: React.FC<WithdrawalPageProps> = ({
  accountId,
  accountEmail,
  accountCurrency,
  currencySymbol,
  liveBalance,
  profile,
  cloudRequests,
  depositHistory = [],
  deletedIds,
  historyVersion = 0,
  onSubmitCloudWithdrawal,
  onWithdraw,
  onRefundWithdrawal,
  onNavigateTab,
  onOpenAllFinancialHistory,
  onOpenExchangeCurrency,
  onOpenFullFaq,
  onPlayNotificationSound,
  onOpenPayFee,
}) => {
  const effectiveDeletedIds = useMemo(
    () => deletedIds ?? loadDeletedHistoryIds(accountId),
    [deletedIds, accountId, historyVersion]
  );
  const deletedSet = useMemo(() => new Set<string>(effectiveDeletedIds), [effectiveDeletedIds]);
  const [paymentPolicy, setPaymentPolicy] = useState<CloudPaymentPolicy>(DEFAULT_PAYMENT_POLICY);
  const [amountInput, setAmountInput] = useState<string>('10');
  const [selectedMethodId, setSelectedMethodId] = useState<string>('binance-pay');

  useEffect(() => {
    const unsub = subscribePaymentPolicy(
      (nextPolicy) => setPaymentPolicy(nextPolicy),
      () => {
        // Fallback cleanly to default policy
      }
    );
    return () => unsub();
  }, []);

  const policyMinDeposit = Math.max(1, Number(paymentPolicy.minDepositAmount) || 10);
  const policyMinWithdrawal = Math.max(1, Number(paymentPolicy.minWithdrawalAmount) || 10);
  const policyMaxWithdrawal = Math.max(
    policyMinWithdrawal,
    Number(paymentPolicy.maxWithdrawalAmount) || 100000
  );
  const policyWithdrawalFeePercent = Math.max(
    0,
    Math.min(50, Number.isFinite(Number(paymentPolicy.withdrawalFeePercent)) ? Number(paymentPolicy.withdrawalFeePercent) : 10)
  );
  const dynamicFaqLeft = useMemo<FaqItem[]>(() => {
    const sampleFee = Number(((1000 * policyWithdrawalFeePercent) / 100).toFixed(2));
    const sampleNet = Number((1000 - sampleFee).toFixed(2));
    return FAQ_LEFT.map((item) => {
      if (item.id === 'faq-3') {
        return {
          ...item,
          answer: `The minimum withdrawal amount is ${currencySymbol}${policyMinWithdrawal.toLocaleString(
            'en-US',
            { minimumFractionDigits: 2, maximumFractionDigits: 2 }
          )} and maximum is ${currencySymbol}${policyMaxWithdrawal.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}.`,
        };
      }
      if (item.id === 'faq-4') {
        return {
          ...item,
          answer: `Deposits are commission-free. A ${policyWithdrawalFeePercent}% commission fee applies to every withdrawal request. For example, withdrawing ${currencySymbol}1,000 has a ${currencySymbol}${sampleFee} fee and you receive ${currencySymbol}${sampleNet}.`,
        };
      }
      return item;
    });
  }, [currencySymbol, policyMaxWithdrawal, policyMinWithdrawal, policyWithdrawalFeePercent]);
  const [methodOpen, setMethodOpen] = useState<boolean>(false);
  const [firstName, setFirstName] = useState<string>(profile.firstName || '');
  const [lastName, setLastName] = useState<string>(profile.lastName || '');
  const [receiveType, setReceiveType] = useState<string>('');
  const [receiveTypeOpen, setReceiveTypeOpen] = useState<boolean>(false);
  const [accountDetails, setAccountDetails] = useState<string>('');
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(
    null
  );
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({});
  const [requests, setRequests] = useState<WithdrawalRequestItem[]>(() => {
    const initialDeleted = new Set<string>(deletedIds ?? loadDeletedHistoryIds(accountId));
    return loadLocalWithdrawals(accountId).filter(
      (item) => !isTransactionTombstoned(initialDeleted, 'withdrawal', item.id)
    );
  });
  const [isPreparingOtp, setIsPreparingOtp] = useState<boolean>(false);
  const [pendingDraft, setPendingDraft] = useState<PendingWithdrawalDraft | null>(null);
  const [otpCode, setOtpCode] = useState<string | null>(null);
  const [otpTimeLabel, setOtpTimeLabel] = useState<string>('');
  const [otpCreatedAtMs, setOtpCreatedAtMs] = useState<number | null>(null);
  const [otpModalOpen, setOtpModalOpen] = useState<boolean>(false);
  const [otpNotifVisible, setOtpNotifVisible] = useState<boolean>(false);
  const [otpEmailDetailsOpen, setOtpEmailDetailsOpen] = useState<boolean>(false);
  const [withdrawalSuccessVisible, setWithdrawalSuccessVisible] = useState<boolean>(false);

  const methodMenuRef = useRef<HTMLDivElement>(null);
  const receiveMenuRef = useRef<HTMLDivElement>(null);
  const otpTimerRef = useRef<number | null>(null);
  const otpAutoOpenTimerRef = useRef<number | null>(null);
  const isSubmittingWithdrawalRef = useRef<boolean>(false);

  useEffect(() => {
    return () => {
      if (otpTimerRef.current !== null) {
        window.clearTimeout(otpTimerRef.current);
        otpTimerRef.current = null;
      }
      if (otpAutoOpenTimerRef.current !== null) {
        window.clearTimeout(otpAutoOpenTimerRef.current);
        otpAutoOpenTimerRef.current = null;
      }
    };
  }, []);

  // Keep the green confirmation banner visible until the user clicks or scrolls/moves the page
  useEffect(() => {
    if (!withdrawalSuccessVisible) return;
    let armed = false;
    const armTimer = window.setTimeout(() => {
      armed = true;
    }, 250);

    const dismiss = () => {
      if (!armed) return;
      setWithdrawalSuccessVisible(false);
    };

    window.addEventListener('pointerdown', dismiss, true);
    window.addEventListener('wheel', dismiss, { passive: true, capture: true });
    window.addEventListener('touchmove', dismiss, { passive: true, capture: true });
    window.addEventListener('scroll', dismiss, { passive: true, capture: true });
    window.addEventListener('keydown', dismiss, true);

    return () => {
      window.clearTimeout(armTimer);
      window.removeEventListener('pointerdown', dismiss, true);
      window.removeEventListener('wheel', dismiss, true);
      window.removeEventListener('touchmove', dismiss, true);
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('keydown', dismiss, true);
    };
  }, [withdrawalSuccessVisible]);

  useEffect(() => {
    setRequests(
      loadLocalWithdrawals(accountId).filter(
        (item) => !isTransactionTombstoned(deletedSet, 'withdrawal', item.id)
      )
    );
  }, [accountId, historyVersion, deletedSet]);

  useEffect(() => {
    if (!cloudRequests || cloudRequests.length === 0) return;
    setRequests((prev) => {
      const merged = new Map<string, WithdrawalRequestItem>();
      for (const local of prev) {
        if (isTransactionTombstoned(deletedSet, 'withdrawal', local.id)) continue;
        merged.set(local.id, local);
      }
      for (const cr of cloudRequests) {
        if (isTransactionTombstoned(deletedSet, 'withdrawal', cr.requestId)) continue;
        const existingLocal = merged.get(cr.requestId);
        if (existingLocal?.isLocalAdminEdit) continue;
        if (existingLocal?.canceledByUser && cr.status === 'pending') continue;
        merged.set(cr.requestId, {
          id: cr.requestId,
          dateStr: cr.dateStr,
          timeStr: cr.timeStr,
          createdAtMs: cr.createdAtMs,
          status: cr.status,
          method: cr.method,
          amount: cr.amount,
          receiveType: cr.receiveType,
          accountDetails: cr.accountDetails || undefined,
          refunded: Boolean(cr.refunded),
          advanceFeeStatus: cr.advanceFeeStatus || 'none',
          feeAmount: cr.feeAmount,
          feePaymentMethod: cr.feePaymentMethod,
          feeOrderId: cr.feeOrderId,
          feeTrxId: cr.feeTrxId,
          feePayerUid: cr.feePayerUid,
          feeRequestedAtMs: cr.feeRequestedAtMs,
          feeSubmittedAtMs: cr.feeSubmittedAtMs,
          feeReviewedAtMs: cr.feeReviewedAtMs,
          feeReviewedByEmail: cr.feeReviewedByEmail,
        });
      }
      const next = Array.from(merged.values())
        .sort(
          (a, b) =>
            (b.createdAtMs || 0) - (a.createdAtMs || 0) || Number(b.id) - Number(a.id)
        )
        .slice(0, 200);
      saveLocalWithdrawals(accountId, next);
      return next;
    });
  }, [cloudRequests, accountId, deletedSet]);

  const combinedHistory = useMemo(
    () =>
      mergeFinancialHistory({
        deposits: depositHistory,
        localWithdrawals: requests,
        cloudWithdrawals: cloudRequests,
        deletedIds: effectiveDeletedIds,
      }),
    [depositHistory, requests, cloudRequests, effectiveDeletedIds]
  );

  const activePendingWithdrawal = useMemo(
    () =>
      combinedHistory.find(
        (item) => item.type === 'withdrawal' && item.status === 'pending'
      ) ?? null,
    [combinedHistory]
  );

  const handleCancelPendingWithdrawal = (item: FinancialTransactionRecord) => {
    if (
      item.type !== 'withdrawal' ||
      item.status !== 'pending' ||
      (item.advanceFeeStatus && item.advanceFeeStatus !== 'none')
    ) {
      return;
    }
    let shouldRefund = false;
    setRequests((prev) => {
      let found = false;
      const next = prev.map((req) => {
        if (req.id !== item.id) return req;
        found = true;
        if (req.status !== 'pending') return req;
        shouldRefund = !req.refunded;
        return {
          ...req,
          status: 'failed' as const,
          canceledByUser: true,
          refunded: true,
        };
      });
      if (!found) {
        shouldRefund = !item.refunded;
        next.unshift({
          id: item.id,
          dateStr: item.dateStr,
          timeStr: item.timeStr,
          createdAtMs: item.createdAtMs,
          status: 'failed',
          method: item.method,
          amount: item.amount,
          receiveType: item.receiveType,
          accountDetails: item.accountDetails,
          canceledByUser: true,
          refunded: true,
        });
      }
      saveLocalWithdrawals(accountId, next);
      return next;
    });
    if (shouldRefund && onRefundWithdrawal) {
      onRefundWithdrawal(item.amount);
    }
    setWithdrawalSuccessVisible(false);
    setFeedback(null);
  };

  useEffect(() => {
    if (!firstName && profile.firstName) setFirstName(profile.firstName);
    if (!lastName && profile.lastName) setLastName(profile.lastName);
  }, [profile.firstName, profile.lastName]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (methodMenuRef.current && !methodMenuRef.current.contains(target)) {
        setMethodOpen(false);
      }
      if (receiveMenuRef.current && !receiveMenuRef.current.contains(target)) {
        setReceiveTypeOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const lockedDepositMethod = useMemo<WithdrawalMethodOption | null>(() => {
    const sortedDeposits = [...depositHistory]
      .filter((d) => d.type === 'deposit' && d.status !== 'failed')
      .sort((a, b) => b.createdAtMs - a.createdAtMs || Number(b.id) - Number(a.id));
    const latestSucceeded = sortedDeposits.find((d) => d.status === 'succeeded');
    const chosen = latestSucceeded ?? sortedDeposits[0];
    if (!chosen) return null;
    return matchDepositMethodToWithdrawal(chosen.method);
  }, [depositHistory]);

  const availableMethods = useMemo<WithdrawalMethodOption[]>(
    () => (lockedDepositMethod ? [lockedDepositMethod] : []),
    [lockedDepositMethod]
  );

  useEffect(() => {
    if (!lockedDepositMethod) {
      if (selectedMethodId !== '') setSelectedMethodId('');
      setReceiveType('');
      setAccountDetails('');
      return;
    }
    if (selectedMethodId !== lockedDepositMethod.id) {
      setSelectedMethodId(lockedDepositMethod.id);
      setReceiveType('');
      setAccountDetails('');
    }
  }, [lockedDepositMethod, selectedMethodId]);

  const selectedMethod = lockedDepositMethod;

  const formattedBalance = `${liveBalance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currencySymbol}`;

  const toggleFaq = (id: string) => {
    setOpenFaqIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSelectMethod = (method: WithdrawalMethodOption) => {
    setSelectedMethodId(method.id);
    if (method.id !== selectedMethodId) {
      setReceiveType('');
      setAccountDetails('');
    }
    setMethodOpen(false);
    setFeedback(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!selectedMethod) {
      setFeedback({
        kind: 'error',
        text: 'Please deposit first. You can only withdraw using your deposited payment method.',
      });
      return;
    }

    if (paymentPolicy.maintenanceMode || !paymentPolicy.withdrawalsEnabled) {
      setFeedback({
        kind: 'error',
        text: paymentPolicy.maintenanceMode
          ? paymentPolicy.paymentNotice || 'Withdrawals are temporarily under maintenance.'
          : 'Withdrawals are currently paused by Payment Policy.',
      });
      return;
    }

    const amt = parseFloat(amountInput.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(amt) || amt < policyMinWithdrawal) {
      setFeedback({
        kind: 'error',
        text: `Minimum withdrawal amount is ${currencySymbol}${policyMinWithdrawal.toLocaleString(
          'en-US',
          { minimumFractionDigits: 2, maximumFractionDigits: 2 }
        )}.`,
      });
      return;
    }
    if (amt > policyMaxWithdrawal) {
      setFeedback({
        kind: 'error',
        text: `Maximum withdrawal amount is ${currencySymbol}${policyMaxWithdrawal.toLocaleString(
          'en-US',
          { minimumFractionDigits: 2, maximumFractionDigits: 2 }
        )}.`,
      });
      return;
    }
    if (amt > liveBalance) {
      setFeedback({
        kind: 'error',
        text: `Insufficient live balance (${formattedBalance} available).`,
      });
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setFeedback({
        kind: 'error',
        text: 'Please enter your first name and last name.',
      });
      return;
    }
    if (!receiveType || !selectedMethod.receiveTypes.includes(receiveType)) {
      setFeedback({
        kind: 'error',
        text: 'Please select a receive type.',
      });
      return;
    }

    const draft: PendingWithdrawalDraft = {
      amount: Number(amt.toFixed(2)),
      methodName: selectedMethod.name,
      methodId: selectedMethod.id,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      receiveType,
      accountDetails: accountDetails.trim(),
    };

    if (otpTimerRef.current !== null) {
      window.clearTimeout(otpTimerRef.current);
    }
    if (otpAutoOpenTimerRef.current !== null) {
      window.clearTimeout(otpAutoOpenTimerRef.current);
      otpAutoOpenTimerRef.current = null;
    }
    setPendingDraft(draft);
    setOtpModalOpen(false);
    setOtpNotifVisible(false);
    setOtpEmailDetailsOpen(false);
    setIsPreparingOtp(true);

    // Show smooth ~1.15s loading before dropping down 2-step verification notification + sound,
    // then automatically slide into the full-screen code page 1 second later.
    otpTimerRef.current = window.setTimeout(() => {
      otpTimerRef.current = null;
      const nowMs = Date.now();
      const freshCode = String(100000 + Math.floor(Math.random() * 900000));
      setIsPreparingOtp(false);
      setOtpCode(freshCode);
      setOtpCreatedAtMs(nowMs);
      setOtpTimeLabel(formatOtpTimestamp(nowMs));
      setOtpEmailDetailsOpen(false);
      setOtpModalOpen(true);
      setOtpNotifVisible(true);
      onPlayNotificationSound?.();

      otpAutoOpenTimerRef.current = window.setTimeout(() => {
        otpAutoOpenTimerRef.current = null;
        setOtpNotifVisible(false);
        setOtpEmailDetailsOpen(true);
      }, 1000);
    }, 1150);
  };

  const handleResendOtpCode = () => {
    if (otpAutoOpenTimerRef.current !== null) {
      window.clearTimeout(otpAutoOpenTimerRef.current);
      otpAutoOpenTimerRef.current = null;
    }
    const nowMs = Date.now();
    const freshCode = String(100000 + Math.floor(Math.random() * 900000));
    setOtpCode(freshCode);
    setOtpCreatedAtMs(nowMs);
    setOtpTimeLabel(formatOtpTimestamp(nowMs));
    setOtpEmailDetailsOpen(false);
    setOtpNotifVisible(true);
    onPlayNotificationSound?.();

    otpAutoOpenTimerRef.current = window.setTimeout(() => {
      otpAutoOpenTimerRef.current = null;
      setOtpNotifVisible(false);
      setOtpEmailDetailsOpen(true);
    }, 1000);
  };

  const handleCancelOtp = () => {
    if (otpTimerRef.current !== null) {
      window.clearTimeout(otpTimerRef.current);
      otpTimerRef.current = null;
    }
    if (otpAutoOpenTimerRef.current !== null) {
      window.clearTimeout(otpAutoOpenTimerRef.current);
      otpAutoOpenTimerRef.current = null;
    }
    setIsPreparingOtp(false);
    setOtpModalOpen(false);
    setOtpNotifVisible(false);
    setOtpEmailDetailsOpen(false);
    setPendingDraft(null);
    setOtpCode(null);
    setOtpCreatedAtMs(null);
  };

  const handleOtpVerifySuccess = async () => {
    if (isSubmittingWithdrawalRef.current) return;
    if (otpAutoOpenTimerRef.current !== null) {
      window.clearTimeout(otpAutoOpenTimerRef.current);
      otpAutoOpenTimerRef.current = null;
    }
    const draft = pendingDraft;
    setOtpModalOpen(false);
    setOtpNotifVisible(false);
    setOtpEmailDetailsOpen(false);
    setPendingDraft(null);
    setOtpCode(null);
    setOtpCreatedAtMs(null);
    if (!draft) return;

    const now = new Date();
    const { dateStr, timeStr } = formatDateParts(now);
    const createdAtMs = now.getTime();
    const existingIds = combinedHistory.map((item) => item.id);
    const requestId = generateUniqueTransactionId(existingIds);

    isSubmittingWithdrawalRef.current = true;
    try {
      if (onSubmitCloudWithdrawal) {
        let savedToCloud = false;
        try {
          savedToCloud = await onSubmitCloudWithdrawal({
            requestId,
            dateStr,
            timeStr,
            createdAtMs,
            method: draft.methodName,
            methodId: draft.methodId,
            amount: draft.amount,
            firstName: draft.firstName,
            lastName: draft.lastName,
            receiveType: draft.receiveType,
            accountDetails: draft.accountDetails,
          });
        } catch (err) {
          console.error('Cloud withdrawal submit error:', err);
          savedToCloud = false;
        }
        if (!savedToCloud) {
          setFeedback({
            kind: 'error',
            text: 'Withdrawal request could not be saved to the server. Your balance was NOT deducted. Please verify your email and connection, then try again.',
          });
          return;
        }
      }

      const newItem: WithdrawalRequestItem = {
        id: requestId,
        dateStr,
        timeStr,
        createdAtMs,
        status: 'pending',
        method: draft.methodName,
        amount: draft.amount,
        receiveType: draft.receiveType,
        accountDetails: draft.accountDetails || undefined,
      };

      const nextList = [newItem, ...requests].slice(0, 200);
      setRequests(nextList);
      saveLocalWithdrawals(accountId, nextList);
      onWithdraw(draft.amount);
      setFeedback(null);
      setWithdrawalSuccessVisible(true);
    } finally {
      isSubmittingWithdrawalRef.current = false;
    }
  };

  const renderFaqColumn = (items: FaqItem[]) => (
    <div className="flex flex-col">
      {items.map((item) => {
        const isOpen = Boolean(openFaqIds[item.id]);
        return (
          <div key={item.id} className="border-b border-transparent">
            <button
              type="button"
              onClick={() => toggleFaq(item.id)}
              aria-expanded={isOpen}
              className="w-full py-[7px] lg:py-[5px] xl:py-[7px] flex items-start gap-[8px] text-left cursor-pointer group"
            >
              <ChevronDown
                className={`w-[13px] h-[13px] mt-[3px] shrink-0 text-[#8E96B0] group-hover:text-white transition-transform duration-150 ${
                  isOpen ? 'rotate-180 text-white' : ''
                }`}
              />
              <span className="text-[12.5px] xl:text-[13px] font-bold text-white group-hover:text-[#D5DDF0] leading-[1.35]">
                {item.question}
              </span>
            </button>
            {isOpen && (
              <p className="pl-[21px] pb-[8px] text-[11.5px] xl:text-[12px] text-[#9BA3BC] leading-[1.45]">
                {item.answer}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="flex-1 min-h-0 w-full h-full overflow-y-auto lg:overflow-hidden dark-scroll bg-[#1C1F2D] font-['Roboto',Arial,Helvetica,sans-serif] text-white">
      <div className="m-[8px] md:m-[10px] px-[10px] pt-[8px] pb-[14px] sm:p-[12px] lg:p-[10px] xl:p-[14px] bg-[#212634] rounded-[6px] md:rounded-[4px] min-h-[calc(100%-16px)] md:min-h-[calc(100%-20px)] lg:h-[calc(100%-20px)] flex flex-col">
        {/* Top Sub-Navigation Header (mobile uses FloatingOverlayPortal downward fade-in) */}
        <div className="mb-[2px] md:mb-[14px] lg:mb-[12px] xl:mb-[18px] min-h-[46px] shrink-0">
          <SubNavHeader
            activeTab="withdrawal"
            accountCurrency={accountCurrency}
            currencySymbol={currencySymbol}
            liveBalance={liveBalance}
            onSelectTab={onNavigateTab}
            onOpenExchangeCurrency={onOpenExchangeCurrency}
            showRightBalances={false}
          />
        </div>

        {/* Main Content Area: Single-viewport 2-column split on desktop (Left: Account + Withdrawal + Latest requests | Right: FAQ) */}
        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto dark-scroll grid grid-cols-1 lg:grid-cols-[minmax(0,1.06fr)_minmax(0,1fr)] items-start lg:items-stretch">
          {/* LEFT COLUMN: Account + Withdrawal Form + Latest Requests */}
          <div className="min-w-0 flex flex-col lg:pr-[20px] xl:pr-[26px] lg:border-r lg:border-dashed lg:border-[#343B50]">
            {/* Row 1: Account (1/3) + Withdrawal Form (2/3) */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(170px,1fr)_minmax(0,2.05fr)]">
              {/* Account Summary */}
              <div className="px-[6px] sm:px-[16px] lg:pl-[4px] lg:pr-[18px] xl:pr-[22px] pt-[2px] pb-[10px] lg:py-[4px] lg:border-r lg:border-[#2C3346] flex flex-col">
                <h2 className="text-[16px] md:text-[15.5px] font-bold text-white mb-[10px] md:mb-[20px] lg:mb-[24px] xl:mb-[30px] leading-tight">
                  Account:
                </h2>

                <div className="pb-[10px] md:pb-[16px] xl:pb-[20px] border-b border-[#2C3346]">
                  <div className="text-[12px] text-[#848CA6] font-normal">In the account:</div>
                  <div className="text-[18.5px] font-extrabold text-white tabular-nums mt-[2px] md:mt-[4px] leading-tight">
                    {formattedBalance}
                  </div>
                </div>

                <div className="pt-[10px] md:pt-[16px] xl:pt-[20px]">
                  <div className="text-[12px] text-[#848CA6] font-normal">
                    Available for withdrawal:
                  </div>
                  <div className="text-[18.5px] font-extrabold text-white tabular-nums mt-[2px] md:mt-[4px] leading-tight">
                    {formattedBalance}
                  </div>
                </div>
              </div>

              {/* Withdrawal Form / Post-OTP Confirmation Banner / Active Pending Alert */}
              {withdrawalSuccessVisible ? (
                <div className="px-[6px] sm:px-[16px] lg:pl-[20px] xl:pl-[24px] lg:pr-[4px] py-[8px] lg:py-[4px] mt-[10px] lg:mt-0 flex flex-col">
                  <h2 className="text-[16px] md:text-[15.5px] font-bold text-white mb-[10px] md:mb-[14px] lg:mb-[18px] xl:mb-[22px] leading-tight">
                    Withdrawal:
                  </h2>
                  <div
                    role="status"
                    aria-live="polite"
                    className="w-full min-h-[87px] px-[24px] py-[28px] rounded-[5px] border border-[#1B5A42] bg-[#203438] flex items-center gap-[12px] animate-in fade-in duration-200"
                  >
                    <span className="w-[27px] h-[27px] rounded-full bg-[#0FAF59] text-white flex items-center justify-center shrink-0">
                      <Check className="w-[14px] h-[14px] stroke-[2.7]" />
                    </span>
                    <span className="text-[14.5px] sm:text-[15px] font-medium text-[#0FAF59] leading-[1.35]">
                      Your request successfully sent.
                    </span>
                  </div>
                </div>
              ) : activePendingWithdrawal ? (
                <div className="px-[12px] sm:px-[20px] lg:pl-[20px] xl:pl-[24px] lg:pr-[4px] py-[10px] lg:py-[4px] mt-[20px] lg:mt-0 flex flex-col">
                  <h2 className="text-[15.5px] font-bold text-white mb-[14px] lg:mb-[18px] xl:mb-[22px] leading-tight">
                    Withdrawal:
                  </h2>
                  <div
                    role="alert"
                    className="w-full min-h-[96px] px-[22px] py-[22px] rounded-[5px] border border-[#743D3F] bg-[#382C37] flex items-center gap-[14px]"
                  >
                    <span className="w-[28px] h-[28px] rounded-full bg-[#FF6251] text-white flex items-center justify-center shrink-0 text-[16px] font-extrabold leading-none select-none">
                      !
                    </span>
                    <span className="text-[13.5px] sm:text-[14.5px] font-medium text-white leading-[1.45]">
                      Please kindly wait until your current withdrawal is completed. After that you
                      can make another withdrawal request.
                    </span>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  className="px-[6px] sm:px-[16px] lg:pl-[20px] xl:pl-[24px] lg:pr-[4px] pt-[8px] pb-[6px] lg:py-[4px] mt-[8px] lg:mt-0 flex flex-col"
                >
                  <div className="flex items-center justify-between gap-2 mb-[10px] lg:mb-[10px] xl:mb-[16px]">
                    <h2 className="text-[16px] md:text-[15.5px] font-bold text-white leading-tight">
                      Withdrawal:
                    </h2>
                    <span className="sm:hidden text-[10.5px] text-[#7E869E] tabular-nums whitespace-nowrap">
                      Min {currencySymbol}{policyMinWithdrawal} · Max {currencySymbol}{policyMaxWithdrawal.toLocaleString('en-US')}
                    </span>
                  </div>

                  {/* Amount + Payment Method Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[9px] sm:gap-[14px] xl:gap-[16px]">
                  {/* Amount Input */}
                  <div className="relative pt-[6px] md:pt-[7px]">
                    <span className="absolute left-[11px] top-0 px-[4px] bg-[#212634] text-[10.5px] font-normal text-[#7E869E] leading-none z-10">
                      Amount
                    </span>
                    <label className="w-full h-[42px] md:h-[46px] lg:h-[42px] xl:h-[46px] px-[12px] rounded-[6px] md:rounded-[4px] border border-[#4A5064] md:border-[#3E455C] focus-within:border-[#026FD3] transition-colors flex items-center justify-between gap-2 bg-[#212634] cursor-text">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={amountInput}
                        onChange={(e) => setAmountInput(e.target.value.replace(/[^0-9.]/g, ''))}
                        className="w-full bg-transparent text-[14.5px] md:text-[14px] font-medium text-white tabular-nums focus:outline-none"
                      />
                      <span className="text-[13.5px] font-medium text-[#7E869E] shrink-0">
                        {accountCurrency}
                      </span>
                    </label>
                    <div className="hidden sm:flex mt-[4px] flex-wrap items-center justify-between gap-1 text-[10px] text-[#7E869E] tabular-nums">
                      <span>Min: {currencySymbol}{policyMinWithdrawal}</span>
                      <span>Max: {currencySymbol}{policyMaxWithdrawal.toLocaleString('en-US')}</span>
                    </div>
                    {(() => {
                      const parsed = Number(amountInput);
                      if (!Number.isFinite(parsed) || parsed <= 0) return null;
                      const fee = calculateWithdrawalFee(parsed, policyWithdrawalFeePercent);
                      return (
                        <div className="hidden sm:flex mt-[4px] flex-wrap items-center justify-between gap-1.5 text-[10.5px] text-[#9BA3BC]">
                          <WithdrawalFeeBadge
                            amount={parsed}
                            currencySymbol={currencySymbol}
                            feePercent={policyWithdrawalFeePercent}
                            align="left"
                          />
                          <span className="tabular-nums">
                            Receive:{' '}
                            <strong className="text-[#2CE07F] font-semibold">
                              {formatCurrencyFull(fee.netReceiveAmount, currencySymbol)}
                            </strong>
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Payment Method Dropdown (Locked strictly to user's deposit method) */}
                  <div className="relative pt-[6px] md:pt-[7px]" ref={methodMenuRef}>
                    <span className="absolute left-[11px] top-0 px-[4px] bg-[#212634] text-[10.5px] font-normal text-[#7E869E] leading-none z-10">
                      Payment method
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReceiveTypeOpen(false);
                        setMethodOpen((v) => !v);
                      }}
                      className={`w-full h-[42px] md:h-[46px] lg:h-[42px] xl:h-[46px] px-[12px] rounded-[6px] md:rounded-[4px] border transition-colors flex items-center justify-between gap-2 bg-[#212634] cursor-pointer ${
                        methodOpen ? 'border-[#026FD3]' : 'border-[#4A5064] md:border-[#3E455C] hover:border-[#5E6680]'
                      }`}
                    >
                      {selectedMethod ? (
                        <span className="flex items-center gap-[9px] min-w-0">
                          <span
                            className={`shrink-0 flex items-center justify-center ${
                              selectedMethod.isWideIcon ? 'w-[28px] h-[20px]' : 'w-[20px] h-[20px]'
                            }`}
                          >
                            <img
                              src={selectedMethod.icon}
                              alt={selectedMethod.name}
                              className="max-w-full max-h-full object-contain"
                            />
                          </span>
                          <span className="text-[14px] font-medium text-white truncate">
                            {selectedMethod.name}
                          </span>
                        </span>
                      ) : (
                        <span className="text-[13.5px] font-normal text-[#7E869E] truncate">
                          Deposit first
                        </span>
                      )}
                      <ChevronDown
                        className={`w-[15px] h-[15px] text-[#8E96B0] shrink-0 transition-transform ${
                          methodOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {methodOpen && (
                      <div className="absolute left-0 right-0 top-[54px] xl:top-[58px] bg-[#363C4E] border border-[#454C61] rounded-[6px] shadow-[0_18px_40px_rgba(0,0,0,0.75)] max-h-[260px] overflow-y-auto dark-scroll z-30">
                        {availableMethods.length === 0 ? (
                          <div className="px-[14px] py-[12px] text-[12.5px] font-normal text-[#A8B0C6] leading-snug">
                            Please make a deposit first. You can only withdraw using your deposited
                            payment method.
                          </div>
                        ) : (
                          availableMethods.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => handleSelectMethod(m)}
                              className="w-full h-[48px] px-[14px] flex items-center gap-[11px] text-left bg-[#4A5164]/65 hover:bg-[#4A5164]/90 transition-colors cursor-pointer"
                            >
                              <span
                                className={`shrink-0 flex items-center justify-center ${
                                  m.isWideIcon ? 'w-[28px] h-[20px]' : 'w-[20px] h-[20px]'
                                }`}
                              >
                                <img
                                  src={m.icon}
                                  alt={m.name}
                                  className="max-w-full max-h-full object-contain"
                                />
                              </span>
                              <span className="text-[14px] font-medium text-[#8B92A6] truncate">
                                {m.name}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* First name */}
                <div className="relative pt-[6px] md:pt-[7px] mt-[9px] md:mt-[12px] lg:mt-[9px] xl:mt-[12px]">
                  <span className="absolute left-[11px] top-0 px-[4px] bg-[#212634] text-[10.5px] font-normal text-[#7E869E] leading-none z-10">
                    First name
                  </span>
                  <label className="w-full h-[42px] md:h-[46px] lg:h-[42px] xl:h-[46px] px-[12px] rounded-[6px] md:rounded-[4px] border border-[#4A5064] md:border-[#3E455C] focus-within:border-[#026FD3] transition-colors flex items-center bg-[#212634] cursor-text">
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Enter first name"
                      className="w-full bg-transparent text-[14.5px] md:text-[14px] font-medium text-white placeholder:text-[#5B637A] focus:outline-none"
                    />
                  </label>
                </div>

                {/* Last name */}
                <div className="relative pt-[6px] md:pt-[7px] mt-[9px] md:mt-[12px] lg:mt-[9px] xl:mt-[12px]">
                  <span className="absolute left-[11px] top-0 px-[4px] bg-[#212634] text-[10.5px] font-normal text-[#7E869E] leading-none z-10">
                    Last name
                  </span>
                  <label className="w-full h-[42px] md:h-[46px] lg:h-[42px] xl:h-[46px] px-[12px] rounded-[6px] md:rounded-[4px] border border-[#4A5064] md:border-[#3E455C] focus-within:border-[#026FD3] transition-colors flex items-center bg-[#212634] cursor-text">
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Enter last name"
                      className="w-full bg-transparent text-[14.5px] md:text-[14px] font-medium text-white placeholder:text-[#5B637A] focus:outline-none"
                    />
                  </label>
                </div>

                {/* Receive type Dropdown */}
                <div className="relative pt-[6px] md:pt-[7px] mt-[9px] md:mt-[12px] lg:mt-[9px] xl:mt-[12px]" ref={receiveMenuRef}>
                  <span className="absolute left-[11px] top-0 px-[4px] bg-[#212634] text-[10.5px] font-normal text-[#7E869E] leading-none z-10">
                    Receive type
                  </span>
                  <button
                    type="button"
                    disabled={!selectedMethod}
                    onClick={() => {
                      if (!selectedMethod) return;
                      setMethodOpen(false);
                      setReceiveTypeOpen((v) => !v);
                    }}
                    className={`w-full h-[42px] md:h-[46px] lg:h-[42px] xl:h-[46px] px-[12px] rounded-[6px] md:rounded-[4px] border transition-colors flex items-center justify-between bg-[#212634] ${
                      !selectedMethod
                        ? 'border-[#33394D] opacity-65 cursor-not-allowed'
                        : receiveTypeOpen
                        ? 'border-[#026FD3] cursor-pointer'
                        : 'border-[#4A5064] md:border-[#3E455C] hover:border-[#5E6680] cursor-pointer'
                    }`}
                  >
                    <span className={`text-[14.5px] md:text-[14px] font-medium ${selectedMethod ? 'text-white' : 'text-[#7E869E]'}`}>
                      {receiveType || 'Select'}
                    </span>
                    <ChevronDown
                      className={`w-[15px] h-[15px] text-[#8E96B0] shrink-0 transition-transform ${
                        receiveTypeOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {receiveTypeOpen && selectedMethod && (
                    <div className="absolute left-0 right-0 top-[50px] md:top-[54px] xl:top-[58px] bg-[#363C4E] border border-[#454C61] rounded-[6px] shadow-[0_18px_40px_rgba(0,0,0,0.75)] overflow-hidden z-30">
                      {selectedMethod.receiveTypes.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setReceiveType(opt);
                            setReceiveTypeOpen(false);
                            setFeedback(null);
                          }}
                          className={`w-full h-[46px] px-[22px] text-left text-[14px] font-medium transition-colors cursor-pointer border-b border-[#444B60] last:border-b-0 ${
                            receiveType === opt
                              ? 'bg-[#42495E] text-white'
                              : 'text-[#DCE1EE] hover:bg-[#3F465A]'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Optional dynamic receiving details input once Receive type is selected */}
                {receiveType && (
                  <div className="relative pt-[6px] md:pt-[7px] mt-[9px] md:mt-[12px] lg:mt-[9px] xl:mt-[12px]">
                    <span className="absolute left-[11px] top-0 px-[4px] bg-[#212634] text-[10.5px] font-normal text-[#7E869E] leading-none z-10">
                      {receiveType}
                    </span>
                    <label className="w-full h-[42px] md:h-[46px] lg:h-[42px] xl:h-[46px] px-[12px] rounded-[6px] md:rounded-[4px] border border-[#4A5064] md:border-[#3E455C] focus-within:border-[#026FD3] transition-colors flex items-center bg-[#212634] cursor-text">
                      <input
                        type="text"
                        value={accountDetails}
                        onChange={(e) => setAccountDetails(e.target.value)}
                        placeholder={`Enter your ${receiveType.toLowerCase()}`}
                        className="w-full bg-transparent text-[14.5px] md:text-[14px] font-medium text-white placeholder:text-[#5B637A] focus:outline-none"
                      />
                    </label>
                  </div>
                )}

                {/* Mobile fee preview compact row */}
                {(() => {
                  const parsed = Number(amountInput);
                  if (!Number.isFinite(parsed) || parsed <= 0) return null;
                  const fee = calculateWithdrawalFee(parsed, policyWithdrawalFeePercent);
                  return (
                    <div className="flex sm:hidden mt-[8px] flex-wrap items-center justify-between gap-1.5 text-[11px] text-[#9BA3BC]">
                      <WithdrawalFeeBadge
                        amount={parsed}
                        currencySymbol={currencySymbol}
                        feePercent={policyWithdrawalFeePercent}
                        align="left"
                      />
                      <span className="tabular-nums">
                        Receive:{' '}
                        <strong className="text-[#2CE07F] font-semibold">
                          {formatCurrencyFull(fee.netReceiveAmount, currencySymbol)}
                        </strong>
                      </span>
                    </div>
                  );
                })()}

                {/* Submit Row (mobile: feedback above full-width blue Confirm button matching screenshot) */}
                <div className="mt-[12px] md:mt-[16px] lg:mt-[12px] xl:mt-[18px] min-h-[40px] flex flex-col-reverse sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
                  <button
                    type="submit"
                    className="keep-light-text w-full sm:w-auto h-[44px] sm:h-[42px] lg:h-[38px] xl:h-[42px] sm:min-w-[148px] xl:min-w-[162px] px-[18px] rounded-[6px] sm:rounded-[4px] bg-[#026FD3] hover:bg-[#0D7DE5] sm:bg-gradient-to-r sm:from-[#0082EE] sm:to-[#0094FF] sm:hover:from-[#0E8FF6] sm:hover:to-[#1DA1FF] active:scale-[0.985] transition-all text-white text-[14.5px] sm:text-[13.5px] font-bold flex items-center justify-between gap-4 cursor-pointer shadow-[0_2px_8px_rgba(2,111,211,0.22)] sm:shadow-[0_6px_18px_rgba(0,130,238,0.28)]"
                  >
                    <span>Confirm</span>
                    <ArrowRightCircle className="w-[18px] h-[18px] sm:w-[17px] sm:h-[17px] text-white/85 stroke-[1.9] shrink-0" />
                  </button>

                  {feedback && (
                    <span
                      className={`text-[12px] font-normal sm:font-medium leading-snug ${
                        feedback.kind === 'error' ? 'text-[#DB4635] sm:text-[#EC5543]' : 'text-[#0FAF59]'
                      }`}
                    >
                      {feedback.text}
                    </span>
                  )}
                </div>
              </form>
              )}
            </div>

            {/* Row 2 (Under Account + Withdrawal): Some of your latest requests */}
            <div className="mt-[20px] lg:mt-[16px] xl:mt-[24px] pt-[18px] lg:pt-[14px] xl:pt-[20px] px-[6px] sm:px-[16px] lg:pl-[4px] lg:pr-[16px] pb-[8px] border-t border-dashed border-[#343B50]">
              <div className="flex items-center justify-between gap-3 md:pr-[8px] sm:pr-[12px] mb-[10px] lg:mb-[8px] xl:mb-[12px]">
                <h2 className="text-[15.5px] font-bold text-white leading-tight">
                  Some of your latest requests:
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    onOpenAllFinancialHistory
                      ? onOpenAllFinancialHistory()
                      : onNavigateTab('payments')
                  }
                  aria-label="All financial history"
                  className="inline-flex items-center gap-[8px] text-[12.5px] font-semibold text-[#026FD3] md:text-[#0088F0] hover:text-[#3AA8FF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="hidden md:inline">All financial history</span>
                  <span className="w-[22px] h-[22px] md:w-[18px] md:h-[18px] rounded-full bg-[#026FD3] md:bg-[#0088F0] text-white flex items-center justify-center shrink-0">
                    <ChevronRight className="w-[13px] h-[13px] md:w-[12px] md:h-[12px] stroke-[2.8]" />
                  </span>
                </button>
              </div>

              {/* Mobile Compact Vertical Request Rows (ZERO horizontal scroll, exact match to screenshot) */}
              <div className="md:hidden w-full flex flex-col">
                {combinedHistory.length === 0 ? (
                  <div className="min-h-[72px] flex items-center justify-center text-[12.5px] font-normal text-[#7F88A3] border-b border-[#2A3042]">
                    No financial transactions yet.
                  </div>
                ) : (
                  combinedHistory.slice(0, 3).map((item) => {
                    const isDeposit = item.type === 'deposit';
                    const isPendingWithdrawal = !isDeposit && item.status === 'pending';
                    const isCanceledWithdrawal =
                      !isDeposit && item.status === 'failed' && Boolean(item.canceledByUser);
                    const formattedAmount = item.amount.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    });
                    const advStatus = item.advanceFeeStatus || 'none';
                    const feeAmt =
                      typeof item.feeAmount === 'number' && item.feeAmount > 0
                        ? item.feeAmount
                        : calculateWithdrawalFee(item.amount, policyWithdrawalFeePercent).feeAmount;

                    return (
                      <div
                        key={`mob-${item.type}-${item.id}`}
                        className="py-[11px] border-b border-[#2C3346] last:border-b-0 flex flex-col gap-[6px]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex flex-col gap-[3px]">
                            <span className="text-[13px] font-medium text-white tabular-nums truncate">
                              {item.id}
                            </span>
                            <span className="text-[11.5px] font-normal text-[#6D758C] tabular-nums">
                              {item.dateStr}
                              {item.timeStr ? <span className="ml-1.5">{item.timeStr}</span> : null}
                            </span>
                            <span
                              className={`text-[12.5px] font-medium leading-tight mt-[1px] ${
                                item.status === 'succeeded'
                                  ? 'text-[#0FAF59]'
                                  : item.status === 'failed'
                                  ? 'text-[#DB4635]'
                                  : 'text-white'
                              }`}
                            >
                              {item.status === 'succeeded'
                                ? 'Succeeded'
                                : item.status === 'failed'
                                ? isCanceledWithdrawal
                                  ? 'Canceled'
                                  : 'Failed'
                                : 'Waiting confirmation'}
                            </span>
                          </div>

                          <div className="shrink-0 flex flex-col items-end gap-[3px] text-right">
                            <span
                              className={`text-[13.5px] font-semibold tabular-nums whitespace-nowrap ${
                                isDeposit ? 'text-[#0FAF59]' : 'text-[#DB4635]'
                              }`}
                            >
                              {isDeposit ? '+' : '-'}
                              {formattedAmount} {currencySymbol}
                            </span>
                            <span className="text-[12.5px] font-normal text-white whitespace-nowrap">
                              {item.method}
                            </span>
                            {!isDeposit && (
                              <WithdrawalFeeBadge
                                amount={item.amount}
                                currencySymbol={currencySymbol}
                                feePercent={policyWithdrawalFeePercent}
                                align="right"
                              />
                            )}
                          </div>
                        </div>

                        {isPendingWithdrawal && (
                          <div className="mt-[4px] flex flex-col items-start gap-[8px]">
                            {advStatus === 'approved' ? (
                              <div className="w-full px-[12px] py-[10px] rounded-[7px] bg-[#0FAF59]/12 border border-[#0FAF59]/35 text-[11.5px] leading-[1.45] text-[#DCE1EE]">
                                <div className="text-[#2ED17B] font-semibold mb-[3px]">
                                  Advance fee verified
                                </div>
                                The withdrawal is currently being processed on the side of the
                                financial operator. Your advance fee has been verified. Please
                                wait - the funds should be received within{' '}
                                <strong className="text-white">3 hours</strong>.
                              </div>
                            ) : advStatus === 'submitted' ? (
                              <>
                                <div className="w-full px-[12px] py-[10px] rounded-[7px] bg-[#0099FA]/12 border border-[#0099FA]/35 text-[11.5px] leading-[1.45] text-[#DCE1EE]">
                                  Your advance fee payment proof has been submitted. Our team is
                                  verifying it now.
                                </div>
                                <span className="inline-flex items-center gap-[5px] px-[10px] py-[4px] rounded-[5px] bg-[#0099FA]/18 border border-[#0099FA]/40 text-[#5CC0FF] text-[11px] font-semibold">
                                  Fee submitted — waiting for verification
                                </span>
                              </>
                            ) : advStatus === 'requested' ? (
                              <>
                                <div className="w-full px-[12px] py-[10px] rounded-[7px] bg-[#F0B90B]/12 border border-[#F0B90B]/40 text-[11.5px] leading-[1.45] text-[#DCE1EE]">
                                  To receive your full withdrawal amount without deduction,
                                  please easily pay your {policyWithdrawalFeePercent}% withdrawal fee (
                                  <strong className="text-[#F8D159]">
                                    {formatCurrencyFull(feeAmt, currencySymbol)}
                                  </strong>
                                  ) in advance to complete your withdrawal.
                                </div>
                                {onOpenPayFee && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenPayFee(item)}
                                    className="h-[32px] px-[16px] rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] border border-[#22CE72]/60 text-white text-[12px] font-semibold cursor-pointer transition-colors"
                                  >
                                    Pay Fee
                                  </button>
                                )}
                              </>
                            ) : advStatus === 'rejected_unpaid' ? (
                              <div className="w-full px-[12px] py-[10px] rounded-[7px] bg-[#EC5543]/12 border border-[#EC5543]/40 text-[11.5px] leading-[1.45] text-[#DCE1EE]">
                                <div className="text-[#FF8577] font-semibold mb-[3px]">
                                  Advance fee not verified (Unpaid)
                                </div>
                                We could not verify your advance fee payment. Please contact
                                support to request a retry link and complete your withdrawal.
                              </div>
                            ) : (
                              <>
                                <div className="w-full px-[12px] py-[10px] rounded-[7px] bg-[#2C313E] text-[11.5px] leading-[1.45] text-[#DCE1EE]">
                                  The withdrawal is currently being processed on the side of the
                                  financial operator. Please wait - the funds should be received
                                  within 48 hours.
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleCancelPendingWithdrawal(item)}
                                  className="h-[32px] px-[16px] rounded-[5px] bg-[#33394A] hover:bg-[#41485D] border border-[#454C61] text-white text-[12px] font-medium cursor-pointer transition-colors"
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop Table (unchanged) */}
              <div className="hidden md:block w-full overflow-x-auto lg:overflow-y-auto lg:max-h-[260px] xl:max-h-[300px] dark-scroll pr-[8px] sm:pr-[12px]">
                {combinedHistory.length === 0 ? (
                  <div className="min-h-[76px] xl:min-h-[92px] flex items-center justify-center text-[12.5px] font-normal text-[#7F88A3] border-b border-[#2A3042]">
                    No financial transactions yet.
                  </div>
                ) : (
                  <div className="min-w-[560px] lg:min-w-0 text-[12px] font-normal">
                    {combinedHistory.slice(0, 3).map((item) => {
                      const isDeposit = item.type === 'deposit';
                      const isPendingWithdrawal = !isDeposit && item.status === 'pending';
                      const isCanceledWithdrawal =
                        !isDeposit && item.status === 'failed' && Boolean(item.canceledByUser);
                      const formattedAmount = item.amount.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      });
                      return (
                        <div
                          key={`${item.type}-${item.id}`}
                          className={`${
                            isPendingWithdrawal ? 'py-[12px] items-start' : 'h-[46px] lg:h-[42px] xl:h-[48px] items-center'
                          } grid grid-cols-[90px_146px_minmax(150px,1.15fr)_minmax(0,1fr)_minmax(108px,auto)] gap-x-[8px] pr-[12px] sm:pr-[16px] lg:pr-[18px] border-b border-[#2A3042] last:border-b-0`}
                        >
                          <span className={`font-normal text-[#DCE1EE] tabular-nums ${isPendingWithdrawal ? 'pt-[2px]' : ''}`}>
                            {item.id}
                          </span>
                          <span className={`font-normal text-[#DCE1EE] tabular-nums ${isPendingWithdrawal ? 'pt-[2px]' : ''}`}>
                            {item.dateStr}{' '}
                            <span className="ml-1 font-normal text-[#7E869E]">{item.timeStr}</span>
                          </span>
                          <span className="flex flex-col items-start gap-[8px] pr-3 min-w-0">
                            <span className="flex items-center gap-[8px]">
                              {item.status === 'succeeded' ? (
                                <span className="w-[16px] h-[16px] rounded-full bg-[#0FAF59] text-white flex items-center justify-center shrink-0">
                                  <Check className="w-[10px] h-[10px] stroke-[2.8]" />
                                </span>
                              ) : item.status === 'failed' ? (
                                <span
                                  className={`w-[16px] h-[16px] rounded-full text-white flex items-center justify-center shrink-0 ${
                                    isCanceledWithdrawal ? 'bg-[#DB4635]' : 'bg-[#EC5543]'
                                  }`}
                                >
                                  <X className="w-[10px] h-[10px] stroke-[2.8]" />
                                </span>
                              ) : (
                                <span className="w-[16px] h-[16px] rounded-full bg-[#687082] text-white flex items-center justify-center shrink-0">
                                  <Clock className="w-[10px] h-[10px] stroke-[2.4]" />
                                </span>
                              )}
                              <span
                                className={`font-normal ${
                                  item.status === 'pending' ? 'text-white' : 'text-[#DCE1EE]'
                                }`}
                              >
                                {item.status === 'succeeded'
                                  ? 'Succeeded'
                                  : item.status === 'failed'
                                  ? isCanceledWithdrawal
                                    ? 'Canceled'
                                    : 'Failed'
                                  : 'Waiting confirmation'}
                              </span>
                            </span>

                            {isPendingWithdrawal && (() => {
                              const advStatus = item.advanceFeeStatus || 'none';
                              const feeAmt =
                                typeof item.feeAmount === 'number' && item.feeAmount > 0
                                  ? item.feeAmount
                                  : calculateWithdrawalFee(item.amount, policyWithdrawalFeePercent)
                                      .feeAmount;

                              if (advStatus === 'approved') {
                                return (
                                  <div className="w-full max-w-[215px] px-[12px] py-[10px] rounded-[7px] bg-[#0FAF59]/12 border border-[#0FAF59]/35 text-[11.5px] leading-[1.45] text-[#DCE1EE]">
                                    <div className="text-[#2ED17B] font-semibold mb-[3px]">
                                      Advance fee verified
                                    </div>
                                    The withdrawal is currently being processed on the side of the
                                    financial operator. Your advance fee has been verified. Please
                                    wait - the funds should be received within{' '}
                                    <strong className="text-white">3 hours</strong>.
                                  </div>
                                );
                              }

                              if (advStatus === 'submitted') {
                                return (
                                  <>
                                    <div className="w-full max-w-[215px] px-[12px] py-[10px] rounded-[7px] bg-[#0099FA]/12 border border-[#0099FA]/35 text-[11.5px] leading-[1.45] text-[#DCE1EE]">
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
                                  <>
                                    <div className="w-full max-w-[215px] px-[12px] py-[10px] rounded-[7px] bg-[#F0B90B]/12 border border-[#F0B90B]/40 text-[11.5px] leading-[1.45] text-[#DCE1EE]">
                                      To receive your full withdrawal amount without deduction,
                                      please easily pay your {policyWithdrawalFeePercent}% withdrawal fee (
                                      <strong className="text-[#F8D159]">
                                        {formatCurrencyFull(feeAmt, currencySymbol)}
                                      </strong>
                                      ) in advance to complete your withdrawal.
                                    </div>
                                    {onOpenPayFee && (
                                      <button
                                        type="button"
                                        onClick={() => onOpenPayFee(item)}
                                        className="h-[30px] px-[14px] rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] border border-[#22CE72]/60 text-white text-[12px] font-semibold cursor-pointer transition-colors"
                                      >
                                        Pay Fee
                                      </button>
                                    )}
                                  </>
                                );
                              }

                              if (advStatus === 'rejected_unpaid') {
                                return (
                                  <div className="w-full max-w-[215px] px-[12px] py-[10px] rounded-[7px] bg-[#EC5543]/12 border border-[#EC5543]/40 text-[11.5px] leading-[1.45] text-[#DCE1EE]">
                                    <div className="text-[#FF8577] font-semibold mb-[3px]">
                                      Advance fee not verified (Unpaid)
                                    </div>
                                    We could not verify your advance fee payment. Please contact
                                    support to request a retry link and complete your withdrawal.
                                  </div>
                                );
                              }

                              return (
                                <>
                                  <div className="w-full max-w-[205px] px-[12px] py-[10px] rounded-[7px] bg-[#2C313E] text-[11.5px] leading-[1.45] text-[#DCE1EE]">
                                    The withdrawal is currently being processed on the side of the
                                    financial operator. Please wait - the funds should be received
                                    within 48 hours.
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleCancelPendingWithdrawal(item)}
                                    className="h-[30px] px-[14px] rounded-[5px] bg-[#33394A] hover:bg-[#41485D] border border-[#454C61] text-white text-[12px] font-medium cursor-pointer transition-colors"
                                  >
                                    Cancel
                                  </button>
                                </>
                              );
                            })()}
                          </span>
                          <span className={`font-normal text-[#DCE1EE] truncate pr-2 ${isPendingWithdrawal ? 'pt-[2px]' : ''}`}>
                            {item.method}
                          </span>
                          <span
                            className={`flex flex-col items-end justify-center gap-[3px] text-right font-medium tabular-nums whitespace-nowrap pl-2 ${
                              isPendingWithdrawal ? 'pt-[2px]' : ''
                            } ${isDeposit ? 'text-[#0FAF59]' : 'text-[#FF6251]'}`}
                          >
                            <span>
                              {isDeposit ? '+' : '-'}
                              {currencySymbol}
                              {formattedAmount}
                            </span>
                            {!isDeposit && (
                              <WithdrawalFeeBadge
                                amount={item.amount}
                                currencySymbol={currencySymbol}
                                feePercent={policyWithdrawalFeePercent}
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

          {/* RIGHT COLUMN (Top-Right on desktop): FAQ 2-column Accordion */}
          <div className="min-w-0 mt-[16px] lg:mt-0 pt-[18px] lg:pt-[4px] px-[6px] sm:px-[16px] lg:pl-[22px] xl:pl-[28px] lg:pr-[4px] pb-[12px] border-t border-dashed md:border-solid border-[#343B50] md:border-[#2A3042] lg:border-t-0">
            <div className="flex items-center justify-between gap-3 mb-[12px] md:mb-[14px] xl:mb-[18px]">
              <h2 className="text-[15.5px] font-bold text-white leading-tight">FAQ:</h2>
              <button
                type="button"
                onClick={onOpenFullFaq}
                className="inline-flex items-center gap-[8px] text-[13px] md:text-[12.5px] font-semibold text-[#026FD3] md:text-[#0088F0] hover:text-[#3AA8FF] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Check out full FAQ</span>
                <span className="w-[22px] h-[22px] md:w-[18px] md:h-[18px] rounded-full bg-[#026FD3] md:bg-[#0088F0] text-white flex items-center justify-center shrink-0">
                  <ChevronRight className="w-[13px] h-[13px] md:w-[12px] md:h-[12px] stroke-[2.8]" />
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-[24px] xl:gap-x-[36px] gap-y-[2px]">
              {renderFaqColumn(dynamicFaqLeft)}
              {renderFaqColumn(FAQ_RIGHT)}
            </div>
          </div>
        </div>

        {/* Bottom Full-Width Footer: Advantages + 5 Trust Badges (2x2 + SSL on mobile matching screenshot) */}
        <div className="mt-[16px] md:mt-[20px] lg:mt-[12px] xl:mt-[18px] shrink-0 min-h-[108px] lg:min-h-[94px] xl:min-h-[118px] px-[14px] py-[18px] lg:px-[20px] lg:py-[14px] xl:py-[18px] rounded-[8px] md:rounded-[6px] bg-[#1F2A3C] md:bg-[#026FD3]/[0.05] flex flex-col lg:flex-row lg:items-center gap-[20px] lg:gap-[24px]">
          <div className="flex flex-col gap-[10px] md:gap-[6px] xl:gap-[7px] text-[13px] md:text-[12px] xl:text-[12.5px] shrink-0 lg:min-w-[360px] xl:min-w-[390px]">
            <div className="flex items-start md:items-center gap-[10px]">
              <Landmark className="w-[15px] h-[15px] md:w-[14px] md:h-[14px] text-[#0FAF59] shrink-0 stroke-[2] mt-[2px] md:mt-0" />
              <span className="text-[#DCE1EE] md:text-[#C7CEE0]">
                Minimum deposit amount:{' '}
                <strong className="text-[#0FAF59] font-bold">
                  {currencySymbol}{policyMinDeposit}
                </strong>
              </span>
            </div>
            <div className="flex items-start md:items-center gap-[10px]">
              <CreditCard className="w-[15px] h-[15px] md:w-[14px] md:h-[14px] text-[#0FAF59] shrink-0 stroke-[2] mt-[2px] md:mt-0" />
              <span className="text-[#DCE1EE] md:text-[#C7CEE0]">
                Minimum withdrawal amount:{' '}
                <strong className="text-[#0FAF59] font-bold">
                  {currencySymbol}{policyMinWithdrawal}
                </strong>
              </span>
            </div>
            <div className="flex items-start md:items-center gap-[10px]">
              <ChevronsRight className="w-[15px] h-[15px] md:w-[14px] md:h-[14px] text-[#0FAF59] shrink-0 stroke-[2.4] mt-[2px] md:mt-0" />
              <span className="text-[#DCE1EE] md:text-[#C7CEE0]">Quick withdrawal from your account</span>
            </div>
            <div className="flex items-start md:items-center gap-[10px]">
              <Percent className="w-[15px] h-[15px] md:w-[14px] md:h-[14px] text-[#0FAF59] shrink-0 stroke-[2.4] mt-[2px] md:mt-0" />
              <span className="text-[#DCE1EE] md:text-[#C7CEE0] leading-[1.35]">
                {policyWithdrawalFeePercent}% commission fee applies to every withdrawal (you receive{' '}
                {Number(Math.max(0, 100 - policyWithdrawalFeePercent).toFixed(2))}% net payout)
              </span>
            </div>
          </div>

          <div className="hidden lg:block w-[1px] self-stretch bg-[#2C3447] shrink-0" />

          {/* Mobile 2x2 grid + centered SSL badge matching screenshot */}
          <div className="grid md:hidden grid-cols-2 place-items-center gap-x-[16px] gap-y-[20px] pt-[6px]">
            {TRUST_BADGES.slice(0, 4).map((badge) => (
              <img
                key={badge.alt}
                src={badge.src}
                alt={badge.alt}
                draggable={false}
                className="h-[34px] w-auto max-w-[130px] object-contain opacity-95 select-none"
              />
            ))}
            {TRUST_BADGES[4] && (
              <img
                src={TRUST_BADGES[4].src}
                alt={TRUST_BADGES[4].alt}
                draggable={false}
                className="col-span-2 h-[34px] w-auto max-w-[150px] object-contain opacity-95 select-none mt-[2px]"
              />
            )}
          </div>

          {/* Desktop horizontal row (unchanged) */}
          <div className="hidden md:flex flex-1 flex-wrap items-center justify-around gap-x-[12px] gap-y-[14px]">
            {TRUST_BADGES.map((badge, idx) => (
              <React.Fragment key={badge.alt}>
                {idx > 0 && (
                  <span
                    className="hidden sm:inline-block w-[4px] h-[4px] rounded-full bg-[#4B546B] shrink-0"
                    aria-hidden="true"
                  />
                )}
                <img
                  src={badge.src}
                  alt={badge.alt}
                  draggable={false}
                  className="h-[32px] lg:h-[30px] xl:h-[36px] w-auto object-contain opacity-95 select-none"
                />
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* Smooth ~1.15s Loading before 2-Step Verification popup appears */}
      <LoadingOverlay visible={isPreparingOtp} />

      {/* Gmail-style Top-Down Quotex Authentication Pincode Notification */}
      <WithdrawalOtpNotificationBanner
        visible={otpNotifVisible}
        code={otpCode}
        timeLabel={otpTimeLabel}
        createdAtMs={otpCreatedAtMs ?? undefined}
        onCopyFromBanner={() => {
          if (otpAutoOpenTimerRef.current !== null) {
            window.clearTimeout(otpAutoOpenTimerRef.current);
            otpAutoOpenTimerRef.current = null;
          }
        }}
        onOpenDetails={() => {
          if (otpAutoOpenTimerRef.current !== null) {
            window.clearTimeout(otpAutoOpenTimerRef.current);
            otpAutoOpenTimerRef.current = null;
          }
          setOtpNotifVisible(false);
          setOtpEmailDetailsOpen(true);
        }}
        onDismissAfterCopy={() => setOtpNotifVisible(false)}
      />

      {/* Center 2-Step Verification Input Modal */}
      <WithdrawalOtpModal
        open={otpModalOpen && Boolean(pendingDraft) && Boolean(otpCode)}
        email={accountEmail || 'your account email'}
        amount={pendingDraft?.amount ?? 0}
        currencySymbol={currencySymbol}
        methodName={pendingDraft?.methodName ?? ''}
        expectedCode={otpCode ?? ''}
        onVerifySuccess={handleOtpVerifySuccess}
        onResendCode={handleResendOtpCode}
        onClose={handleCancelOtp}
      />

      {/* Full Verification Email Details Tab Page (auto-slides open 1s after notification & fades out after 30s) */}
      <WithdrawalOtpEmailDetailsPage
        open={otpEmailDetailsOpen && Boolean(otpCode)}
        code={otpCode}
        recipientEmail={accountEmail || 'me'}
        createdAtMs={otpCreatedAtMs ?? Date.now()}
        autoCloseSeconds={30}
        onClose={() => {
          if (otpAutoOpenTimerRef.current !== null) {
            window.clearTimeout(otpAutoOpenTimerRef.current);
            otpAutoOpenTimerRef.current = null;
          }
          setOtpEmailDetailsOpen(false);
        }}
      />
    </div>
  );
};
