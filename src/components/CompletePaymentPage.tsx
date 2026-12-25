import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Headphones,
  HelpCircle,
  Info,
  Loader2,
  Moon,
  Paperclip,
  RefreshCw,
  Search,
  ScanLine,
  Sun,
  Wifi,
  X,
} from 'lucide-react';
import { DepositPaymentMethod } from '../data/depositMethods';
import { CurrencyCode } from '../types/trading';
import { matchActiveCryptoWallet } from '../utils/paymentAvailability';
import {
  auth,
  CloudPaymentPolicy,
  CryptoWalletRecord,
  DEFAULT_BINANCE_QR_RULES,
  DEFAULT_CRYPTO_WALLETS,
  DEFAULT_PAYMENT_POLICY,
  getCurrentFirebaseIdToken,
  subscribeAuthUser,
  subscribeCryptoWallets,
  subscribeMySupportChat,
  subscribePaymentPolicy,
} from '../firebase';
import { EpaySupportChatModal } from './EpaySupportChatModal';

interface CompletePaymentPageProps {
  method: DepositPaymentMethod;
  amount: number;
  totalReceive: number;
  bonusAmount: number;
  promoCode?: string;
  accountCurrency: CurrencyCode;
  orderId: string;
  createdAtMs?: number;
  excludeTxIds?: string[];
  userMeta?: {
    accountUid?: string;
    userEmail?: string;
    firstName?: string;
    lastName?: string;
  };
  onConfirmDeposit?: (matchedTxId?: string) => void;
  onBack: () => void;
  onCloseAll: () => void;
}

interface BinancePublicConfig {
  loaded: boolean;
  configured: boolean;
  payId: string;
  qrUrl: string;
  pollIntervalMs: number;
}

const EXPIRY_SECONDS = 3 * 60 * 60 - 1; // 02:59:59

const BinanceDiamondSvg: React.FC<{ className?: string; fill?: string }> = ({
  className = 'w-5 h-5',
  fill = 'currentColor',
}) => (
  <svg viewBox="0 0 24 24" className={className} fill={fill} aria-hidden="true">
    <path d="M12 2.25 6.45 7.8l2.06 2.06L12 6.37l3.49 3.49 2.06-2.06L12 2.25zm-7.69 7.69L2.25 12l2.06 2.06L6.37 12l-2.06-2.06zm15.38 0L17.63 12l2.06 2.06L21.75 12l-2.06-2.06zM12 9.94 9.94 12 12 14.06 14.06 12 12 9.94zm3.49 4.2L12 17.63l-3.49-3.49-2.06 2.06L12 21.75l5.55-5.55-2.06-2.06z" />
  </svg>
);

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

function formatCleanAmount(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const UTC_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatUtcDate(ms: number): string {
  const d = new Date(ms);
  const mon = UTC_MONTHS[d.getUTCMonth()] ?? 'Jan';
  const day = d.getUTCDate();
  const year = d.getUTCFullYear();
  const hrs = d.getUTCHours();
  const mins = String(d.getUTCMinutes()).padStart(2, '0');
  return `${mon} ${day}, ${year} ${hrs}:${mins} UTC`;
}

export const CompletePaymentPage: React.FC<CompletePaymentPageProps> = ({
  method,
  amount,
  totalReceive,
  bonusAmount,
  promoCode,
  accountCurrency,
  orderId,
  createdAtMs,
  excludeTxIds = [],
  userMeta,
  onConfirmDeposit,
  onBack,
  onCloseAll,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(EXPIRY_SECONDS);
  const [isLightTheme, setIsLightTheme] = useState(false);
  const [showHowToPay, setShowHowToPay] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showBrowserModal, setShowBrowserModal] = useState(false);
  const [showSupportChat, setShowSupportChat] = useState(false);
  const [supportUnreadCount, setSupportUnreadCount] = useState(0);
  const [currentAuthUid, setCurrentAuthUid] = useState<string>(auth.currentUser?.uid || '');
  const [currentAuthVerified, setCurrentAuthVerified] = useState<boolean>(
    Boolean(auth.currentUser?.emailVerified)
  );
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [confirmedAtMs, setConfirmedAtMs] = useState<number>(Date.now());
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [matchedTxId, setMatchedTxId] = useState<string | null>(null);
  const [verifyState, setVerifyState] = useState<
    'idle' | 'checking' | 'pending' | 'unconfigured' | 'error'
  >('idle');
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [binanceCfg, setBinanceCfg] = useState<BinancePublicConfig>({
    loaded: false,
    configured: false,
    payId: '',
    qrUrl: '',
    pollIntervalMs: 6000,
  });
  const [paymentPolicy, setPaymentPolicy] = useState<CloudPaymentPolicy>(DEFAULT_PAYMENT_POLICY);
  const [cryptoWallets, setCryptoWallets] = useState<CryptoWalletRecord[]>(DEFAULT_CRYPTO_WALLETS);
  const [selectedCryptoAsset, setSelectedCryptoAsset] = useState<string>('USDT');
  const [selectedCryptoWalletId, setSelectedCryptoWalletId] = useState<string>('');
  const [assetMenuOpen, setAssetMenuOpen] = useState(false);
  const [networkMenuOpen, setNetworkMenuOpen] = useState(false);
  const [binanceMode, setBinanceMode] = useState<'pay' | 'onchain'>('pay');
  const policyExpiryAppliedRef = useRef(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<
    'order' | 'amount' | 'payId' | 'tx' | 'summary' | 'cryptoAddr' | null
  >(null);

  const helpWrapRef = useRef<HTMLDivElement>(null);
  const confirmedRef = useRef(false);
  const checkingRef = useRef(false);
  const orderCreatedAtRef = useRef<number>(createdAtMs ?? Date.now());
  const excludeTxIdsRef = useRef<string[]>(excludeTxIds);
  excludeTxIdsRef.current = excludeTxIds;

  const isBinancePay = method.name.toLowerCase().includes('binance');
  const isEpaySupportMethod = useMemo(() => {
    const key = `${method.id} ${method.name}`.toLowerCase();
    return key.includes('bkash') || key.includes('nagad');
  }, [method.id, method.name]);
  const activeCryptoWallets = useMemo(
    () => cryptoWallets.filter((w) => w.enabled),
    [cryptoWallets]
  );
  const cryptoAssetList = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const w of activeCryptoWallets) {
      if (!seen.has(w.asset)) {
        seen.add(w.asset);
        out.push(w.asset);
      }
    }
    return out;
  }, [activeCryptoWallets]);
  const directMatchedWallet = useMemo(
    () => matchActiveCryptoWallet(method, activeCryptoWallets),
    [activeCryptoWallets, method]
  );
  const isUnconfiguredMethod =
    !isBinancePay && !isEpaySupportMethod && !directMatchedWallet;
  const isCryptoOnchainView =
    !isEpaySupportMethod &&
    !isUnconfiguredMethod &&
    activeCryptoWallets.length > 0 &&
    ((isBinancePay && binanceMode === 'onchain') || Boolean(directMatchedWallet));
  const networksForSelectedAsset = useMemo(
    () => activeCryptoWallets.filter((w) => w.asset === selectedCryptoAsset),
    [activeCryptoWallets, selectedCryptoAsset]
  );
  const selectedCryptoWallet = useMemo(() => {
    if (selectedCryptoWalletId) {
      const exact = activeCryptoWallets.find((w) => w.walletId === selectedCryptoWalletId);
      if (exact) return exact;
    }
    if (directMatchedWallet) return directMatchedWallet;
    return networksForSelectedAsset[0] || activeCryptoWallets[0] || null;
  }, [activeCryptoWallets, directMatchedWallet, networksForSelectedAsset, selectedCryptoWalletId]);
  const displayUnit = useMemo(() => {
    if (isBinancePay || method.category === 'crypto' || accountCurrency === 'USD') {
      return 'USDT';
    }
    return accountCurrency;
  }, [isBinancePay, method.category, accountCurrency]);

  const formattedAmount = useMemo(
    () => `${formatCleanAmount(amount)} ${displayUnit}`,
    [amount, displayUnit]
  );
  const formattedBonus = useMemo(
    () => `${formatCleanAmount(bonusAmount)} ${displayUnit}`,
    [bonusAmount, displayUnit]
  );
  const formattedTotalReceive = useMemo(
    () => `${formatCleanAmount(totalReceive)} ${displayUnit}`,
    [totalReceive, displayUnit]
  );

  // Track auth state and unread replies from Support Team on bKash/Nagad page
  useEffect(() => {
    if (!isEpaySupportMethod) return;
    const unsub = subscribeAuthUser((u) => {
      setCurrentAuthUid(u?.uid || '');
      setCurrentAuthVerified(Boolean(u?.emailVerified));
    });
    return () => unsub();
  }, [isEpaySupportMethod]);

  useEffect(() => {
    if (!isEpaySupportMethod || !currentAuthVerified || !currentAuthUid) {
      setSupportUnreadCount(0);
      return;
    }
    const unsub = subscribeMySupportChat(
      currentAuthUid,
      (chat) => {
        setSupportUnreadCount(chat?.unreadByUser || 0);
      },
      () => {}
    );
    return () => unsub();
  }, [isEpaySupportMethod, currentAuthVerified, currentAuthUid]);

  // Fetch non-secret Binance public display config (Pay ID, QR image URL, configured flag)
  useEffect(() => {
    if (isEpaySupportMethod) return;
    let active = true;
    fetch('/api/binance/config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setBinanceCfg({
          loaded: true,
          configured: Boolean(data.configured),
          payId: typeof data.payId === 'string' ? data.payId : '',
          qrUrl: typeof data.qrUrl === 'string' ? data.qrUrl : '',
          pollIntervalMs:
            typeof data.pollIntervalMs === 'number' && data.pollIntervalMs >= 4000
              ? data.pollIntervalMs
              : 6000,
        });
        if (!data.configured) {
          setVerifyState('unconfigured');
        }
      })
      .catch(() => {
        if (active) {
          setBinanceCfg((prev) => ({ ...prev, loaded: true, configured: false }));
          setVerifyState('unconfigured');
        }
      });
    return () => {
      active = false;
    };
  }, [isEpaySupportMethod]);

  // Subscribe to live global Payment Policy (Pay ID, 10+ amount-specific QR rules, polling, expiry, notice)
  useEffect(() => {
    const unsub = subscribePaymentPolicy(
      (nextPolicy) => {
        setPaymentPolicy(nextPolicy);
        if (!policyExpiryAppliedRef.current && nextPolicy.updatedAtMs > 0) {
          policyExpiryAppliedRef.current = true;
          const elapsedSec = Math.max(
            0,
            Math.floor((Date.now() - orderCreatedAtRef.current) / 1000)
          );
          const totalSec = Math.max(15, nextPolicy.orderExpiryMinutes) * 60;
          setSecondsLeft(Math.max(0, totalSec - elapsedSec));
        }
      },
      () => {
        // Fallback smoothly to server defaults
      }
    );
    return () => unsub();
  }, []);

  // Subscribe to live Crypto Payment System wallet addresses & QR images
  useEffect(() => {
    const unsub = subscribeCryptoWallets(
      (list) => {
        setCryptoWallets(list);
      },
      () => {
        // Fallback to built-in 4 defaults smoothly
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (directMatchedWallet) {
      setSelectedCryptoAsset(directMatchedWallet.asset);
      setSelectedCryptoWalletId(directMatchedWallet.walletId);
      return;
    }
    if (activeCryptoWallets.length === 0) return;
    if (!selectedCryptoWalletId || !activeCryptoWallets.some((w) => w.walletId === selectedCryptoWalletId)) {
      setSelectedCryptoAsset(activeCryptoWallets[0].asset);
      setSelectedCryptoWalletId(activeCryptoWallets[0].walletId);
    }
  }, [activeCryptoWallets, directMatchedWallet, selectedCryptoWalletId]);

  const effectivePayId = useMemo(
    () => (paymentPolicy.binancePayId || binanceCfg.payId || '').trim(),
    [paymentPolicy.binancePayId, binanceCfg.payId]
  );

  const effectiveQrUrl = useMemo(() => {
    const cloudMatch = paymentPolicy.qrRules.find((r) => Math.abs(r.amount - amount) < 0.005);
    if (cloudMatch) {
      if (cloudMatch.enabled && cloudMatch.qrUrl) return cloudMatch.qrUrl;
    } else {
      const builtinMatch = DEFAULT_BINANCE_QR_RULES.find(
        (r) => r.enabled && Math.abs(r.amount - amount) < 0.005 && r.qrUrl
      );
      if (builtinMatch) return builtinMatch.qrUrl;
    }
    if (paymentPolicy.binanceDefaultQrUrl) return paymentPolicy.binanceDefaultQrUrl;
    return binanceCfg.qrUrl || '';
  }, [paymentPolicy.qrRules, paymentPolicy.binanceDefaultQrUrl, binanceCfg.qrUrl, amount]);

  const effectivePollIntervalMs = useMemo(
    () =>
      Math.max(4000, (paymentPolicy.pollIntervalSec || 6) * 1000) ||
      binanceCfg.pollIntervalMs ||
      6000,
    [paymentPolicy.pollIntervalSec, binanceCfg.pollIntervalMs]
  );

  const runVerifyCheck = React.useCallback(async (isManual = false) => {
    if (confirmedRef.current || checkingRef.current || !isBinancePay) return;
    if (!binanceCfg.configured && !isManual) return;

    checkingRef.current = true;
    if (isManual) setVerifyState('checking');

    try {
      const idToken = await getCurrentFirebaseIdToken();
      if (!idToken) {
        setVerifyState('error');
        setVerifyMessage('Please sign in with Google to enable automatic payment verification.');
        return;
      }

      const res = await fetch('/api/binance/verify-deposit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          orderId,
          expectedAmount: amount,
          createdAtMs: orderCreatedAtRef.current,
          currency: displayUnit,
          excludeTxIds: excludeTxIdsRef.current,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        status?: string;
        configured?: boolean;
        matched?: boolean;
        txId?: string;
        message?: string;
      };

      if (data.status === 'unconfigured' || data.configured === false) {
        setBinanceCfg((prev) => ({ ...prev, loaded: true, configured: false }));
        setVerifyState('unconfigured');
        setVerifyMessage(null);
        return;
      }

      if (data.status === 'paid' && data.matched && typeof data.txId === 'string') {
        if (!confirmedRef.current) {
          confirmedRef.current = true;
          const paidAt = Number((data as { transactionTime?: number }).transactionTime) || Date.now();
          setMatchedTxId(data.txId);
          setConfirmedAtMs(paidAt);
          setShowBrowserModal(false);
          setShowHowToPay(false);
          setPaymentConfirmed(true);
          setVerifyState('idle');
          setVerifyMessage(null);
          onConfirmDeposit?.(data.txId);
        }
        return;
      }

      if (res.ok) {
        setVerifyState('pending');
        setVerifyMessage(null);
      } else {
        setVerifyState('error');
        setVerifyMessage(data.message || 'Verification check failed. Retrying...');
      }
    } catch {
      if (isManual) {
        setVerifyState('error');
        setVerifyMessage('Could not reach verification server.');
      }
    } finally {
      checkingRef.current = false;
    }
  }, [amount, binanceCfg.configured, displayUnit, isBinancePay, onConfirmDeposit, orderId]);

  const isExpired = secondsLeft <= 0;
  const isPolicyBlocked =
    paymentPolicy.maintenanceMode ||
    !paymentPolicy.depositsEnabled ||
    (isBinancePay && !paymentPolicy.binancePayEnabled) ||
    amount < paymentPolicy.minDepositAmount ||
    amount > paymentPolicy.maxDepositAmount;

  // Automatic background polling when server Binance API keys are configured and auto-verify is enabled in Payment Policy
  useEffect(() => {
    if (
      !isBinancePay ||
      !binanceCfg.configured ||
      !paymentPolicy.autoVerifyEnabled ||
      isPolicyBlocked ||
      paymentConfirmed ||
      isExpired
    ) {
      return;
    }
    setVerifyState('pending');
    const initial = window.setTimeout(() => {
      void runVerifyCheck(false);
    }, 2500);
    const interval = window.setInterval(() => {
      void runVerifyCheck(false);
    }, effectivePollIntervalMs);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [
    binanceCfg.configured,
    effectivePollIntervalMs,
    isBinancePay,
    isExpired,
    isPolicyBlocked,
    paymentConfirmed,
    paymentPolicy.autoVerifyEnabled,
    runVerifyCheck,
  ]);

  // Live 3-hour payment countdown
  useEffect(() => {
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Generate crisp QR code only for configured Binance Pay orders (no fake QR for unavailable methods)
  useEffect(() => {
    if (isEpaySupportMethod || isUnconfiguredMethod || !isBinancePay) {
      setQrDataUrl(null);
      return;
    }
    let active = true;
    const payload = `https://app.binance.com/en/pay?merchant=Quotex&orderId=${orderId}&amount=${formatCleanAmount(amount)}&currency=${displayUnit}`;

    QRCode.toDataURL(payload, {
      errorCorrectionLevel: 'H',
      margin: 1,
      width: 360,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [amount, displayUnit, isBinancePay, isEpaySupportMethod, isUnconfiguredMethod, orderId]);

  // Escape key handling
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSupportChat) return; // Handled by support modal itself
        e.stopPropagation();
        if (showPrivacyModal) {
          setShowPrivacyModal(false);
        } else if (showBrowserModal) {
          setShowBrowserModal(false);
        } else if (showHowToPay) {
          setShowHowToPay(false);
        } else if (paymentConfirmed) {
          onCloseAll();
        } else {
          onBack();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onBack, onCloseAll, paymentConfirmed, showBrowserModal, showHowToPay, showPrivacyModal, showSupportChat]);

  // Close "How to pay" popover when clicking outside
  useEffect(() => {
    if (!showHowToPay) return;
    const onClickOutside = (e: MouseEvent) => {
      if (helpWrapRef.current && !helpWrapRef.current.contains(e.target as Node)) {
        setShowHowToPay(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [showHowToPay]);

  const copyText = (
    text: string,
    field: 'order' | 'amount' | 'payId' | 'tx' | 'summary' | 'cryptoAddr'
  ) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedField(field);
    window.setTimeout(() => {
      setCopiedField((prev) => (prev === field ? null : prev));
    }, 1800);
  };

  // Explicit surface palettes so the top-right Sun/Moon button toggles cleanly
  const palette = isLightTheme
    ? {
        pageBg: '#F3F6FA',
        cardBg: '#FFFFFF',
        cardBorder: '#E1E7F0',
        titleText: '#0F172A',
        bodyText: '#334155',
        mutedText: '#64748B',
        controlBg: '#E2E8F0',
        controlHover: '#CBD5E1',
        controlText: '#1E293B',
        popoverBg: '#FFFFFF',
        popoverBorder: '#D8E0EB',
      }
    : {
        pageBg: '#0E1624',
        cardBg: '#1D2635',
        cardBorder: '#283344',
        titleText: '#FFFFFF',
        bodyText: '#FFFFFF',
        mutedText: '#94A3B8',
        controlBg: '#374151',
        controlHover: '#434F61',
        controlText: '#D5DCE6',
        popoverBg: '#2C3545',
        popoverBorder: '#3C4759',
      };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="fixed inset-0 z-[70] flex flex-col overflow-y-auto overflow-x-hidden font-['Roboto',Arial,Helvetica,sans-serif] select-none transition-colors duration-200"
      style={{ backgroundColor: palette.pageBg }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Top Bar */}
      <header className="w-full h-[64px] px-4 sm:px-6 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={paymentConfirmed ? onCloseAll : onBack}
          title={paymentConfirmed ? 'Back to Trading' : 'Back to Deposit'}
          className="text-[19px] font-bold tracking-[-0.02em] leading-none cursor-pointer transition-opacity hover:opacity-80"
          style={{ color: palette.titleText }}
        >
          Quotex
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Language EN"
            className="w-[38px] h-[36px] rounded-[6px] text-[12px] font-bold tracking-[0.02em] flex items-center justify-center cursor-default transition-colors"
            style={{
              backgroundColor: palette.controlBg,
              color: palette.controlText,
            }}
          >
            EN
          </button>

          <button
            type="button"
            aria-label={isLightTheme ? 'Switch to dark mode' : 'Switch to light mode'}
            onClick={() => setIsLightTheme((v) => !v)}
            className="w-[38px] h-[36px] rounded-[6px] flex items-center justify-center cursor-pointer transition-opacity hover:opacity-90 active:scale-95"
            style={{
              backgroundColor: palette.controlBg,
              color: palette.controlText,
            }}
          >
            {isLightTheme ? (
              <Moon className="w-[17px] h-[17px] stroke-[2]" />
            ) : (
              <Sun className="w-[18px] h-[18px] stroke-[2]" />
            )}
          </button>
        </div>
      </header>

      {/* EXACT PAYMENT CONFIRMED PAGE (Matches Mobile & Desktop Screenshots) */}
      {paymentConfirmed ? (
        <main className="w-full max-w-[446px] mx-auto px-4 pt-4 pb-10 sm:my-auto sm:py-6 flex flex-col gap-[13px]">
          {/* Card 1: Green Checkmark + Payment Confirmed */}
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="rounded-[10px] px-6 py-[24px] flex flex-col items-center text-center shadow-[0_6px_22px_rgba(0,0,0,0.16)]"
            style={{
              backgroundColor: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
            }}
          >
            <CheckCircle2 className="w-[30px] h-[30px] text-[#18B85B] stroke-[1.9]" />
            <h1
              className="mt-2.5 text-[20px] sm:text-[21px] font-bold tracking-[-0.015em] leading-[1.2]"
              style={{ color: palette.titleText }}
            >
              Payment Confirmed
            </h1>
          </motion.section>

          {/* Card 2: Payment details + Copy + Show more */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut', delay: 0.04 }}
            className="rounded-[10px] px-5 py-5 shadow-[0_6px_22px_rgba(0,0,0,0.16)]"
            style={{
              backgroundColor: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
            }}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2
                className="text-[15.5px] font-bold leading-none"
                style={{ color: palette.titleText }}
              >
                Payment details
              </h2>
              <button
                type="button"
                onClick={() => {
                  const summary = [
                    `Total amount: ${formattedAmount}`,
                    `Merchant: Quotex`,
                    `Network: ${method.name}`,
                    `Order ID: ${orderId}`,
                    `Date: ${formatUtcDate(confirmedAtMs)}`,
                    ...(bonusAmount > 0
                      ? [
                          `Promo bonus${promoCode ? ` (${promoCode})` : ''}: +${formattedBonus}`,
                          `Total credited: ${formattedTotalReceive}`,
                        ]
                      : []),
                    ...(matchedTxId ? [`Transaction ID: ${matchedTxId}`] : []),
                  ].join('\n');
                  copyText(summary, 'summary');
                }}
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold cursor-pointer transition-opacity hover:opacity-80"
                style={{ color: copiedField === 'summary' ? '#18B85B' : '#3B82F6' }}
              >
                <span>{copiedField === 'summary' ? 'Copied' : 'Copy'}</span>
                {copiedField === 'summary' ? (
                  <Check className="w-[14px] h-[14px]" />
                ) : (
                  <Copy className="w-[14px] h-[14px]" />
                )}
              </button>
            </div>

            <div className="flex flex-col gap-2.5 text-[13.5px]">
              <div className="flex items-center justify-between gap-3">
                <span style={{ color: palette.mutedText }}>Total amount</span>
                <span
                  className="font-semibold tabular-nums"
                  style={{ color: palette.bodyText }}
                >
                  {formattedAmount}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span style={{ color: palette.mutedText }}>Merchant</span>
                <span className="font-semibold" style={{ color: palette.bodyText }}>
                  Quotex
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span style={{ color: palette.mutedText }}>Network</span>
                <span className="font-semibold" style={{ color: palette.bodyText }}>
                  {method.name}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span style={{ color: palette.mutedText }}>Order ID</span>
                <span
                  className="font-semibold tabular-nums"
                  style={{ color: palette.bodyText }}
                >
                  {orderId}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span style={{ color: palette.mutedText }}>Date</span>
                <span
                  className="font-semibold tabular-nums"
                  style={{ color: palette.bodyText }}
                >
                  {formatUtcDate(confirmedAtMs)}
                </span>
              </div>

              <AnimatePresence initial={false}>
                {showMoreDetails && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden"
                  >
                    <div
                      className="pt-2.5 mt-0.5 flex flex-col gap-2.5"
                      style={{ borderTop: `1px dashed ${palette.cardBorder}` }}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span style={{ color: palette.mutedText }}>Status</span>
                        <span className="font-semibold text-[#18B85B]">Confirmed</span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span style={{ color: palette.mutedText }}>Description</span>
                        <span
                          className="font-semibold tabular-nums text-right"
                          style={{ color: palette.bodyText }}
                        >
                          Quotex Deposit ID: {orderId}
                        </span>
                      </div>

                      {bonusAmount > 0 && (
                        <>
                          <div className="flex items-center justify-between gap-3">
                            <span style={{ color: palette.mutedText }}>
                              Promo bonus{promoCode ? ` (${promoCode})` : ''}
                            </span>
                            <span className="font-semibold tabular-nums text-[#18B85B]">
                              +{formattedBonus}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <span style={{ color: palette.mutedText }}>Total credited</span>
                            <span
                              className="font-bold tabular-nums"
                              style={{ color: palette.bodyText }}
                            >
                              {formattedTotalReceive}
                            </span>
                          </div>
                        </>
                      )}

                      {matchedTxId && (
                        <div className="flex items-center justify-between gap-3">
                          <span style={{ color: palette.mutedText }}>Transaction ID</span>
                          <button
                            type="button"
                            onClick={() => copyText(matchedTxId, 'tx')}
                            className="font-semibold tabular-nums inline-flex items-center gap-1.5 cursor-pointer hover:opacity-80 truncate max-w-[220px]"
                            style={{ color: palette.bodyText }}
                          >
                            <span className="truncate">{matchedTxId}</span>
                            {copiedField === 'tx' ? (
                              <Check className="w-3.5 h-3.5 text-[#18B85B] shrink-0" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 opacity-60 shrink-0" />
                            )}
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={onCloseAll}
                        className="mt-2 w-full h-[38px] rounded-[8px] text-[13px] font-semibold cursor-pointer transition-opacity hover:opacity-90"
                        style={{
                          backgroundColor: isLightTheme ? '#E2E8F0' : '#283344',
                          color: palette.titleText,
                        }}
                      >
                        Back to trading
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => setShowMoreDetails((v) => !v)}
              className="mt-4 inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#3B82F6] hover:text-[#60A5FA] cursor-pointer transition-colors"
            >
              <span>{showMoreDetails ? 'Show less' : 'Show more'}</span>
              {showMoreDetails ? (
                <ChevronUp className="w-[15px] h-[15px] stroke-[2.2]" />
              ) : (
                <ChevronDown className="w-[15px] h-[15px] stroke-[2.2]" />
              )}
            </button>
          </motion.section>
        </main>
      ) : isEpaySupportMethod || isUnconfiguredMethod ? (
      <>
      {/* Unconfigured or E-Pay support-only method: Temporarily Unavailable (no fake QR or number) */}
      <main className="w-full max-w-[446px] mx-auto px-4 my-auto py-4 sm:py-6 flex flex-col gap-[13px]">
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="rounded-[12px] px-6 py-7 flex flex-col items-center text-center shadow-[0_6px_22px_rgba(0,0,0,0.16)]"
          style={{
            backgroundColor: palette.cardBg,
            border: `1px solid ${palette.cardBorder}`,
          }}
        >
          <div className="relative mb-4">
            <div className="w-[68px] h-[68px] rounded-[14px] bg-white p-2 flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
              <img
                src={method.icon}
                alt={method.name}
                draggable={false}
                className="w-full h-full object-contain"
              />
            </div>
            <div
              className="w-[26px] h-[26px] rounded-full bg-[#F59E0B] flex items-center justify-center absolute -bottom-1.5 -right-1.5 shadow-md"
              style={{ border: `2px solid ${palette.cardBg}` }}
            >
              <AlertTriangle className="w-[13px] h-[13px] text-[#141720] stroke-[2.5]" />
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-[0.04em] bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/35 mb-3">
            Temporarily Unavailable
          </span>

          <h1
            className="text-[20px] sm:text-[21px] font-bold tracking-[-0.015em] leading-[1.25]"
            style={{ color: palette.titleText }}
          >
            {method.name} is temporarily unavailable
          </h1>

          <p
            className="mt-2.5 text-[13px] leading-[1.58] max-w-[350px]"
            style={{ color: palette.mutedText }}
          >
            {isUnconfiguredMethod
              ? `${method.name} is not currently configured for deposits. Please go back and select Binance Pay, USDT (BEP-20 / TRC-20 / ERC-20), Bitcoin (BTC), bKash, or Nagad — or contact live support for help.`
              : `Automated ${method.name} payment is currently unavailable. Please contact our live support team — we will guide you step by step so you can complete your deposit easily.`}
          </p>

          <button
            type="button"
            onClick={() => setShowSupportChat(true)}
            className="mt-6 w-full h-[48px] rounded-full bg-[#0088FF] hover:bg-[#1996FF] active:scale-[0.99] text-white font-bold text-[14.5px] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_10px_28px_rgba(0,136,255,0.28)] relative"
          >
            <Headphones className="w-[18px] h-[18px]" />
            <span>Contact Support</span>
            {supportUnreadCount > 0 && (
              <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-[#F5A623] text-[#111520] text-[11px] font-extrabold flex items-center justify-center tabular-nums">
                {supportUnreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onBack}
            className="mt-2.5 w-full h-[40px] rounded-full font-semibold text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: isLightTheme ? '#E2E8F0' : '#263042',
              color: palette.bodyText,
            }}
          >
            <ArrowLeft className="w-[14px] h-[14px]" />
            <span>Choose another payment method</span>
          </button>
        </motion.section>

        {/* Order Details Summary Card (No QR / No Number shown) */}
        <section
          className="rounded-[10px] px-5 py-4 flex flex-col gap-2.5 text-[14px] shadow-[0_6px_22px_rgba(0,0,0,0.16)]"
          style={{
            backgroundColor: palette.cardBg,
            border: `1px solid ${palette.cardBorder}`,
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <span style={{ color: palette.mutedText }}>Payment method</span>
            <span className="font-semibold" style={{ color: palette.bodyText }}>
              {method.name}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span style={{ color: palette.mutedText }}>Deposit amount</span>
            <span className="font-semibold tabular-nums" style={{ color: palette.bodyText }}>
              {formattedAmount}
            </span>
          </div>

          {bonusAmount > 0 && (
            <>
              <div className="flex items-center justify-between gap-3">
                <span style={{ color: palette.mutedText }}>
                  Promo bonus{promoCode ? ` (${promoCode})` : ''}
                </span>
                <span className="font-semibold tabular-nums text-[#26D07C]">
                  +{formattedBonus}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span style={{ color: palette.mutedText }}>You will receive</span>
                <span className="font-bold tabular-nums" style={{ color: palette.bodyText }}>
                  {formattedTotalReceive}
                </span>
              </div>
            </>
          )}

          <div className="flex items-center justify-between gap-3">
            <span style={{ color: palette.mutedText }}>Order ID</span>
            <button
              type="button"
              onClick={() => copyText(orderId, 'order')}
              title="Copy Order ID"
              className="font-semibold tabular-nums cursor-pointer inline-flex items-center gap-1.5 hover:opacity-80 transition-opacity"
              style={{ color: palette.bodyText }}
            >
              <span>{orderId}</span>
              {copiedField === 'order' ? (
                <Check className="w-3.5 h-3.5 text-[#10B981]" />
              ) : (
                <Copy className="w-3.5 h-3.5 opacity-60" />
              )}
            </button>
          </div>
        </section>
      </main>

      <footer className="w-full py-5 text-center shrink-0">
        <button
          type="button"
          onClick={() => setShowPrivacyModal(true)}
          className="text-[13px] underline underline-offset-4 cursor-pointer transition-opacity hover:opacity-100 opacity-85"
          style={{ color: palette.mutedText }}
        >
          Privacy Policy
        </button>
      </footer>
      </>
      ) : (
      <>
      {/* Main Centered Checkout Column */}
      <main className="w-full max-w-[446px] mx-auto px-4 my-auto py-3 sm:py-5 flex flex-col gap-[13px]">
        {/* Card 1: Complete payment + Countdown */}
        <section
          className="rounded-[10px] px-6 py-[22px] text-center shadow-[0_6px_22px_rgba(0,0,0,0.16)]"
          style={{
            backgroundColor: palette.cardBg,
            border: `1px solid ${palette.cardBorder}`,
          }}
        >
          <h1
            className="text-[22px] sm:text-[23px] font-bold tracking-[-0.015em] leading-[1.2]"
            style={{ color: palette.titleText }}
          >
            Complete payment
          </h1>
          <p className="mt-1.5 text-[13px] font-normal" style={{ color: palette.mutedText }}>
            Payment expires in{' '}
            <span
              className="font-bold tabular-nums"
              style={{ color: secondsLeft === 0 ? '#EF4444' : palette.titleText }}
            >
              {formatCountdown(secondsLeft)}
            </span>
          </p>
        </section>

        {(paymentPolicy.maintenanceMode || paymentPolicy.paymentNotice) && (
          <section
            className="rounded-[10px] px-4 py-3 text-[12.5px] font-semibold leading-relaxed"
            style={{
              backgroundColor: paymentPolicy.maintenanceMode
                ? isLightTheme
                  ? '#FEF2F2'
                  : '#2E1E24'
                : isLightTheme
                ? '#FFFBEB'
                : '#2E261E',
              border: `1px solid ${paymentPolicy.maintenanceMode ? '#7F1D1D' : '#785620'}`,
              color: paymentPolicy.maintenanceMode
                ? isLightTheme
                  ? '#991B1B'
                  : '#FCA5A5'
                : isLightTheme
                ? '#92400E'
                : '#FDE68A',
            }}
          >
            {paymentPolicy.maintenanceMode && (
              <div className="font-extrabold mb-0.5">Payment Maintenance Notice</div>
            )}
            <div>
              {paymentPolicy.paymentNotice ||
                'Payments are temporarily under maintenance. Please wait before completing your transfer.'}
            </div>
          </section>
        )}

        {/* Binance Pay Mode Switcher: Pay ID vs On-Chain Crypto Deposit QR & Addresses */}
        {isBinancePay && activeCryptoWallets.length > 0 && (
          <div
            className="rounded-[10px] p-1 grid grid-cols-2 gap-1 shadow-[0_4px_14px_rgba(0,0,0,0.14)]"
            style={{
              backgroundColor: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setBinanceMode('pay');
                setAssetMenuOpen(false);
                setNetworkMenuOpen(false);
              }}
              className={`h-[36px] rounded-[7px] text-[12.5px] font-bold transition-all cursor-pointer ${
                binanceMode === 'pay'
                  ? 'bg-[#F0B90B] text-[#0B0E11] shadow-sm'
                  : isLightTheme
                  ? 'text-[#475569] hover:bg-[#E2E8F0]'
                  : 'text-[#94A3B8] hover:text-white hover:bg-[#283344]'
              }`}
            >
              Binance Pay ID
            </button>
            <button
              type="button"
              onClick={() => {
                setBinanceMode('onchain');
                setShowHowToPay(false);
              }}
              className={`h-[36px] rounded-[7px] text-[12.5px] font-bold transition-all cursor-pointer ${
                binanceMode === 'onchain'
                  ? 'bg-[#F0B90B] text-[#0B0E11] shadow-sm'
                  : isLightTheme
                  ? 'text-[#475569] hover:bg-[#E2E8F0]'
                  : 'text-[#94A3B8] hover:text-white hover:bg-[#283344]'
              }`}
            >
              Crypto Address ({activeCryptoWallets.length})
            </button>
          </div>
        )}

        {/* Card 2A: Live Crypto On-Chain Deposit Address & QR (matching Binance screenshots) */}
        {isCryptoOnchainView && selectedCryptoWallet ? (
          <section
            className="rounded-[10px] px-5 py-5 flex flex-col gap-4 relative z-20 shadow-[0_6px_22px_rgba(0,0,0,0.16)]"
            style={{
              backgroundColor: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
            }}
          >
            {/* Step 1: Select Asset */}
            <div className="relative">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-[18px] h-[18px] rotate-45 rounded-[3px] bg-[#E2E8F0] text-[#0F172A] flex items-center justify-center text-[10px] font-black shrink-0">
                  <Check className="w-3 h-3 -rotate-45 stroke-[3]" />
                </span>
                <span className="text-[14px] font-bold" style={{ color: palette.titleText }}>
                  Select Asset
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAssetMenuOpen((v) => !v);
                  setNetworkMenuOpen(false);
                }}
                className="w-full h-[46px] px-3.5 rounded-[8px] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                style={{
                  backgroundColor: isLightTheme ? '#F8FAFC' : '#141B26',
                  border: `1px solid ${assetMenuOpen ? '#F0B90B' : palette.cardBorder}`,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-[24px] h-[24px] rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
                      selectedCryptoWallet.asset === 'BTC'
                        ? 'bg-[#F7931A] text-white'
                        : 'bg-[#26A17B] text-white'
                    }`}
                  >
                    {selectedCryptoWallet.asset === 'BTC'
                      ? '₿'
                      : selectedCryptoWallet.asset === 'USDT'
                      ? '₮'
                      : selectedCryptoWallet.asset.slice(0, 1)}
                  </span>
                  <span className="text-[14px] font-bold" style={{ color: palette.titleText }}>
                    {selectedCryptoWallet.asset}
                  </span>
                  <span className="text-[12.5px] truncate" style={{ color: palette.mutedText }}>
                    {selectedCryptoWallet.asset === 'BTC' ? 'Bitcoin' : selectedCryptoWallet.asset}
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 transition-transform ${assetMenuOpen ? 'rotate-180' : ''}`}
                  style={{ color: palette.mutedText }}
                />
              </button>

              {assetMenuOpen && (
                <div
                  className="mt-1.5 rounded-[8px] overflow-hidden shadow-xl z-40 relative"
                  style={{
                    backgroundColor: palette.popoverBg,
                    border: `1px solid ${palette.popoverBorder}`,
                  }}
                >
                  {cryptoAssetList.map((asset) => {
                    const isAct = asset === selectedCryptoWallet.asset;
                    return (
                      <button
                        key={asset}
                        type="button"
                        onClick={() => {
                          setSelectedCryptoAsset(asset);
                          const firstNet = activeCryptoWallets.find((w) => w.asset === asset);
                          if (firstNet) setSelectedCryptoWalletId(firstNet.walletId);
                          setAssetMenuOpen(false);
                        }}
                        className={`w-full px-3.5 py-2.5 flex items-center justify-between text-left cursor-pointer text-[13.5px] font-bold ${
                          isAct
                            ? isLightTheme
                              ? 'bg-[#E2E8F0]'
                              : 'bg-[#364154]'
                            : isLightTheme
                            ? 'hover:bg-[#F1F5F9]'
                            : 'hover:bg-[#323C4E]'
                        }`}
                        style={{ color: palette.titleText }}
                      >
                        <span>
                          {asset}
                          <span className="ml-2 text-[12px] font-normal" style={{ color: palette.mutedText }}>
                            {asset === 'BTC' ? 'Bitcoin' : asset}
                          </span>
                        </span>
                        {isAct && <Check className="w-4 h-4 text-[#F0B90B]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 2: Select Network */}
            <div className="relative">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-[18px] h-[18px] rotate-45 rounded-[3px] bg-[#E2E8F0] text-[#0F172A] flex items-center justify-center text-[10px] font-black shrink-0">
                  <Check className="w-3 h-3 -rotate-45 stroke-[3]" />
                </span>
                <span className="text-[14px] font-bold" style={{ color: palette.titleText }}>
                  Select Network
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNetworkMenuOpen((v) => !v);
                  setAssetMenuOpen(false);
                }}
                className="w-full h-[46px] px-3.5 rounded-[8px] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                style={{
                  backgroundColor: isLightTheme ? '#F8FAFC' : '#141B26',
                  border: `1px solid ${networkMenuOpen ? '#F0B90B' : palette.cardBorder}`,
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[14px] font-bold" style={{ color: palette.titleText }}>
                    {selectedCryptoWallet.network}
                  </span>
                  <span className="text-[12.5px] truncate" style={{ color: palette.mutedText }}>
                    {selectedCryptoWallet.networkLabel}
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 transition-transform ${networkMenuOpen ? 'rotate-180' : ''}`}
                  style={{ color: palette.mutedText }}
                />
              </button>

              {networkMenuOpen && (
                <div
                  className="mt-1.5 rounded-[8px] overflow-hidden shadow-xl z-40 relative"
                  style={{
                    backgroundColor: palette.popoverBg,
                    border: `1px solid ${palette.popoverBorder}`,
                  }}
                >
                  {networksForSelectedAsset.map((net) => {
                    const isAct = net.walletId === selectedCryptoWallet.walletId;
                    return (
                      <button
                        key={net.walletId}
                        type="button"
                        onClick={() => {
                          setSelectedCryptoWalletId(net.walletId);
                          setNetworkMenuOpen(false);
                        }}
                        className={`w-full px-3.5 py-2.5 flex items-center justify-between text-left cursor-pointer text-[13px] ${
                          isAct
                            ? isLightTheme
                              ? 'bg-[#E2E8F0]'
                              : 'bg-[#364154]'
                            : isLightTheme
                            ? 'hover:bg-[#F1F5F9]'
                            : 'hover:bg-[#323C4E]'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="font-bold" style={{ color: palette.titleText }}>
                            {net.network}
                          </span>
                          <span className="ml-2 text-[12px]" style={{ color: palette.mutedText }}>
                            {net.networkLabel}
                          </span>
                        </div>
                        {isAct && <Check className="w-4 h-4 text-[#F0B90B] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedCryptoWallet.contractEnding && (
                <div className="mt-2 flex items-center justify-between text-[12px]">
                  <span style={{ color: palette.mutedText }}>Contract address ending in</span>
                  <span className="font-bold tabular-nums" style={{ color: palette.titleText }}>
                    {selectedCryptoWallet.contractEnding} &rsaquo;
                  </span>
                </div>
              )}
            </div>

            {/* Step 3: Deposit Address + QR */}
            <div>
              <div className="flex items-center gap-2 mb-2.5">
                <span className="w-[18px] h-[18px] rotate-45 rounded-[3px] bg-[#E2E8F0] text-[#0F172A] flex items-center justify-center text-[10px] font-black shrink-0">
                  <span className="-rotate-45">3</span>
                </span>
                <span className="text-[14px] font-bold" style={{ color: palette.titleText }}>
                  Deposit Address
                </span>
              </div>

              <div
                className="rounded-[10px] p-3.5 flex flex-col gap-3"
                style={{
                  backgroundColor: isLightTheme ? '#F8FAFC' : '#141B26',
                  border: `1px solid ${palette.cardBorder}`,
                }}
              >
                {selectedCryptoWallet.note && (
                  <div
                    className="rounded-[7px] px-3 py-2 flex items-start gap-2 text-[11.5px] leading-snug"
                    style={{
                      backgroundColor: isLightTheme ? '#E2E8F0' : '#263042',
                      color: isLightTheme ? '#334155' : '#DCE1EE',
                    }}
                  >
                    <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#94A3B8]" />
                    <span>{selectedCryptoWallet.note}</span>
                  </div>
                )}

                <div className="flex items-center gap-3.5">
                  <div className="w-[104px] h-[104px] sm:w-[112px] sm:h-[112px] rounded-[10px] bg-white p-[5px] flex items-center justify-center shrink-0 shadow-[0_4px_14px_rgba(0,0,0,0.18)]">
                    {selectedCryptoWallet.qrImage ? (
                      <img
                        src={selectedCryptoWallet.qrImage}
                        alt={`${selectedCryptoWallet.asset} ${selectedCryptoWallet.network} Deposit QR`}
                        draggable={false}
                        className="w-full h-full object-contain rounded-[4px]"
                      />
                    ) : (
                      <div className="text-[10px] font-bold text-[#64748B] text-center">No QR</div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="text-[11.5px] mb-1" style={{ color: palette.mutedText }}>
                      Address
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <code
                        className="text-[12.5px] sm:text-[13px] font-mono font-semibold break-all leading-[1.42] select-all"
                        style={{ color: palette.titleText }}
                      >
                        <span className="text-[#F0B90B]">
                          {selectedCryptoWallet.address.slice(0, 6)}
                        </span>
                        <span>
                          {selectedCryptoWallet.address.slice(
                            6,
                            Math.max(6, selectedCryptoWallet.address.length - 6)
                          )}
                        </span>
                        {selectedCryptoWallet.address.length > 12 && (
                          <span className="text-[#F0B90B]">
                            {selectedCryptoWallet.address.slice(-6)}
                          </span>
                        )}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyText(selectedCryptoWallet.address, 'cryptoAddr')}
                        title="Copy deposit address"
                        className="p-2 rounded-[6px] shrink-0 cursor-pointer transition-colors"
                        style={{
                          backgroundColor: isLightTheme ? '#E2E8F0' : '#263042',
                          color: copiedField === 'cryptoAddr' ? '#10B981' : palette.bodyText,
                        }}
                      >
                        {copiedField === 'cryptoAddr' ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {selectedCryptoWallet.minDepositText && (
                <div className="mt-2.5 flex items-center justify-between text-[12px]">
                  <span style={{ color: palette.mutedText }}>Minimum deposit</span>
                  <span className="font-bold" style={{ color: palette.titleText }}>
                    {selectedCryptoWallet.minDepositText}
                  </span>
                </div>
              )}
            </div>
          </section>
        ) : (
        /* Card 2B: QR Code + "How to pay with Binance ?" */
        <section
          className="rounded-[10px] px-6 py-7 flex flex-col items-center relative z-20 shadow-[0_6px_22px_rgba(0,0,0,0.16)]"
          style={{
            backgroundColor: palette.cardBg,
            border: `1px solid ${palette.cardBorder}`,
          }}
        >
          <div className="w-[172px] h-[172px] sm:w-[180px] sm:h-[180px] bg-white rounded-[12px] p-[6px] flex items-center justify-center relative shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
            {isBinancePay && effectiveQrUrl ? (
              <img
                src={effectiveQrUrl}
                alt={`Binance Pay ${formatCleanAmount(amount)} ${displayUnit} QR code`}
                draggable={false}
                className="w-full h-full object-contain rounded-[6px]"
              />
            ) : (
              <>
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR code for order ${orderId}`}
                    draggable={false}
                    className="w-full h-full object-contain rounded-[4px]"
                  />
                ) : (
                  <div className="w-full h-full rounded-[6px] bg-[#EEF2F7] animate-pulse" />
                )}

                {/* Center Brand Badge inside generated preview QR */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-[34px] h-[34px] rounded-[7px] bg-white flex items-center justify-center shadow-[0_2px_6px_rgba(0,0,0,0.18)]">
                    {isBinancePay ? (
                      <BinanceDiamondSvg className="w-[24px] h-[24px]" fill="#F0B90B" />
                    ) : (
                      <img
                        src={method.icon}
                        alt={method.name}
                        className="w-[22px] h-[22px] object-contain"
                        draggable={false}
                      />
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Helper Trigger + Exact Popover (Screenshot 2) */}
          <div ref={helpWrapRef} className="relative mt-[18px] flex flex-col items-center">
            <button
              type="button"
              onClick={() => setShowHowToPay((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium cursor-pointer transition-opacity hover:opacity-100 opacity-90"
              style={{ color: palette.mutedText }}
            >
              <span>How to pay with {isBinancePay ? 'Binance' : method.name}</span>
              <HelpCircle className="w-[14px] h-[14px] stroke-[1.9]" />
            </button>

            <AnimatePresence>
              {showHowToPay && (
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="absolute left-1/2 -translate-x-1/2 top-[calc(100%+12px)] z-40 w-[274px] max-w-[calc(100vw-40px)] rounded-[8px] p-4 text-left shadow-[0_22px_55px_rgba(0,0,0,0.62)]"
                  style={{
                    backgroundColor: palette.popoverBg,
                    border: `1px solid ${palette.popoverBorder}`,
                  }}
                >
                  {/* Caret Arrow */}
                  <span
                    aria-hidden="true"
                    className="absolute left-1/2 -translate-x-1/2 -top-[7px] w-3 h-3 rotate-45"
                    style={{
                      backgroundColor: palette.popoverBg,
                      borderTop: `1px solid ${palette.popoverBorder}`,
                      borderLeft: `1px solid ${palette.popoverBorder}`,
                    }}
                  />

                  <div className="relative z-10 flex flex-col">
                    <h3
                      className="text-[12.5px] font-bold leading-snug"
                      style={{ color: palette.titleText }}
                    >
                      1. Pay with {isBinancePay ? 'Binance' : method.name} Mobile App
                    </h3>
                    <p
                      className="text-[12px] leading-[1.4] mt-1"
                      style={{ color: isLightTheme ? '#475569' : '#D5DCE6' }}
                    >
                      Scan QR code with {isBinancePay ? 'Binance' : method.name} app to make the
                      payment.
                    </p>

                    {/* Dark Mobile App Screen Mockup Illustration */}
                    <div className="mt-2.5 mb-3.5 rounded-[7px] bg-[#141922] border border-[#273142] px-3 pt-2.5 pb-3 relative overflow-hidden">
                      {/* Status bar */}
                      <div className="flex items-center justify-between text-[9.5px] font-semibold text-white/90 mb-2.5">
                        <span className="tabular-nums">9:41</span>
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-end gap-[1.5px] h-[8px]">
                            <span className="w-[2px] h-[3px] bg-white/85 rounded-[0.5px]" />
                            <span className="w-[2px] h-[5px] bg-white/85 rounded-[0.5px]" />
                            <span className="w-[2px] h-[6.5px] bg-white/85 rounded-[0.5px]" />
                            <span className="w-[2px] h-[8px] bg-white/40 rounded-[0.5px]" />
                          </span>
                          <Wifi className="w-[10px] h-[10px] text-white/85" />
                          <span className="px-1 py-[1px] rounded-[2px] bg-white/90 text-[#111827] text-[7.5px] font-black leading-none tabular-nums">
                            90
                          </span>
                        </div>
                      </div>

                      {/* App Header */}
                      <div className="flex items-center justify-between relative">
                        <div className="w-[20px] h-[20px] flex items-center justify-center">
                          <BinanceDiamondSvg className="w-[18px] h-[18px]" fill="#F0B90B" />
                        </div>

                        <div className="flex items-center gap-2 relative">
                          <Search className="w-[12px] h-[12px] text-[#B7BDC6]" />
                          <span className="w-[22px] h-[22px] rounded-[4px] border-[1.5px] border-[#3B82F6] bg-[#3B82F6]/12 flex items-center justify-center shadow-[0_0_0_2px_rgba(59,130,246,0.18)]">
                            <ScanLine className="w-[12px] h-[12px] text-[#60A5FA]" />
                          </span>
                          <Paperclip className="w-[12px] h-[12px] text-[#B7BDC6]" />
                        </div>
                      </div>

                      {/* Diagonal Blue Pointer Arrow */}
                      <svg
                        viewBox="0 0 60 54"
                        className="absolute right-[26px] top-[52px] w-[42px] h-[38px] pointer-events-none z-10"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M10 48 L43 8 M43 8 L32 10 M43 8 L43 19"
                          stroke="#3B82F6"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>

                      {/* Headline */}
                      <div className="mt-3 mb-2.5 flex items-center justify-between gap-2">
                        <p className="text-[11px] leading-[1.28] font-medium text-[#CBD5E1] max-w-[140px]">
                          Explore the World of Digital Assets!
                        </p>
                        <div className="w-[34px] h-[34px] rounded-full bg-gradient-to-br from-[#2B313B] to-[#171C24] border border-[#3B4454]/60 flex items-center justify-center shrink-0">
                          <BinanceDiamondSvg className="w-[16px] h-[16px] opacity-40" fill="#F0B90B" />
                        </div>
                      </div>

                      {/* Mockup Buttons */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="h-[24px] rounded-full bg-[#2B3139] text-[#9AA4B2] text-[9.5px] font-semibold flex items-center justify-center">
                          Log In
                        </div>
                        <div className="h-[24px] rounded-full bg-[#A88924] text-[#11151B] text-[9.5px] font-bold flex items-center justify-center">
                          Sign up
                        </div>
                      </div>
                    </div>

                    <h3
                      className="text-[12.5px] font-bold leading-snug"
                      style={{ color: palette.titleText }}
                    >
                      2. Pay on {isBinancePay ? 'Binance' : method.name} Website
                    </h3>
                    <p
                      className="text-[12px] leading-[1.4] mt-1"
                      style={{ color: isLightTheme ? '#475569' : '#D5DCE6' }}
                    >
                      Log in to your {isBinancePay ? 'Binance' : method.name} account through a
                      browser to complete the payment.
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
        )}

        {/* Card 3: Order Details Summary */}
        <section
          className="rounded-[10px] px-5 py-4 flex flex-col gap-2.5 text-[14px] shadow-[0_6px_22px_rgba(0,0,0,0.16)]"
          style={{
            backgroundColor: palette.cardBg,
            border: `1px solid ${palette.cardBorder}`,
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <span style={{ color: palette.mutedText }}>Total amount</span>
            <span
              className="font-semibold tabular-nums"
              style={{ color: palette.bodyText }}
            >
              {formattedAmount}
            </span>
          </div>

          {bonusAmount > 0 && (
            <>
              <div className="flex items-center justify-between gap-3">
                <span style={{ color: palette.mutedText }}>
                  Promo bonus{promoCode ? ` (${promoCode})` : ''}
                </span>
                <span className="font-semibold tabular-nums text-[#26D07C]">
                  +{formattedBonus}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span style={{ color: palette.mutedText }}>You will receive</span>
                <span
                  className="font-bold tabular-nums"
                  style={{ color: palette.bodyText }}
                >
                  {formattedTotalReceive}
                </span>
              </div>
            </>
          )}

          <div className="flex items-center justify-between gap-3">
            <span style={{ color: palette.mutedText }}>Merchant</span>
            <span className="font-semibold" style={{ color: palette.bodyText }}>
              Quotex
            </span>
          </div>

          {isBinancePay && effectivePayId && (
            <div className="flex items-center justify-between gap-3">
              <span style={{ color: palette.mutedText }}>Binance Pay ID</span>
              <button
                type="button"
                onClick={() => copyText(effectivePayId, 'payId')}
                title="Copy Binance Pay ID"
                className="font-semibold tabular-nums cursor-pointer inline-flex items-center gap-1.5 hover:opacity-80 transition-opacity"
                style={{ color: palette.bodyText }}
              >
                <span>{effectivePayId}</span>
                {copiedField === 'payId' ? (
                  <Check className="w-3.5 h-3.5 text-[#10B981]" />
                ) : (
                  <Copy className="w-3.5 h-3.5 opacity-60" />
                )}
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <span style={{ color: palette.mutedText }}>Order ID</span>
            <button
              type="button"
              onClick={() => copyText(orderId, 'order')}
              title="Copy Order ID"
              className="font-semibold tabular-nums cursor-pointer inline-flex items-center gap-1.5 hover:opacity-80 transition-opacity"
              style={{ color: palette.bodyText }}
            >
              <span>{orderId}</span>
              {copiedField === 'order' && (
                <Check className="w-3.5 h-3.5 text-[#10B981]" />
              )}
            </button>
          </div>
        </section>

        {/* Card 4: Description */}
        <section
          className="rounded-[10px] px-5 py-4 shadow-[0_6px_22px_rgba(0,0,0,0.16)]"
          style={{
            backgroundColor: palette.cardBg,
            border: `1px solid ${palette.cardBorder}`,
          }}
        >
          <div className="text-[13px]" style={{ color: palette.mutedText }}>
            Description
          </div>
          <div
            className="mt-1 text-[14.5px] font-semibold tabular-nums"
            style={{ color: palette.bodyText }}
          >
            Quotex Deposit ID: {orderId}
          </div>
        </section>

        {/* Live Payment Verification Status */}
        {isBinancePay && paymentConfirmed ? (
          <section
            className="rounded-[10px] px-5 py-5 text-center shadow-[0_10px_30px_rgba(16,185,129,0.22)] border border-[#1E6E52]"
            style={{ backgroundColor: isLightTheme ? '#ECFDF5' : '#132C25' }}
          >
            <CheckCircle2 className="w-11 h-11 text-[#10B981] mx-auto mb-2" />
            <h2
              className="text-[18px] font-bold"
              style={{ color: isLightTheme ? '#065F46' : '#E6FFF2' }}
            >
              Payment Successful!
            </h2>
            <p
              className="text-[13px] mt-1 leading-snug"
              style={{ color: isLightTheme ? '#047857' : '#A7F3D0' }}
            >
              {bonusAmount > 0
                ? `${formattedAmount} + ${formattedBonus} (${promoCode ?? 'Promo'} bonus) = ${formattedTotalReceive} added to your Live Balance.`
                : `${formattedTotalReceive} added to your Live Balance.`}
            </p>
            {matchedTxId && (
              <button
                type="button"
                onClick={() => copyText(matchedTxId, 'tx')}
                className="mt-2.5 inline-flex items-center gap-1.5 text-[11.5px] font-semibold tabular-nums opacity-85 hover:opacity-100 cursor-pointer"
                style={{ color: isLightTheme ? '#065F46' : '#6EE7B7' }}
              >
                <span>TxID: {matchedTxId}</span>
                {copiedField === 'tx' ? (
                  <Check className="w-3 h-3" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onCloseAll}
              className="mt-4 w-full h-[46px] rounded-full bg-[#10B981] hover:bg-[#14C88B] text-white font-bold text-[14.5px] cursor-pointer transition-colors"
            >
              Back to Chart
            </button>
          </section>
        ) : (
          <>
            {isBinancePay && binanceCfg.loaded && (
              <div
                className="rounded-[10px] px-4 py-3 flex items-center justify-between gap-2.5 text-[12.5px]"
                style={{
                  backgroundColor:
                    verifyState === 'error'
                      ? isLightTheme
                        ? '#FEF2F2'
                        : '#2E1E24'
                      : verifyState === 'unconfigured'
                      ? isLightTheme
                        ? '#FFFBEB'
                        : '#2E261E'
                      : palette.cardBg,
                  border: `1px solid ${
                    verifyState === 'error'
                      ? '#7F1D1D'
                      : verifyState === 'unconfigured'
                      ? '#785620'
                      : palette.cardBorder
                  }`,
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {verifyState === 'checking' ? (
                    <Loader2 className="w-3.5 h-3.5 text-[#10B981] animate-spin shrink-0" />
                  ) : verifyState === 'pending' ? (
                    <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse shrink-0" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-[#F59E0B] shrink-0" />
                  )}
                  <span
                    className="leading-snug truncate"
                    style={{
                      color:
                        verifyState === 'error'
                          ? '#FCA5A5'
                          : verifyState === 'unconfigured'
                          ? '#FCD34D'
                          : palette.mutedText,
                    }}
                  >
                    {verifyState === 'unconfigured'
                      ? 'Auto-verify ready — add Binance API keys in Secrets'
                      : verifyState === 'error'
                      ? verifyMessage || 'Verification error'
                      : `Auto-checking ${formattedAmount} every 6s...`}
                  </span>
                </div>

                {binanceCfg.configured && (
                  <button
                    type="button"
                    onClick={() => void runVerifyCheck(true)}
                    disabled={verifyState === 'checking'}
                    className="shrink-0 inline-flex items-center gap-1 text-[11.5px] font-bold text-[#F0B90B] hover:text-[#F8CC3E] cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${verifyState === 'checking' ? 'animate-spin' : ''}`}
                    />
                    <span>Check</span>
                  </button>
                )}
              </div>
            )}

            {/* Primary Action Pill Button */}
            <button
              type="button"
              onClick={() => setShowBrowserModal(true)}
              className="w-full h-[50px] mt-1 rounded-full bg-[#F0B90B] hover:bg-[#F7C628] active:scale-[0.99] text-[#0B0E11] font-bold text-[15px] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_10px_28px_rgba(240,185,11,0.18)]"
            >
              {isBinancePay ? (
                <BinanceDiamondSvg className="w-[18px] h-[18px]" fill="#0B0E11" />
              ) : (
                <img
                  src={method.icon}
                  alt=""
                  className="w-[18px] h-[18px] object-contain"
                  draggable={false}
                />
              )}
              <span>Continue on Browser</span>
            </button>
          </>
        )}
      </main>

      {/* Bottom Footer Link */}
      <footer className="w-full py-5 text-center shrink-0">
        <button
          type="button"
          onClick={() => setShowPrivacyModal(true)}
          className="text-[13px] underline underline-offset-4 cursor-pointer transition-opacity hover:opacity-100 opacity-85"
          style={{ color: palette.mutedText }}
        >
          Privacy Policy
        </button>
      </footer>
      </>
      )}

      {/* Inline Browser Checkout Info Modal (avoids window.open / window.alert) */}
      <AnimatePresence>
        {showBrowserModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setShowBrowserModal(false)}
            className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-[6px] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[420px] rounded-[12px] p-5 sm:p-6 shadow-[0_28px_80px_rgba(0,0,0,0.7)]"
              style={{
                backgroundColor: palette.popoverBg,
                border: `1px solid ${palette.popoverBorder}`,
              }}
            >
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2
                  className="text-[17px] font-bold"
                  style={{ color: palette.titleText }}
                >
                  Complete on {isBinancePay ? 'Binance' : method.name}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowBrowserModal(false)}
                  aria-label="Close"
                  className="p-1 rounded-md cursor-pointer hover:opacity-80"
                  style={{ color: palette.mutedText }}
                >
                  <X className="w-[18px] h-[18px]" />
                </button>
              </div>

              {paymentConfirmed ? (
                <div className="flex flex-col items-center text-center py-2">
                  <CheckCircle2 className="w-12 h-12 text-[#10B981] mb-3" />
                  <h3
                    className="text-[18px] font-bold mb-1"
                    style={{ color: palette.titleText }}
                  >
                    Deposit Completed
                  </h3>
                  <p
                    className="text-[13px] leading-[1.5] mb-4"
                    style={{ color: isLightTheme ? '#475569' : '#CBD5E1' }}
                  >
                    {bonusAmount > 0
                      ? `${formattedAmount} + ${formattedBonus} (${promoCode ?? 'Promo'} bonus) = ${formattedTotalReceive} has been added to your balance.`
                      : `${formattedTotalReceive} has been added to your balance.`}
                  </p>
                  <button
                    type="button"
                    onClick={onCloseAll}
                    className="w-full h-[44px] rounded-full bg-[#10B981] hover:bg-[#14C88B] text-white font-bold text-[14px] cursor-pointer transition-colors"
                  >
                    Back to Chart
                  </button>
                </div>
              ) : (
                <>
                  <p
                    className="text-[13px] leading-[1.55] mb-4"
                    style={{ color: isLightTheme ? '#475569' : '#CBD5E1' }}
                  >
                    Scan the QR code with your {isBinancePay ? 'Binance' : method.name} mobile app or
                    use the payment details below in your browser. Once payment is sent, confirm below
                    to credit your balance.
                  </p>

                  <div
                    className="rounded-[8px] p-3.5 flex flex-col gap-2.5 text-[13px] mb-5"
                    style={{
                      backgroundColor: isLightTheme ? '#F1F5F9' : '#1D2635',
                      border: `1px solid ${palette.cardBorder}`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span style={{ color: palette.mutedText }}>Amount</span>
                      <button
                        type="button"
                        onClick={() => copyText(formatCleanAmount(amount), 'amount')}
                        className="inline-flex items-center gap-1.5 font-bold tabular-nums cursor-pointer"
                        style={{ color: palette.titleText }}
                      >
                        <span>{formattedAmount}</span>
                        {copiedField === 'amount' ? (
                          <Check className="w-3.5 h-3.5 text-[#10B981]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 opacity-60" />
                        )}
                      </button>
                    </div>

                    {bonusAmount > 0 && (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span style={{ color: palette.mutedText }}>
                            Bonus{promoCode ? ` (${promoCode})` : ''}
                          </span>
                          <span className="font-bold tabular-nums text-[#26D07C]">
                            +{formattedBonus}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-dashed border-[#3B4659]/60">
                          <span style={{ color: palette.mutedText }}>Total credited</span>
                          <span
                            className="font-extrabold tabular-nums"
                            style={{ color: palette.titleText }}
                          >
                            {formattedTotalReceive}
                          </span>
                        </div>
                      </>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span style={{ color: palette.mutedText }}>Order ID</span>
                      <button
                        type="button"
                        onClick={() => copyText(orderId, 'order')}
                        className="inline-flex items-center gap-1.5 font-bold tabular-nums cursor-pointer"
                        style={{ color: palette.titleText }}
                      >
                        <span>{orderId}</span>
                        {copiedField === 'order' ? (
                          <Check className="w-3.5 h-3.5 text-[#10B981]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 opacity-60" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {isBinancePay && binanceCfg.configured && (
                      <button
                        type="button"
                        disabled={verifyState === 'checking'}
                        onClick={() => void runVerifyCheck(true)}
                        className="w-full h-[44px] rounded-full bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-80 text-white font-bold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        {verifyState === 'checking' ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <span>Verify Payment Now</span>
                        )}
                      </button>
                    )}

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setShowBrowserModal(false)}
                        className="flex-1 h-[40px] rounded-full bg-[#F0B90B] hover:bg-[#F7C628] text-[#0B0E11] font-bold text-[13px] cursor-pointer transition-colors"
                      >
                        Back to QR Code
                      </button>
                      <button
                        type="button"
                        onClick={onCloseAll}
                        className="h-[40px] px-4 rounded-full font-semibold text-[13px] cursor-pointer transition-opacity hover:opacity-90"
                        style={{
                          backgroundColor: isLightTheme ? '#E2E8F0' : '#3A4659',
                          color: palette.titleText,
                        }}
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Privacy Policy Modal (Exact match to Screenshot 3) */}
      <AnimatePresence>
        {showPrivacyModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setShowPrivacyModal(false)}
            className="fixed inset-0 z-[85] bg-black/58 backdrop-blur-[7px] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[740px] max-h-[82vh] rounded-[10px] bg-[#2D3646] border border-[#3E495C] shadow-[0_30px_90px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 sm:px-7 pt-5 pb-4 shrink-0">
                <h2 className="text-[20px] font-bold text-white leading-tight">
                  Privacy Policy
                </h2>
                <button
                  type="button"
                  onClick={() => setShowPrivacyModal(false)}
                  aria-label="Close Privacy Policy"
                  className="p-1 text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-[19px] h-[19px] stroke-[2]" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 min-h-0 overflow-y-auto px-6 sm:px-7 pb-7 text-[#E2E8F0] text-[14px] leading-[1.6] flex flex-col gap-4 dark-scroll">
                <p>
                  This Privacy Policy governs collection, processing and use by us of your Personal
                  Information that you provide us when accessing or using a website www.bitnbox.com
                  (hereinafter – the &ldquo;Website&rdquo;) governed by 3-102-961525 LLC., company
                  number 3-102-961525, registered at: Republic Of Costa Rica, San Jose- San Jose
                  Mata Redonda, Neighborhood Las Vegas, Blue Building Diagonal To La Salle High
                  School and any products or services offered by us (hereinafter –
                  &ldquo;Services&rdquo;).
                </p>

                <p>
                  &ldquo;Personal Information&rdquo; refers to information that identifies an
                  individual, such as name, address, e-mail address, financial information, and
                  banking details. &ldquo;Personal Information&rdquo; does not include anonymized
                  and/or aggregated data that does not identify a specific user. We are committed
                  to protecting and respecting your privacy.
                </p>

                <p>The purpose of this Privacy policy is to describe:</p>

                <ul className="list-disc pl-5 flex flex-col gap-1">
                  <li>The types of Personal Information we collect and how it may be used;</li>
                  <li>How and why we may disclose your Personal Information to third parties;</li>
                  <li>The transfer of your Personal Information;</li>
                  <li>Your right to access, correct, update, and delete your Personal Information;</li>
                  <li>
                    The security measures we use to protect and prevent the loss, misuse, or
                    alteration of Personal Information;
                  </li>
                  <li>Our retention of your Personal Information;</li>
                  <li>
                    This Privacy policy also covers some basics of our use of cookies, however, for
                    more details please see also our Cookie policy.
                  </li>
                </ul>

                <p>
                  We control the ways of collecting your Personal Information, and determine goals
                  for which We use Personal Information.
                </p>

                <h3 className="text-[16px] font-bold text-white pt-1">
                  Collection and use of personal information
                </h3>

                <h4 className="text-[15px] font-bold text-white">
                  A. Personal information we collect
                </h4>

                <p>We collect the following personal Information:</p>

                <ul className="list-disc pl-5 flex flex-col gap-1">
                  <li>Contact information, such as e-mail address and account identifier;</li>
                  <li>
                    Transaction details, including deposit amount, selected payment method, order
                    ID, timestamp, and payment confirmation references;
                  </li>
                  <li>
                    Technical data such as IP address, browser type, device category, and security
                    session metadata required to prevent fraudulent activity;
                  </li>
                  <li>
                    Compliance and verification details where applicable under anti-money
                    laundering and payment processor guidelines.
                  </li>
                </ul>

                <h4 className="text-[15px] font-bold text-white pt-1">
                  B. How we use and protect your information
                </h4>

                <p>
                  We use your Personal Information strictly to process payment transactions,
                  prevent unauthorized activity, comply with applicable financial regulations, and
                  provide customer support related to your deposit order. All communication is
                  transmitted over encrypted HTTPS channels, and sensitive account records are
                  protected using strict access controls.
                </p>

                <h4 className="text-[15px] font-bold text-white pt-1">
                  C. Retention and your rights
                </h4>

                <p>
                  Transaction and compliance records are retained only for as long as necessary to
                  fulfill payment processing obligations and legal requirements. You may request
                  access to, correction of, or deletion of your Personal Information subject to
                  applicable regulatory retention duties.
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live E-Pay Support Chat Modal (bKash / Nagad) */}
      {isEpaySupportMethod && (
        <EpaySupportChatModal
          open={showSupportChat}
          methodId={method.id}
          methodName={method.name}
          methodIcon={method.icon}
          orderId={orderId}
          amount={amount}
          currency={displayUnit}
          accountUid={userMeta?.accountUid}
          userEmail={userMeta?.userEmail}
          userName={[userMeta?.firstName, userMeta?.lastName].filter(Boolean).join(' ') || undefined}
          isLightTheme={isLightTheme}
          onClose={() => setShowSupportChat(false)}
        />
      )}
    </motion.div>
  );
};
