import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUpFromLine,
  Ban,
  Bell,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Cloud,
  CloudOff,
  Coins,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FileCheck2,
  FileX2,
  Globe,
  Headphones,
  ImagePlus,
  KeyRound,
  Landmark,
  Lock,
  LogOut,
  Mail,
  MessageSquarePlus,
  MessageSquareText,
  Percent,
  Power,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  SlidersHorizontal,
  Trash2,
  Trophy,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  AccountMode,
  CurrencyCode,
  ManagedUserRecord,
  UserLockState,
  UserReminderMessage,
} from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';
import {
  AdvanceFeeStatus,
  CloudDepositRequest,
  CloudIdentityVerification,
  CloudIdentityVerificationLog,
  CloudPaymentPolicy,
  CloudVerifiedDocumentVault,
  CloudWithdrawalRequest,
  DEFAULT_CRYPTO_WALLETS,
  DEFAULT_PAYMENT_POLICY,
  DepositRequestStatus,
  GlobalNotificationAction,
  GlobalNotificationRecord,
  IdentityRejectedSide,
  subscribeAllSupportChats,
  subscribeAllSupportTickets,
  subscribeCryptoWallets,
  subscribePaymentPolicy,
  SuperAdminEditDepositInput,
  SuperAdminEditWithdrawalInput,
  VaultCaseStatus,
  VipAdminRecord,
  WithdrawalRequestStatus,
} from '../firebase';
import { EpaySupportOverlay } from './EpaySupportWorkspace';
import { MemberSupportOverlay } from './MemberSupportWorkspace';
import { PaymentPolicyOverlay, PaymentPolicyTab } from './PaymentPolicyWorkspace';
import { DepositServiceOverlay } from './DepositServiceWorkspace';
import { WithdrawalFeeOverlay } from './WithdrawalFeeWorkspace';
import { WithdrawalServiceOverlay } from './WithdrawalServiceWorkspace';
import { calculateWithdrawalFee } from '../utils/withdrawalFee';
import { FinancialAccessOverlay } from './FinancialAccessWorkspace';
import {
  DocVerificationAdminTab,
  DocumentVerificationAdminOverlay,
} from './DocumentVerificationAdminOverlay';
import { ServiceAccessVaultOverlay } from './ServiceAccessVaultOverlay';
import {
  AdminCreateOwnTransactionInput,
  AdminEditOwnTransactionInput,
} from './AdminFinancialAccessPanel';
import {
  FinancialTransactionRecord,
  FinancialTransactionStatus,
} from '../utils/financialHistory';
import { AccountProfileState } from './WorkspacePages';
import {
  createDemoIndicatorLicense,
  deleteDemoIndicatorLicense,
  DEMO_LICENSE_DURATION_OPTIONS,
  DemoIndicatorLicense,
  DemoLicenseDurationKey,
  formatRemainingDuration,
  loadDemoIndicatorLicenses,
} from '../data/vipLicenses';

export const VIP_ACCESS_ADMIN_EMAILS = [
  'cr24.7.support@gmail.com',
  'nonmtg32@gmail.com',
  'verified2007tr@gmail.com',
] as const;

export const VIP_ACCESS_VALID_PASSWORDS = [
  '@trader_rifat_132',
  'qxpro-Admin-access',
  'main-VIP-Access',
  'Access_for_VIP',
  'quotex-Manage-VIP',
  'Main_admin_Site',
  'controL-ofVIP',
  'quotex_VIP_Pro',
  'VIP/Trader_nabil',
  'VIP/Trader_rifat',
] as const;

export const VIP_TELEGRAM_SUPPORT_URL = 'https://t.me/Trader_rifat_132';
export const VIP_OFFICIAL_SUPPORT_EMAIL = 'quotex.pro_info@yahoo.com';

export interface VipAccessSession {
  email: string;
  licenseKey: string;
  verifiedAt: number;
}

export function isValidVipAccessEmail(raw: string): boolean {
  const normalized = raw.trim().toLowerCase();
  return (VIP_ACCESS_ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export function isValidVipAccessPassword(raw: string): boolean {
  const normalized = raw.trim();
  return (VIP_ACCESS_VALID_PASSWORDS as readonly string[]).includes(normalized);
}

export function generateSixDigitDemoCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export const VIP_ACCESS_TRUSTED_DEVICE_KEY = 'qx_vip_access_trusted_device_v1';

export interface TrustedVipDeviceRecord {
  trusted: boolean;
  email: string;
  licenseKey: string;
  trustedAt: number;
}

export function loadTrustedVipDevice(): TrustedVipDeviceRecord | null {
  try {
    const raw = localStorage.getItem(VIP_ACCESS_TRUSTED_DEVICE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TrustedVipDeviceRecord>;
    if (
      parsed.trusted === true &&
      typeof parsed.email === 'string' &&
      typeof parsed.licenseKey === 'string' &&
      isValidVipAccessEmail(parsed.email) &&
      isValidVipAccessPassword(parsed.licenseKey)
    ) {
      return {
        trusted: true,
        email: parsed.email.trim().toLowerCase(),
        licenseKey: parsed.licenseKey.trim(),
        trustedAt: typeof parsed.trustedAt === 'number' ? parsed.trustedAt : Date.now(),
      };
    }
  } catch {
    // Ignore storage error
  }
  return null;
}

export function saveTrustedVipDevice(email: string, licenseKey: string): TrustedVipDeviceRecord {
  const record: TrustedVipDeviceRecord = {
    trusted: true,
    email: email.trim().toLowerCase(),
    licenseKey: licenseKey.trim(),
    trustedAt: Date.now(),
  };
  try {
    localStorage.setItem(VIP_ACCESS_TRUSTED_DEVICE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage error
  }
  return record;
}

export function clearTrustedVipDevice(): void {
  try {
    localStorage.removeItem(VIP_ACCESS_TRUSTED_DEVICE_KEY);
  } catch {
    // Ignore storage error
  }
}


function formatCountdownMs(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) {
    return `${days}d ${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createInitialDemoUsers(): ManagedUserRecord[] {
  return [
    {
      id: 'demo-user-1',
      uid: '84291044',
      nickname: 'Arif_FX_Pro',
      email: 'arif.trader99@gmail.com',
      firstName: 'Ariful',
      lastName: 'Islam',
      dob: '1997-04-18',
      country: 'Bangladesh',
      address: 'Banani, Dhaka 1213',
      avatarUrl: '/assets/icons/more/lb_zoro_avatar.png',
      liveBalance: 12450.8,
      demoBalance: 10000.0,
      currency: 'USD',
      isOnline: true,
      lastSeenLabel: 'Online now',
      licenseKey: 'QUOTEXVIP132',
      vipIndicatorsEnabled: true,
      vipMembersEnabled: true,
      reminderMessage: null,
      lockState: null,
      isClosed: false,
      closedReason: '',
      closedAtMs: null,
    },
    {
      id: 'demo-user-2',
      uid: '77401829',
      nickname: 'NabilScalper',
      email: 'nabil.fx24@yahoo.com',
      firstName: 'Nabil',
      lastName: 'Hasan',
      dob: '1999-09-12',
      country: 'Bangladesh',
      address: 'Agrabad, Chattogram',
      avatarUrl: '/assets/icons/more/lb_tg_avatar.png',
      liveBalance: 5840.25,
      demoBalance: 8420.5,
      currency: 'USD',
      isOnline: true,
      lastSeenLabel: 'Online now',
      licenseKey: 'QUOTEXVIP017',
      vipIndicatorsEnabled: true,
      vipMembersEnabled: false,
      reminderMessage: null,
      lockState: null,
      isClosed: false,
      closedReason: '',
      closedAtMs: null,
    },
    {
      id: 'demo-user-3',
      uid: '63918452',
      nickname: 'RohanOptions',
      email: 'rohan.kumar.trade@gmail.com',
      firstName: 'Rohan',
      lastName: 'Verma',
      dob: '1995-11-03',
      country: 'India',
      address: 'Andheri West, Mumbai',
      avatarUrl: null,
      liveBalance: 2190.4,
      demoBalance: 14250.0,
      currency: 'USD',
      isOnline: true,
      lastSeenLabel: 'Online now',
      licenseKey: null,
      vipIndicatorsEnabled: false,
      vipMembersEnabled: false,
      reminderMessage: null,
      lockState: null,
      isClosed: false,
      closedReason: '',
      closedAtMs: null,
    },
    {
      id: 'demo-user-4',
      uid: '51829403',
      nickname: 'MateusSilva',
      email: 'mateus.silva.br@gmail.com',
      firstName: 'Mateus',
      lastName: 'Silva',
      dob: '1994-07-22',
      country: 'Brazil',
      address: 'Paulista Ave, São Paulo',
      avatarUrl: null,
      liveBalance: 15920.0,
      demoBalance: 9800.0,
      currency: 'USD',
      isOnline: true,
      lastSeenLabel: 'Online now',
      licenseKey: 'QUOTEXVIP018',
      vipIndicatorsEnabled: true,
      vipMembersEnabled: true,
      reminderMessage: null,
      lockState: null,
      isClosed: false,
      closedReason: '',
      closedAtMs: null,
    },
    {
      id: 'demo-user-5',
      uid: '49012735',
      nickname: 'ZayedAlMansoor',
      email: 'zayed.uae.fx@outlook.com',
      firstName: 'Zayed',
      lastName: 'Al Mansoor',
      dob: '1992-02-14',
      country: 'United Arab Emirates',
      address: 'Business Bay, Dubai',
      avatarUrl: null,
      liveBalance: 740.0,
      demoBalance: 10000.0,
      currency: 'USD',
      isOnline: false,
      lastSeenLabel: '14m ago',
      licenseKey: null,
      vipIndicatorsEnabled: false,
      vipMembersEnabled: false,
      reminderMessage: null,
      lockState: null,
      isClosed: false,
      closedReason: '',
      closedAtMs: null,
    },
  ];
}

const PRESET_MESSAGE_ICONS: Array<{ id: string; label: string; src: string }> = [
  {
    id: 'quotex',
    label: 'QUOTEX Logo',
    src: '/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png',
  },
  { id: 'vip', label: 'VIP Diamond', src: '/assets/icons/icon_live_vip.png' },
  { id: 'notif', label: 'Notification', src: '/assets/icons/notif_promo_icon.png' },
  { id: 'pro', label: 'PRO Badge', src: '/assets/icons/icon_live_pro.png' },
  { id: 'support', label: 'Support', src: '/assets/icons/help_support.png' },
  { id: 'trophy', label: 'Trophy', src: '/assets/icons/more/lb_medal_1.png' },
];

/* ============================================================================
   1. TOP NOTIFICATION BANNER FOR 6-DIGIT DEMO VERIFY
   ============================================================================ */

interface VipAccessNotificationBannerProps {
  visible: boolean;
  code: string | null;
  onDismiss: () => void;
}

export const VipAccessNotificationBanner: React.FC<VipAccessNotificationBannerProps> = ({
  visible,
  code,
  onDismiss,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [code, visible]);

  const handleCopy = () => {
    if (!code) return;
    try {
      void navigator.clipboard?.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <div className="fixed top-3 inset-x-0 z-[140] flex justify-center px-3 pointer-events-none select-none">
      <AnimatePresence>
        {visible && code && (
          <motion.div
            key={code}
            initial={{ opacity: 0, y: -72, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -56, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28, mass: 0.85 }}
            role="status"
            aria-live="polite"
            className="w-full max-w-[540px] pointer-events-auto"
          >
            <div className="keep-light-text rounded-[10px] bg-[#161A27]/95 backdrop-blur-md border border-[#38405C] shadow-[0_20px_54px_rgba(0,0,0,0.8)] px-3.5 py-3 flex items-center gap-3.5">
              {/* Left Side: Main Logo (3rd uploaded image) */}
              <div className="w-[44px] h-[44px] rounded-[8px] bg-[#090B11] border border-[#2C334B] flex items-center justify-center shrink-0">
                <img
                  src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
                  alt="QUOTEX"
                  className="w-[29px] h-[29px] object-contain"
                />
              </div>

              {/* Center: Exact 2-Line Notification Message */}
              <div className="flex-1 min-w-0 leading-snug">
                <div className="text-[12.5px] sm:text-[13px] font-bold text-white">
                  Congratulations you have join quotex VIP Membership!
                </div>
                <div className="text-[11.5px] sm:text-[12px] font-medium text-[#C5CDE2] mt-1 flex flex-wrap items-center gap-1.5">
                  <span>Your 6-Digit authenticator secure code is</span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    title="Copy 6-digit code"
                    className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-[4px] bg-[#0FAF59]/18 hover:bg-[#0FAF59]/28 border border-[#0FAF59]/45 font-mono-num font-extrabold text-[12.5px] tracking-[0.08em] text-[#2CE07F] cursor-pointer transition-colors"
                  >
                    <span>{code}</span>
                    {copied ? (
                      <Check className="w-3 h-3 text-[#2CE07F]" />
                    ) : (
                      <Copy className="w-2.5 h-2.5 opacity-75" />
                    )}
                  </button>
                </div>
              </div>

              {/* Right: Dismiss button */}
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Close notification"
                className="w-7 h-7 rounded-[6px] hover:bg-white/10 text-[#8E96B0] hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ============================================================================
   2. VIP ACCESS 2-STEP ADMIN VERIFICATION MODAL
   ============================================================================ */

interface VipAccessGateModalProps {
  open: boolean;
  trustedDevice?: TrustedVipDeviceRecord | null;
  onClose: () => void;
  onConnectGoogleAdmin?: () => Promise<boolean>;
  onGenerateDemoCode: (code: string) => void;
  onClearDemoCode: () => void;
  onVerified: (session: VipAccessSession) => void;
}

export const VipAccessGateModal: React.FC<VipAccessGateModalProps> = ({
  open,
  trustedDevice = null,
  onClose,
  onConnectGoogleAdmin,
  onGenerateDemoCode,
  onClearDemoCode,
  onVerified,
}) => {
  const [googleLoading, setGoogleLoading] = useState(false);
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [isQuickTrustedMode, setIsQuickTrustedMode] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [verifiedLicense, setVerifiedLicense] = useState('');
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const prevOpenRef = useRef(false);
  const onGenerateDemoCodeRef = useRef(onGenerateDemoCode);
  onGenerateDemoCodeRef.current = onGenerateDemoCode;

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;
    if (onConnectGoogleAdmin) {
      setErrorMsg(null);
      return;
    }

    const hasValidTrustedDevice = Boolean(
      trustedDevice &&
        trustedDevice.trusted &&
        isValidVipAccessEmail(trustedDevice.email) &&
        isValidVipAccessPassword(trustedDevice.licenseKey)
    );

    if (hasValidTrustedDevice && trustedDevice) {
      const demoCode = generateSixDigitDemoCode();
      setIsQuickTrustedMode(true);
      setStep('otp');
      setEmailInput('');
      setPasswordInput('');
      setShowPassword(false);
      setVerifiedEmail(trustedDevice.email);
      setVerifiedLicense(trustedDevice.licenseKey);
      setActiveCode(demoCode);
      setOtpDigits(['', '', '', '', '', '']);
      setErrorMsg(null);
      onGenerateDemoCodeRef.current(demoCode);
    } else {
      setIsQuickTrustedMode(false);
      setStep('credentials');
      setEmailInput('');
      setPasswordInput('');
      setShowPassword(false);
      setVerifiedEmail('');
      setVerifiedLicense('');
      setActiveCode(null);
      setOtpDigits(['', '', '', '', '', '']);
      setErrorMsg(null);
    }
  }, [open, trustedDevice]);

  useEffect(() => {
    if (open && step === 'otp') {
      const timer = window.setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClearDemoCode();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClearDemoCode, onClose]);

  if (!open) return null;

  const handleClose = () => {
    onClearDemoCode();
    onClose();
  };

  const handleCredentialsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = emailInput.trim().toLowerCase();
    const cleanedPassword = passwordInput.trim();

    if (!cleanedEmail) {
      setErrorMsg('Please enter your admin email address.');
      return;
    }
    if (!isValidVipAccessEmail(cleanedEmail)) {
      setErrorMsg('Unauthorized admin email. Access is restricted to project administrators.');
      return;
    }
    if (!cleanedPassword) {
      setErrorMsg('Please enter your license password.');
      return;
    }
    if (!isValidVipAccessPassword(cleanedPassword)) {
      setErrorMsg('Invalid license password. Please enter a valid admin license.');
      return;
    }

    const demoCode = generateSixDigitDemoCode();
    setVerifiedEmail(cleanedEmail);
    setVerifiedLicense(cleanedPassword);
    setActiveCode(demoCode);
    setOtpDigits(['', '', '', '', '', '']);
    setErrorMsg(null);
    setStep('otp');
    onGenerateDemoCode(demoCode);
  };

  const handleResendCode = () => {
    const demoCode = generateSixDigitDemoCode();
    setActiveCode(demoCode);
    setOtpDigits(['', '', '', '', '', '']);
    setErrorMsg(null);
    onGenerateDemoCode(demoCode);
    otpInputRefs.current[0]?.focus();
  };

  const handleOtpChange = (index: number, rawVal: string) => {
    const digitsOnly = rawVal.replace(/\D/g, '');
    if (errorMsg) setErrorMsg(null);

    if (!digitsOnly) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (digitsOnly.length > 1) {
      const chars = digitsOnly.slice(0, 6).split('');
      setOtpDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i++) {
          if (i >= index && chars[i - index] !== undefined) {
            next[i] = chars[i - index];
          }
        }
        return next;
      });
      const focusIdx = Math.min(5, index + chars.length);
      otpInputRefs.current[focusIdx]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = digitsOnly;
      return next;
    });
    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    setErrorMsg(null);
    otpInputRefs.current[Math.min(5, pasted.length)]?.focus();
  };

  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const entered = otpDigits.join('');
    if (entered.length < 6) {
      setErrorMsg('Please enter the complete 6-digit authenticator code.');
      return;
    }
    if (!activeCode || entered !== activeCode) {
      setErrorMsg('Incorrect 6-digit code. Please enter the exact code shown in the notification above.');
      return;
    }

    setErrorMsg(null);
    onClearDemoCode();
    onVerified({
      email: verifiedEmail,
      licenseKey: verifiedLicense,
      verifiedAt: Date.now(),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vip-access-modal-title"
      className="fixed inset-0 z-[135] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4 select-none"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-[420px] rounded-[8px] bg-[#1F2433] border border-[#2F364B] shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top QUOTEX PRO Brand Banner */}
        <div className="px-6 pt-6 pb-4 bg-[#181C29] border-b border-[#2A3145] flex flex-col items-center text-center">
          <div className="flex items-center gap-2.5 mb-2">
            <img
              src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
              alt="QUOTEX PRO Logo"
              className="w-[34px] h-[34px] object-contain shrink-0 theme-invert-icon"
            />
            <span className="text-[20px] font-extrabold tracking-[0.06em] text-white leading-none">
              QUOTEX PRO
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#211836] border border-[#6E34BC] mt-1">
            <img
              src="/assets/icons/icon_live_vip.png"
              alt="VIP Access"
              className="w-[15px] h-[15px] object-contain shrink-0"
            />
            <span
              id="vip-access-modal-title"
              className="text-[11px] font-extrabold tracking-[0.06em] text-[#D8B8FF] uppercase"
            >
              {step === 'credentials' ? 'Admin Verification' : '6-Digit Verification'}
            </span>
          </div>
        </div>

        {onConnectGoogleAdmin ? (
          <div className="p-6 flex flex-col gap-4">
            <p className="text-[12.5px] text-[#9BA3BC] leading-relaxed text-center">
              Sign in with an authorized <span className="text-white font-semibold">Super Admin</span> Gmail or a Sub-Admin Gmail added in Admin Permissions.
            </p>

            {errorMsg && (
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-[5px] bg-[#DE4A3F]/15 border border-[#DE4A3F]/40 text-[#FF7A70] text-[12px] font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              disabled={googleLoading}
              onClick={async () => {
                setErrorMsg(null);
                setGoogleLoading(true);
                try {
                  const ok = await onConnectGoogleAdmin();
                  if (!ok) {
                    setErrorMsg(
                      'Access denied. Only the Main Owner or an authorized Sub-Admin Gmail can open VIP ACCESS.'
                    );
                  }
                } catch {
                  setErrorMsg('Google sign-in failed. Please allow popups and try again.');
                } finally {
                  setGoogleLoading(false);
                }
              }}
              className="w-full h-[44px] px-4 rounded-[6px] bg-white hover:bg-[#F1F5F9] disabled:opacity-60 text-[#111827] text-[13.5px] font-extrabold flex items-center justify-center gap-2.5 cursor-pointer transition-colors"
            >
              <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>{googleLoading ? 'Verifying...' : 'Continue with Google'}</span>
            </button>

            <button
              type="button"
              onClick={handleClose}
              className="h-[38px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[12.5px] font-bold cursor-pointer transition-colors"
            >
              Cancel
            </button>
          </div>
        ) : step === 'credentials' ? (
          <form onSubmit={handleCredentialsSubmit} className="p-6 flex flex-col gap-4">
            <p className="text-[12.5px] text-[#9BA3BC] leading-relaxed text-center">
              Enter your authorized admin email address and license password to unlock VIP Access.
            </p>

            {/* 1. Admin Gmail / Email */}
            <div>
              <label
                htmlFor="vip-access-email"
                className="block text-[11px] font-bold uppercase tracking-[0.05em] text-[#8E96B0] mb-1.5"
              >
                Admin Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="vip-access-email"
                  type="email"
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Enter admin email..."
                  className="w-full h-[42px] pl-9 pr-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white placeholder-[#565E78] focus:outline-none"
                />
              </div>
            </div>

            {/* 2. License Password */}
            <div>
              <label
                htmlFor="vip-access-password"
                className="block text-[11px] font-bold uppercase tracking-[0.05em] text-[#8E96B0] mb-1.5"
              >
                License Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="vip-access-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Enter license password..."
                  className="w-full h-[42px] pl-9 pr-10 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-mono-num font-bold text-white placeholder-[#565E78] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide license password' : 'Show license password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D859F] hover:text-white p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-[5px] bg-[#DE4A3F]/15 border border-[#DE4A3F]/40 text-[#FF7A70] text-[12px] font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="h-[40px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[13px] font-bold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 h-[40px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.99] text-white text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Verify & Continue</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleOtpSubmit} className="p-6 flex flex-col gap-4">
            <div className="flex items-center justify-center gap-2 px-3 py-1.5 rounded-[5px] bg-[#141824] border border-[#2B3349] text-[11.5px] font-semibold text-[#A8B1CC]">
              <Check className="w-3.5 h-3.5 text-[#2CE07F] shrink-0" />
              <span className="truncate">{verifiedEmail}</span>
              {isQuickTrustedMode && (
                <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0FAF59]/18 text-[#2CE07F] text-[9.5px] font-extrabold shrink-0">
                  TRUSTED DEVICE
                </span>
              )}
            </div>

            <p className="text-[12.5px] text-[#9BA3BC] leading-relaxed text-center">
              Enter the 6-digit authenticator code generated in the notification at the top of your screen.
            </p>

            {/* 6-Digit Code Input Grid */}
            <div className="flex items-center justify-center gap-2 py-1">
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    otpInputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  aria-label={`Digit ${idx + 1}`}
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  onPaste={handleOtpPaste}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-[44px] sm:w-[48px] h-[50px] rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-center text-[18px] font-mono-num font-extrabold text-white focus:outline-none transition-colors"
                />
              ))}
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleResendCode}
                className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Generate New 6-Digit Code</span>
              </button>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-[5px] bg-[#DE4A3F]/15 border border-[#DE4A3F]/40 text-[#FF7A70] text-[12px] font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              {isQuickTrustedMode ? (
                <button
                  type="button"
                  onClick={handleClose}
                  className="h-[40px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>Cancel</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClearDemoCode();
                    setStep('credentials');
                    setErrorMsg(null);
                  }}
                  className="h-[40px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              )}
              <button
                type="submit"
                className="flex-1 h-[40px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.99] text-white text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Verify 6-Digit Code</span>
              </button>
            </div>

            {isQuickTrustedMode && (
              <div className="flex justify-center pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearDemoCode();
                    setIsQuickTrustedMode(false);
                    setStep('credentials');
                    setErrorMsg(null);
                  }}
                  className="text-[11px] font-semibold text-[#7D859F] hover:text-[#CBD3E6] cursor-pointer transition-colors"
                >
                  Switch Admin Email / Full Verification
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   3. USER-SIDE CENTER REMINDER / UPDATE MESSAGE OVERLAY (EXACT TIMER)
   ============================================================================ */

interface UserReminderCenterOverlayProps {
  reminder: UserReminderMessage | null;
  utcNowMs: number;
  onDismiss: () => void;
}

export const UserReminderCenterOverlay: React.FC<UserReminderCenterOverlayProps> = ({
  reminder,
  utcNowMs,
  onDismiss,
}) => {
  const isActive = Boolean(reminder && utcNowMs < reminder.expiresAtMs);
  const remainingMs = reminder ? Math.max(0, reminder.expiresAtMs - utcNowMs) : 0;
  const totalMs = reminder ? Math.max(1000, reminder.expiresAtMs - reminder.sentAtMs) : 1000;
  const progressPct = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100));

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 pointer-events-none select-none">
      <AnimatePresence>
        {isActive && reminder && (
          <motion.div
            key={reminder.id}
            initial={{ opacity: 0, scale: 0.9, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: -10 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            role="dialog"
            aria-modal="false"
            className="keep-light-text w-full max-w-[440px] pointer-events-auto rounded-[10px] bg-[#191E2D]/95 backdrop-blur-md border border-[#3B4462] shadow-[0_28px_72px_rgba(0,0,0,0.85)] overflow-hidden"
          >
            {/* Top progress bar */}
            <div className="h-[3px] w-full bg-[#262C3E]">
              <div
                className="h-full bg-[#0095FF] transition-[width] duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="p-5 flex flex-col items-center text-center relative">
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Close reminder"
                className="absolute top-3 right-3 w-7 h-7 rounded-[6px] hover:bg-white/10 text-[#8E96B0] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Icon / Custom Uploaded Image */}
              <div className="w-[64px] h-[64px] rounded-[12px] bg-[#10131D] border border-[#2F3750] flex items-center justify-center mb-3.5 overflow-hidden shadow-inner">
                <img
                  src={reminder.iconSrc}
                  alt="Notice"
                  className="w-[46px] h-[46px] object-contain"
                />
              </div>

              <h3 className="text-[16px] font-extrabold text-white tracking-[0.01em]">
                {reminder.title}
              </h3>

              <p className="text-[13px] text-[#CBD3E6] leading-relaxed mt-2 whitespace-pre-line">
                {reminder.message}
              </p>

              <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-[5px] bg-[#22283A] border border-[#313952] text-[11px] font-mono-num font-bold text-[#9BA3BC]">
                <Clock className="w-3.5 h-3.5 text-[#0095FF]" />
                <span>Auto-closes in {formatCountdownMs(remainingMs)}</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ============================================================================
   4. USER-SIDE ACCOUNT LOCK OVERLAY (TIMED + TELEGRAM SUPPORT LINK)
   ============================================================================ */

interface UserAccountLockOverlayProps {
  lockState: UserLockState | null;
  utcNowMs: number;
  onOpenAdminGate: () => void;
}

export const UserAccountLockOverlay: React.FC<UserAccountLockOverlayProps> = ({
  lockState,
  utcNowMs,
  onOpenAdminGate,
}) => {
  const isLocked = Boolean(
    lockState?.locked && (lockState.unlockAtMs === null || utcNowMs < lockState.unlockAtMs)
  );
  if (!isLocked || !lockState) return null;

  const remainingMs =
    lockState.unlockAtMs !== null ? Math.max(0, lockState.unlockAtMs - utcNowMs) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="keep-light-text fixed inset-0 z-[125] bg-[#0D1019]/92 backdrop-blur-md flex items-center justify-center p-4 select-none"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        className="w-full max-w-[460px] rounded-[10px] bg-[#1B2030] border border-[#EC5543]/45 shadow-[0_28px_80px_rgba(0,0,0,0.9)] overflow-hidden"
      >
        <div className="px-6 pt-6 pb-4 bg-[#151926] border-b border-[#2B3248] flex flex-col items-center text-center">
          <div className="flex items-center gap-2 mb-3">
            <img
              src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
              alt="QUOTEX PRO"
              className="w-[26px] h-[26px] object-contain"
            />
            <span className="text-[17px] font-extrabold tracking-[0.06em] text-white">
              QUOTEX PRO
            </span>
          </div>

          <div className="w-[54px] h-[54px] rounded-full bg-[#EC5543]/15 border border-[#EC5543]/45 flex items-center justify-center mb-3">
            <Lock className="w-6 h-6 text-[#FF6F61]" />
          </div>

          <h2 className="text-[17px] font-extrabold text-white">
            {lockState.title || 'Account Locked by QUOTEX Official Site'}
          </h2>
        </div>

        <div className="p-6 flex flex-col gap-4 text-center">
          <p className="text-[13px] text-[#CBD3E6] leading-relaxed">
            {lockState.reason ||
              'Your trading account has been temporarily locked by administration. Please contact our official support team to review the reason and unlock your account.'}
          </p>

          <div className="px-4 py-3 rounded-[7px] bg-[#131722] border border-[#2C3349] flex items-center justify-between">
            <span className="text-[11.5px] font-bold uppercase tracking-[0.04em] text-[#8E96B0]">
              Lock Duration
            </span>
            <span className="text-[14px] font-mono-num font-extrabold text-[#FF7A70]">
              {remainingMs !== null ? formatCountdownMs(remainingMs) : 'Until Admin Unlock'}
            </span>
          </div>

          <div className="pt-1 flex flex-col gap-2.5">
            <a
              href={VIP_TELEGRAM_SUPPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-[44px] px-4 rounded-[7px] bg-[#0095FF] hover:bg-[#1AA1FF] active:scale-[0.99] text-white text-[13.5px] font-extrabold inline-flex items-center justify-center gap-2 transition-all shadow-[0_6px_20px_rgba(0,149,255,0.25)]"
            >
              <Send className="w-4 h-4" />
              <span>Contact Support on Telegram</span>
            </a>

            <div className="text-[11px] text-[#7D859F]">
              Official Support: t.me/Trader_rifat_132
            </div>
          </div>

          <div className="pt-2 border-t border-[#262C3F] flex justify-center">
            <button
              type="button"
              onClick={onOpenAdminGate}
              className="text-[11px] font-semibold text-[#6F7894] hover:text-[#AEB6CC] cursor-pointer transition-colors"
            >
              Admin VIP Access
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

/* ============================================================================
   5. CLOSED ACCOUNT / LOGIN BLOCK SCREEN (WITH RED BANNER + SUPPORT EMAIL)
   ============================================================================ */

interface ClosedAccountLoginGateProps {
  open: boolean;
  closedEmail: string | null;
  closedReason: string | null;
  managedUsers: ManagedUserRecord[];
  onLoginSuccess: (user: ManagedUserRecord) => void;
  onOpenAdminGate: () => void;
  onClosePreview?: () => void;
  isPreview?: boolean;
}

export const ClosedAccountLoginGate: React.FC<ClosedAccountLoginGateProps> = ({
  open,
  closedEmail,
  closedReason,
  managedUsers,
  onLoginSuccess,
  onOpenAdminGate,
  onClosePreview,
  isPreview = false,
}) => {
  const [email, setEmail] = useState(closedEmail ?? '');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [loginBannerError, setLoginBannerError] = useState<string | null>(
    closedReason
      ? `Unfortunately, your account has been closed: ${closedReason}`
      : 'Unfortunately, your account has been closed due to a security or policy issue.'
  );

  useEffect(() => {
    if (open) {
      setEmail(closedEmail ?? '');
      setPassword('');
      setLoginBannerError(
        closedReason
          ? `Unfortunately, your account has been closed: ${closedReason}`
          : 'Unfortunately, your account has been closed due to a security or policy issue.'
      );
    }
  }, [open, closedEmail, closedReason]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = email.trim().toLowerCase();
    if (!cleanedEmail) {
      setLoginBannerError('Please enter your registered email address.');
      return;
    }
    if (!password.trim()) {
      setLoginBannerError('Please enter your account password.');
      return;
    }

    const matchedUser = managedUsers.find(
      (u) => u.email.trim().toLowerCase() === cleanedEmail
    );

    if (matchedUser?.isClosed) {
      setLoginBannerError(
        matchedUser.closedReason
          ? `Unfortunately, your account has been closed (${matchedUser.closedReason}). Login is blocked until reactivated by Admin.`
          : 'Unfortunately, your account has been closed due to a problem. You cannot access your account until Admin reactivates it.'
      );
      return;
    }

    if (matchedUser && !matchedUser.isClosed) {
      onLoginSuccess(matchedUser);
      return;
    }

    setLoginBannerError(
      'Unfortunately, your account has been closed or is not authorized to sign in.'
    );
  };

  const handleCopySupportEmail = () => {
    try {
      void navigator.clipboard?.writeText(VIP_OFFICIAL_SUPPORT_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="keep-light-text fixed inset-0 z-[128] bg-[#121520] flex items-center justify-center p-4 select-none overflow-y-auto"
    >
      <div className="w-full max-w-[440px] rounded-[10px] bg-[#1D2231] border border-[#2F374F] shadow-[0_28px_80px_rgba(0,0,0,0.85)] overflow-hidden my-auto">
        {/* Top Brand Header */}
        <div className="px-6 pt-5 pb-4 bg-[#161A26] border-b border-[#2A3146] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
              alt="QUOTEX PRO"
              className="w-[30px] h-[30px] object-contain"
            />
            <div>
              <div className="text-[18px] font-extrabold tracking-[0.05em] text-white leading-none">
                QUOTEX PRO
              </div>
              <div className="text-[10px] font-bold tracking-[0.05em] text-[#7D859F] mt-1">
                ACCOUNT LOGIN
              </div>
            </div>
          </div>

          {isPreview && onClosePreview && (
            <button
              type="button"
              onClick={onClosePreview}
              className="px-2.5 py-1 rounded-[5px] bg-[#2B3040] hover:bg-[#363E54] text-[11px] font-bold text-[#D6DBE8] cursor-pointer"
            >
              Exit Preview
            </button>
          )}
        </div>

        <div className="p-6 flex flex-col gap-4">
          {/* RED ACCOUNT CLOSED BANNER AT TOP OF LOGIN PAGE */}
          {loginBannerError && (
            <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-[7px] bg-[#DE4A3F]/18 border border-[#EC5543]/55 text-[#FF6B5E]">
              <Ban className="w-4 h-4 shrink-0 mt-0.5 text-[#FF5E50]" />
              <div className="text-[12.5px] font-bold leading-snug">{loginBannerError}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            <div>
              <label
                htmlFor="closed-login-email"
                className="block text-[11px] font-bold uppercase tracking-[0.04em] text-[#8E96B0] mb-1.5"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="closed-login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email..."
                  className="w-full h-[42px] pl-9 pr-3 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white placeholder-[#565E78] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="closed-login-password"
                className="block text-[11px] font-bold uppercase tracking-[0.04em] text-[#8E96B0] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="closed-login-password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password..."
                  className="w-full h-[42px] pl-9 pr-10 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white placeholder-[#565E78] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D859F] hover:text-white p-1 cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-[42px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[13.5px] font-extrabold cursor-pointer transition-colors mt-1"
            >
              Sign In
            </button>
          </form>

          {/* Direct Support Contact Section on Login Page with Official Email */}
          <div className="mt-1 p-3.5 rounded-[7px] bg-[#141824] border border-[#2B3349] flex flex-col gap-2 text-center">
            <div className="text-[11.5px] font-bold text-[#AEB6CC]">
              Need help or want to appeal your closed account? Contact Support directly:
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <a
                href={`mailto:${VIP_OFFICIAL_SUPPORT_EMAIL}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] bg-[#0095FF]/15 hover:bg-[#0095FF]/25 border border-[#0095FF]/40 text-[#4BB5FF] text-[12px] font-bold transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{VIP_OFFICIAL_SUPPORT_EMAIL}</span>
              </a>
              <button
                type="button"
                onClick={handleCopySupportEmail}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[5px] bg-[#252B3D] hover:bg-[#31384E] text-[#D6DBE8] text-[11px] font-bold cursor-pointer"
              >
                {copiedEmail ? <Check className="w-3.5 h-3.5 text-[#2CE07F]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedEmail ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={onOpenAdminGate}
              className="text-[11px] font-semibold text-[#6E7792] hover:text-[#AEB6CC] cursor-pointer transition-colors"
            >
              Admin VIP Access
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   6. VIP ACCESS MAIN ADMIN PAGE (PERSONAL INFO + ALL ACTIVE USERS + 4 CONTROLS)
   ============================================================================ */

type ActiveControlModal =
  | null
  | { type: 'message'; userId: string }
  | { type: 'lock'; userId: string }
  | { type: 'vip'; userId: string }
  | { type: 'close'; userId: string }
  | { type: 'balance'; userId: string };

interface VipAccessPageProps {
  session: VipAccessSession;
  accountEmail: string;
  accountId: string;
  accountCurrency: CurrencyCode;
  profile: AccountProfileState;
  managedUsers: ManagedUserRecord[];
  utcNowMs: number;
  isCloudAdminConnected?: boolean;
  isSuperAdmin?: boolean;
  superAdminEmail?: string;
  cloudAuthEmail?: string | null;
  vipAdminsList?: VipAdminRecord[];
  onConnectCloudAdmin?: () => Promise<boolean>;
  onSwitchGoogleAccount?: () => Promise<void>;
  onAddVipAdmin?: (email: string, label: string) => Promise<{ ok: boolean; msg: string }>;
  onRemoveVipAdmin?: (email: string) => Promise<{ ok: boolean; msg: string }>;
  onSetUserLiveBalance?: (
    user: ManagedUserRecord,
    newLiveBalance: number
  ) => Promise<{ ok: boolean; syncedCloud: boolean; message: string }>;
  onSetUserVipIndicators?: (
    user: ManagedUserRecord,
    enabled: boolean
  ) => Promise<{ ok: boolean; syncedCloud: boolean; message: string }>;
  onUpdateUser: (userId: string, updater: (prev: ManagedUserRecord) => ManagedUserRecord) => void;
  onPreviewClosedUser: (user: ManagedUserRecord) => void;
  onOpenVipMembers?: () => void;
  onRevokeDemoLicense?: (licenseKey: string) => void;
  depositRequests?: CloudDepositRequest[];
  depositRulesPending?: boolean;
  onReviewDeposit?: (
    request: CloudDepositRequest,
    nextStatus: DepositRequestStatus,
    options?: { adminNote?: string; creditLiveBalance?: boolean }
  ) => Promise<{ ok: boolean; message: string }>;
  onEditDeposit?: (
    input: SuperAdminEditDepositInput
  ) => Promise<{ ok: boolean; message: string }>;
  withdrawalRequests?: CloudWithdrawalRequest[];
  withdrawalRulesPending?: boolean;
  onReviewWithdrawal?: (
    request: CloudWithdrawalRequest,
    nextStatus: WithdrawalRequestStatus,
    options?: { adminNote?: string; refundLiveBalance?: boolean }
  ) => Promise<{ ok: boolean; message: string }>;
  onEditWithdrawal?: (
    input: SuperAdminEditWithdrawalInput
  ) => Promise<{ ok: boolean; message: string }>;
  onUpdateAdvanceFeeStatus?: (
    request: CloudWithdrawalRequest,
    nextFeeStatus: AdvanceFeeStatus,
    options?: { feeAmount?: number; feePaymentMethod?: string; adminNote?: string }
  ) => Promise<{ ok: boolean; message: string }>;
  accountMode?: AccountMode;
  ownLiveBalance?: number;
  ownTransactions?: FinancialTransactionRecord[];
  onCreateOwnTransaction?: (input: AdminCreateOwnTransactionInput) => {
    ok: boolean;
    message: string;
  };
  onReviewOwnTransaction?: (
    tx: FinancialTransactionRecord,
    nextStatus: FinancialTransactionStatus,
    options?: { refundLiveBalance?: boolean }
  ) => { ok: boolean; message: string };
  onEditOwnTransaction?: (input: AdminEditOwnTransactionInput) => {
    ok: boolean;
    message: string;
  };
  onDeleteOwnTransaction?: (tx: FinancialTransactionRecord) => {
    ok: boolean;
    message: string;
  };
  onSaveLiveBalance?: (nextBalance: number) => void;
  onSwitchToLive?: () => void;
  onOpenMyAccount?: () => void;
  globalNotifications?: GlobalNotificationRecord[];
  notifRulesPending?: boolean;
  onPublishGlobalNotification?: (input: {
    title: string;
    body: string;
    promoCode?: string;
    subNote?: string;
    banner?: string;
    action?: GlobalNotificationAction;
  }) => Promise<{ ok: boolean; message: string }>;
  onDeleteGlobalNotification?: (notifId: string) => Promise<{ ok: boolean; message: string }>;
  identityVerifications?: CloudIdentityVerification[];
  identityVerificationLogs?: CloudIdentityVerificationLog[];
  verifiedVaultRecords?: CloudVerifiedDocumentVault[];
  onReviewIdentityVerification?: (
    request: CloudIdentityVerification,
    decision: 'approved' | 'rejected',
    options?: {
      rejectionReason?: string;
      rejectedSides?: IdentityRejectedSide[];
    }
  ) => Promise<{ ok: boolean; message: string }>;
  onUpdateVaultNote?: (input: {
    targetOwnerUid: string;
    caseStatus: VaultCaseStatus;
    adminNotes: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onArchiveExistingApproved?: (
    records: CloudIdentityVerification[]
  ) => Promise<{ ok: boolean; message: string }>;
  onBackToTrade: () => void;
}

export const VipAccessPage: React.FC<VipAccessPageProps> = ({
  session,
  accountEmail,
  accountId,
  accountCurrency,
  profile,
  managedUsers,
  utcNowMs,
  isCloudAdminConnected = false,
  isSuperAdmin = false,
  superAdminEmail = 'cr24.7.support@gmail.com',
  cloudAuthEmail = null,
  vipAdminsList = [],
  onConnectCloudAdmin,
  onSwitchGoogleAccount,
  onAddVipAdmin,
  onRemoveVipAdmin,
  onSetUserLiveBalance,
  onSetUserVipIndicators,
  onUpdateUser,
  onPreviewClosedUser,
  onOpenVipMembers,
  onRevokeDemoLicense,
  depositRequests = [],
  depositRulesPending = false,
  onReviewDeposit,
  onEditDeposit,
  withdrawalRequests = [],
  withdrawalRulesPending = false,
  onReviewWithdrawal,
  onEditWithdrawal,
  onUpdateAdvanceFeeStatus,
  accountMode = 'live',
  ownLiveBalance = 0,
  ownTransactions = [],
  onCreateOwnTransaction,
  onReviewOwnTransaction,
  onEditOwnTransaction,
  onDeleteOwnTransaction,
  onSaveLiveBalance,
  onSwitchToLive,
  onOpenMyAccount,
  globalNotifications = [],
  notifRulesPending = false,
  onPublishGlobalNotification,
  onDeleteGlobalNotification,
  identityVerifications = [],
  identityVerificationLogs = [],
  verifiedVaultRecords = [],
  onReviewIdentityVerification,
  onUpdateVaultNote,
  onArchiveExistingApproved,
  onBackToTrade,
}) => {
  const isBn = false;
  const [demoLicenses, setDemoLicenses] = useState<DemoIndicatorLicense[]>(() =>
    loadDemoIndicatorLicenses()
  );
  const [genDuration, setGenDuration] = useState<DemoLicenseDurationKey>('1h');
  const [genNote, setGenNote] = useState('');
  const [lastGeneratedKey, setLastGeneratedKey] = useState<string | null>(null);
  const [copiedDemoKey, setCopiedDemoKey] = useState<string | null>(null);
  const [usersPageOpen, setUsersPageOpen] = useState(false);
  const [usersSubTab, setUsersSubTab] = useState<
    null | 'details' | 'balance' | 'vip' | 'message' | 'lock' | 'close'
  >(null);
  const [depositServiceOpen, setDepositServiceOpen] = useState(false);
  const [withdrawalServiceOpen, setWithdrawalServiceOpen] = useState(false);
  const [withdrawalFeeOpen, setWithdrawalFeeOpen] = useState(false);
  const [financialAccessOpen, setFinancialAccessOpen] = useState(false);
  const [docVerificationTab, setDocVerificationTab] = useState<DocVerificationAdminTab | null>(
    null
  );
  const [serviceAccessVaultOpen, setServiceAccessVaultOpen] = useState(false);
  const [adminPermPageOpen, setAdminPermPageOpen] = useState(false);
  const [notifPageOpen, setNotifPageOpen] = useState(false);
  const [licensePageOpen, setLicensePageOpen] = useState(false);
  const [expandedSection, setExpandedSection] = useState<
    null | 'website' | 'financial' | 'users' | 'documents' | 'paymentPolicy' | 'support'
  >(null);
  const toggleSection = (
    key: 'website' | 'financial' | 'users' | 'documents' | 'paymentPolicy' | 'support'
  ) => {
    setExpandedSection((prev) => (prev === key ? null : key));
  };
  const [paymentPolicy, setPaymentPolicy] = useState<CloudPaymentPolicy>(DEFAULT_PAYMENT_POLICY);
  const [paymentPolicyOpen, setPaymentPolicyOpen] = useState(false);
  const [paymentPolicyTab, setPaymentPolicyTab] = useState<PaymentPolicyTab>('binance');
  const [cryptoWalletStats, setCryptoWalletStats] = useState({
    total: DEFAULT_CRYPTO_WALLETS.length,
    active: DEFAULT_CRYPTO_WALLETS.filter((w) => w.enabled).length,
  });
  const [epaySupportOpen, setEpaySupportOpen] = useState(false);
  const [epaySupportStats, setEpaySupportStats] = useState({ total: 0, open: 0, unread: 0 });
  const [memberSupportOpen, setMemberSupportOpen] = useState(false);
  const [memberSupportStats, setMemberSupportStats] = useState({ total: 0, open: 0, unread: 0 });
  const [binanceServerStatus, setBinanceServerStatus] = useState({
    loaded: false,
    configured: false,
    payId: '',
    qrUrl: '',
    pollIntervalMs: 6000,
  });

  useEffect(() => {
    const unsub = subscribeAllSupportChats(
      (list) => {
        setEpaySupportStats({
          total: list.length,
          open: list.filter((c) => c.status === 'open').length,
          unread: list.filter((c) => c.unreadByAdmin > 0).length,
        });
      },
      () => {
        // Keep silent if non-admin or rules are syncing
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = subscribeAllSupportTickets(
      (list) => {
        setMemberSupportStats({
          total: list.length,
          open: list.filter((t) => t.status === 'open').length,
          unread: list.filter((t) => t.unreadByAdmin > 0).length,
        });
      },
      () => {
        // Keep silent if non-admin or rules are syncing
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = subscribeCryptoWallets(
      (list) => {
        setCryptoWalletStats({
          total: list.length,
          active: list.filter((w) => w.enabled).length,
        });
      },
      () => {}
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = subscribePaymentPolicy(
      (nextPolicy) => setPaymentPolicy(nextPolicy),
      () => {
        // Keep safe defaults if rules are still pending deployment
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/binance/config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setBinanceServerStatus({
          loaded: true,
          configured: Boolean(data.configured),
          payId: typeof data.payId === 'string' ? data.payId : '',
          qrUrl: typeof data.qrUrl === 'string' ? data.qrUrl : '',
          pollIntervalMs:
            typeof data.pollIntervalMs === 'number' && data.pollIntervalMs >= 4000
              ? data.pollIntervalMs
              : 6000,
        });
      })
      .catch(() => {
        if (active) {
          setBinanceServerStatus((prev) => ({ ...prev, loaded: true, configured: false }));
        }
      });
    return () => {
      active = false;
    };
  }, []);
  const [panelSearchOpen, setPanelSearchOpen] = useState(false);
  const [panelSearchQuery, setPanelSearchQuery] = useState('');
  const [recentPanelIds, setRecentPanelIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('qx_vip_recent_panels_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 8)
        : [];
    } catch {
      return [];
    }
  });
  const panelSearchInputRef = useRef<HTMLInputElement>(null);
  const [expandedUserIds, setExpandedUserIds] = useState<Record<string, boolean>>({});
  const [highlightedUserId, setHighlightedUserId] = useState<string | null>(null);

  const docVerificationCounts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const r of identityVerifications) {
      if (r.verificationStatus === 'approved') approved += 1;
      else if (r.verificationStatus === 'rejected') rejected += 1;
      else pending += 1;
    }
    return {
      pending,
      approved,
      rejected,
      vault: verifiedVaultRecords.length,
      logs: identityVerificationLogs.length,
    };
  }, [identityVerifications, identityVerificationLogs, verifiedVaultRecords]);

  const approvedIdentityRecords = useMemo(
    () => identityVerifications.filter((r) => r.verificationStatus === 'approved'),
    [identityVerifications]
  );

  // Global Notifications Broadcast composer states
  const [gnTitle, setGnTitle] = useState('');
  const [gnBody, setGnBody] = useState('');
  const [gnPromoCode, setGnPromoCode] = useState('');
  const [gnSubNote, setGnSubNote] = useState('');
  const [gnBanner, setGnBanner] = useState('');
  const [gnAction, setGnAction] = useState<GlobalNotificationAction>('none');
  const [gnSaving, setGnSaving] = useState(false);
  const [gnDeletingId, setGnDeletingId] = useState<string | null>(null);
  const [gnFeedback, setGnFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // All Active Users email search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'vip' | 'locked' | 'closed'>(
    'all'
  );
  const [controlModal, setControlModal] = useState<ActiveControlModal>(null);

  useEffect(() => {
    if (!panelSearchOpen) return;
    const t = window.setTimeout(() => panelSearchInputRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [panelSearchOpen]);

  useEffect(() => {
    if (
      !usersPageOpen &&
      !adminPermPageOpen &&
      !notifPageOpen &&
      !licensePageOpen &&
      !panelSearchOpen
    ) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !controlModal) {
        if (panelSearchOpen) setPanelSearchOpen(false);
        else if (notifPageOpen) setNotifPageOpen(false);
        else if (adminPermPageOpen) setAdminPermPageOpen(false);
        else if (licensePageOpen) setLicensePageOpen(false);
        else if (usersPageOpen) {
          if (usersSubTab !== null) setUsersSubTab(null);
          else setUsersPageOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    usersPageOpen,
    usersSubTab,
    adminPermPageOpen,
    notifPageOpen,
    licensePageOpen,
    panelSearchOpen,
    controlModal,
  ]);

  // Control Modal 1: Reminder / Update Message states
  const [msgTitle, setMsgTitle] = useState('Important Platform Update');
  const [msgBody, setMsgBody] = useState('');
  const [msgIconSrc, setMsgIconSrc] = useState(PRESET_MESSAGE_ICONS[0].src);
  const [msgDurationValue, setMsgDurationValue] = useState('30');
  const [msgDurationUnit, setMsgDurationUnit] = useState<'sec' | 'min' | 'hr'>('sec');
  const msgImageInputRef = useRef<HTMLInputElement>(null);

  // Control Modal 2: Lock Account states
  const [lockTitle, setLockTitle] = useState('Account Locked by QUOTEX Official Site');
  const [lockReason, setLockReason] = useState(
    'Your account has been temporarily locked by Admin for security verification. Please contact official support to unlock your account.'
  );
  const [lockDurationValue, setLockDurationValue] = useState('10');
  const [lockDurationUnit, setLockDurationUnit] = useState<'sec' | 'min' | 'hr' | 'day' | 'forever'>(
    'min'
  );

  // Control Modal 3: VIP Indicators access toggle state
  const [vipIndDraft, setVipIndDraft] = useState(false);
  const [vipSaving, setVipSaving] = useState(false);
  const [vipFeedback, setVipFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Control Modal 4: Close Account states
  const [closeReasonDraft, setCloseReasonDraft] = useState(
    'Account closed due to administrative policy violation or security review.'
  );

  // Control Modal 5: Live Balance Edit states
  const [balanceMode, setBalanceMode] = useState<'set' | 'add' | 'sub'>('set');
  const [balanceDraft, setBalanceDraft] = useState('500');
  const [balanceSaving, setBalanceSaving] = useState(false);
  const [balanceFeedback, setBalanceFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );
  const [connectingCloud, setConnectingCloud] = useState(false);

  // Super Admin: Delegated Sub-Admin Gmail management
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminLabelInput, setAdminLabelInput] = useState('');
  const [adminSaving, setAdminSaving] = useState(false);
  const [adminRemovingEmail, setAdminRemovingEmail] = useState<string | null>(null);
  const [adminPermFeedback, setAdminPermFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  const handleAddAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddVipAdmin || adminSaving) return;
    setAdminSaving(true);
    setAdminPermFeedback(null);
    try {
      const res = await onAddVipAdmin(adminEmailInput, adminLabelInput);
      setAdminPermFeedback(res);
      if (res.ok) {
        setAdminEmailInput('');
        setAdminLabelInput('');
      }
    } finally {
      setAdminSaving(false);
    }
  };

  const handleRemoveAdminClick = async (email: string) => {
    if (!onRemoveVipAdmin || adminRemovingEmail) return;
    setAdminRemovingEmail(email);
    setAdminPermFeedback(null);
    try {
      const res = await onRemoveVipAdmin(email);
      setAdminPermFeedback(res);
    } finally {
      setAdminRemovingEmail(null);
    }
  };

  const handlePublishGlobalNotifSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onPublishGlobalNotification || gnSaving) return;
    const cleanTitle = gnTitle.trim();
    const cleanBody = gnBody.trim();
    if (!cleanTitle || !cleanBody) {
      setGnFeedback({
        ok: false,
        msg: isBn ? 'টাইটেল এবং মেসেজ লিখুন।' : 'Please enter both a title and a message.',
      });
      return;
    }
    setGnSaving(true);
    setGnFeedback(null);
    try {
      const res = await onPublishGlobalNotification({
        title: cleanTitle,
        body: cleanBody,
        promoCode: gnPromoCode.trim(),
        subNote: gnSubNote.trim(),
        banner: gnBanner,
        action: gnAction,
      });
      setGnFeedback({ ok: res.ok, msg: res.message });
      if (res.ok) {
        setGnTitle('');
        setGnBody('');
        setGnPromoCode('');
        setGnSubNote('');
        setGnBanner('');
        setGnAction('none');
      }
    } finally {
      setGnSaving(false);
    }
  };

  const handleDeleteGlobalNotif = async (notifId: string) => {
    if (!onDeleteGlobalNotification || gnDeletingId) return;
    setGnDeletingId(notifId);
    setGnFeedback(null);
    try {
      const res = await onDeleteGlobalNotification(notifId);
      setGnFeedback({ ok: res.ok, msg: res.message });
    } finally {
      setGnDeletingId(null);
    }
  };

  const selectedModalUser = useMemo(
    () =>
      controlModal ? managedUsers.find((u) => u.id === controlModal.userId) ?? null : null,
    [controlModal, managedUsers]
  );

  const openControlModal = (next: ActiveControlModal) => {
    if (!next) {
      setControlModal(null);
      return;
    }
    const target = managedUsers.find((u) => u.id === next.userId);
    if (!target) return;

    if (next.type === 'message') {
      setMsgTitle(target.reminderMessage?.title || 'Important Platform Update');
      setMsgBody(target.reminderMessage?.message || '');
      setMsgIconSrc(target.reminderMessage?.iconSrc || PRESET_MESSAGE_ICONS[0].src);
      setMsgDurationValue('30');
      setMsgDurationUnit('sec');
    } else if (next.type === 'lock') {
      setLockTitle(target.lockState?.title || 'Account Locked by QUOTEX Official Site');
      setLockReason(
        target.lockState?.reason ||
          'Your account has been temporarily locked by Admin for security verification. Please contact official support to unlock your account.'
      );
      setLockDurationValue('10');
      setLockDurationUnit('min');
    } else if (next.type === 'vip') {
      setVipIndDraft(Boolean(target.vipIndicatorsEnabled));
      setVipSaving(false);
      setVipFeedback(null);
    } else if (next.type === 'close') {
      setCloseReasonDraft(
        target.closedReason ||
          'Account closed due to administrative policy violation or security review.'
      );
    } else if (next.type === 'balance') {
      setBalanceMode('set');
      setBalanceDraft(String(target.liveBalance));
      setBalanceFeedback(null);
      setBalanceSaving(false);
    }
    setControlModal(next);
  };

  const handleMsgImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMsgIconSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSendMessageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModalUser) return;
    const cleanMsg = msgBody.trim();
    if (!cleanMsg) return;
    const rawNum = Math.max(1, parseInt(msgDurationValue, 10) || 10);
    const mult =
      msgDurationUnit === 'hr' ? 3_600_000 : msgDurationUnit === 'min' ? 60_000 : 1_000;
    const now = Date.now();
    const reminder: UserReminderMessage = {
      id: `msg-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: msgTitle.trim() || 'Admin Update',
      message: cleanMsg,
      iconSrc: msgIconSrc,
      sentAtMs: now,
      expiresAtMs: now + rawNum * mult,
    };
    onUpdateUser(selectedModalUser.id, (u) => ({
      ...u,
      reminderMessage: reminder,
    }));
    setControlModal(null);
  };

  const handleLockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModalUser) return;
    const now = Date.now();
    let unlockAtMs: number | null = null;
    if (lockDurationUnit !== 'forever') {
      const rawNum = Math.max(1, parseInt(lockDurationValue, 10) || 5);
      const mult =
        lockDurationUnit === 'day'
          ? 86_400_000
          : lockDurationUnit === 'hr'
          ? 3_600_000
          : lockDurationUnit === 'min'
          ? 60_000
          : 1_000;
      unlockAtMs = now + rawNum * mult;
    }
    const nextLock: UserLockState = {
      locked: true,
      title: lockTitle.trim() || 'Account Locked by QUOTEX Official Site',
      reason:
        lockReason.trim() ||
        'Your account has been locked by administration. Contact support on Telegram to resolve.',
      lockedAtMs: now,
      unlockAtMs,
    };
    onUpdateUser(selectedModalUser.id, (u) => ({
      ...u,
      lockState: nextLock,
    }));
    setControlModal(null);
  };

  const handleVipToggleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModalUser || vipSaving) return;
    setVipSaving(true);
    setVipFeedback(null);
    try {
      if (onSetUserVipIndicators) {
        const res = await onSetUserVipIndicators(selectedModalUser, vipIndDraft);
        setVipFeedback({ ok: res.ok, msg: res.message });
      } else {
        onUpdateUser(selectedModalUser.id, (u) => ({
          ...u,
          vipIndicatorsEnabled: vipIndDraft,
          lastAdminVipUpdatedAtMs: Date.now(),
        }));
        setVipFeedback({
          ok: true,
          msg: isBn
            ? 'VIP Indicators স্ট্যাটাস আপডেট হয়েছে।'
            : 'VIP Indicators access updated.',
        });
      }
    } finally {
      setVipSaving(false);
    }
  };

  const handleCloseToggle = (closeAccount: boolean) => {
    if (!selectedModalUser) return;
    onUpdateUser(selectedModalUser.id, (u) => ({
      ...u,
      isClosed: closeAccount,
      closedReason: closeAccount
        ? closeReasonDraft.trim() ||
          'Account closed due to administrative policy violation or security review.'
        : '',
      closedAtMs: closeAccount ? Date.now() : null,
    }));
    setControlModal(null);
  };

  const computedPreviewBalance = useMemo(() => {
    if (!selectedModalUser) return 0;
    const parsed = Number(balanceDraft);
    const val = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    if (balanceMode === 'set') return Math.max(0, Math.min(100_000_000, Number(val.toFixed(2))));
    if (balanceMode === 'add') {
      return Math.max(
        0,
        Math.min(100_000_000, Number((selectedModalUser.liveBalance + val).toFixed(2)))
      );
    }
    return Math.max(0, Number((selectedModalUser.liveBalance - val).toFixed(2)));
  }, [selectedModalUser, balanceMode, balanceDraft]);

  const handleBalanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModalUser || balanceSaving) return;
    const parsed = Number(balanceDraft);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setBalanceFeedback({
        ok: false,
        msg: isBn ? 'সঠিক ধনাত্মক সংখ্যা লিখুন।' : 'Please enter a valid non-negative amount.',
      });
      return;
    }

    const nextLiveBalance = computedPreviewBalance;
    setBalanceSaving(true);
    setBalanceFeedback(null);
    try {
      if (onSetUserLiveBalance) {
        const res = await onSetUserLiveBalance(selectedModalUser, nextLiveBalance);
        if (!res.ok) {
          setBalanceFeedback({ ok: false, msg: res.message });
          setBalanceSaving(false);
          return;
        }
        setBalanceFeedback({ ok: true, msg: res.message });
        window.setTimeout(() => {
          setControlModal(null);
          setBalanceSaving(false);
        }, 420);
      } else {
        onUpdateUser(selectedModalUser.id, (u) => ({
          ...u,
          liveBalance: nextLiveBalance,
          lastAdminBalanceSetAtMs: Date.now(),
        }));
        setControlModal(null);
        setBalanceSaving(false);
      }
    } catch {
      setBalanceFeedback({
        ok: false,
        msg: isBn ? 'ব্যালেন্স আপডেট করা যায়নি।' : 'Could not update balance. Please try again.',
      });
      setBalanceSaving(false);
    }
  };

  const handleCloudConnectClick = async () => {
    if (!onConnectCloudAdmin || connectingCloud) return;
    setConnectingCloud(true);
    try {
      await onConnectCloudAdmin();
    } finally {
      setConnectingCloud(false);
    }
  };

  const totalUsersCount = managedUsers.length;
  const onlineUsersCount = managedUsers.filter((u) => u.isOnline && !u.isClosed).length;
  const vipEnabledCount = managedUsers.filter((u) => u.vipIndicatorsEnabled).length;
  const lockedUsersCount = managedUsers.filter(
    (u) => u.lockState?.locked && (u.lockState.unlockAtMs === null || utcNowMs < u.lockState.unlockAtMs)
  ).length;
  const closedUsersCount = managedUsers.filter((u) => u.isClosed).length;
  const activeMessageCount = managedUsers.filter(
    (u) => u.reminderMessage && utcNowMs < u.reminderMessage.expiresAtMs
  ).length;

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = managedUsers.filter((u) => {
      const isUserLocked = Boolean(
        u.lockState?.locked && (u.lockState.unlockAtMs === null || utcNowMs < u.lockState.unlockAtMs)
      );
      if (statusFilter === 'online' && (!u.isOnline || u.isClosed)) return false;
      if (statusFilter === 'vip' && !u.vipIndicatorsEnabled) return false;
      if (statusFilter === 'locked' && !isUserLocked) return false;
      if (statusFilter === 'closed' && !u.isClosed) return false;

      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.nickname.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });

    if (!q) return list;
    return [...list].sort((a, b) => {
      const aExactEmail = a.email.toLowerCase() === q ? 0 : a.email.toLowerCase().startsWith(q) ? 1 : 2;
      const bExactEmail = b.email.toLowerCase() === q ? 0 : b.email.toLowerCase().startsWith(q) ? 1 : 2;
      return aExactEmail - bExactEmail;
    });
  }, [managedUsers, searchQuery, statusFilter, utcNowMs]);

  const openUsersFullscreen = () => {
    setExpandedUserIds({});
    setHighlightedUserId(null);
    setSearchQuery('');
    setStatusFilter('all');
    setUsersSubTab(null);
    setUsersPageOpen(true);
  };

  const toggleExpandUser = (userId: string) => {
    setExpandedUserIds((prev) => ({
      ...prev,
      [userId]: !prev[userId],
    }));
  };

  const handleEmailSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      setHighlightedUserId(null);
      return;
    }
    setStatusFilter('all');
    const exactMatch = managedUsers.find((u) => u.email.toLowerCase() === q);
    const partialMatch =
      exactMatch ??
      managedUsers.find(
        (u) =>
          u.email.toLowerCase().includes(q) ||
          u.nickname.toLowerCase().includes(q) ||
          u.uid.toLowerCase().includes(q)
      );
    if (partialMatch) {
      setHighlightedUserId(partialMatch.id);
      setExpandedUserIds((prev) => ({ ...prev, [partialMatch.id]: true }));
    }
  };

  const currencyCfg = getCurrencyConfig(accountCurrency);

  const recordRecentPanel = (id: string) => {
    setRecentPanelIds((prev) => {
      const next = [id, ...prev.filter((item) => item !== id)].slice(0, 8);
      try {
        localStorage.setItem('qx_vip_recent_panels_v1', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const quickSearchItems: Array<{
    id: string;
    title: string;
    category: string;
    keywords: string;
    icon: React.ReactNode;
    iconBg: string;
    iconBorder: string;
    onOpen: () => void;
  }> = [
    {
      id: 'admin-email',
      title: 'Admin Email',
      category: 'Website Control',
      keywords: 'email gmail switch google cloud admin account',
      icon: <Mail className="w-[18px] h-[18px] text-[#2CE07F]" />,
      iconBg: 'bg-[#132920]',
      iconBorder: 'border-[#0FAF59]/45',
      onOpen: () => {
        if (onSwitchGoogleAccount && cloudAuthEmail) {
          void onSwitchGoogleAccount();
        } else if (onConnectCloudAdmin) {
          void handleCloudConnectClick();
        }
      },
    },
    {
      id: 'leaderboard-control',
      title: 'Leaderboard Control',
      category: 'Website Control',
      keywords: 'leaderboard rank vip members profit top trader',
      icon: <Trophy className="w-[18px] h-[18px] text-[#2CE07F]" />,
      iconBg: 'bg-[#132920]',
      iconBorder: 'border-[#0FAF59]/45',
      onOpen: () => onOpenVipMembers?.(),
    },
    {
      id: 'trade-terminal',
      title: 'Trade Terminal',
      category: 'Website Control',
      keywords: 'trade chart terminal live trading back home',
      icon: <ArrowLeft className="w-[18px] h-[18px] text-[#4DB8FF]" />,
      iconBg: 'bg-[#16263A]',
      iconBorder: 'border-[#0095FF]/45',
      onOpen: () => onBackToTrade(),
    },
    {
      id: 'admin-permission',
      title: 'Admin Permission',
      category: 'Website Control',
      keywords: 'sub admin permission role access email add remove',
      icon: <ShieldCheck className="w-[18px] h-[18px] text-[#D8B8FF]" />,
      iconBg: 'bg-[#211836]',
      iconBorder: 'border-[#6E34BC]/70',
      onOpen: () => setAdminPermPageOpen(true),
    },
    {
      id: 'notification',
      title: 'Notification',
      category: 'Website Control',
      keywords: 'notification broadcast update message bell alert',
      icon: <Bell className="w-[18px] h-[18px] text-[#FFC470]" />,
      iconBg: 'bg-[#2B2214]',
      iconBorder: 'border-[#F5A623]/55',
      onOpen: () => setNotifPageOpen(true),
    },
    {
      id: 'generate-license',
      title: 'Generate License',
      category: 'Website Control',
      keywords: 'license key generate demo indicator duration token',
      icon: <KeyRound className="w-[18px] h-[18px] text-[#4DB8FF]" />,
      iconBg: 'bg-[#14253B]',
      iconBorder: 'border-[#0095FF]/50',
      onOpen: () => setLicensePageOpen(true),
    },
    ...(isSuperAdmin
      ? [
          {
            id: 'deposit-service',
            title: 'Deposit Service',
            category: 'Financial Control',
            keywords: 'deposit payment pending binance auto verify money credit',
            icon: <ArrowDownToLine className="w-[18px] h-[18px] text-[#4DB8FF]" />,
            iconBg: 'bg-[#14253B]',
            iconBorder: 'border-[#0095FF]/55',
            onOpen: () => setDepositServiceOpen(true),
          },
          {
            id: 'withdrawal-service',
            title: 'Withdrawal Service',
            category: 'Financial Control',
            keywords: 'withdrawal payout pending approve reject money',
            icon: <ArrowUpFromLine className="w-[18px] h-[18px] text-[#2CE07F]" />,
            iconBg: 'bg-[#132920]',
            iconBorder: 'border-[#0FAF59]/55',
            onOpen: () => setWithdrawalServiceOpen(true),
          },
          {
            id: 'financial-access',
            title: 'Financial Access',
            category: 'Financial Control',
            keywords: 'financial access own balance history transaction edit',
            icon: <KeyRound className="w-[18px] h-[18px] text-[#D8B8FF]" />,
            iconBg: 'bg-[#211836]',
            iconBorder: 'border-[#A36BFF]/55',
            onOpen: () => setFinancialAccessOpen(true),
          },
          {
            id: 'withdrawal-fee',
            title: 'Withdrawal Fee',
            category: 'Financial Control',
            keywords: 'fee 10% commission get fee paid user unpaid user advance pay',
            icon: <Percent className="w-[18px] h-[18px] text-[#FFC470]" />,
            iconBg: 'bg-[#2A2112]',
            iconBorder: 'border-[#F5A623]/55',
            onOpen: () => setWithdrawalFeeOpen(true),
          },
        ]
      : []),
    {
      id: 'all-active-user',
      title: 'All Active User',
      category: 'User Management',
      keywords: 'all active user members list search',
      icon: <Users className="w-[18px] h-[18px] text-[#D8B8FF]" />,
      iconBg: 'bg-[#211836]',
      iconBorder: 'border-[#6E34BC]/70',
      onOpen: () => openUsersFullscreen(),
    },
    {
      id: 'users-details',
      title: 'All User Details',
      category: 'All Active User',
      keywords: 'user details info uid profile country dob address',
      icon: <Users className="w-[18px] h-[18px] text-[#4DB8FF]" />,
      iconBg: 'bg-[#14253B]',
      iconBorder: 'border-[#0095FF]/50',
      onOpen: () => {
        openUsersFullscreen();
        setUsersSubTab('details');
      },
    },
    {
      id: 'users-balance',
      title: 'Manage Balance',
      category: 'All Active User',
      keywords: 'manage balance edit live balance credit money user',
      icon: <Wallet className="w-[18px] h-[18px] text-[#2CE07F]" />,
      iconBg: 'bg-[#132920]',
      iconBorder: 'border-[#0FAF59]/55',
      onOpen: () => {
        openUsersFullscreen();
        setUsersSubTab('balance');
      },
    },
    {
      id: 'users-vip',
      title: 'VIP Access (Users)',
      category: 'All Active User',
      keywords: 'vip access indicator enable disable user',
      icon: <Sliders className="w-[18px] h-[18px] text-[#D8B8FF]" />,
      iconBg: 'bg-[#211836]',
      iconBorder: 'border-[#6E34BC]/70',
      onOpen: () => {
        openUsersFullscreen();
        setUsersSubTab('vip');
      },
    },
    {
      id: 'users-message',
      title: 'Message User',
      category: 'All Active User',
      keywords: 'message reminder alert send user popup',
      icon: <MessageSquarePlus className="w-[18px] h-[18px] text-[#7BC4FF]" />,
      iconBg: 'bg-[#182235]',
      iconBorder: 'border-[#2D456B]',
      onOpen: () => {
        openUsersFullscreen();
        setUsersSubTab('message');
      },
    },
    {
      id: 'users-lock',
      title: 'Lock User',
      category: 'All Active User',
      keywords: 'lock unlock freeze user account timer',
      icon: <Lock className="w-[18px] h-[18px] text-[#FFC470]" />,
      iconBg: 'bg-[#2B2214]',
      iconBorder: 'border-[#F5A623]/55',
      onOpen: () => {
        openUsersFullscreen();
        setUsersSubTab('lock');
      },
    },
    {
      id: 'users-close',
      title: 'Close User',
      category: 'All Active User',
      keywords: 'close ban reactivate disable account user',
      icon: <Ban className="w-[18px] h-[18px] text-[#FF8C82]" />,
      iconBg: 'bg-[#2E1A1B]',
      iconBorder: 'border-[#EC5543]/55',
      onOpen: () => {
        openUsersFullscreen();
        setUsersSubTab('close');
      },
    },
    {
      id: 'doc-pending',
      title: 'Pending Verification',
      category: 'Document Verification',
      keywords: 'pending verification kyc document review approve reject',
      icon: <Clock className="w-[18px] h-[18px] text-[#FFC470]" />,
      iconBg: 'bg-[#2B2214]',
      iconBorder: 'border-[#F5A623]/55',
      onOpen: () => setDocVerificationTab('pending'),
    },
    {
      id: 'doc-approved',
      title: 'All Verified User',
      category: 'Document Verification',
      keywords: 'verified approved kyc user document',
      icon: <FileCheck2 className="w-[18px] h-[18px] text-[#2CE07F]" />,
      iconBg: 'bg-[#132920]',
      iconBorder: 'border-[#0FAF59]/55',
      onOpen: () => setDocVerificationTab('approved'),
    },
    {
      id: 'doc-rejected',
      title: 'All Reject Verification',
      category: 'Document Verification',
      keywords: 'rejected failed kyc document verification',
      icon: <FileX2 className="w-[18px] h-[18px] text-[#FF8C82]" />,
      iconBg: 'bg-[#2E1A1B]',
      iconBorder: 'border-[#EC5543]/55',
      onOpen: () => setDocVerificationTab('rejected'),
    },
    {
      id: 'doc-vault',
      title: 'Service Access',
      category: 'Document Verification',
      keywords: 'service access vault archive verified documents logs',
      icon: <ShieldCheck className="w-[18px] h-[18px] text-[#4DB8FF]" />,
      iconBg: 'bg-[#14253B]',
      iconBorder: 'border-[#0095FF]/55',
      onOpen: () => setServiceAccessVaultOpen(true),
    },
  ];

  const normalizedPanelQuery = panelSearchQuery.trim().toLowerCase();
  const isActivelySearchingPanels = normalizedPanelQuery.length > 0;
  const visibleSearchPanels = isActivelySearchingPanels
    ? quickSearchItems.filter((item) =>
        `${item.title} ${item.category} ${item.keywords}`
          .toLowerCase()
          .includes(normalizedPanelQuery)
      )
    : recentPanelIds.length > 0
    ? recentPanelIds
        .map((id) => quickSearchItems.find((item) => item.id === id))
        .filter((x): x is (typeof quickSearchItems)[number] => Boolean(x))
    : quickSearchItems.slice(0, 6);

  const openPanelFromSearch = (item: (typeof quickSearchItems)[number]) => {
    recordRecentPanel(item.id);
    setPanelSearchOpen(false);
    setPanelSearchQuery('');
    item.onOpen();
  };

  return (
    <div className="flex-1 min-h-0 bg-[#1C1F2D] overflow-y-auto dark-scroll overscroll-contain px-3.5 py-4 sm:p-6 select-none">
      <div className="max-w-[1320px] mx-auto flex flex-col gap-4 sm:gap-5 pb-6">
        {/* SEPARATE TOP HEADER SECTION: QUOTEX PRO | VERIFIED ADMIN + Broker Website Admin Control + Right Search Button */}
        <section className="bg-[#212636] border border-[#2E354B] rounded-[10px] px-4 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-[0_10px_30px_rgba(0,0,0,0.28)]">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 shrink-0">
                <img
                  src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
                  alt="QUOTEX PRO Logo"
                  className="w-[24px] h-[24px] object-contain shrink-0 theme-invert-icon"
                />
                <span className="text-[15px] sm:text-[16px] font-extrabold tracking-[0.04em] text-white leading-none">
                  QUOTEX PRO
                </span>
              </div>
              <span className="h-4 w-[1px] bg-[#323A52] hidden sm:inline-block" />
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#162721] border border-[#0FAF59]/60 text-[#2CE07F] text-[10.5px] font-extrabold uppercase tracking-[0.04em] shadow-[0_0_12px_rgba(15,175,89,0.16)]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>VERIFIED ADMIN</span>
              </span>
            </div>

            <div className="min-w-0">
              <h1 className="text-[18px] sm:text-[21px] font-extrabold text-white leading-snug">
                Broker Website Admin Control
              </h1>
              <p className="text-[12.5px] text-[#8E96B0] mt-0.5 leading-relaxed">
                Open any admin workspace directly from the 6 control panels below.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!isCloudAdminConnected && onConnectCloudAdmin && (
              <button
                type="button"
                disabled={connectingCloud}
                onClick={() => void handleCloudConnectClick()}
                className="h-[38px] px-3.5 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] disabled:opacity-60 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span>{connectingCloud ? 'Connecting...' : 'Connect Google Admin'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setPanelSearchQuery('');
                setPanelSearchOpen(true);
              }}
              aria-label="Search admin sections and buttons"
              className="h-[40px] px-4 rounded-[7px] bg-[#181C29] hover:bg-[#1D2233] border border-[#343C54] hover:border-[#0095FF]/65 text-[#DCE1EE] hover:text-white text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer transition-all shrink-0"
            >
              <Search className="w-4 h-4 text-[#4DB8FF] shrink-0" />
              <span>Search</span>
            </button>
          </div>
        </section>

        {/* COLLAPSIBLE SECTION LIST (Icon + Name Only by Default; Click to Expand Options) */}
        <div className="flex flex-col gap-3">
          {/* SECTION 1: WEBSITE CONTROL */}
          <section
            className={`bg-[#212636] border rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.28)] overflow-hidden transition-colors ${
              expandedSection === 'website'
                ? 'border-[#0095FF]/55'
                : 'border-[#2E354B] hover:border-[#0095FF]/45'
            }`}
          >
            <button
              type="button"
              onClick={() => toggleSection('website')}
              aria-expanded={expandedSection === 'website'}
              className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[9px] bg-[#14253B] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                  <Globe className="w-5 h-5 text-[#4DB8FF]" />
                </div>
                <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                  Website Control
                </h2>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#8E96B0] shrink-0 transition-transform duration-200 ${
                  expandedSection === 'website' ? 'rotate-180 text-[#4DB8FF]' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {expandedSection === 'website' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-4 border-t border-[#2C3348] flex flex-col gap-4 sm:gap-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12px] text-[#8E96B0] leading-relaxed">
                        Open any core website admin workspace directly from the 6 control boxes below.
                      </p>
                      <span className="px-2 py-[2px] rounded-[4px] bg-[#0095FF]/18 border border-[#0095FF]/45 text-[#4DB8FF] text-[10px] font-extrabold uppercase shrink-0">
                        6 Controls
                      </span>
                    </div>

                    {/* 6 Interactive Box Buttons Grid (Balanced 1 / 2 / 3 columns across mobile -> tablet -> Windows) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
                      {/* BOX 1: ADMIN EMAIL + Right-side Switch Gmail */}
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          if (onSwitchGoogleAccount && cloudAuthEmail) {
                            void onSwitchGoogleAccount();
                          } else if (onConnectCloudAdmin) {
                            void handleCloudConnectClick();
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            if (onSwitchGoogleAccount && cloudAuthEmail) {
                              void onSwitchGoogleAccount();
                            } else if (onConnectCloudAdmin) {
                              void handleCloudConnectClick();
                            }
                          }
                        }}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0FAF59]/60 flex items-center justify-between gap-3 cursor-pointer transition-all"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/45 flex items-center justify-center shrink-0">
                            <Mail className="w-[18px] h-[18px] text-[#2CE07F]" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[10.5px] font-extrabold text-[#8E96B0] uppercase tracking-[0.04em]">
                              {isBn ? 'অ্যাডমিন ইমেইল' : 'ADMIN EMAIL'}
                            </div>
                            <div className="text-[13px] font-bold text-[#2CE07F] truncate mt-0.5">
                              {cloudAuthEmail || session.email}
                            </div>
                          </div>
                        </div>

                        {cloudAuthEmail && onSwitchGoogleAccount ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void onSwitchGoogleAccount();
                            }}
                            title={cloudAuthEmail}
                            className="h-[32px] px-2.5 rounded-[6px] bg-[#211836] hover:bg-[#2C2047] border border-[#6E34BC]/75 text-[#D8B8FF] text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                          >
                            <LogOut className="w-3 h-3 shrink-0" />
                            <span>{isBn ? 'সুইচ জিমেইল' : 'Switch Gmail'}</span>
                          </button>
                        ) : onConnectCloudAdmin ? (
                          <button
                            type="button"
                            disabled={connectingCloud}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleCloudConnectClick();
                            }}
                            className="h-[32px] px-2.5 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] disabled:opacity-60 text-white text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                          >
                            <Cloud className="w-3 h-3 shrink-0" />
                            <span>{isBn ? 'কানেক্ট' : 'Connect'}</span>
                          </button>
                        ) : null}
                      </div>

                      {/* BOX 2: LEADERBOARD CONTROL (formerly VIP MEMBERS) */}
                      <button
                        type="button"
                        onClick={() => onOpenVipMembers?.()}
                        disabled={!onOpenVipMembers}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] disabled:opacity-60 border border-[#2C3348] hover:border-[#0FAF59]/60 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/45 flex items-center justify-center shrink-0">
                            <Trophy className="w-[18px] h-[18px] text-[#2CE07F]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              LEADERBOARD CONTROL
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                              My &amp; user leaderboard manager
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>

                      {/* BOX 3: TRADE TERMINAL */}
                      <button
                        type="button"
                        onClick={onBackToTrade}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/65 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#16263A] border border-[#0095FF]/45 flex items-center justify-center shrink-0">
                            <ArrowLeft className="w-[18px] h-[18px] text-[#4DB8FF]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              {isBn ? 'ট্রেড টার্মিনাল' : 'TRADE TERMINAL'}
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                              {isBn ? 'লাইভ ট্রেডিং চার্টে ফিরে যান' : 'Return to live trading chart'}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#4DB8FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>

                      {/* BOX 4: ADMIN PERMISSION (Opens Dedicated Sub-Admin Tab/Page) */}
                      <button
                        type="button"
                        onClick={() => setAdminPermPageOpen(true)}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#8F4DFF]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#211836] border border-[#6E34BC]/70 flex items-center justify-center shrink-0">
                            <ShieldCheck className="w-[18px] h-[18px] text-[#D8B8FF]" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                                {isBn ? 'অ্যাডমিন পারমিশন' : 'ADMIN PERMISSION'}
                              </span>
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              {isSuperAdmin
                                ? `${vipAdminsList.length} ${isBn ? 'সাব-অ্যাডমিন' : 'sub-admins'}`
                                : isBn
                                ? 'সাব-অ্যাডমিন স্ট্যাটাস দেখুন'
                                : 'View sub-admin access'}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#D8B8FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>

                      {/* BOX 5: NOTIFICATION (NEW — Broadcast Update to All Users) */}
                      <button
                        type="button"
                        onClick={() => setNotifPageOpen(true)}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#F5A623]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#2B2214] border border-[#F5A623]/55 flex items-center justify-center shrink-0">
                            <Bell className="w-[18px] h-[18px] text-[#FFC470]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              {isBn ? 'নোটিফিকেশন' : 'NOTIFICATION'}
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              {globalNotifications.length}{' '}
                              {isBn ? 'টি আপডেট পাঠানো হয়েছে' : 'published updates'}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FFC470] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>

                      {/* BOX 6: GENERATE LICENSE (Opens Dedicated License Generator Tab/Page) */}
                      <button
                        type="button"
                        onClick={() => setLicensePageOpen(true)}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#14253B] border border-[#0095FF]/50 flex items-center justify-center shrink-0">
                            <KeyRound className="w-[18px] h-[18px] text-[#4DB8FF]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              {isBn ? 'লাইসেন্স জেনারেট' : 'GENERATE LICENSE'}
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              {demoLicenses.length} {isBn ? 'টি লাইসেন্স সেভ আছে' : 'saved licenses'}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#4DB8FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    </div>

                    {/* Compact Session Metadata Strip */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 border-t border-[#2C3348] text-[11px] text-[#8E96B0]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold uppercase text-[#6B7490]">
                          {isBn ? 'লাইসেন্স:' : 'License:'}
                        </span>
                        <span className="font-mono-num font-bold text-[#C89BFF] truncate">
                          {session.licenseKey}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold uppercase text-[#6B7490]">UID:</span>
                        <span className="font-mono-num font-bold text-white">{accountId}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold uppercase text-[#6B7490]">
                          {isBn ? 'কারেন্সি:' : 'Currency:'}
                        </span>
                        <span className="font-bold text-white">
                          {accountCurrency} ({currencyCfg.symbol})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 ml-auto min-w-0">
                        <span className="truncate font-medium text-[#9BA3BC]">{accountEmail}</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* SECTION 2 (SUPER ADMIN ONLY): FINANCIAL CONTROL */}
          {isSuperAdmin && (() => {
            const pendingDepositCount = depositRequests.filter((r) => r.status === 'pending').length;
            const pendingWithdrawCount = withdrawalRequests.filter((r) => r.status === 'pending').length;
            const succeededWithdrawCount = withdrawalRequests.filter((r) => r.status === 'succeeded').length;
            const failedWithdrawCount = withdrawalRequests.filter((r) => r.status === 'failed').length;
            const isOpen = expandedSection === 'financial';
            return (
              <section
                className={`bg-[#212636] border rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.28)] overflow-hidden transition-colors ${
                  isOpen
                    ? 'border-[#0FAF59]/60'
                    : 'border-[#2E354B] hover:border-[#0FAF59]/45'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleSection('financial')}
                  aria-expanded={isOpen}
                  className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[9px] bg-[#132920] border border-[#0FAF59]/60 flex items-center justify-center shrink-0">
                      <Landmark className="w-5 h-5 text-[#2CE07F]" />
                    </div>
                    <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                      Financial Control
                    </h2>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-[#8E96B0] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#2CE07F]' : ''
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-4 border-t border-[#2C3348] flex flex-col gap-4 sm:gap-5">
                        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-[2px] rounded-[4px] bg-[#8F4DFF]/20 border border-[#A36BFF]/45 text-[#D8B8FF] text-[10px] font-extrabold uppercase">
                                Super Admin Only
                              </span>
                              {(pendingDepositCount + pendingWithdrawCount) > 0 && (
                                <span className="px-2 py-[2px] rounded-[4px] bg-[#F5A623]/20 border border-[#F5A623]/55 text-[#FFC470] text-[10px] font-extrabold">
                                  {pendingDepositCount + pendingWithdrawCount} PENDING
                                </span>
                              )}
                            </div>
                            <p className="text-[12px] text-[#8E96B0] mt-1 leading-relaxed">
                              Manage financial services directly from the control boxes below.
                            </p>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-center shrink-0">
                            <div className="px-3 py-1.5 rounded-[6px] bg-[#181C29] border border-[#2C3348]">
                              <div className="text-[9.5px] font-bold text-[#FFC470] uppercase">Pending</div>
                              <div className="text-[13.5px] font-extrabold font-mono-num text-[#F5A623]">
                                {pendingDepositCount + pendingWithdrawCount}
                              </div>
                            </div>
                            <div className="px-3 py-1.5 rounded-[6px] bg-[#181C29] border border-[#2C3348]">
                              <div className="text-[9.5px] font-bold text-[#2CE07F] uppercase">Success</div>
                              <div className="text-[13.5px] font-extrabold font-mono-num text-[#0FAF59]">
                                {depositRequests.filter((r) => r.status === 'succeeded').length + succeededWithdrawCount}
                              </div>
                            </div>
                            <div className="px-3 py-1.5 rounded-[6px] bg-[#181C29] border border-[#2C3348]">
                              <div className="text-[9.5px] font-bold text-[#FF8C82] uppercase">Failed</div>
                              <div className="text-[13.5px] font-extrabold font-mono-num text-[#EC5543]">
                                {depositRequests.filter((r) => r.status === 'failed').length + failedWithdrawCount}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* 4 Box Buttons Grid: Deposit Service, Withdrawal Service, Financial Access, Withdrawal Fee */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                          {/* BOX 1: DEPOSIT SERVICE (Opens 6-box Deposit Service workspace) */}
                          <button
                            type="button"
                            onClick={() => setDepositServiceOpen(true)}
                            className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-[40px] h-[40px] rounded-[8px] bg-[#14253B] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                                <ArrowDownToLine className="w-[18px] h-[18px] text-[#4DB8FF]" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                                  DEPOSIT SERVICE
                                </div>
                                <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                                  {pendingDepositCount} waiting &bull; {depositRequests.length} total
                                </div>
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#4DB8FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                          </button>

                          {/* BOX 2: WITHDRAWAL SERVICE (Opens 6-box Withdrawal Service tab) */}
                          <button
                            type="button"
                            onClick={() => setWithdrawalServiceOpen(true)}
                            className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0FAF59]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-[40px] h-[40px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/55 flex items-center justify-center shrink-0">
                                <ArrowUpFromLine className="w-[18px] h-[18px] text-[#2CE07F]" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                                  WITHDRAWAL SERVICE
                                </div>
                                <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                                  {pendingWithdrawCount} pending &bull; {withdrawalRequests.length} total
                                </div>
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] group-hover:translate-x-0.5 transition-all shrink-0" />
                          </button>

                          {/* BOX 3: FINANCIAL ACCESS (Opens 4-box Financial Access workspace) */}
                          <button
                            type="button"
                            onClick={() => setFinancialAccessOpen(true)}
                            className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#A36BFF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-[40px] h-[40px] rounded-[8px] bg-[#211836] border border-[#A36BFF]/55 flex items-center justify-center shrink-0">
                                <KeyRound className="w-[18px] h-[18px] text-[#D8B8FF]" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                                  FINANCIAL ACCESS
                                </div>
                                <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                                  {ownTransactions.length} records &bull; Balance &amp; history
                                </div>
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#D8B8FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                          </button>

                          {/* BOX 4: WITHDRAWAL FEE (Opens Withdrawal Fee 10% control workspace) */}
                          <button
                            type="button"
                            onClick={() => setWithdrawalFeeOpen(true)}
                            className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#F5A623]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-[40px] h-[40px] rounded-[8px] bg-[#2A2112] border border-[#F5A623]/55 flex items-center justify-center shrink-0">
                                <Percent className="w-[18px] h-[18px] text-[#FFC470]" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                                  WITHDRAWAL FEE
                                </div>
                                <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                                  10% fee &bull; $
                                  {withdrawalRequests
                                    .filter((r) => r.status === 'pending')
                                    .reduce((sum, r) => sum + calculateWithdrawalFee(r.amount).feeAmount, 0)
                                    .toLocaleString('en-US', {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}{' '}
                                  pending
                                </div>
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FFC470] group-hover:translate-x-0.5 transition-all shrink-0" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            );
          })()}

          {/* SECTION 3: ALL ACTIVE USER */}
          <section
            className={`bg-[#212636] border rounded-[10px] shadow-[0_8px_28px_rgba(0,0,0,0.25)] overflow-hidden transition-colors ${
              expandedSection === 'users'
                ? 'border-[#6E34BC]'
                : 'border-[#2E354B] hover:border-[#6E34BC]/65'
            }`}
          >
            <button
              type="button"
              onClick={() => toggleSection('users')}
              aria-expanded={expandedSection === 'users'}
              className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[9px] bg-[#211836] border border-[#6E34BC] flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5 text-[#D8B8FF]" />
                </div>
                <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                  {isBn ? 'অল অ্যাক্টিভ ইউজার' : 'All Active User'}
                </h2>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#8E96B0] shrink-0 transition-transform duration-200 ${
                  expandedSection === 'users' ? 'rotate-180 text-[#D8B8FF]' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {expandedSection === 'users' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-4 border-t border-[#2C3348] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-[2px] rounded-[4px] bg-[#0FAF59]/18 border border-[#0FAF59]/40 text-[#2CE07F] text-[10.5px] font-extrabold">
                          {onlineUsersCount} {isBn ? 'অনলাইন' : 'ONLINE'}
                        </span>
                        <span className="px-2 py-[2px] rounded-[4px] bg-[#282F44] text-[#AEB6CC] text-[10.5px] font-bold">
                          {totalUsersCount} {isBn ? 'মোট ইউজার' : 'TOTAL'}
                        </span>
                      </div>
                      <p className="text-[12px] sm:text-[12.5px] text-[#9BA3BC] mt-1.5 leading-relaxed">
                        {isBn
                          ? 'ক্লিক করলে ফুল-স্ক্রিন ইউজার লিস্ট ওপেন হবে — ইমেইল সার্চ, শর্ট ইনফো ও বিস্তারিত কন্ট্রোল দেখতে পারবেন।'
                          : 'Open full-screen All Active Users workspace with 6 control sections: All User Details, Manage Balance, VIP Access, Message User, Lock User, and Close User.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="px-3 py-2 rounded-[6px] bg-[#181C29] border border-[#2C3348]">
                          <div className="text-[10px] font-bold text-[#8E96B0] uppercase">VIP</div>
                          <div className="text-[14px] font-extrabold font-mono-num text-[#D8B8FF]">
                            {vipEnabledCount}
                          </div>
                        </div>
                        <div className="px-3 py-2 rounded-[6px] bg-[#181C29] border border-[#2C3348]">
                          <div className="text-[10px] font-bold text-[#8E96B0] uppercase">Locked</div>
                          <div className="text-[14px] font-extrabold font-mono-num text-[#FFC470]">
                            {lockedUsersCount}
                          </div>
                        </div>
                        <div className="px-3 py-2 rounded-[6px] bg-[#181C29] border border-[#2C3348]">
                          <div className="text-[10px] font-bold text-[#8E96B0] uppercase">Closed</div>
                          <div className="text-[14px] font-extrabold font-mono-num text-[#FF7A70]">
                            {closedUsersCount}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={openUsersFullscreen}
                        className="h-[42px] px-5 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[13px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <span>{isBn ? 'অল অ্যাক্টিভ ইউজার ওপেন' : 'All Active User'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* SECTION 4: DOCUMENT VERIFICATION */}
          <section
            className={`bg-[#212636] border rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.28)] overflow-hidden transition-colors ${
              expandedSection === 'documents'
                ? 'border-[#0095FF]/55'
                : 'border-[#2E354B] hover:border-[#0095FF]/45'
            }`}
          >
            <button
              type="button"
              onClick={() => toggleSection('documents')}
              aria-expanded={expandedSection === 'documents'}
              className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[9px] bg-[#14253B] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-5 h-5 text-[#4DB8FF]" />
                </div>
                <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                  Document Verification
                </h2>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#8E96B0] shrink-0 transition-transform duration-200 ${
                  expandedSection === 'documents' ? 'rotate-180 text-[#4DB8FF]' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {expandedSection === 'documents' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-4 border-t border-[#2C3348] flex flex-col gap-4 sm:gap-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12px] text-[#8E96B0] leading-relaxed">
                        {isBn
                          ? 'ইউজারদের ম্যানুয়াল ডকুমেন্ট ভেরিফিকেশন পরিচালনা করুন নিচের চারটি কন্ট্রোল বক্স থেকে।'
                          : 'Manage manual user document verification directly from the control boxes below.'}
                      </p>
                      <span className="px-2 py-[2px] rounded-[4px] bg-[#0095FF]/18 border border-[#0095FF]/45 text-[#4DB8FF] text-[10px] font-extrabold uppercase shrink-0">
                        Manual Review
                      </span>
                    </div>

                    {/* 4 Box Buttons Grid: Pending Verification, All Verified User, All Reject verification, Service Access */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                      {/* BOX 1: Pending Verification */}
                      <button
                        type="button"
                        onClick={() => setDocVerificationTab('pending')}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#F5A623]/65 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#2A2112] border border-[#F5A623]/50 flex items-center justify-center shrink-0">
                            <Clock className="w-[18px] h-[18px] text-[#FFC470]" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[12.5px] font-extrabold text-white tracking-[0.02em] truncate">
                                Pending Verification
                              </span>
                              {docVerificationCounts.pending > 0 && (
                                <span className="px-1.5 py-[1px] rounded-[4px] bg-[#F5A623]/22 border border-[#F5A623]/55 text-[#FFC470] text-[10px] font-extrabold font-mono-num shrink-0">
                                  {docVerificationCounts.pending}
                                </span>
                              )}
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                              Review submitted verification requests
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FFC470] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>

                      {/* BOX 2: All Verified User */}
                      <button
                        type="button"
                        onClick={() => setDocVerificationTab('approved')}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0FAF59]/65 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/55 flex items-center justify-center shrink-0">
                            <UserCheck className="w-[18px] h-[18px] text-[#2CE07F]" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[12.5px] font-extrabold text-white tracking-[0.02em] truncate">
                                All Verified User
                              </span>
                              <span className="px-1.5 py-[1px] rounded-[4px] bg-[#0FAF59]/18 border border-[#0FAF59]/45 text-[#2CE07F] text-[10px] font-extrabold font-mono-num shrink-0">
                                {docVerificationCounts.approved}
                              </span>
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                              Approved &amp; verified accounts
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>

                      {/* BOX 3: All Reject verification */}
                      <button
                        type="button"
                        onClick={() => setDocVerificationTab('rejected')}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#EC5543]/65 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#2D181B] border border-[#EC5543]/55 flex items-center justify-center shrink-0">
                            <FileX2 className="w-[18px] h-[18px] text-[#FF8C82]" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[12.5px] font-extrabold text-white tracking-[0.02em] truncate">
                                All Reject verification
                              </span>
                              <span className="px-1.5 py-[1px] rounded-[4px] bg-[#EC5543]/18 border border-[#EC5543]/45 text-[#FF8C82] text-[10px] font-extrabold font-mono-num shrink-0">
                                {docVerificationCounts.rejected}
                              </span>
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                              Declined verification submissions
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FF8C82] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>

                      {/* BOX 4: Service Access (Standalone Verified Document Vault) */}
                      <button
                        type="button"
                        onClick={() => setServiceAccessVaultOpen(true)}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#A36BFF]/65 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#211836] border border-[#A36BFF]/55 flex items-center justify-center shrink-0">
                            <KeyRound className="w-[18px] h-[18px] text-[#D8B8FF]" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[12.5px] font-extrabold text-white tracking-[0.02em] truncate">
                                Service Access
                              </span>
                              <span className="px-1.5 py-[1px] rounded-[4px] bg-[#A36BFF]/18 border border-[#A36BFF]/45 text-[#D8B8FF] text-[10px] font-extrabold font-mono-num shrink-0">
                                {docVerificationCounts.vault}
                              </span>
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                              Permanent vault of verified documents
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#D8B8FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* SECTION 5: PAYMENT POLICY (Placed directly above Support Center) */}
          <section
            className={`bg-[#212636] border rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.28)] overflow-hidden transition-colors ${
              expandedSection === 'paymentPolicy'
                ? 'border-[#0095FF]/55'
                : 'border-[#2E354B] hover:border-[#0095FF]/45'
            }`}
          >
            <button
              type="button"
              onClick={() => toggleSection('paymentPolicy')}
              aria-expanded={expandedSection === 'paymentPolicy'}
              className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[9px] bg-[#14253B] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                  <CreditCard className="w-5 h-5 text-[#4DB8FF]" />
                </div>
                <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                  Payment Policy
                </h2>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#8E96B0] shrink-0 transition-transform duration-200 ${
                  expandedSection === 'paymentPolicy' ? 'rotate-180 text-[#4DB8FF]' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {expandedSection === 'paymentPolicy' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-4 border-t border-[#2C3348] flex flex-col gap-4 sm:gap-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12px] text-[#8E96B0] leading-relaxed">
                        Full control over Binance Pay QR rules, payment limits, fees, verification server settings, and channel availability.
                      </p>
                      <span
                        className={`px-2 py-[2px] rounded-[4px] border text-[10px] font-extrabold uppercase shrink-0 ${
                          isSuperAdmin
                            ? 'bg-[#8F4DFF]/20 border-[#A36BFF]/45 text-[#D8B8FF]'
                            : 'bg-[#282F44] border-[#3A4360] text-[#AEB6CC]'
                        }`}
                      >
                        {isSuperAdmin ? 'Full Control' : 'Read Only'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentPolicyTab('binance');
                          setPaymentPolicyOpen(true);
                        }}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#14253B] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                            <QrCode className="w-[18px] h-[18px] text-[#4DB8FF]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              BINANCE PAY &amp; QR RULES
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              {paymentPolicy.qrRules.filter((r) => r.enabled).length} active QR rules &bull; Pay ID{' '}
                              {paymentPolicy.binancePayId || binanceServerStatus.payId || 'Default'}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#4DB8FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentPolicyTab('crypto');
                          setPaymentPolicyOpen(true);
                        }}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#F0B90B]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#2C2410] border border-[#F0B90B]/55 flex items-center justify-center shrink-0">
                            <Coins className="w-[18px] h-[18px] text-[#F0B90B]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              CRYPTO PAYMENT SYSTEM
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              {cryptoWalletStats.active} active networks &bull; {cryptoWalletStats.total} QR &amp; address sets
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#F0B90B] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentPolicyTab('limits');
                          setPaymentPolicyOpen(true);
                        }}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0FAF59]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/55 flex items-center justify-center shrink-0">
                            <SlidersHorizontal className="w-[18px] h-[18px] text-[#2CE07F]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              LIMITS &amp; FEES
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              Dep ${paymentPolicy.minDepositAmount}–${paymentPolicy.maxDepositAmount} &bull; Fee{' '}
                              {paymentPolicy.withdrawalFeePercent}%
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentPolicyTab('server');
                          setPaymentPolicyOpen(true);
                        }}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#A36BFF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#211836] border border-[#A36BFF]/55 flex items-center justify-center shrink-0">
                            <Server className="w-[18px] h-[18px] text-[#D8B8FF]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              SERVER &amp; AUTO-VERIFY
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              {binanceServerStatus.configured ? 'API Connected' : 'API Not Set'} &bull; Auto-Verify{' '}
                              {paymentPolicy.autoVerifyEnabled ? 'ON' : 'OFF'}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#D8B8FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentPolicyTab('availability');
                          setPaymentPolicyOpen(true);
                        }}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#F5A623]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#2A2112] border border-[#F5A623]/55 flex items-center justify-center shrink-0">
                            <ShieldAlert className="w-[18px] h-[18px] text-[#FFC470]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              AVAILABILITY &amp; NOTICE
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                              {paymentPolicy.maintenanceMode
                                ? 'Maintenance Mode ON'
                                : `Deposits ${paymentPolicy.depositsEnabled ? 'ON' : 'OFF'} • Withdrawals ${
                                    paymentPolicy.withdrawalsEnabled ? 'ON' : 'OFF'
                                  }`}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FFC470] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* SECTION 6: SUPPORT CENTER (Live bKash / Nagad E-Pay Support Chat) */}
          <section
            className={`bg-[#212636] border rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.28)] overflow-hidden transition-colors ${
              expandedSection === 'support'
                ? 'border-[#F5A623]/60'
                : 'border-[#2E354B] hover:border-[#F5A623]/45'
            }`}
          >
            <button
              type="button"
              onClick={() => toggleSection('support')}
              aria-expanded={expandedSection === 'support'}
              className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[9px] bg-[#2A2112] border border-[#F5A623]/55 flex items-center justify-center shrink-0 relative">
                  <Headphones className="w-5 h-5 text-[#FFC470]" />
                  {epaySupportStats.unread + memberSupportStats.unread > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#F5A623] text-[#141720] text-[10px] font-extrabold flex items-center justify-center absolute -top-1.5 -right-1.5 shadow tabular-nums">
                      {epaySupportStats.unread + memberSupportStats.unread}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                    Support Center
                  </h2>
                  {epaySupportStats.unread + memberSupportStats.unread > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F5A623]/20 border border-[#F5A623]/55 text-[#FFC470] text-[10.5px] font-extrabold shrink-0 tabular-nums">
                      {epaySupportStats.unread + memberSupportStats.unread} new
                    </span>
                  )}
                </div>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#8E96B0] shrink-0 transition-transform duration-200 ${
                  expandedSection === 'support' ? 'rotate-180 text-[#FFC470]' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {expandedSection === 'support' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5 border-t border-[#2C3348]">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setEpaySupportOpen(true)}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#F5A623]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex items-center -space-x-2 shrink-0">
                            <div className="w-[34px] h-[34px] rounded-[8px] bg-white p-1 border border-[#2C3348] flex items-center justify-center shadow-sm relative z-10">
                              <img
                                src="/assets/icons/payments/bkash.png"
                                alt="bKash"
                                className="w-full h-full object-contain"
                                draggable={false}
                              />
                            </div>
                            <div className="w-[34px] h-[34px] rounded-[8px] bg-white p-1 border border-[#2C3348] flex items-center justify-center shadow-sm">
                              <img
                                src="/assets/icons/payments/nagad.png"
                                alt="Nagad"
                                className="w-full h-full object-contain"
                                draggable={false}
                              />
                            </div>
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate flex items-center gap-2">
                              <span>BKASH / NAGAD SUPPORT</span>
                              {epaySupportStats.unread > 0 && (
                                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#F5A623] text-[#141720] text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                                  {epaySupportStats.unread}
                                </span>
                              )}
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              Live E-Pay Chat &bull; {epaySupportStats.open} Open &bull;{' '}
                              {epaySupportStats.total} Total
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FFC470] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setMemberSupportOpen(true)}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#2F8BFF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[42px] h-[42px] rounded-[9px] bg-[#162844] border border-[#2F8BFF]/45 flex items-center justify-center shrink-0">
                            <MessageSquareText className="w-5 h-5 text-[#58A6FF]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate flex items-center gap-2">
                              <span>MEMBER SUPPORT</span>
                              {memberSupportStats.unread > 0 && (
                                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#2F8BFF] text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                                  {memberSupportStats.unread}
                                </span>
                              )}
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              Tickets &amp; Replies &bull; {memberSupportStats.open} Open &bull;{' '}
                              {memberSupportStats.total} Total
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#58A6FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </div>

      </div>

      {/* FULLSCREEN SEARCH OVERLAY: Quick Jump to Any VIP Access Section or Button */}
      <AnimatePresence>
        {panelSearchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setPanelSearchOpen(false)}
            className="keep-light-text fixed inset-0 z-[125] bg-[#121520]/84 backdrop-blur-[5px] flex items-start justify-center p-4 sm:p-8 overflow-y-auto"
          >
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[740px] mt-4 sm:mt-10 rounded-[10px] bg-[#1B2030] border border-[#2F374F] shadow-[0_28px_72px_rgba(0,0,0,0.68)] overflow-hidden text-white"
            >
              {/* Search Bar Header */}
              <div className="px-4 py-3.5 sm:px-5 sm:py-4 bg-[#161A26] border-b border-[#2C3348] flex items-center gap-3">
                <Search className="w-5 h-5 text-[#4DB8FF] shrink-0" />
                <input
                  ref={panelSearchInputRef}
                  type="text"
                  value={panelSearchQuery}
                  onChange={(e) => setPanelSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && visibleSearchPanels.length > 0 && isActivelySearchingPanels) {
                      e.preventDefault();
                      openPanelFromSearch(visibleSearchPanels[0]);
                    }
                  }}
                  placeholder="Search any section or button (e.g. Withdrawal Fee, Lock User, Deposit)..."
                  className="flex-1 bg-transparent text-[14.5px] font-semibold text-white placeholder-[#68718C] focus:outline-none"
                />
                {panelSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setPanelSearchQuery('')}
                    aria-label="Clear search"
                    className="w-7 h-7 rounded-[5px] bg-[#252B3E] hover:bg-[#313954] text-[#9BA3BC] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPanelSearchOpen(false)}
                  aria-label="Close search"
                  className="h-[34px] px-3 rounded-[6px] bg-[#252B3E] hover:bg-[#313954] border border-[#363F5B] text-[#DCE1EE] hover:text-white text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>

              {/* Search Results / Recent Items */}
              <div className="p-4 sm:p-5 max-h-[68vh] overflow-y-auto dark-scroll">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.05em] text-[#8E96B0]">
                    {isActivelySearchingPanels
                      ? `Matching Results (${visibleSearchPanels.length})`
                      : recentPanelIds.length > 0
                      ? 'Recently Used Sections'
                      : 'Quick Access Sections'}
                  </span>
                  {!isActivelySearchingPanels && (
                    <span className="text-[11px] text-[#6E7792]">
                      Type above to highlight at 100%
                    </span>
                  )}
                </div>

                {visibleSearchPanels.length === 0 ? (
                  <div className="py-12 text-center text-[13px] font-semibold text-[#8E96B0]">
                    No section or button matched &ldquo;{panelSearchQuery.trim()}&rdquo;.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {visibleSearchPanels.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openPanelFromSearch(item)}
                        className={`group px-3.5 py-3 rounded-[8px] bg-[#151824] hover:bg-[#1E2436] border border-[#2C3348] hover:border-[#0095FF]/65 flex items-center justify-between gap-3 text-left cursor-pointer transition-all ${
                          isActivelySearchingPanels
                            ? 'opacity-100'
                            : 'opacity-50 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-[38px] h-[38px] rounded-[7px] ${item.iconBg} border ${item.iconBorder} flex items-center justify-center shrink-0`}
                          >
                            {item.icon}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[13px] font-extrabold text-white truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-[#8E96B0] truncate mt-0.5">
                              {item.category}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#4DB8FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SUPER ADMIN ONLY: DEPOSIT SERVICE 6-BOX FULLSCREEN WORKSPACE */}
      {isSuperAdmin && (
        <DepositServiceOverlay
          open={depositServiceOpen}
          isCloudAdminConnected={isCloudAdminConnected}
          cloudAuthEmail={cloudAuthEmail}
          managedUsers={managedUsers}
          depositRequests={depositRequests}
          rulesPending={depositRulesPending}
          onClose={() => setDepositServiceOpen(false)}
          onConnectCloudAdmin={onConnectCloudAdmin}
          onReviewDeposit={
            onReviewDeposit ??
            (async () => ({
              ok: false,
              message: 'Cloud connection not ready.',
            }))
          }
          onEditDeposit={
            onEditDeposit ??
            (async () => ({
              ok: false,
              message: 'Cloud connection not ready.',
            }))
          }
        />
      )}

      {/* SUPER ADMIN ONLY: WITHDRAWAL SERVICE 6-BOX FULLSCREEN WORKSPACE */}
      {isSuperAdmin && (
        <WithdrawalServiceOverlay
          open={withdrawalServiceOpen}
          isCloudAdminConnected={isCloudAdminConnected}
          cloudAuthEmail={cloudAuthEmail}
          managedUsers={managedUsers}
          withdrawalRequests={withdrawalRequests}
          rulesPending={withdrawalRulesPending}
          onClose={() => setWithdrawalServiceOpen(false)}
          onConnectCloudAdmin={onConnectCloudAdmin}
          onReviewWithdrawal={
            onReviewWithdrawal ??
            (async () => ({
              ok: false,
              message: 'Cloud connection not ready.',
            }))
          }
          onEditWithdrawal={
            onEditWithdrawal ??
            (async () => ({
              ok: false,
              message: 'Cloud connection not ready.',
            }))
          }
        />
      )}

      {/* SUPER ADMIN ONLY: WITHDRAWAL FEE 10% COMMISSION WORKSPACE */}
      {isSuperAdmin && (
        <WithdrawalFeeOverlay
          open={withdrawalFeeOpen}
          isCloudAdminConnected={isCloudAdminConnected}
          cloudAuthEmail={cloudAuthEmail}
          managedUsers={managedUsers}
          withdrawalRequests={withdrawalRequests}
          rulesPending={withdrawalRulesPending}
          onClose={() => setWithdrawalFeeOpen(false)}
          onConnectCloudAdmin={onConnectCloudAdmin}
          onReviewWithdrawal={onReviewWithdrawal}
          onUpdateAdvanceFeeStatus={onUpdateAdvanceFeeStatus}
        />
      )}

      {/* ADMIN ONLY: FINANCIAL ACCESS 4-BOX FULLSCREEN WORKSPACE */}
      {(isSuperAdmin || isCloudAdminConnected) && (
        <FinancialAccessOverlay
          open={financialAccessOpen}
          ownAccountId={accountId}
          ownAccountEmail={accountEmail}
          ownAccountMode={accountMode}
          ownCurrency={accountCurrency}
          ownLiveBalance={ownLiveBalance}
          ownProfile={profile}
          licenseKey={session.licenseKey}
          ownTransactions={ownTransactions}
          onClose={() => setFinancialAccessOpen(false)}
          onCreateTransaction={
            onCreateOwnTransaction ??
            (() => ({ ok: false, message: 'Admin Financial Access handler not ready.' }))
          }
          onReviewTransaction={
            onReviewOwnTransaction ??
            (() => ({ ok: false, message: 'Admin Financial Access handler not ready.' }))
          }
          onEditTransaction={
            onEditOwnTransaction ??
            (() => ({ ok: false, message: 'Admin Financial Access handler not ready.' }))
          }
          onDeleteTransaction={onDeleteOwnTransaction}
          onSaveLiveBalance={onSaveLiveBalance}
          onSwitchToLive={onSwitchToLive}
          onOpenMyAccount={onOpenMyAccount}
        />
      )}

      {/* ADMIN ONLY: MANUAL DOCUMENT VERIFICATION FULLSCREEN WORKSPACE (3 Review Tabs) */}
      {(isSuperAdmin || isCloudAdminConnected) && (
        <DocumentVerificationAdminOverlay
          open={docVerificationTab !== null}
          initialTab={docVerificationTab ?? 'pending'}
          records={identityVerifications}
          isCloudAdminConnected={isCloudAdminConnected}
          onClose={() => setDocVerificationTab(null)}
          onConnectCloudAdmin={onConnectCloudAdmin}
          onReview={
            onReviewIdentityVerification ??
            (async () => ({
              ok: false,
              message: 'Verification review handler is not ready.',
            }))
          }
        />
      )}

      {/* ADMIN ONLY: STANDALONE SERVICE ACCESS — PERMANENT VERIFIED DOCUMENT VAULT */}
      {(isSuperAdmin || isCloudAdminConnected) && (
        <ServiceAccessVaultOverlay
          open={serviceAccessVaultOpen}
          vaultRecords={verifiedVaultRecords}
          approvedIdentityRecords={approvedIdentityRecords}
          isSuperAdmin={isSuperAdmin}
          isCloudAdminConnected={isCloudAdminConnected}
          cloudAuthEmail={cloudAuthEmail}
          onClose={() => setServiceAccessVaultOpen(false)}
          onConnectCloudAdmin={onConnectCloudAdmin}
          onUpdateVaultNote={
            onUpdateVaultNote ??
            (async () => ({
              ok: false,
              message: 'Vault note handler is not ready.',
            }))
          }
          onArchiveExistingApproved={
            onArchiveExistingApproved ??
            (async () => ({
              ok: false,
              message: 'Vault sync handler is not ready.',
            }))
          }
        />
      )}

      {/* ====================================================================
          FULLSCREEN TAB 4: ADMIN PERMISSION (SUB-ADMIN GMAIL MANAGER)
          ==================================================================== */}
      <AnimatePresence>
        {adminPermPageOpen && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="keep-light-text fixed inset-0 z-[114] bg-[#151824] flex flex-col overflow-hidden"
          >
            <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
              <div className="max-w-[1100px] mx-auto flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-[38px] h-[38px] rounded-[8px] bg-[#211836] border border-[#8F4DFF] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-[#D8B8FF]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white truncate">
                      {isBn ? 'অ্যাডমিন পারমিশন (Sub-Admin Gmail)' : 'Admin Permissions (Sub-Admin Access)'}
                    </h2>
                    <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate">
                      {isBn
                        ? 'অনুমোদিত সাব-অ্যাডমিন লিস্ট ও নতুন অ্যাডমিন যুক্ত করুন।'
                        : 'Manage delegated Sub-Admin Gmail accounts authorized for VIP ACCESS.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAdminPermPageOpen(false)}
                  aria-label="Close Admin Permissions"
                  className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto dark-scroll overscroll-contain px-4 sm:px-6 py-5 sm:py-6">
              <div className="max-w-[1100px] mx-auto flex flex-col gap-5 pb-8">
                {isSuperAdmin ? (
                  <div className="bg-[#212636] border border-[#6E34BC]/60 rounded-[10px] p-4 sm:p-6 flex flex-col gap-4 shadow-[0_8px_28px_rgba(0,0,0,0.25)]">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <span className="px-2.5 py-1 rounded-[4px] bg-[#8F4DFF]/20 border border-[#A36BFF]/45 text-[#D8B8FF] text-[10.5px] font-extrabold uppercase">
                        {isBn ? 'শুধুমাত্র মেইন মালিক' : 'Super Admin Only'}
                      </span>
                      <div className="px-3 py-1.5 rounded-[5px] bg-[#141824] border border-[#0FAF59]/45 text-[#2CE07F] text-[11px] font-bold max-w-full truncate">
                        {isBn ? 'সুপার অ্যাডমিন: ' : 'Super Admin: '}
                        <span className="font-mono-num">{cloudAuthEmail || superAdminEmail}</span>
                      </div>
                    </div>

                    <p className="text-[12.5px] text-[#9BA3BC] leading-relaxed">
                      {isBn
                        ? 'এখানে যেসব Gmail অ্যাড করবেন, শুধুমাত্র তারাই ওই Gmail দিয়ে Google লগইন করে VIP ACCESS ও ইউজার কন্ট্রোল ব্যবহার করতে পারবে।'
                        : 'Only the Gmail addresses added here can sign in with Google and access VIP ACCESS user controls from any device.'}
                    </p>

                    <form
                      onSubmit={handleAddAdminSubmit}
                      className="grid grid-cols-1 md:grid-cols-[1.4fr_1fr_auto] gap-2.5"
                    >
                      <input
                        type="email"
                        required
                        value={adminEmailInput}
                        onChange={(e) => {
                          setAdminEmailInput(e.target.value);
                          setAdminPermFeedback(null);
                        }}
                        placeholder={
                          isBn
                            ? 'নতুন অ্যাডমিনের Gmail লিখুন (যেমন: helper@gmail.com)'
                            : 'Enter Gmail address (e.g. helper@gmail.com)'
                        }
                        className="h-[42px] px-3.5 rounded-[6px] bg-[#141824] border border-[#2E354B] focus:border-[#8F4DFF] outline-none text-[13px] text-white placeholder-[#68718C]"
                      />
                      <input
                        type="text"
                        maxLength={60}
                        value={adminLabelInput}
                        onChange={(e) => setAdminLabelInput(e.target.value)}
                        placeholder={isBn ? 'নাম / পরিচয় (ঐচ্ছিক)' : 'Name / Label (optional)'}
                        className="h-[42px] px-3.5 rounded-[6px] bg-[#141824] border border-[#2E354B] focus:border-[#8F4DFF] outline-none text-[13px] text-white placeholder-[#68718C]"
                      />
                      <button
                        type="submit"
                        disabled={adminSaving}
                        className="h-[42px] px-5 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 text-white text-[12.5px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <UserPlus className="w-4 h-4 shrink-0" />
                        <span>
                          {adminSaving
                            ? isBn
                              ? 'যোগ হচ্ছে...'
                              : 'Adding...'
                            : isBn
                            ? 'অ্যাডমিন যোগ করুন'
                            : 'Add Admin'}
                        </span>
                      </button>
                    </form>

                    {adminPermFeedback && (
                      <div
                        className={`px-3 py-2.5 rounded-[6px] border text-[12px] font-semibold ${
                          adminPermFeedback.ok
                            ? 'bg-[#0FAF59]/12 border-[#0FAF59]/40 text-[#2CE07F]'
                            : 'bg-[#DE4A3F]/15 border-[#EC5543]/45 text-[#FF8C82]'
                        }`}
                      >
                        {adminPermFeedback.msg}
                      </div>
                    )}

                    <div className="flex flex-col gap-2 pt-2">
                      <div className="text-[11px] font-bold text-[#8E96B0] uppercase tracking-[0.04em]">
                        {isBn
                          ? `অনুমোদিত সাব-অ্যাডমিন লিস্ট (${vipAdminsList.length})`
                          : `Authorized Sub-Admins (${vipAdminsList.length})`}
                      </div>

                      {vipAdminsList.length === 0 ? (
                        <div className="px-4 py-4 rounded-[6px] bg-[#141824] border border-[#2B3246] text-[12.5px] text-[#7D859F]">
                          {isBn
                            ? 'এখনো কোনো সাব-অ্যাডমিন যোগ করা হয়নি। শুধুমাত্র মেইন মালিকের Gmail অ্যাডমিন প্যানেল ব্যবহার করতে পারবে।'
                            : 'No sub-admins added yet. Only the Main Owner Gmail can access the Admin Panel.'}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {vipAdminsList.map((adm) => (
                            <div
                              key={adm.email}
                              className="px-3.5 py-3 rounded-[7px] bg-[#141824] border border-[#2B3246] flex flex-wrap items-center justify-between gap-2.5"
                            >
                              <div className="min-w-0 flex items-center gap-2.5">
                                <span className="w-8 h-8 rounded-[6px] bg-[#211836] border border-[#6E34BC]/70 flex items-center justify-center shrink-0">
                                  <Mail className="w-3.5 h-3.5 text-[#D8B8FF]" />
                                </span>
                                <div className="min-w-0">
                                  <div className="text-[13px] font-bold text-white truncate">
                                    {adm.email}
                                  </div>
                                  <div className="text-[11px] text-[#8E96B0] truncate">
                                    {adm.label ||
                                      (isBn ? 'অনুমোদিত সাব-অ্যাডমিন' : 'Authorized Sub-Admin')}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={adminRemovingEmail === adm.email}
                                onClick={() => void handleRemoveAdminClick(adm.email)}
                                className="h-[34px] px-3.5 rounded-[5px] bg-[#2E181B] hover:bg-[#3C1E22] disabled:opacity-60 border border-[#EC5543]/55 text-[#FF8C82] text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>
                                  {adminRemovingEmail === adm.email
                                    ? '...'
                                    : isBn
                                    ? 'রিমুভ'
                                    : 'Remove'}
                                </span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-5 rounded-[10px] bg-[#211836]/75 border border-[#6E34BC]/60 flex flex-col gap-2 text-[#D8B8FF]">
                    <div className="flex items-center gap-2 font-extrabold text-[15px]">
                      <ShieldCheck className="w-5 h-5 shrink-0" />
                      <span>
                        {isBn
                          ? `আপনি অনুমোদিত সাব-অ্যাডমিন (${cloudAuthEmail || session.email}) হিসেবে যুক্ত আছেন।`
                          : `Signed in as authorized Sub-Admin (${cloudAuthEmail || session.email}).`}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[#B8C0D8] leading-relaxed">
                      {isBn
                        ? 'নতুন অ্যাডমিন যোগ বা রিমুভ করার পারমিশন শুধুমাত্র মেইন মালিকের (Super Admin) জন্য সংরক্ষিত।'
                        : 'Only the Main Owner (Super Admin) can add or remove Sub-Admin Gmail accounts.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ====================================================================
          FULLSCREEN TAB 5: GLOBAL NOTIFICATION BROADCAST TO ALL USERS
          ==================================================================== */}
      <AnimatePresence>
        {notifPageOpen && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="keep-light-text fixed inset-0 z-[114] bg-[#151824] flex flex-col overflow-hidden"
          >
            <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
              <div className="max-w-[1100px] mx-auto flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-[38px] h-[38px] rounded-[8px] bg-[#2B2214] border border-[#F5A623]/65 flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4 text-[#FFC470]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white truncate">
                      {isBn ? 'গ্লোবাল নোটিফিকেশন আপডেট' : 'Global Notifications Broadcast'}
                    </h2>
                    <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate">
                      {isBn
                        ? 'এখান থেকে পাঠানো আপডেট সব ইউজারের মেইন পেজের Notification আইকনে দেখা যাবে।'
                        : 'Publish updates that appear instantly inside every user’s main Notification bell.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setNotifPageOpen(false)}
                  aria-label="Close Notifications Manager"
                  className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto dark-scroll overscroll-contain px-4 sm:px-6 py-5 sm:py-6">
              <div className="max-w-[1100px] mx-auto flex flex-col gap-5 pb-8">
                {notifRulesPending && (
                  <div className="px-4 py-3 rounded-[8px] bg-[#2B2214] border border-[#F5A623]/55 text-[#FFD394] text-[12px] leading-relaxed">
                    {isBn
                      ? 'Firebase Firestore Rules এখনো লাইভে আপডেট হয়নি। Firebase Console → Firestore Rules-এ নতুন globalNotifications রুল ডিপ্লয় করলে সব ডিভাইসে লাইভ সিঙ্ক চালু হবে।'
                      : 'Firestore rules for globalNotifications are not deployed live yet. Deploy the updated firestore.rules in Firebase Console so broadcasts sync across all devices.'}
                  </div>
                )}

                <form
                  onSubmit={(e) => void handlePublishGlobalNotifSubmit(e)}
                  className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-6 flex flex-col gap-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#2C3348]">
                    <div>
                      <h3 className="text-[15px] font-extrabold text-white">
                        {isBn ? 'নতুন নোটিফিকেশন পাঠান' : 'Send New Global Notification'}
                      </h3>
                      <p className="text-[11.5px] text-[#8E96B0] mt-0.5">
                        {isBn
                          ? 'পাবলিশ করলেই সব ইউজারের নোটিফিকেশন বেল কাউন্ট বাড়বে ও লিস্টে নতুন আপডেট যোগ হবে।'
                          : 'Once published, all users receive it at the top of their Notifications panel.'}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-[5px] bg-[#181C29] border border-[#2E354B] text-[11px] font-bold text-[#FFC470] tabular-nums">
                      {globalNotifications.length} {isBn ? 'টি লাইভ' : 'live'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[#9BA3BC] uppercase">
                        {isBn ? 'টাইটেল *' : 'Title *'}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={140}
                        value={gnTitle}
                        onChange={(e) => {
                          setGnTitle(e.target.value);
                          setGnFeedback(null);
                        }}
                        placeholder={
                          isBn
                            ? 'যেমন: Weekend Bonus Live Now!'
                            : 'e.g. Weekend 100% Bonus Is Live!'
                        }
                        className="h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] text-white placeholder-[#5D6682] outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[#9BA3BC] uppercase">
                        {isBn ? 'প্রোমো কোড (ঐচ্ছিক)' : 'Promo Code (optional)'}
                      </label>
                      <input
                        type="text"
                        maxLength={32}
                        value={gnPromoCode}
                        onChange={(e) => setGnPromoCode(e.target.value)}
                        placeholder={isBn ? 'যেমন: BONUS100' : 'e.g. BONUS100'}
                        className="h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-mono-num text-white placeholder-[#5D6682] outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold text-[#9BA3BC] uppercase">
                      {isBn ? 'মেসেজ / বিস্তারিত *' : 'Message Body *'}
                    </label>
                    <textarea
                      required
                      rows={3}
                      maxLength={1000}
                      value={gnBody}
                      onChange={(e) => {
                        setGnBody(e.target.value);
                        setGnFeedback(null);
                      }}
                      placeholder={
                        isBn
                          ? 'সব ইউজারের জন্য আপডেট মেসেজ লিখুন...'
                          : 'Write the announcement message for all users...'
                      }
                      className="px-3 py-2.5 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] text-white placeholder-[#5D6682] outline-none resize-y min-h-[84px]"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[#9BA3BC] uppercase">
                        {isBn ? 'সাব-নোট (ঐচ্ছিক)' : 'Sub Note (optional)'}
                      </label>
                      <input
                        type="text"
                        maxLength={240}
                        value={gnSubNote}
                        onChange={(e) => setGnSubNote(e.target.value)}
                        placeholder={isBn ? 'যেমন: সীমিত সময়ের জন্য!' : 'e.g. Limited time offer!'}
                        className="h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] text-white placeholder-[#5D6682] outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[#9BA3BC] uppercase">
                        {isBn ? 'ব্যানার ছবি' : 'Banner Image'}
                      </label>
                      <select
                        value={gnBanner}
                        onChange={(e) => setGnBanner(e.target.value)}
                        className="h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] text-white outline-none"
                      >
                        <option value="">{isBn ? 'কোনো ব্যানার নেই' : 'No Banner'}</option>
                        <option value="/assets/icons/notif_weekend_bonus.png">
                          {isBn ? 'উইকএন্ড বোনাস ব্যানার' : 'Weekend Bonus Banner'}
                        </option>
                        <option value="/assets/icons/notif_join_race.png">
                          {isBn ? 'টুর্নামেন্ট রেস ব্যানার' : 'Tournament Race Banner'}
                        </option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[#9BA3BC] uppercase">
                        {isBn ? 'ক্লিক অ্যাকশন' : 'Click Action'}
                      </label>
                      <select
                        value={gnAction}
                        onChange={(e) => setGnAction(e.target.value as GlobalNotificationAction)}
                        className="h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] text-white outline-none"
                      >
                        <option value="none">{isBn ? 'সাধারণ আপডেট' : 'Info Only'}</option>
                        <option value="deposit">{isBn ? 'ডিপোজিট পেজ খুলবে' : 'Open Deposit'}</option>
                        <option value="trader2026">{isBn ? 'ট্রেডার ২০২৬ পেজ' : 'Trader 2026'}</option>
                        <option value="tournaments">{isBn ? 'টুর্নামেন্ট পেজ' : 'Tournaments'}</option>
                      </select>
                    </div>
                  </div>

                  {gnFeedback && (
                    <div
                      className={`px-3 py-2.5 rounded-[6px] border text-[12px] font-semibold ${
                        gnFeedback.ok
                          ? 'bg-[#0FAF59]/12 border-[#0FAF59]/40 text-[#2CE07F]'
                          : 'bg-[#DE4A3F]/15 border-[#EC5543]/45 text-[#FF8C82]'
                      }`}
                    >
                      {gnFeedback.msg}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={gnSaving || !onPublishGlobalNotification}
                      className="h-[42px] px-6 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 text-white text-[13px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Send className="w-4 h-4 shrink-0" />
                      <span>
                        {gnSaving
                          ? isBn
                            ? 'পাঠানো হচ্ছে...'
                            : 'Publishing...'
                          : isBn
                          ? 'সব ইউজারের কাছে পাঠান'
                          : 'Publish to All Users'}
                      </span>
                    </button>
                  </div>
                </form>

                {/* Published Global Notifications List */}
                <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-6 flex flex-col gap-3">
                  <div className="text-[12px] font-extrabold text-[#9BA3BC] uppercase tracking-[0.04em]">
                    {isBn
                      ? `পাঠানো গ্লোবাল নোটিফিকেশন (${globalNotifications.length})`
                      : `Published Global Notifications (${globalNotifications.length})`}
                  </div>

                  {globalNotifications.length === 0 ? (
                    <div className="px-4 py-6 rounded-[8px] bg-[#141824] border border-[#2B3246] text-center text-[12.5px] text-[#7D859F]">
                      {isBn
                        ? 'এখনো কোনো গ্লোবাল নোটিফিকেশন পাঠানো হয়নি।'
                        : 'No global notifications published yet.'}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {globalNotifications.map((item) => (
                        <div
                          key={item.id}
                          className="p-3.5 sm:p-4 rounded-[8px] bg-[#141824] border border-[#2B3246] flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-1.5 py-[2px] rounded bg-[#0095FF]/18 border border-[#0095FF]/40 text-[#4DB8FF] text-[9.5px] font-extrabold uppercase">
                                Live
                              </span>
                              <span className="text-[13.5px] font-bold text-white break-words">
                                {item.title}
                              </span>
                            </div>
                            <p className="text-[12px] text-[#C4CCE0] mt-1.5 leading-relaxed break-words whitespace-pre-wrap">
                              {item.body}{' '}
                              {item.promoCode && (
                                <span className="font-mono-num font-bold text-white">
                                  {item.promoCode}
                                </span>
                              )}
                            </p>
                            {item.subNote && (
                              <p className="text-[11.5px] text-[#9BA3BC] mt-1 break-words">
                                {item.subNote}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-3 mt-2 text-[10.5px] text-[#7D859F] tabular-nums">
                              <span>{item.timestampStr}</span>
                              <span className="truncate">{item.createdByEmail}</span>
                              {item.action !== 'none' && (
                                <span className="text-[#4DB8FF] uppercase font-bold">
                                  Action: {item.action}
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={gnDeletingId === item.id || !onDeleteGlobalNotification}
                            onClick={() => void handleDeleteGlobalNotif(item.id)}
                            className="h-[34px] px-3 rounded-[5px] bg-[#2E181B] hover:bg-[#3C1E22] disabled:opacity-60 border border-[#EC5543]/55 text-[#FF8C82] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>
                              {gnDeletingId === item.id ? '...' : isBn ? 'ডিলিট' : 'Delete'}
                            </span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ====================================================================
          FULLSCREEN TAB 6: GENERATE DEMO INDICATOR LICENSE
          ==================================================================== */}
      <AnimatePresence>
        {licensePageOpen && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="keep-light-text fixed inset-0 z-[114] bg-[#151824] flex flex-col overflow-hidden"
          >
            <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
              <div className="max-w-[1100px] mx-auto flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-[38px] h-[38px] rounded-[8px] bg-[#14253B] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                    <KeyRound className="w-4 h-4 text-[#4DB8FF]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white truncate">
                      {isBn
                        ? 'ডেমো ইন্ডিকেটর লাইসেন্স জেনারেটর'
                        : 'Demo Indicator License Generator'}
                    </h2>
                    <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate">
                      {isBn
                        ? 'লিমিটেড টাইম লাইসেন্স তৈরি করুন এবং সেভ করা লিস্ট পরিচালনা করুন।'
                        : 'Generate timed practice licenses and manage saved keys.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLicensePageOpen(false)}
                  aria-label="Close License Generator"
                  className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto dark-scroll overscroll-contain px-4 sm:px-6 py-5 sm:py-6">
              <div className="max-w-[1100px] mx-auto flex flex-col gap-5 pb-8">
                <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-6 flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#2C3348]">
                    <p className="text-[12px] text-[#8E96B0]">
                      {isBn
                        ? 'প্র্যাকটিসের জন্য লিমিটেড টাইম লাইসেন্স তৈরি করুন। সময় শেষ হলে অটোমেটিক্যালি এক্সপায়ার ও অফ হয়ে যাবে।'
                        : 'Generate timed practice licenses for VIP Indicators. They auto-expire and turn off when time ends.'}
                    </p>
                    <span className="px-2.5 py-1 rounded-[5px] bg-[#181C29] border border-[#2E354B] text-[11px] font-bold text-[#9BA3BC] tabular-nums shrink-0">
                      {demoLicenses.length} {isBn ? 'টি লাইসেন্স' : 'licenses'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {DEMO_LICENSE_DURATION_OPTIONS.map((opt) => {
                      const active = genDuration === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setGenDuration(opt.key)}
                          className={`h-[34px] px-3 rounded-[5px] text-[11.5px] font-extrabold border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#0095FF] border-[#3DB1FF] text-white'
                              : 'bg-[#181C29] border-[#2C3348] text-[#B6BED4] hover:border-[#424B68] hover:text-white'
                          }`}
                        >
                          {isBn ? opt.labelBn : opt.labelEn}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={genNote}
                      onChange={(e) => setGenNote(e.target.value)}
                      placeholder={
                        isBn
                          ? 'ঐচ্ছিক নোট (যেমন: মেম্বারের নাম বা আইডি)'
                          : 'Optional note (e.g. member name or ID)'
                      }
                      className="flex-1 h-[40px] px-3.5 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] text-white placeholder-[#565E78] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const created = createDemoIndicatorLicense(genDuration, genNote);
                        setDemoLicenses(loadDemoIndicatorLicenses());
                        setLastGeneratedKey(created.key);
                        setGenNote('');
                      }}
                      className="h-[40px] px-5 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.99] text-white text-[12.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-all shrink-0"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>{isBn ? 'লাইসেন্স জেনারেট করুন' : 'Generate License'}</span>
                    </button>
                  </div>

                  {lastGeneratedKey && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-[6px] bg-[#0FAF59]/12 border border-[#0FAF59]/40">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[11px] font-bold text-[#2CE07F]">
                          {isBn ? 'নতুন তৈরি:' : 'Generated:'}
                        </span>
                        <span className="font-mono-num text-[13.5px] font-extrabold text-white tracking-[0.04em] break-all">
                          {lastGeneratedKey}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            void navigator.clipboard.writeText(lastGeneratedKey);
                          } catch {
                            // Ignore clipboard error
                          }
                          setCopiedDemoKey(lastGeneratedKey);
                          window.setTimeout(() => setCopiedDemoKey(null), 1800);
                        }}
                        className="h-[30px] px-3 rounded-[4px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedDemoKey === lastGeneratedKey ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>{isBn ? 'কপি হয়েছে' : 'Copied'}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>{isBn ? 'কপি' : 'Copy'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {demoLicenses.length === 0 ? (
                    <div className="px-4 py-5 rounded-[6px] bg-[#141824] border border-[#2B3246] text-center text-[12.5px] text-[#7D859F]">
                      {isBn
                        ? 'এখনো কোনো লাইসেন্স তৈরি করা হয়নি।'
                        : 'No licenses generated yet.'}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {demoLicenses.map((lic) => {
                        const isExpired = lic.expiresAtMs !== null && utcNowMs >= lic.expiresAtMs;
                        const isActive = lic.expiresAtMs !== null && !isExpired;
                        const remaining = isActive ? lic.expiresAtMs! - utcNowMs : 0;
                        return (
                          <div
                            key={lic.key}
                            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-[6px] bg-[#181C29] border border-[#2C3348]"
                          >
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="font-mono-num text-[12.5px] font-extrabold text-white tracking-[0.04em] break-all">
                                {lic.key}
                              </span>
                              <span className="px-1.5 py-[1px] rounded bg-[#262C3E] text-[10px] font-bold text-[#9BA3BC]">
                                {lic.durationLabel}
                              </span>
                              {lic.note && (
                                <span className="text-[11px] text-[#8E96B0] truncate max-w-[180px]">
                                  {lic.note}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`px-2 py-[2px] rounded text-[10px] font-extrabold tabular-nums ${
                                  isExpired
                                    ? 'bg-[#EC5543]/15 text-[#FF8C82]'
                                    : isActive
                                    ? 'bg-[#0FAF59]/15 text-[#2CE07F]'
                                    : 'bg-[#0095FF]/15 text-[#4DB8FF]'
                                }`}
                              >
                                {isExpired
                                  ? isBn
                                    ? 'এক্সপায়ার্ড'
                                    : 'Expired'
                                  : isActive
                                  ? `${formatRemainingDuration(remaining)}`
                                  : isBn
                                  ? 'রেডি'
                                  : 'Ready'}
                              </span>

                              <button
                                type="button"
                                title="Copy"
                                onClick={() => {
                                  try {
                                    void navigator.clipboard.writeText(lic.key);
                                  } catch {
                                    // Ignore clipboard error
                                  }
                                  setCopiedDemoKey(lic.key);
                                  window.setTimeout(() => setCopiedDemoKey(null), 1500);
                                }}
                                className="p-1.5 rounded bg-[#262C3E] hover:bg-[#333B52] text-[#B6BED4] hover:text-white cursor-pointer"
                              >
                                {copiedDemoKey === lic.key ? (
                                  <Check className="w-3.5 h-3.5 text-[#2CE07F]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>

                              <button
                                type="button"
                                title="Revoke"
                                onClick={() => {
                                  const nextList = deleteDemoIndicatorLicense(lic.key);
                                  setDemoLicenses(nextList);
                                  if (lastGeneratedKey === lic.key) setLastGeneratedKey(null);
                                  onRevokeDemoLicense?.(lic.key);
                                }}
                                className="p-1.5 rounded bg-[#262C3E] hover:bg-[#EC5543] text-[#B6BED4] hover:text-white cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ====================================================================
          FULLSCREEN ALL ACTIVE USERS PAGE (SERIAL SHORT ROWS + EXPAND + X CLOSE)
          ==================================================================== */}
      <AnimatePresence>
        {usersPageOpen && (() => {
          const USERS_SUB_TABS: Array<{
            id: 'details' | 'balance' | 'vip' | 'message' | 'lock' | 'close';
            title: string;
            subtitle: string;
            iconBg: string;
            iconBorder: string;
            hoverBorder: string;
            arrowHover: string;
            icon: React.ReactNode;
            badgeText: string;
          }> = [
            {
              id: 'details',
              title: 'All User Details',
              subtitle: `${totalUsersCount} total • ${onlineUsersCount} online`,
              iconBg: 'bg-[#14253B]',
              iconBorder: 'border-[#0095FF]/50',
              hoverBorder: 'hover:border-[#0095FF]/65',
              arrowHover: 'group-hover:text-[#4DB8FF]',
              icon: <Users className="w-[18px] h-[18px] text-[#4DB8FF]" />,
              badgeText: `${totalUsersCount} Users`,
            },
            {
              id: 'balance',
              title: 'Manage Balance',
              subtitle: 'Edit live balance for any user',
              iconBg: 'bg-[#132920]',
              iconBorder: 'border-[#0FAF59]/55',
              hoverBorder: 'hover:border-[#0FAF59]/75',
              arrowHover: 'group-hover:text-[#2CE07F]',
              icon: <Wallet className="w-[18px] h-[18px] text-[#2CE07F]" />,
              badgeText: 'Live Balance',
            },
            {
              id: 'vip',
              title: 'VIP Access',
              subtitle: `${vipEnabledCount} with VIP indicators ON`,
              iconBg: 'bg-[#211836]',
              iconBorder: 'border-[#6E34BC]/70',
              hoverBorder: 'hover:border-[#8F4DFF]/75',
              arrowHover: 'group-hover:text-[#D8B8FF]',
              icon: <Sliders className="w-[18px] h-[18px] text-[#D8B8FF]" />,
              badgeText: `${vipEnabledCount} VIP`,
            },
            {
              id: 'message',
              title: 'Message User',
              subtitle:
                activeMessageCount > 0
                  ? `${activeMessageCount} active reminder${activeMessageCount > 1 ? 's' : ''}`
                  : 'Send reminders or updates',
              iconBg: 'bg-[#182235]',
              iconBorder: 'border-[#2D456B]',
              hoverBorder: 'hover:border-[#4DB8FF]/70',
              arrowHover: 'group-hover:text-[#7BC4FF]',
              icon: <MessageSquarePlus className="w-[18px] h-[18px] text-[#7BC4FF]" />,
              badgeText: `${activeMessageCount} Active`,
            },
            {
              id: 'lock',
              title: 'Lock User',
              subtitle: `${lockedUsersCount} currently locked`,
              iconBg: 'bg-[#2B2214]',
              iconBorder: 'border-[#F5A623]/55',
              hoverBorder: 'hover:border-[#F5A623]/75',
              arrowHover: 'group-hover:text-[#FFC470]',
              icon: <Lock className="w-[18px] h-[18px] text-[#FFC470]" />,
              badgeText: `${lockedUsersCount} Locked`,
            },
            {
              id: 'close',
              title: 'Close User',
              subtitle: `${closedUsersCount} closed accounts`,
              iconBg: 'bg-[#2E1A1B]',
              iconBorder: 'border-[#EC5543]/55',
              hoverBorder: 'hover:border-[#EC5543]/75',
              arrowHover: 'group-hover:text-[#FF8C82]',
              icon: <Ban className="w-[18px] h-[18px] text-[#FF8C82]" />,
              badgeText: `${closedUsersCount} Closed`,
            },
          ];

          const activeTabMeta = usersSubTab
            ? USERS_SUB_TABS.find((t) => t.id === usersSubTab) || null
            : null;

          return (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="keep-light-text fixed inset-0 z-[112] bg-[#151824] flex flex-col overflow-hidden"
            >
              {/* Sticky Fullscreen Top Bar */}
              <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
                <div className="max-w-[1380px] mx-auto flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {usersSubTab !== null && (
                        <button
                          type="button"
                          onClick={() => {
                            setUsersSubTab(null);
                            setSearchQuery('');
                            setHighlightedUserId(null);
                            setStatusFilter('all');
                          }}
                          aria-label="Back to All Active User sections"
                          title="Back to All Active User sections"
                          className="w-[38px] h-[38px] rounded-[8px] bg-[#252B3E] hover:bg-[#313954] border border-[#363F5B] text-[#E6EBF5] hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                        >
                          <ArrowLeft className="w-4 h-4" />
                        </button>
                      )}
                      <div className="w-[38px] h-[38px] rounded-[8px] bg-[#211836] border border-[#6E34BC] flex items-center justify-center shrink-0">
                        {activeTabMeta ? activeTabMeta.icon : <Users className="w-5 h-5 text-[#D8B8FF]" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[16px] sm:text-[18px] font-extrabold text-white truncate">
                            {activeTabMeta ? activeTabMeta.title : 'All Active User'}
                          </h2>
                          <span className="px-2 py-[2px] rounded-[4px] bg-[#0095FF]/18 border border-[#0095FF]/40 text-[#4BB5FF] text-[11px] font-mono-num font-bold">
                            {totalUsersCount} Total • {onlineUsersCount} Online
                          </span>
                          {onConnectCloudAdmin && (
                            <button
                              type="button"
                              onClick={() => void handleCloudConnectClick()}
                              disabled={connectingCloud}
                              className={`px-2 py-[2px] rounded-[4px] border text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                isCloudAdminConnected
                                  ? 'bg-[#0FAF59]/15 border-[#0FAF59]/45 text-[#2CE07F]'
                                  : 'bg-[#F5A623]/15 hover:bg-[#F5A623]/25 border-[#F5A623]/45 text-[#FFC470]'
                              }`}
                              title={
                                isCloudAdminConnected
                                  ? `Cloud Admin Connected (${cloudAuthEmail || 'Verified'})`
                                  : 'Connect Google Admin for cross-device live balance sync'
                              }
                            >
                              {isCloudAdminConnected ? (
                                <Cloud className="w-3 h-3 shrink-0" />
                              ) : (
                                <CloudOff className="w-3 h-3 shrink-0" />
                              )}
                              <span>
                                {connectingCloud
                                  ? 'Connecting...'
                                  : isCloudAdminConnected
                                  ? 'Cloud Sync ON'
                                  : 'Connect Cloud Sync'}
                              </span>
                            </button>
                          )}
                        </div>
                        <p className="text-[11.5px] text-[#8E96B0] truncate">
                          {usersSubTab === null
                            ? 'Select any control section below to view all users and manage accounts.'
                            : usersSubTab === 'details'
                            ? 'Full member list — click Manage on any row to expand or hide full account details.'
                            : `Full member list — click Manage on any user row to open ${activeTabMeta?.title} control.`}
                        </p>
                      </div>
                    </div>

                    {/* Corner X Cancel Button */}
                    <button
                      type="button"
                      onClick={() => {
                        setUsersSubTab(null);
                        setUsersPageOpen(false);
                      }}
                      aria-label="Close and return to VIP Access"
                      title="Back to VIP ACCESS"
                      className="w-[40px] h-[40px] rounded-[8px] bg-[#252B3E] hover:bg-[#EC5543]/20 border border-[#363F5B] hover:border-[#EC5543]/60 text-[#D6DBE8] hover:text-[#FF7A70] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <X className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  </div>

                  {/* Email Search + Filters (shown inside any selected box section) */}
                  {usersSubTab !== null && (
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                      <form
                        onSubmit={handleEmailSearchSubmit}
                        className="flex items-center gap-2 w-full md:max-w-[500px]"
                      >
                        <div className="relative flex-1">
                          <Mail className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => {
                              setSearchQuery(e.target.value);
                              if (!e.target.value.trim()) setHighlightedUserId(null);
                            }}
                            placeholder="Search by Email address (e.g. arif.trader99@gmail.com)..."
                            className="w-full h-[38px] pl-9 pr-8 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] font-semibold text-white placeholder-[#5B6480] focus:outline-none"
                          />
                          {searchQuery && (
                            <button
                              type="button"
                              onClick={() => {
                                setSearchQuery('');
                                setHighlightedUserId(null);
                              }}
                              aria-label="Clear search"
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7D859F] hover:text-white p-1 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <button
                          type="submit"
                          className="h-[38px] px-4 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                        >
                          <Search className="w-3.5 h-3.5" />
                          <span>Search</span>
                        </button>
                      </form>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            ['all', `All (${totalUsersCount})`],
                            ['online', `Online (${onlineUsersCount})`],
                            ['vip', `VIP (${vipEnabledCount})`],
                            ['locked', `Locked (${lockedUsersCount})`],
                            ['closed', `Closed (${closedUsersCount})`],
                          ] as const
                        ).map(([fid, label]) => (
                          <button
                            key={fid}
                            type="button"
                            onClick={() => setStatusFilter(fid)}
                            className={`h-[32px] px-2.5 rounded-[5px] text-[11px] font-bold cursor-pointer transition-colors ${
                              statusFilter === fid
                                ? 'bg-[#0095FF] text-white'
                                : 'bg-[#151824] border border-[#2C3348] text-[#9BA3BC] hover:text-white'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </header>

              {/* Main Content Area */}
              <div className="flex-1 overflow-y-auto dark-scroll p-4 sm:p-6">
                <div className="max-w-[1380px] mx-auto">
                  {usersSubTab === null ? (
                    <div className="flex flex-col gap-5">
                      {/* Quick Overview Strip */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="rounded-[8px] bg-[#1B2030] border border-[#2C3348] px-4 py-3">
                          <div className="text-[11px] font-bold uppercase text-[#8E96B0]">
                            Total Users
                          </div>
                          <div className="text-[20px] font-extrabold font-mono-num text-white mt-0.5">
                            {totalUsersCount}
                          </div>
                        </div>
                        <div className="rounded-[8px] bg-[#1B2030] border border-[#2C3348] px-4 py-3">
                          <div className="text-[11px] font-bold uppercase text-[#8E96B0]">
                            Online Now
                          </div>
                          <div className="text-[20px] font-extrabold font-mono-num text-[#2CE07F] mt-0.5">
                            {onlineUsersCount}
                          </div>
                        </div>
                        <div className="rounded-[8px] bg-[#1B2030] border border-[#2C3348] px-4 py-3">
                          <div className="text-[11px] font-bold uppercase text-[#8E96B0]">
                            VIP Enabled
                          </div>
                          <div className="text-[20px] font-extrabold font-mono-num text-[#D8B8FF] mt-0.5">
                            {vipEnabledCount}
                          </div>
                        </div>
                        <div className="rounded-[8px] bg-[#1B2030] border border-[#2C3348] px-4 py-3">
                          <div className="text-[11px] font-bold uppercase text-[#8E96B0]">
                            Locked / Closed
                          </div>
                          <div className="text-[20px] font-extrabold font-mono-num text-[#FFC470] mt-0.5">
                            {lockedUsersCount} / {closedUsersCount}
                          </div>
                        </div>
                      </div>

                      {/* 6 Interactive Box Buttons */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
                        {USERS_SUB_TABS.map((box) => (
                          <button
                            key={box.id}
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              setHighlightedUserId(null);
                              setStatusFilter('all');
                              setExpandedUserIds({});
                              setUsersSubTab(box.id);
                            }}
                            className={`group min-h-[86px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] ${box.hoverBorder} flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-[42px] h-[42px] rounded-[8px] ${box.iconBg} border ${box.iconBorder} flex items-center justify-center shrink-0`}
                              >
                                {box.icon}
                              </div>
                              <div className="min-w-0">
                                <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                                  {box.title}
                                </div>
                                <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                                  {box.subtitle}
                                </div>
                              </div>
                            </div>
                            <ArrowRight
                              className={`w-4 h-4 text-[#6B7490] ${box.arrowHover} group-hover:translate-x-0.5 transition-all shrink-0`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    /* Full User List Inside Selected Control Section */
                    <div className="flex flex-col gap-2.5">
                      {filteredUsers.length === 0 ? (
                        <div className="bg-[#1E2333] border border-[#2E354B] rounded-[8px] p-10 text-center flex flex-col items-center gap-2">
                          <Mail className="w-7 h-7 text-[#6E7792]" />
                          <div className="text-[13.5px] font-bold text-[#9BA3BC]">
                            No member found matching that email.
                          </div>
                        </div>
                      ) : (
                        filteredUsers.map((user, idx) => {
                          const serialLabel = String(idx + 1).padStart(2, '0');
                          const isExpanded =
                            usersSubTab === 'details' &&
                            Boolean(
                              expandedUserIds[user.id] ||
                                (searchQuery.trim() && filteredUsers.length === 1) ||
                                highlightedUserId === user.id
                            );
                          const activeReminder =
                            user.reminderMessage && utcNowMs < user.reminderMessage.expiresAtMs
                              ? user.reminderMessage
                              : null;
                          const isLocked = Boolean(
                            user.lockState?.locked &&
                              (user.lockState.unlockAtMs === null ||
                                utcNowMs < user.lockState.unlockAtMs)
                          );
                          const lockRemMs =
                            isLocked && user.lockState?.unlockAtMs != null
                              ? Math.max(0, user.lockState.unlockAtMs - utcNowMs)
                              : null;
                          const uCurSymbol =
                            getCurrencyConfig(user.currency as CurrencyCode).symbol || '$';

                          const handleManageClick = () => {
                            if (usersSubTab === 'details') {
                              toggleExpandUser(user.id);
                            } else {
                              openControlModal({ type: usersSubTab, userId: user.id });
                            }
                          };

                          const manageBtnTone =
                            usersSubTab === 'close'
                              ? user.isClosed
                                ? 'bg-[#122B20] hover:bg-[#173A2B] border-[#0FAF59]/60 text-[#2CE07F]'
                                : 'bg-[#2E181B] hover:bg-[#3C1E22] border-[#EC5543]/55 text-[#FF8C82]'
                              : usersSubTab === 'lock'
                              ? isLocked
                                ? 'bg-[#332315] hover:bg-[#422D1A] border-[#FF8A00]/60 text-[#FFC470]'
                                : 'bg-[#252B3E] hover:bg-[#313954] border-[#3F4865] text-white'
                              : usersSubTab === 'vip'
                              ? 'bg-[#211836] hover:bg-[#2B1F48] border-[#6E34BC]/70 text-[#D8B8FF]'
                              : usersSubTab === 'balance'
                              ? 'bg-[#122B20] hover:bg-[#173A2B] border-[#0FAF59]/60 text-[#2CE07F]'
                              : usersSubTab === 'message'
                              ? 'bg-[#182235] hover:bg-[#1E2D47] border-[#2D456B] text-[#7BC4FF]'
                              : isExpanded
                              ? 'bg-[#0095FF]/18 border-[#0095FF]/55 text-[#4BB5FF]'
                              : 'bg-[#252B3E] hover:bg-[#313954] border-[#3F4865] text-white';

                          return (
                            <div
                              key={user.id}
                              className={`bg-[#1E2333] border rounded-[8px] overflow-hidden transition-colors ${
                                highlightedUserId === user.id
                                  ? 'border-[#0095FF] ring-1 ring-[#0095FF]/40'
                                  : user.isClosed
                                  ? 'border-[#EC5543]/45'
                                  : isLocked
                                  ? 'border-[#FF8A00]/45'
                                  : user.isCurrentSession
                                  ? 'border-[#0095FF]/50'
                                  : 'border-[#2E354B]'
                              }`}
                            >
                              <div className="px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                {/* Identity */}
                                <div
                                  role={usersSubTab === 'details' ? 'button' : undefined}
                                  tabIndex={usersSubTab === 'details' ? 0 : undefined}
                                  onClick={() => {
                                    if (usersSubTab === 'details') toggleExpandUser(user.id);
                                  }}
                                  onKeyDown={(e) => {
                                    if (
                                      usersSubTab === 'details' &&
                                      (e.key === 'Enter' || e.key === ' ')
                                    ) {
                                      e.preventDefault();
                                      toggleExpandUser(user.id);
                                    }
                                  }}
                                  className={`flex-1 min-w-0 flex items-center gap-3 ${
                                    usersSubTab === 'details' ? 'cursor-pointer group' : ''
                                  }`}
                                >
                                  <div className="w-[34px] h-[34px] rounded-[6px] bg-[#141824] border border-[#2C3348] flex items-center justify-center font-mono-num text-[12px] font-extrabold text-[#9BA3BC] shrink-0">
                                    #{serialLabel}
                                  </div>

                                  <div className="relative shrink-0">
                                    <img
                                      src={user.avatarUrl || '/assets/icons/acc_avatar.png'}
                                      alt={user.nickname}
                                      className={`w-[38px] h-[38px] rounded-full object-cover border border-[#3B435D] bg-[#161925] ${
                                        user.avatarUrl ? '' : 'p-1.5 object-contain'
                                      }`}
                                    />
                                    <span
                                      className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[#1E2333] ${
                                        user.isClosed
                                          ? 'bg-[#EC5543]'
                                          : user.isOnline
                                          ? 'bg-[#0FAF59]'
                                          : 'bg-[#687089]'
                                      }`}
                                    />
                                  </div>

                                  <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="text-[14px] font-extrabold text-white group-hover:text-[#4BB5FF] transition-colors truncate">
                                        {user.nickname}
                                      </span>
                                      {user.isCurrentSession && (
                                        <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0095FF]/20 border border-[#0095FF]/40 text-[#4BB5FF] text-[9.5px] font-extrabold uppercase">
                                          CURRENT
                                        </span>
                                      )}
                                      {user.isCloudSynced && (
                                        <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0FAF59]/18 border border-[#0FAF59]/45 text-[#2CE07F] text-[9.5px] font-extrabold uppercase inline-flex items-center gap-0.5">
                                          <Cloud className="w-2.5 h-2.5" />
                                          <span>CLOUD</span>
                                        </span>
                                      )}
                                      {user.vipIndicatorsEnabled && (
                                        <span className="px-1.5 py-[1px] rounded-[3px] bg-[#211836] border border-[#6E34BC]/70 text-[#D8B8FF] text-[9.5px] font-extrabold">
                                          VIP ON
                                        </span>
                                      )}
                                      {isLocked && (
                                        <span className="px-1.5 py-[1px] rounded-[3px] bg-[#FF8A00]/18 border border-[#FF8A00]/45 text-[#FFC470] text-[9.5px] font-extrabold">
                                          LOCKED
                                        </span>
                                      )}
                                      {user.isClosed && (
                                        <span className="px-1.5 py-[1px] rounded-[3px] bg-[#EC5543]/20 border border-[#EC5543]/50 text-[#FF7A70] text-[9.5px] font-extrabold">
                                          CLOSED
                                        </span>
                                      )}
                                      {activeReminder && (
                                        <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0095FF]/15 border border-[#0095FF]/40 text-[#4BB5FF] text-[9.5px] font-mono-num font-bold">
                                          MSG {formatCountdownMs(activeReminder.expiresAtMs - utcNowMs)}
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[12px] font-semibold text-[#9BA3BC] truncate mt-0.5">
                                      {user.email}{' '}
                                      <span className="text-[#6F7894]">
                                        • {user.isClosed ? 'Closed' : user.lastSeenLabel}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                {/* Right Side: Contextual Quick Stat + Single Manage Button */}
                                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 sm:pl-3 sm:border-l sm:border-[#2C3348]">
                                  {usersSubTab === 'balance' || usersSubTab === 'details' ? (
                                    <div className="text-left sm:text-right">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Live Balance
                                      </div>
                                      <div className="text-[13px] font-extrabold font-mono-num text-[#2CE07F]">
                                        {uCurSymbol}
                                        {user.liveBalance.toLocaleString('en-US', {
                                          minimumFractionDigits: 2,
                                          maximumFractionDigits: 2,
                                        })}
                                      </div>
                                    </div>
                                  ) : usersSubTab === 'vip' ? (
                                    <div className="text-left sm:text-right">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        VIP Status
                                      </div>
                                      <div
                                        className={`text-[12.5px] font-extrabold ${
                                          user.vipIndicatorsEnabled
                                            ? 'text-[#2CE07F]'
                                            : 'text-[#8E96B0]'
                                        }`}
                                      >
                                        {user.vipIndicatorsEnabled ? 'Enabled' : 'Disabled'}
                                      </div>
                                    </div>
                                  ) : usersSubTab === 'message' ? (
                                    <div className="text-left sm:text-right">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Reminder
                                      </div>
                                      <div
                                        className={`text-[12px] font-extrabold font-mono-num ${
                                          activeReminder ? 'text-[#4BB5FF]' : 'text-[#8E96B0]'
                                        }`}
                                      >
                                        {activeReminder
                                          ? formatCountdownMs(activeReminder.expiresAtMs - utcNowMs)
                                          : 'None'}
                                      </div>
                                    </div>
                                  ) : usersSubTab === 'lock' ? (
                                    <div className="text-left sm:text-right">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Lock Status
                                      </div>
                                      <div
                                        className={`text-[12.5px] font-extrabold ${
                                          isLocked ? 'text-[#FFC470]' : 'text-[#2CE07F]'
                                        }`}
                                      >
                                        {isLocked ? 'Locked' : 'Unlocked'}
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="text-left sm:text-right">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Account Status
                                      </div>
                                      <div
                                        className={`text-[12.5px] font-extrabold ${
                                          user.isClosed ? 'text-[#FF7A70]' : 'text-[#2CE07F]'
                                        }`}
                                      >
                                        {user.isClosed ? 'Closed' : 'Active'}
                                      </div>
                                    </div>
                                  )}

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleManageClick();
                                    }}
                                    className={`h-[34px] px-4 rounded-[6px] border text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${manageBtnTone}`}
                                  >
                                    <span>Manage</span>
                                    {usersSubTab === 'details' &&
                                      (isExpanded ? (
                                        <ChevronUp className="w-3.5 h-3.5" />
                                      ) : (
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      ))}
                                  </button>
                                </div>
                              </div>

                              {/* Expanded Full Details (only in All User Details tab) */}
                              {isExpanded && (
                                <div className="px-4 pb-4 pt-3 border-t border-[#2A3044] bg-[#161925] flex flex-col gap-3">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="px-2 py-1 rounded-[4px] bg-[#1E2333] border border-[#2E354B] text-[#AEB6CC] text-[10.5px] font-mono-num font-bold">
                                      UID: {user.uid}
                                    </span>
                                    <span
                                      className={`px-2 py-1 rounded-[4px] text-[10.5px] font-extrabold border ${
                                        user.vipIndicatorsEnabled
                                          ? 'bg-[#0FAF59]/15 border-[#0FAF59]/40 text-[#2CE07F]'
                                          : 'bg-[#1E2333] border-[#2E354B] text-[#7D859F]'
                                      }`}
                                    >
                                      VIP Indicators: {user.vipIndicatorsEnabled ? 'ON' : 'OFF'}
                                    </span>
                                    {isLocked && (
                                      <span className="px-2 py-1 rounded-[4px] bg-[#FF8A00]/18 border border-[#FF8A00]/45 text-[#FFC470] text-[10.5px] font-bold font-mono-num">
                                        Lock Timer:{' '}
                                        {lockRemMs !== null
                                          ? formatCountdownMs(lockRemMs)
                                          : 'Until Unlocked'}
                                      </span>
                                    )}
                                  </div>

                                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-[12px]">
                                    <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Live Balance
                                      </div>
                                      <div className="text-[13.5px] font-extrabold font-mono-num text-[#2CE07F] mt-0.5">
                                        {uCurSymbol}
                                        {user.liveBalance.toLocaleString('en-US', {
                                          minimumFractionDigits: 2,
                                          maximumFractionDigits: 2,
                                        })}
                                      </div>
                                    </div>

                                    <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Demo Balance
                                      </div>
                                      <div className="text-[13.5px] font-extrabold font-mono-num text-[#F5A623] mt-0.5">
                                        {uCurSymbol}
                                        {user.demoBalance.toLocaleString('en-US', {
                                          minimumFractionDigits: 2,
                                          maximumFractionDigits: 2,
                                        })}
                                      </div>
                                    </div>

                                    <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Full Name
                                      </div>
                                      <div className="font-bold text-white truncate mt-0.5">
                                        {`${user.firstName} ${user.lastName}`.trim() || 'Not set'}
                                      </div>
                                    </div>

                                    <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Country
                                      </div>
                                      <div className="font-bold text-white truncate mt-0.5">
                                        {user.country || 'Not set'}
                                      </div>
                                    </div>

                                    <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Birth Date
                                      </div>
                                      <div className="font-mono-num font-bold text-[#CFD5E6] truncate mt-0.5">
                                        {user.dob || 'Not set'}
                                      </div>
                                    </div>

                                    <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Address / License
                                      </div>
                                      <div className="font-semibold text-[#CFD5E6] truncate mt-0.5">
                                        {user.address || user.licenseKey || 'Standard'}
                                      </div>
                                    </div>
                                  </div>

                                  {user.isClosed && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[6px] bg-[#DE4A3F]/12 border border-[#EC5543]/35 text-[11.5px] text-[#FF8C82]">
                                      <span>
                                        <strong>Closed Reason:</strong> {user.closedReason}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => onPreviewClosedUser(user)}
                                        className="px-2.5 py-1 rounded-[4px] bg-[#EC5543] hover:bg-[#F56554] text-white text-[10.5px] font-extrabold cursor-pointer"
                                      >
                                        Preview Login Block
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ====================================================================
          4 PER-USER CONTROL MODALS (SMOOTH ANIMATED)
          ==================================================================== */}
      <AnimatePresence>
        {controlModal && selectedModalUser && (
          <div
            className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setControlModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[460px] rounded-[8px] bg-[#1F2433] border border-[#323A52] shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden text-white"
            >
              {/* Modal Header */}
              <div className="px-5 py-4 bg-[#181C29] border-b border-[#2C3348] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[14px] font-extrabold text-white truncate">
                    {controlModal.type === 'message'
                      ? isBn
                        ? 'রিমাইন্ডার / আপডেট মেসেজ পাঠান'
                        : 'Send Reminder / Update Message'
                      : controlModal.type === 'lock'
                      ? isBn
                        ? 'ইউজার অ্যাকাউন্ট লক কন্ট্রোল'
                        : 'Account Lock Control'
                      : controlModal.type === 'vip'
                      ? isBn
                        ? 'ভিআইপি ইন্ডিকেটর এক্সেস কন্ট্রোল'
                        : 'VIP Indicators Access'
                      : controlModal.type === 'balance'
                      ? isBn
                        ? 'লাইভ ব্যালেন্স কন্ট্রোল'
                        : 'Edit Live Balance'
                      : isBn
                      ? 'অ্যাকাউন্ট ক্লোজ / রিঅ্যাক্টিভ'
                      : 'Close / Reactivate Account'}
                  </div>
                  <div className="text-[11px] font-semibold text-[#8E96B0] truncate mt-0.5">
                    {selectedModalUser.nickname} • {selectedModalUser.email} (UID:{' '}
                    {selectedModalUser.uid})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setControlModal(null)}
                  className="text-[#8E96B0] hover:text-white p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* MODAL 1: SEND REMINDER / UPDATE MESSAGE */}
              {controlModal.type === 'message' && (
                <form onSubmit={handleSendMessageSubmit} className="p-5 flex flex-col gap-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1">
                      Message Title
                    </label>
                    <input
                      type="text"
                      value={msgTitle}
                      onChange={(e) => setMsgTitle(e.target.value)}
                      placeholder="Important Update..."
                      className="w-full h-[38px] px-3 rounded-[5px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1">
                      Message Text
                    </label>
                    <textarea
                      rows={3}
                      value={msgBody}
                      onChange={(e) => setMsgBody(e.target.value)}
                      placeholder="Write the reminder or update message to display in the center of this user's screen..."
                      className="w-full p-3 rounded-[5px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] font-medium text-white focus:outline-none resize-none"
                      required
                    />
                  </div>

                  {/* Icon / Custom Image Picker */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] font-bold text-[#9BA3BC]">
                        Icon / Image
                      </label>
                      <button
                        type="button"
                        onClick={() => msgImageInputRef.current?.click()}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>Upload Image</span>
                      </button>
                      <input
                        ref={msgImageInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleMsgImageUpload}
                        className="hidden"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {PRESET_MESSAGE_ICONS.map((ic) => (
                        <button
                          key={ic.id}
                          type="button"
                          onClick={() => setMsgIconSrc(ic.src)}
                          title={ic.label}
                          className={`w-[38px] h-[38px] rounded-[6px] bg-[#141824] border flex items-center justify-center cursor-pointer transition-all ${
                            msgIconSrc === ic.src
                              ? 'border-[#0095FF] ring-1 ring-[#0095FF]'
                              : 'border-[#2E354B] hover:border-[#495374]'
                          }`}
                        >
                          <img src={ic.src} alt={ic.label} className="w-5 h-5 object-contain" />
                        </button>
                      ))}
                      {!PRESET_MESSAGE_ICONS.some((p) => p.src === msgIconSrc) && (
                        <div className="w-[38px] h-[38px] rounded-[6px] bg-[#141824] border border-[#0095FF] flex items-center justify-center overflow-hidden">
                          <img src={msgIconSrc} alt="Custom" className="w-full h-full object-cover" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Exact Display Duration */}
                  <div>
                    <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1.5">
                      Display Duration (Auto-hides after exact time)
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {(
                        [
                          ['10', 'sec', '10s'],
                          ['30', 'sec', '30s'],
                          ['1', 'min', '1m'],
                          ['5', 'min', '5m'],
                          ['1', 'hr', '1h'],
                        ] as const
                      ).map(([val, unit, label]) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => {
                            setMsgDurationValue(val);
                            setMsgDurationUnit(unit);
                          }}
                          className={`px-2.5 py-1 rounded-[4px] text-[11px] font-bold cursor-pointer ${
                            msgDurationValue === val && msgDurationUnit === unit
                              ? 'bg-[#0095FF] text-white'
                              : 'bg-[#141824] border border-[#2E354B] text-[#9BA3BC] hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        max={9999}
                        value={msgDurationValue}
                        onChange={(e) => setMsgDurationValue(e.target.value)}
                        className="w-[100px] h-[36px] px-3 rounded-[5px] bg-[#141824] border border-[#323A52] text-[13px] font-mono-num font-bold text-white focus:outline-none"
                      />
                      <select
                        value={msgDurationUnit}
                        onChange={(e) =>
                          setMsgDurationUnit(e.target.value as 'sec' | 'min' | 'hr')
                        }
                        className="flex-1 h-[36px] px-3 rounded-[5px] bg-[#141824] border border-[#323A52] text-[12.5px] font-bold text-white focus:outline-none cursor-pointer"
                      >
                        <option value="sec" className="bg-[#1B1F2C]">Seconds</option>
                        <option value="min" className="bg-[#1B1F2C]">Minutes</option>
                        <option value="hr" className="bg-[#1B1F2C]">Hours</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {selectedModalUser.reminderMessage && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateUser(selectedModalUser.id, (u) => ({
                            ...u,
                            reminderMessage: null,
                          }));
                          setControlModal(null);
                        }}
                        className="h-[38px] px-3.5 rounded-[6px] bg-[#2E181B] hover:bg-[#3C1E22] border border-[#EC5543]/50 text-[#FF8C82] text-[12px] font-bold cursor-pointer"
                      >
                        Clear Active
                      </button>
                    )}
                    <button
                      type="submit"
                      className="flex-1 h-[38px] px-4 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send to User Screen</span>
                    </button>
                  </div>
                </form>
              )}

              {/* MODAL 2: LOCK ACCOUNT */}
              {controlModal.type === 'lock' && (
                <form onSubmit={handleLockSubmit} className="p-5 flex flex-col gap-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1">
                      Lock Banner Title
                    </label>
                    <input
                      type="text"
                      value={lockTitle}
                      onChange={(e) => setLockTitle(e.target.value)}
                      className="w-full h-[38px] px-3 rounded-[5px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1">
                      Lock Explanation Shown to User
                    </label>
                    <textarea
                      rows={3}
                      value={lockReason}
                      onChange={(e) => setLockReason(e.target.value)}
                      className="w-full p-3 rounded-[5px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] font-medium text-white focus:outline-none resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1.5">
                      Lock Duration
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {(
                        [
                          ['30', 'sec', '30s'],
                          ['5', 'min', '5m'],
                          ['30', 'min', '30m'],
                          ['1', 'hr', '1h'],
                          ['1', 'day', '24h'],
                          ['0', 'forever', 'Until Unlocked'],
                        ] as const
                      ).map(([val, unit, label]) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => {
                            setLockDurationValue(val);
                            setLockDurationUnit(unit);
                          }}
                          className={`px-2.5 py-1 rounded-[4px] text-[11px] font-bold cursor-pointer ${
                            lockDurationUnit === unit &&
                            (unit === 'forever' || lockDurationValue === val)
                              ? 'bg-[#FF8A00] text-white'
                              : 'bg-[#141824] border border-[#2E354B] text-[#9BA3BC] hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {lockDurationUnit !== 'forever' && (
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={1}
                          max={9999}
                          value={lockDurationValue}
                          onChange={(e) => setLockDurationValue(e.target.value)}
                          className="w-[100px] h-[36px] px-3 rounded-[5px] bg-[#141824] border border-[#323A52] text-[13px] font-mono-num font-bold text-white focus:outline-none"
                        />
                        <select
                          value={lockDurationUnit}
                          onChange={(e) =>
                            setLockDurationUnit(
                              e.target.value as 'sec' | 'min' | 'hr' | 'day' | 'forever'
                            )
                          }
                          className="flex-1 h-[36px] px-3 rounded-[5px] bg-[#141824] border border-[#323A52] text-[12.5px] font-bold text-white focus:outline-none cursor-pointer"
                        >
                          <option value="sec" className="bg-[#1B1F2C]">Seconds</option>
                          <option value="min" className="bg-[#1B1F2C]">Minutes</option>
                          <option value="hr" className="bg-[#1B1F2C]">Hours</option>
                          <option value="day" className="bg-[#1B1F2C]">Days</option>
                          <option value="forever" className="bg-[#1B1F2C]">Until Admin Unlock</option>
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="px-3 py-2 rounded-[5px] bg-[#141824] border border-[#2B3349] text-[11px] text-[#9BA3BC]">
                    Contact Support Redirect included on lock screen:{' '}
                    <span className="text-[#4BB5FF] font-semibold">{VIP_TELEGRAM_SUPPORT_URL}</span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {selectedModalUser.lockState?.locked && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateUser(selectedModalUser.id, (u) => ({
                            ...u,
                            lockState: null,
                          }));
                          setControlModal(null);
                        }}
                        className="h-[38px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[12.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Unlock Now</span>
                      </button>
                    )}
                    <button
                      type="submit"
                      className="flex-1 h-[38px] px-4 rounded-[6px] bg-[#FF8A00] hover:bg-[#FF9D29] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Lock Account</span>
                    </button>
                  </div>
                </form>
              )}

              {/* MODAL 3: VIP INDICATORS ACCESS TOGGLE (PER-USER ONLY, NO LICENSE REQUIRED WHEN ON) */}
              {controlModal.type === 'vip' && (
                <form onSubmit={handleVipToggleSave} className="p-5 flex flex-col gap-4">
                  <p className="text-[12px] text-[#9BA3BC] leading-relaxed">
                    {isBn ? (
                      <>
                        শুধুমাত্র <strong className="text-white">{selectedModalUser.nickname}</strong>-এর
                        জন্য VIP Indicators এক্সেস চালু বা বন্ধ করুন। ON করলে কোনো লাইসেন্স ছাড়াই
                        ইউজার সাথে সাথে VIP Indicators ব্যবহার করতে পারবে।
                      </>
                    ) : (
                      <>
                        Turn VIP Indicators access ON or OFF exclusively for{' '}
                        <strong className="text-white">{selectedModalUser.nickname}</strong>. When
                        turned ON, the user gets instant access without needing a license key.
                      </>
                    )}
                  </p>

                  {/* Cloud Sync Status */}
                  <div
                    className={`px-3 py-2.5 rounded-[6px] border flex items-center justify-between gap-2 text-[11px] ${
                      isCloudAdminConnected
                        ? 'bg-[#0FAF59]/10 border-[#0FAF59]/35 text-[#2CE07F]'
                        : 'bg-[#F5A623]/10 border-[#F5A623]/35 text-[#FFC470]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isCloudAdminConnected ? (
                        <Cloud className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <CloudOff className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="font-semibold leading-snug">
                        {isCloudAdminConnected
                          ? isBn
                            ? 'ক্লাউড সিঙ্ক চালু — অন্য ডিভাইস/IP-তেও সাথে সাথে ON/OFF হবে।'
                            : 'Cloud Sync active — updates immediately across devices & IPs.'
                          : isBn
                          ? 'অন্য ডিভাইস/IP-তে পাঠাতে Google Admin কানেক্ট করুন (লোকাল সেশনে সাথে সাথে কাজ করবে)।'
                          : 'Connect Google Admin to sync across devices & IPs (updates local session instantly).'}
                      </span>
                    </div>
                    {!isCloudAdminConnected && onConnectCloudAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleCloudConnectClick()}
                        disabled={connectingCloud}
                        className="shrink-0 px-2.5 py-1 rounded-[4px] bg-[#F5A623] hover:bg-[#FFB53D] text-[#151824] font-extrabold text-[10.5px] cursor-pointer"
                      >
                        {connectingCloud ? '...' : isBn ? 'কানেক্ট' : 'Connect'}
                      </button>
                    )}
                  </div>

                  {/* Single Switch: VIP Indicators */}
                  <button
                    type="button"
                    onClick={() => {
                      setVipIndDraft((v) => !v);
                      setVipFeedback(null);
                    }}
                    className="w-full p-3.5 rounded-[7px] bg-[#141824] border border-[#2E354B] hover:border-[#495374] flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 text-left">
                      <img
                        src="/assets/icons/icon_tool_indicators.png"
                        alt="VIP Indicators"
                        className="w-5 h-5 object-contain"
                      />
                      <div>
                        <div className="text-[13px] font-bold text-white">VIP Indicators</div>
                        <div className="text-[11px] text-[#8E96B0]">
                          {isBn
                            ? 'ক্যান্ডেলস্টিক সিগন্যাল ইন্ডিকেটর ও প্যানেল এক্সেস'
                            : 'Allow candlestick signal indicator & panel access'}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-[5px] text-[11px] font-extrabold ${
                        vipIndDraft
                          ? 'bg-[#0FAF59] text-white'
                          : 'bg-[#2B3040] text-[#8E96B0]'
                      }`}
                    >
                      {vipIndDraft ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  {vipFeedback && (
                    <div
                      className={`px-3 py-2 rounded-[6px] border text-[11.5px] font-semibold ${
                        vipFeedback.ok
                          ? 'bg-[#0FAF59]/12 border-[#0FAF59]/40 text-[#2CE07F]'
                          : 'bg-[#DE4A3F]/15 border-[#EC5543]/45 text-[#FF8C82]'
                      }`}
                    >
                      {vipFeedback.msg}
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setVipIndDraft((v) => !v);
                        setVipFeedback(null);
                      }}
                      className="h-[38px] px-3.5 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>
                        {vipIndDraft
                          ? isBn
                            ? 'বন্ধ করুন (OFF)'
                            : 'Turn OFF'
                          : isBn
                          ? 'চালু করুন (ON)'
                          : 'Turn ON'}
                      </span>
                    </button>
                    <button
                      type="submit"
                      disabled={vipSaving}
                      className="flex-1 h-[38px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        {vipSaving
                          ? isBn
                            ? 'সেভ হচ্ছে...'
                            : 'Saving...'
                          : isBn
                          ? 'VIP Indicators সেভ করুন'
                          : 'Save VIP Indicators'}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* MODAL 4: CLOSE / REACTIVATE ACCOUNT */}
              {controlModal.type === 'close' && (
                <div className="p-5 flex flex-col gap-4">
                  <div
                    className={`flex items-start gap-2.5 p-3.5 rounded-[7px] border ${
                      selectedModalUser.isClosed
                        ? 'bg-[#0FAF59]/12 border-[#0FAF59]/40 text-[#2CE07F]'
                        : 'bg-[#DE4A3F]/15 border-[#EC5543]/45 text-[#FF8C82]'
                    }`}
                  >
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="text-[12px] font-semibold leading-snug">
                      {selectedModalUser.isClosed
                        ? 'This account is currently CLOSED. Reactivate it to restore login and trading access.'
                        : 'Closing this account blocks the user from entering or logging into the platform until an admin reactivates it.'}
                    </div>
                  </div>

                  {!selectedModalUser.isClosed && (
                    <div>
                      <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1">
                        Closure Reason (Shown in Red on Login Screen)
                      </label>
                      <textarea
                        rows={3}
                        value={closeReasonDraft}
                        onChange={(e) => setCloseReasonDraft(e.target.value)}
                        className="w-full p-3 rounded-[5px] bg-[#141824] border border-[#323A52] focus:border-[#EC5543] text-[12.5px] font-medium text-white focus:outline-none resize-none"
                      />
                    </div>
                  )}

                  <div className="px-3 py-2 rounded-[5px] bg-[#141824] border border-[#2B3349] text-[11px] text-[#9BA3BC]">
                    Login Page Support Contact:{' '}
                    <span className="text-[#4BB5FF] font-semibold">
                      {VIP_OFFICIAL_SUPPORT_EMAIL}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setControlModal(null)}
                      className="h-[38px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[12.5px] font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    {selectedModalUser.isClosed ? (
                      <button
                        type="button"
                        onClick={() => handleCloseToggle(false)}
                        className="flex-1 h-[38px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>Reactivate Account</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleCloseToggle(true)}
                        className="flex-1 h-[38px] px-4 rounded-[6px] bg-[#EC5543] hover:bg-[#F76251] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Ban className="w-4 h-4" />
                        <span>Close Account</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* MODAL 5: EDIT LIVE BALANCE */}
              {controlModal.type === 'balance' && (() => {
                const modalCurSymbol =
                  getCurrencyConfig(selectedModalUser.currency as CurrencyCode).symbol || '$';
                const fmtMoney = (n: number) =>
                  `${modalCurSymbol}${n.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`;
                return (
                  <form onSubmit={handleBalanceSubmit} className="p-5 flex flex-col gap-4">
                    {/* Current & New Preview Row */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="p-3 rounded-[6px] bg-[#141824] border border-[#2C3348]">
                        <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                          {isBn ? 'বর্তমান লাইভ ব্যালেন্স' : 'Current Live Balance'}
                        </div>
                        <div className="text-[16px] font-extrabold font-mono-num text-white mt-0.5">
                          {fmtMoney(selectedModalUser.liveBalance)}
                        </div>
                      </div>
                      <div className="p-3 rounded-[6px] bg-[#0FAF59]/10 border border-[#0FAF59]/40">
                        <div className="text-[10px] font-bold text-[#2CE07F] uppercase">
                          {isBn ? 'নতুন লাইভ ব্যালেন্স' : 'New Live Balance'}
                        </div>
                        <div className="text-[16px] font-extrabold font-mono-num text-[#2CE07F] mt-0.5">
                          {fmtMoney(computedPreviewBalance)}
                        </div>
                      </div>
                    </div>

                    {/* Cloud Sync Status */}
                    <div
                      className={`px-3 py-2.5 rounded-[6px] border flex items-center justify-between gap-2 text-[11px] ${
                        isCloudAdminConnected
                          ? 'bg-[#0FAF59]/10 border-[#0FAF59]/35 text-[#2CE07F]'
                          : 'bg-[#F5A623]/10 border-[#F5A623]/35 text-[#FFC470]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isCloudAdminConnected ? (
                          <Cloud className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <CloudOff className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="font-semibold leading-snug">
                          {isCloudAdminConnected
                            ? isBn
                              ? 'ক্লাউড সিঙ্ক চালু — অন্য ডিভাইস বা IP-তেও ইনস্ট্যান্ট আপডেট হবে।'
                              : 'Cloud Sync active — updates immediately across devices & IPs.'
                            : isBn
                            ? 'অন্য ডিভাইস/IP-তে পাঠাতে Google Admin কানেক্ট করুন (লোকাল সেশনে সাথে সাথে কাজ করবে)।'
                            : 'Connect Google Admin to sync across devices & IPs (updates local session instantly).'}
                        </span>
                      </div>
                      {!isCloudAdminConnected && onConnectCloudAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleCloudConnectClick()}
                          disabled={connectingCloud}
                          className="shrink-0 px-2.5 py-1 rounded-[4px] bg-[#F5A623] hover:bg-[#FFB53D] text-[#151824] font-extrabold text-[10.5px] cursor-pointer"
                        >
                          {connectingCloud
                            ? '...'
                            : isBn
                            ? 'কানেক্ট'
                            : 'Connect'}
                        </button>
                      )}
                    </div>

                    {/* Mode Switch: Set / Add / Subtract */}
                    <div className="grid grid-cols-3 gap-1.5 bg-[#141824] p-1 rounded-[6px] border border-[#2C3348]">
                      {(
                        [
                          ['set', isBn ? 'সেট করুন' : 'Set Exact'],
                          ['add', isBn ? 'যোগ (+)' : 'Add (+)'],
                          ['sub', isBn ? 'বিয়োগ (-)' : 'Subtract (-)'],
                        ] as const
                      ).map(([modeKey, label]) => (
                        <button
                          key={modeKey}
                          type="button"
                          onClick={() => {
                            setBalanceMode(modeKey);
                            setBalanceFeedback(null);
                            if (modeKey === 'set') {
                              setBalanceDraft(String(selectedModalUser.liveBalance));
                            } else {
                              setBalanceDraft('500');
                            }
                          }}
                          className={`h-[32px] rounded-[4px] text-[11.5px] font-bold cursor-pointer transition-colors ${
                            balanceMode === modeKey
                              ? 'bg-[#0FAF59] text-white'
                              : 'text-[#9BA3BC] hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {/* Numeric Input */}
                    <div>
                      <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1">
                        {balanceMode === 'set'
                          ? isBn
                            ? `লাইভ ব্যালেন্স অ্যামাউন্ট (${selectedModalUser.currency})`
                            : `New Live Balance Amount (${selectedModalUser.currency})`
                          : balanceMode === 'add'
                          ? isBn
                            ? `কত যোগ করবেন (${selectedModalUser.currency})`
                            : `Amount to Add (${selectedModalUser.currency})`
                          : isBn
                          ? `কত বিয়োগ করবেন (${selectedModalUser.currency})`
                          : `Amount to Subtract (${selectedModalUser.currency})`}
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] font-extrabold text-[#2CE07F]">
                          {modalCurSymbol}
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100000000"
                          value={balanceDraft}
                          onChange={(e) => {
                            setBalanceDraft(e.target.value);
                            setBalanceFeedback(null);
                          }}
                          placeholder="500.00"
                          className="w-full h-[42px] pl-8 pr-3.5 rounded-[5px] bg-[#141824] border border-[#323A52] focus:border-[#0FAF59] text-[15px] font-extrabold font-mono-num text-white focus:outline-none"
                          required
                          autoFocus
                        />
                      </div>

                      {/* Quick Presets */}
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {[0, 100, 500, 1000, 5000, 10000].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setBalanceDraft(String(preset));
                              setBalanceFeedback(null);
                            }}
                            className={`px-2.5 py-1 rounded-[4px] border text-[11px] font-mono-num font-bold cursor-pointer transition-colors ${
                              Number(balanceDraft) === preset
                                ? 'bg-[#0FAF59]/20 border-[#0FAF59] text-[#2CE07F]'
                                : 'bg-[#141824] border-[#2E354B] text-[#AEB6CC] hover:text-white'
                            }`}
                          >
                            {modalCurSymbol}
                            {preset.toLocaleString('en-US')}
                          </button>
                        ))}
                      </div>
                    </div>

                    {balanceFeedback && (
                      <div
                        className={`px-3 py-2 rounded-[5px] border text-[11.5px] font-bold flex items-center gap-2 ${
                          balanceFeedback.ok
                            ? 'bg-[#0FAF59]/15 border-[#0FAF59]/45 text-[#2CE07F]'
                            : 'bg-[#DE4A3F]/15 border-[#EC5543]/45 text-[#FF8C82]'
                        }`}
                      >
                        {balanceFeedback.ok ? (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{balanceFeedback.msg}</span>
                      </div>
                    )}

                    <div className="text-[11px] text-[#8E96B0] leading-snug">
                      {isBn
                        ? 'সেভ করলেই এই ব্যালেন্স ইউজারের লাইভ অ্যাকাউন্টে যোগ হবে। ওই ব্যালেন্স দিয়ে করা প্রতিটি ট্রেড লিডারবোর্ড, ট্রেড হিস্ট্রি এবং অ্যানালিটিক পেজে রিয়েল ট্রেডের মতো দেখাবে।'
                        : 'Once saved, this balance immediately appears in the user’s Live account. Trades placed with it show in Leaderboard, Trade History, and Analytics like real trades.'}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setControlModal(null)}
                        className="h-[38px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[12.5px] font-bold cursor-pointer"
                      >
                        {isBn ? 'বাতিল' : 'Cancel'}
                      </button>
                      <button
                        type="submit"
                        disabled={balanceSaving}
                        className="flex-1 h-[38px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Wallet className="w-4 h-4" />
                        <span>
                          {balanceSaving
                            ? isBn
                              ? 'সেভ হচ্ছে...'
                              : 'Saving...'
                            : isBn
                            ? 'ব্যালেন্স সেভ করুন'
                            : 'Save Balance'}
                        </span>
                      </button>
                    </div>
                  </form>
                );
              })()}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Payment Policy Fullscreen Admin Workspace */}
      <PaymentPolicyOverlay
        open={paymentPolicyOpen}
        initialTab={paymentPolicyTab}
        policy={paymentPolicy}
        serverStatus={binanceServerStatus}
        isSuperAdmin={isSuperAdmin}
        onClose={() => setPaymentPolicyOpen(false)}
      />

      {/* Live E-Pay Support Center Fullscreen Admin Workspace (bKash / Nagad) */}
      <EpaySupportOverlay
        open={epaySupportOpen}
        onClose={() => setEpaySupportOpen(false)}
      />

      {/* Live Member Support / Request Center Fullscreen Admin Workspace */}
      <MemberSupportOverlay
        open={memberSupportOpen}
        onClose={() => setMemberSupportOpen(false)}
      />
    </div>
  );
};
