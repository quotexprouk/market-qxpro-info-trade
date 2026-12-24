import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { CURRENCIES, CurrencyCode } from '../data/currencies';
import {
  getMyCloudWallet,
  loginWithEmailPassword,
  registerWithEmailPassword,
  reloadFirebaseUser,
  resendVerificationEmail,
  sendFirebasePasswordReset,
  signInWithGooglePopup,
  signOutFirebaseAuth,
  syncMyCloudWalletAndProfile,
} from '../firebase';
import { ManagedUserRecord, UserLockState } from '../types/trading';

export const DEMO_AUTH_USERS_KEY = 'qx_demo_auth_users_v1';
export const DEMO_AUTH_SESSION_KEY = 'qx_demo_auth_session_v1';
export const SESSION_INACTIVITY_MS = 3 * 24 * 60 * 60 * 1000; // 3 days (72 hours)

export interface DemoAuthUserRecord {
  id: string;
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  country: string;
  currency: CurrencyCode;
  passwordSalt: string;
  passwordHash: string;
  promoCode?: string;
  createdAtMs: number;
}

export interface DemoAuthSession {
  userId: string;
  email: string;
  loggedInAtMs: number;
  lastActiveAtMs: number;
  rememberMe?: boolean;
}

const COUNTRIES = [
  'Bangladesh',
  'India',
  'Pakistan',
  'Indonesia',
  'Brazil',
  'Malaysia',
  'Turkey',
  'Vietnam',
  'Philippines',
  'Thailand',
  'Egypt',
  'Nigeria',
  'United Arab Emirates',
  'Saudi Arabia',
  'United Kingdom',
  'Germany',
  'France',
  'Spain',
  'Italy',
  'Portugal',
  'Poland',
  'Netherlands',
  'Canada',
  'Australia',
  'New Zealand',
  'Japan',
  'South Korea',
  'Singapore',
  'Sri Lanka',
  'Nepal',
  'Mexico',
  'Argentina',
  'Colombia',
  'Chile',
  'Peru',
  'South Africa',
  'Kenya',
  'Morocco',
  'Iraq',
  'Guatemala',
  'Kazakhstan',
  'Uzbekistan',
  'Ukraine',
  'Romania',
];

const DEMO_PROMO_CODES = new Set([
  'QUOTEX50',
  'WELCOME50',
  'BONUS50',
  'PRO50',
  'DEMO100',
  'QXVIP',
]);

function generateSalt(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashDemoPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function generateSixDigitCode(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

function generateUid(): string {
  return String(Math.floor(10000000 + Math.random() * 89999999));
}

export function loadDemoAuthUsers(): DemoAuthUserRecord[] {
  try {
    const raw = localStorage.getItem(DEMO_AUTH_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDemoAuthUsers(users: DemoAuthUserRecord[]): void {
  try {
    localStorage.setItem(DEMO_AUTH_USERS_KEY, JSON.stringify(users));
  } catch {
    // Ignore storage error
  }
}

export function isDemoAuthSessionExpired(
  session: DemoAuthSession | null,
  nowMs: number = Date.now()
): boolean {
  if (!session) return true;
  const lastActive =
    typeof session.lastActiveAtMs === 'number' && Number.isFinite(session.lastActiveAtMs)
      ? session.lastActiveAtMs
      : session.loggedInAtMs;
  if (!Number.isFinite(lastActive)) return true;
  return nowMs - lastActive > SESSION_INACTIVITY_MS;
}

export function loadDemoAuthSession(): DemoAuthSession | null {
  try {
    const raw = localStorage.getItem(DEMO_AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DemoAuthSession>;
    if (
      typeof parsed?.userId === 'string' &&
      typeof parsed?.email === 'string' &&
      parsed.userId.length > 0
    ) {
      const now = Date.now();
      const loggedInAtMs =
        typeof parsed.loggedInAtMs === 'number' && Number.isFinite(parsed.loggedInAtMs)
          ? parsed.loggedInAtMs
          : now;
      const lastActiveAtMs =
        typeof parsed.lastActiveAtMs === 'number' && Number.isFinite(parsed.lastActiveAtMs)
          ? parsed.lastActiveAtMs
          : loggedInAtMs;

      const session: DemoAuthSession = {
        userId: parsed.userId,
        email: parsed.email,
        loggedInAtMs,
        lastActiveAtMs,
        rememberMe: parsed.rememberMe !== false,
      };

      if (isDemoAuthSessionExpired(session, now)) {
        clearDemoAuthSession();
        return null;
      }

      return session;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDemoAuthSession(session: DemoAuthSession): void {
  try {
    localStorage.setItem(DEMO_AUTH_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage error
  }
}

export function touchDemoAuthSession(): DemoAuthSession | null {
  const current = loadDemoAuthSession();
  if (!current) return null;
  const updated: DemoAuthSession = {
    ...current,
    lastActiveAtMs: Date.now(),
  };
  saveDemoAuthSession(updated);
  return updated;
}

export function clearDemoAuthSession(): void {
  try {
    localStorage.removeItem(DEMO_AUTH_SESSION_KEY);
  } catch {
    // Ignore storage error
  }
}

interface LoginCodeBannerProps {
  visible: boolean;
  code: string | null;
  email: string;
  purpose: 'login' | 'reset';
  onDismiss: () => void;
}

const LoginCodeBanner: React.FC<LoginCodeBannerProps> = ({
  visible,
  code,
  email,
  purpose,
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
    <div className="fixed top-3 inset-x-0 z-[150] flex justify-center px-3 pointer-events-none select-none">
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
              <div className="w-[44px] h-[44px] rounded-[8px] bg-[#090B11] border border-[#2C334B] flex items-center justify-center shrink-0">
                <img
                  src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
                  alt="QUOTEX"
                  className="w-[29px] h-[29px] object-contain"
                />
              </div>

              <div className="flex-1 min-w-0 leading-snug">
                <div className="text-[12.5px] sm:text-[13px] font-bold text-white truncate">
                  {purpose === 'reset'
                    ? `Password Reset Verification (${email})`
                    : `QUOTEX Login Verification (${email})`}
                </div>
                <div className="text-[11.5px] sm:text-[12px] font-medium text-[#C5CDE2] mt-1 flex flex-wrap items-center gap-1.5">
                  <span>Your 6-Digit verification code is</span>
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

/* Google multi-color G mark */
const GoogleLogoMark: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 5.04c1.68 0 3.19.58 4.38 1.71l3.28-3.28C17.68 1.62 15.09.5 12 .5 7.45.5 3.51 3.11 1.61 6.91l3.82 2.96C6.34 7.12 8.94 5.04 12 5.04z"
    />
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.51h6.47c-.28 1.48-1.12 2.74-2.38 3.58l3.7 2.87c2.16-1.99 3.7-4.92 3.7-8.69z"
    />
    <path
      fill="#FBBC05"
      d="M5.43 14.13c-.23-.69-.36-1.42-.36-2.18s.13-1.49.36-2.18L1.61 6.81C.59 8.84 0 11.12 0 12c0 .88.59 3.16 1.61 5.19l3.82-3.06z"
    />
    <path
      fill="#34A853"
      d="M12 23.5c3.24 0 5.96-1.07 7.94-2.91l-3.7-2.87c-1.07.72-2.44 1.15-4.24 1.15-3.06 0-5.66-2.08-6.57-4.88L1.61 17.05C3.51 20.89 7.45 23.5 12 23.5z"
    />
  </svg>
);

/* Decorative Chart Wave + Perspective Grid scoped to the Hero section */
const AuthChartBackdrop: React.FC = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
    <div
      className="absolute inset-0"
      style={{
        background:
          'radial-gradient(ellipse 90% 60% at 50% 25%, #202436 0%, #1C1F2D 60%, #1C1F2D 100%)',
      }}
    />

    <svg
      viewBox="0 0 1920 420"
      preserveAspectRatio="none"
      className="absolute left-0 right-0 bottom-[7%] w-full h-[320px] sm:h-[360px] opacity-80"
    >
      <defs>
        <linearGradient id="authChartAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1D66AD" stopOpacity="0.24" />
          <stop offset="65%" stopColor="#173862" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#1C1F2D" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="authChartStrokeGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1E5EA1" stopOpacity="0.5" />
          <stop offset="25%" stopColor="#2679CC" stopOpacity="0.65" />
          <stop offset="50%" stopColor="#2679CC" stopOpacity="0.22" />
          <stop offset="75%" stopColor="#2679CC" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#1E5EA1" stopOpacity="0.5" />
        </linearGradient>
      </defs>
      <path
        d="M0,190 L52,160 L108,215 L158,200 L212,248 L266,228 L322,226 L374,195 L426,188 L472,216 L512,175 L560,190 L612,148 L660,192 L718,225 L778,222 L836,204 L895,244 L960,210 L1022,222 L1080,198 L1132,208 L1190,195 L1238,242 L1292,208 L1352,204 L1412,182 L1472,202 L1528,158 L1588,125 L1642,188 L1695,168 L1748,145 L1798,216 L1852,142 L1920,170 L1920,420 L0,420 Z"
        fill="url(#authChartAreaGrad)"
      />
      <path
        d="M0,190 L52,160 L108,215 L158,200 L212,248 L266,228 L322,226 L374,195 L426,188 L472,216 L512,175 L560,190 L612,148 L660,192 L718,225 L778,222 L836,204 L895,244 L960,210 L1022,222 L1080,198 L1132,208 L1190,195 L1238,242 L1292,208 L1352,204 L1412,182 L1472,202 L1528,158 L1588,125 L1642,188 L1695,168 L1748,145 L1798,216 L1852,142 L1920,170"
        fill="none"
        stroke="url(#authChartStrokeGrad)"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>

    <svg
      viewBox="0 0 1920 180"
      preserveAspectRatio="none"
      className="absolute bottom-0 left-0 right-0 w-full h-[140px] sm:h-[165px] opacity-65"
    >
      <defs>
        <linearGradient id="authGridFadeH" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#9C5662" stopOpacity="0.22" />
          <stop offset="50%" stopColor="#6D4B63" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#9C5662" stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id="authGridFadeV" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#854E5D" stopOpacity="0" />
          <stop offset="35%" stopColor="#854E5D" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#6E789E" stopOpacity="0.12" />
        </linearGradient>
      </defs>
      <line x1="0" y1="30" x2="1920" y2="30" stroke="url(#authGridFadeH)" strokeWidth="1" />
      <line x1="0" y1="54" x2="1920" y2="54" stroke="url(#authGridFadeH)" strokeWidth="1" />
      <line x1="0" y1="84" x2="1920" y2="84" stroke="url(#authGridFadeH)" strokeWidth="1" />
      <line x1="0" y1="122" x2="1920" y2="122" stroke="url(#authGridFadeH)" strokeWidth="1" />
      <line x1="0" y1="168" x2="1920" y2="168" stroke="url(#authGridFadeH)" strokeWidth="1" />
      {Array.from({ length: 17 }).map((_, i) => {
        const topX = 160 + i * 100;
        const botX = (topX - 960) * 1.9 + 960;
        return (
          <line
            key={i}
            x1={topX}
            y1="0"
            x2={botX}
            y2="180"
            stroke="url(#authGridFadeV)"
            strokeWidth="1"
          />
        );
      })}
    </svg>
  </div>
);

/* Platform badge icons matching the footer screenshot */
const GooglePlayIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0" aria-hidden="true">
    <path fill="#00D2FF" d="M3.2 2.4c-.2.2-.3.6-.3 1v17.2c0 .4.1.8.3 1l.1.1L13 12v-.2L3.3 2.3l-.1.1z" />
    <path fill="#00F076" d="M16.2 15.3L13 12v-.2l3.2-3.2.1.1 3.8 2.2c1.1.6 1.1 1.6 0 2.2l-3.8 2.1-.1.1z" />
    <path fill="#FF3A44" d="M16.3 15.2L13 11.9 3.2 21.7c.4.4 1 .4 1.7 0l11.4-6.5z" />
    <path fill="#FFD500" d="M16.3 8.7L4.9 2.2c-.7-.4-1.3-.3-1.7.1L13 12l3.3-3.3z" />
  </svg>
);

const AppleIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0 fill-white" aria-hidden="true">
    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.32c.68-.83 1.14-1.99 1.01-3.15-.98.04-2.17.65-2.87 1.47-.63.73-1.18 1.91-1.03 3.04 1.1.08 2.21-.55 2.89-1.36" />
  </svg>
);

const WindowsIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0 fill-[#00ADEF]" aria-hidden="true">
    <path d="M2 5.4l8.3-1.2v7.8H2V5.4zm9.3-1.3L22 2.5V12h-10.7V4.1zM2 13h8.3v7.8L2 19.6V13zm9.3 0H22v9.5l-10.7-1.6V13z" />
  </svg>
);

const MacOsBadgeIcon: React.FC = () => (
  <div className="w-[20px] h-[20px] rounded-full bg-white text-black flex flex-col items-center justify-center shrink-0 leading-none">
    <span className="text-[4px] font-bold tracking-tight">mac</span>
    <span className="text-[6.5px] font-black tracking-tight -mt-[0.5px]">OS</span>
  </div>
);

const FacebookIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#289BFF] shrink-0" aria-hidden="true">
    <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
  </svg>
);

const InstagramIcon: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    className="w-4 h-4 stroke-[#289BFF] fill-none shrink-0"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="0.8" fill="#289BFF" stroke="none" />
  </svg>
);

const TelegramIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#289BFF] shrink-0" aria-hidden="true">
    <path d="M21.9 4.2c-.3-.3-.8-.3-1.3-.1L3.1 10.9c-.7.3-.7 1.2 0 1.4l4.5 1.5 1.7 5.3c.2.6 1 .8 1.4.3l2.6-2.5 4.8 3.5c.6.4 1.4.1 1.6-.6l3.2-14.2c.1-.5-.1-1.1-.4-1.4zM9.2 13.4l8.8-5.5-6.9 6.6-.3 3.2-1.6-4.3z" />
  </svg>
);

interface FloatingInputBoxProps {
  label: string;
  focused?: boolean;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}

const FloatingInputBox: React.FC<FloatingInputBoxProps> = ({
  label,
  focused = false,
  rightSlot,
  children,
}) => (
  <div className="relative">
    <div
      className={`w-full h-[46px] rounded-[5px] border transition-colors flex items-center bg-[#272C3D] ${
        focused ? 'border-[#289BFF]' : 'border-[#4D546B] hover:border-[#636B85]'
      }`}
    >
      {children}
      {rightSlot}
    </div>
    <span
      className={`absolute left-2.5 -top-[7.5px] px-1.5 bg-[#272C3D] text-[11px] font-medium leading-none pointer-events-none transition-colors ${
        focused ? 'text-[#289BFF]' : 'text-[#8C94AC]'
      }`}
    >
      {label}
    </span>
  </div>
);

interface SquareCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
}

const SquareCheckbox: React.FC<SquareCheckboxProps> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={() => onChange(!checked)}
    className={`w-[22px] h-[22px] rounded-[4px] border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
      checked
        ? 'bg-white border-white text-[#289BFF]'
        : 'bg-transparent border-[#565E77] hover:border-[#7E87A3] text-transparent'
    }`}
  >
    <Check className="w-3.5 h-3.5 stroke-[3.2]" />
  </button>
);

export interface AuthPageProps {
  managedUsers: ManagedUserRecord[];
  onRegisterUser: (userRecord: ManagedUserRecord) => void;
  onLoginComplete: (
    userRecord: ManagedUserRecord,
    session: DemoAuthSession,
    mode?: 'register' | 'login'
  ) => void;
  onPlayNotificationSound: () => void;
}

type AuthTab = 'login' | 'register';
type InfoModalKind =
  | null
  | 'about'
  | 'faq'
  | 'blog'
  | 'agreement'
  | 'google'
  | 'financial'
  | 'verification'
  | 'reviews'
  | 'contacts'
  | 'affiliate'
  | 'privacy'
  | 'risk'
  | 'rules'
  | 'nontrading'
  | 'payment'
  | 'download'
  | 'social';

export const AuthPage: React.FC<AuthPageProps> = ({
  managedUsers,
  onRegisterUser,
  onLoginComplete,
  onPlayNotificationSound,
}) => {
  const [tab, setTab] = useState<AuthTab>('login');
  const [lang, setLang] = useState<'EN' | 'BN'>('EN');
  const [langOpen, setLangOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileLangOpen, setMobileLangOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<InfoModalKind>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loginFocusedField, setLoginFocusedField] = useState<'email' | 'password' | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginSuccessMsg, setLoginSuccessMsg] = useState<string | null>(null);
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  // Login 2FA OTP step (returning user login only)
  const [otpStep, setOtpStep] = useState(false);
  const [pendingAuthUser, setPendingAuthUser] = useState<DemoAuthUserRecord | null>(null);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [bannerVisible, setBannerVisible] = useState(false);
  const [bannerPurpose, setBannerPurpose] = useState<'login' | 'reset'>('login');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpError, setOtpError] = useState<string | null>(null);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const bannerTimerRef = useRef<number | null>(null);

  // Forgot Password flow (compact popup modal with New Password & Confirm Your Password)
  const [forgotStep, setForgotStep] = useState<'closed' | 'email' | 'reset'>('closed');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [showForgotNewPassword, setShowForgotNewPassword] = useState(false);
  const [showForgotConfirmPassword, setShowForgotConfirmPassword] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSuccessMsg, setForgotSuccessMsg] = useState<string | null>(null);
  const [forgotSaving, setForgotSaving] = useState(false);
  const [forgotTargetUser, setForgotTargetUser] = useState<DemoAuthUserRecord | null>(null);

  // Firebase Email Verification gate (enforces verified email for live Firestore access)
  const [verifyEmailStep, setVerifyEmailStep] = useState<{
    email: string;
    uid: string;
    country: string;
    currency: CurrencyCode;
    origin: 'register' | 'login';
  } | null>(null);
  const [verifyEmailChecking, setVerifyEmailChecking] = useState(false);
  const [verifyEmailResending, setVerifyEmailResending] = useState(false);
  const [verifyEmailCooldown, setVerifyEmailCooldown] = useState(0);
  const [verifyEmailMsg, setVerifyEmailMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Registration state
  const [regCountry, setRegCountry] = useState('');
  const [countrySearch, setCountrySearch] = useState('');
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const [regCurrency, setRegCurrency] = useState<CurrencyCode>('USD');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regPromoCode, setRegPromoCode] = useState('');
  const [promoStatus, setPromoStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [regAgreedAge, setRegAgreedAge] = useState(false);
  const [regAgreedNonUs, setRegAgreedNonUs] = useState(false);
  const [regFocusedField, setRegFocusedField] = useState<
    'country' | 'currency' | 'email' | 'password' | 'promo' | null
  >(null);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSubmitting, setRegSubmitting] = useState(false);

  const countryBoxRef = useRef<HTMLDivElement | null>(null);
  const langBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (countryBoxRef.current && !countryBoxRef.current.contains(e.target as Node)) {
        setCountryDropdownOpen(false);
      }
      if (langBoxRef.current && !langBoxRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter((c) => c.toLowerCase().includes(q));
  }, [countrySearch]);

  const scrollToTopSmooth = () => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showCodeBanner = (code: string, purpose: 'login' | 'reset') => {
    setBannerPurpose(purpose);
    setGeneratedCode(code);
    setBannerVisible(true);
    onPlayNotificationSound();
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setBannerVisible(false);
      bannerTimerRef.current = null;
    }, 60_000);
  };

  const resetOtpFlow = () => {
    setOtpStep(false);
    setPendingAuthUser(null);
    setOtpDigits(['', '', '', '', '', '']);
    setOtpError(null);
    setBannerVisible(false);
    setGeneratedCode(null);
  };

  const resetForgotFlow = () => {
    setForgotStep('closed');
    setForgotEmail('');
    setForgotNewPassword('');
    setForgotConfirmPassword('');
    setShowForgotNewPassword(false);
    setShowForgotConfirmPassword(false);
    setForgotError(null);
    setForgotSuccessMsg(null);
    setForgotSaving(false);
    setForgotTargetUser(null);
    setBannerVisible(false);
    setGeneratedCode(null);
  };

  const clearVerifyEmailFlow = async (shouldSignOut = false) => {
    setVerifyEmailStep(null);
    setVerifyEmailMsg(null);
    setVerifyEmailCooldown(0);
    setVerifyEmailChecking(false);
    setVerifyEmailResending(false);
    if (shouldSignOut) {
      await signOutFirebaseAuth();
    }
  };

  const handleTabSwitch = (next: AuthTab, shouldScrollTop = true) => {
    setTab(next);
    setLoginError(null);
    setLoginSuccessMsg(null);
    setRegError(null);
    setCountryDropdownOpen(false);
    resetForgotFlow();
    if (verifyEmailStep) {
      void clearVerifyEmailFlow(true);
    }
    if (next === 'register') {
      resetOtpFlow();
    }
    if (shouldScrollTop) {
      scrollToTopSmooth();
    }
  };

  // Cooldown timer for Resend Verification Email button
  useEffect(() => {
    if (verifyEmailCooldown <= 0) return;
    const id = window.setInterval(() => {
      setVerifyEmailCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [verifyEmailCooldown]);

  const buildManagedRecordFromAuth = (authUser: DemoAuthUserRecord): ManagedUserRecord => {
    const existing = managedUsers.find(
      (u) => u.id === authUser.id || u.email.toLowerCase() === authUser.email.toLowerCase()
    );
    if (existing) {
      return existing;
    }
    return {
      id: authUser.id,
      uid: authUser.uid,
      nickname: `${authUser.firstName} ${authUser.lastName}`.trim() || `#${authUser.uid}`,
      email: authUser.email,
      firstName: authUser.firstName,
      lastName: authUser.lastName,
      dob: '',
      country: authUser.country || 'Bangladesh',
      address: '',
      avatarUrl: null,
      liveBalance: 0,
      demoBalance: 10000,
      currency: authUser.currency || 'USD',
      isOnline: true,
      lastSeenLabel: 'Active session',
      licenseKey: null,
      vipIndicatorsEnabled: false,
      vipMembersEnabled: false,
      reminderMessage: null,
      lockState: null,
      isClosed: false,
      closedReason: '',
      closedAtMs: null,
      isCurrentSession: true,
    };
  };

  const handleApplyPromo = () => {
    const clean = regPromoCode.trim().toUpperCase();
    if (!clean) {
      setPromoStatus({ ok: false, msg: 'Enter a promo code first.' });
      return;
    }
    if (DEMO_PROMO_CODES.has(clean) || clean.length >= 4) {
      setPromoStatus({ ok: true, msg: `Promo code "${clean}" applied for demo.` });
    } else {
      setPromoStatus({ ok: false, msg: 'Invalid promo code.' });
    }
  };

  /* Shared helper: Hydrate cloud wallet/profile & enter app live for ANY verified Firebase user */
  const completeVerifiedFirebaseSession = async (
    fbUser: User,
    opts: {
      origin: 'login' | 'register';
      country?: string;
      currency?: CurrencyCode;
    }
  ): Promise<boolean> => {
    const emailClean = (fbUser.email || '').trim().toLowerCase();
    if (!emailClean) return false;

    if (fbUser.emailVerified) {
      try {
        await fbUser.getIdToken(true);
      } catch (tokenErr) {
        console.error('Firebase token refresh warning:', tokenErr);
      }
    }

    const existingWallet = await getMyCloudWallet(fbUser.uid);
    if (existingWallet?.adminIsClosed) {
      const reasonMsg = existingWallet.adminClosedReason
        ? `This account has been closed: ${existingWallet.adminClosedReason}`
        : 'This account has been closed by administrator.';
      await signOutFirebaseAuth();
      setVerifyEmailStep(null);
      setTab('login');
      setLoginError(reasonMsg);
      return false;
    }

    const localMatch = managedUsers.find(
      (u) =>
        u.id !== 'current-session-user' &&
        (!u.cloudOwnerUid || u.cloudOwnerUid === fbUser.uid) &&
        (u.email.toLowerCase() === emailClean ||
          (existingWallet && u.uid === existingWallet.accountUid))
    );

    const now = Date.now();
    const safeLocalUid =
      localMatch?.uid && localMatch.uid !== '91973015' ? localMatch.uid : '';
    const uid = existingWallet?.accountUid || safeLocalUid || generateUid();
    const id = localMatch?.id || `fb-user-${uid}`;
    const displayParts = (fbUser.displayName || '').trim().split(/\s+/);
    const firstName = localMatch?.firstName || displayParts[0] || '';
    const lastName = localMatch?.lastName || displayParts.slice(1).join(' ') || '';
    const nickname =
      existingWallet?.nickname ||
      localMatch?.nickname ||
      (fbUser.displayName?.trim() || `#${uid}`);
    const chosenCountry =
      existingWallet?.country ||
      localMatch?.country ||
      (opts.country && opts.country.trim()) ||
      regCountry.trim() ||
      'Bangladesh';
    const chosenCurrency = (existingWallet?.currency ||
      localMatch?.currency ||
      opts.currency ||
      regCurrency ||
      'USD') as CurrencyCode;

    let parsedLock: UserLockState | null = localMatch?.lockState ?? null;
    if (existingWallet && (existingWallet.lastAdminLockUpdatedAtMs ?? 0) > 0) {
      if (existingWallet.adminLockJson) {
        try {
          const raw = JSON.parse(existingWallet.adminLockJson) as UserLockState;
          parsedLock = raw && typeof raw.locked === 'boolean' ? raw : null;
        } catch {
          parsedLock = null;
        }
      } else {
        parsedLock = null;
      }
    }

    const resolvedLiveBalance = existingWallet
      ? existingWallet.liveBalance
      : localMatch?.liveBalance ?? 0;
    const resolvedDemoBalance = existingWallet
      ? existingWallet.demoBalance
      : localMatch?.demoBalance ?? 10000;
    const resolvedVipIndicators = existingWallet
      ? Boolean(existingWallet.vipIndicatorsGranted)
      : Boolean(localMatch?.vipIndicatorsEnabled);

    const userRecord: ManagedUserRecord = {
      id,
      uid,
      nickname,
      email: emailClean,
      firstName,
      lastName,
      dob: localMatch?.dob || '',
      country: chosenCountry,
      address: localMatch?.address || '',
      avatarUrl: localMatch?.avatarUrl ?? fbUser.photoURL ?? null,
      liveBalance: resolvedLiveBalance,
      demoBalance: resolvedDemoBalance,
      currency: chosenCurrency,
      isOnline: true,
      lastSeenLabel: 'Cloud active',
      licenseKey: localMatch?.licenseKey ?? null,
      vipIndicatorsEnabled: resolvedVipIndicators,
      vipMembersEnabled: localMatch?.vipMembersEnabled ?? false,
      reminderMessage: null,
      lockState: parsedLock,
      isClosed: false,
      closedReason: '',
      closedAtMs: null,
      isCurrentSession: true,
      cloudOwnerUid: fbUser.uid,
      isCloudSynced: true,
      lastAdminBalanceSetAtMs: existingWallet?.lastAdminBalanceSetAtMs ?? 0,
      lastAdminVipUpdatedAtMs: existingWallet?.lastAdminVipUpdatedAtMs ?? 0,
      lastAdminMessageAtMs: existingWallet?.lastAdminMessageAtMs ?? 0,
      lastAdminLockUpdatedAtMs: existingWallet?.lastAdminLockUpdatedAtMs ?? 0,
      lastAdminCloseUpdatedAtMs: existingWallet?.lastAdminCloseUpdatedAtMs ?? 0,
    };

    try {
      await syncMyCloudWalletAndProfile({
        accountUid: uid,
        email: emailClean,
        nickname,
        country: chosenCountry,
        currency: chosenCurrency,
        liveBalance: resolvedLiveBalance,
        demoBalance: resolvedDemoBalance,
        isOnline: true,
        syncBalance: false,
      });
    } catch (syncErr) {
      console.error('Firebase cloud profile sync warning:', syncErr);
    }

    const session: DemoAuthSession = {
      userId: id,
      email: emailClean,
      loggedInAtMs: now,
      lastActiveAtMs: now,
      rememberMe: true,
    };

    setVerifyEmailStep(null);
    onRegisterUser(userRecord);
    onLoginComplete(userRecord, session, existingWallet ? 'login' : 'register');
    return true;
  };

  /* Helper: Verify email status on demand or tab return */
  const handleCheckEmailVerified = async (silent = false) => {
    if (!verifyEmailStep || verifyEmailChecking) return;
    setVerifyEmailChecking(true);
    if (!silent) setVerifyEmailMsg(null);
    try {
      const refreshed = await reloadFirebaseUser();
      if (refreshed && refreshed.emailVerified) {
        setVerifyEmailMsg({
          ok: true,
          text: 'Email verified! Opening your account...',
        });
        await completeVerifiedFirebaseSession(refreshed, {
          origin: verifyEmailStep.origin,
          country: verifyEmailStep.country,
          currency: verifyEmailStep.currency,
        });
      } else if (!silent) {
        setVerifyEmailMsg({
          ok: false,
          text: 'Not verified yet. Open the link sent to your email inbox (check Spam/Junk too), then click again.',
        });
      }
    } catch {
      if (!silent) {
        setVerifyEmailMsg({
          ok: false,
          text: 'Could not check verification status. Please check your internet and try again.',
        });
      }
    } finally {
      setVerifyEmailChecking(false);
    }
  };

  useEffect(() => {
    if (!verifyEmailStep) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void handleCheckEmailVerified(true);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [verifyEmailStep]);

  const handleResendVerificationEmail = async () => {
    if (!verifyEmailStep || verifyEmailResending || verifyEmailCooldown > 0) return;
    setVerifyEmailResending(true);
    setVerifyEmailMsg(null);
    try {
      await resendVerificationEmail();
      setVerifyEmailCooldown(60);
      setVerifyEmailMsg({
        ok: true,
        text: `Verification link re-sent to ${verifyEmailStep.email}. Check your Inbox and Spam/Junk folder.`,
      });
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/too-many-requests') {
        setVerifyEmailCooldown(60);
        setVerifyEmailMsg({
          ok: false,
          text: 'Too many requests. Please wait a minute before sending another verification email.',
        });
      } else {
        setVerifyEmailMsg({
          ok: false,
          text: 'Could not resend verification email. Please try again in a moment.',
        });
      }
    } finally {
      setVerifyEmailResending(false);
    }
  };

  /* REGISTRATION: Real Firebase Auth (enforces 1 unique account per email globally) */
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);

    const chosenCountry = regCountry.trim() || 'Bangladesh';
    const emailClean = regEmail.trim().toLowerCase();
    if (!emailClean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailClean)) {
      setRegError('Please enter a valid email address.');
      return;
    }
    if (regPassword.length < 6) {
      setRegError('Password must be at least 6 characters long.');
      return;
    }
    if (!regAgreedAge) {
      setRegError('Please confirm you are 18+ and accept the Service Agreement.');
      return;
    }
    if (!regAgreedNonUs) {
      setRegError('Please confirm the non-US tax residency declaration.');
      return;
    }

    setRegSubmitting(true);
    try {
      const { user, verificationSent } = await registerWithEmailPassword(emailClean, regPassword);
      setVerifyEmailStep({
        email: emailClean,
        uid: user.uid,
        country: chosenCountry,
        currency: regCurrency,
        origin: 'register',
      });
      setVerifyEmailCooldown(verificationSent ? 60 : 0);
      setVerifyEmailMsg(
        verificationSent
          ? {
              ok: true,
              text: `We sent a verification link to ${emailClean}. Open it from your inbox (or Spam/Junk folder), then press "I've Verified — Continue".`,
            }
          : {
              ok: false,
              text: 'Account created, but we could not send the email right now. Please tap "Resend Verification Email".',
            }
      );
      scrollToTopSmooth();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/email-already-in-use') {
        setRegError(
          'This email is already registered. Only one account is allowed per email address — please switch to the Login tab.'
        );
      } else if (code === 'auth/weak-password') {
        setRegError('Password is too weak. Please choose at least 6 characters.');
      } else if (code === 'auth/invalid-email') {
        setRegError('Please enter a valid email address.');
      } else if (code === 'auth/operation-not-allowed') {
        setRegError(
          'Email/Password sign-in is not enabled in Firebase Authentication yet. Please enable it in Firebase Console.'
        );
      } else if (code === 'auth/too-many-requests') {
        setRegError('Too many registration attempts. Please wait a few minutes and try again.');
      } else if (code === 'auth/network-request-failed') {
        setRegError('Network error. Please check your internet connection and try again.');
      } else {
        setRegError('Could not complete registration. Please try again.');
      }
    } finally {
      setRegSubmitting(false);
    }
  };

  /* GOOGLE SIGN-IN (FIREBASE AUTH): Real verified cross-device account + instant Firestore sync */
  const handleGoogleAuthClick = async (origin: 'login' | 'register') => {
    if (googleSubmitting) return;
    setLoginError(null);
    setRegError(null);
    setGoogleSubmitting(true);
    try {
      const fbUser = await signInWithGooglePopup();
      const emailClean = (fbUser.email || '').trim().toLowerCase();
      if (!emailClean) {
        const msg = 'Could not read Gmail address from Google Sign-In.';
        if (origin === 'register') setRegError(msg);
        else setLoginError(msg);
        return;
      }

      const existingWallet = await getMyCloudWallet(fbUser.uid);
      const localMatch = managedUsers.find(
        (u) =>
          u.id !== 'current-session-user' &&
          (!u.cloudOwnerUid || u.cloudOwnerUid === fbUser.uid) &&
          (u.email.toLowerCase() === emailClean ||
            (existingWallet && u.uid === existingWallet.accountUid))
      );

      const now = Date.now();
      const safeLocalUid =
        localMatch?.uid && localMatch.uid !== '91973015' ? localMatch.uid : '';
      const uid = existingWallet?.accountUid || safeLocalUid || generateUid();
      const id = localMatch?.id || `google-user-${uid}`;
      const displayParts = (fbUser.displayName || '').trim().split(/\s+/);
      const firstName = localMatch?.firstName || displayParts[0] || '';
      const lastName = localMatch?.lastName || displayParts.slice(1).join(' ') || '';
      const nickname =
        existingWallet?.nickname ||
        localMatch?.nickname ||
        (fbUser.displayName?.trim() || `#${uid}`);
      const chosenCountry =
        existingWallet?.country || localMatch?.country || regCountry.trim() || 'Bangladesh';
      const chosenCurrency = (existingWallet?.currency ||
        localMatch?.currency ||
        regCurrency ||
        'USD') as CurrencyCode;

      let parsedLock: UserLockState | null = localMatch?.lockState ?? null;
      if (existingWallet && (existingWallet.lastAdminLockUpdatedAtMs ?? 0) > 0) {
        if (existingWallet.adminLockJson) {
          try {
            const raw = JSON.parse(existingWallet.adminLockJson) as UserLockState;
            parsedLock = raw && typeof raw.locked === 'boolean' ? raw : null;
          } catch {
            parsedLock = null;
          }
        } else {
          parsedLock = null;
        }
      }

      const resolvedLiveBalance = existingWallet
        ? existingWallet.liveBalance
        : localMatch?.liveBalance ?? 0;
      const resolvedDemoBalance = existingWallet
        ? existingWallet.demoBalance
        : localMatch?.demoBalance ?? 10000;
      const resolvedVipIndicators = existingWallet
        ? Boolean(existingWallet.vipIndicatorsGranted)
        : Boolean(localMatch?.vipIndicatorsEnabled);
      const resolvedClosed = existingWallet
        ? Boolean(existingWallet.adminIsClosed)
        : Boolean(localMatch?.isClosed);
      const resolvedClosedReason = existingWallet
        ? existingWallet.adminClosedReason || ''
        : localMatch?.closedReason || '';

      const userRecord: ManagedUserRecord = {
        id,
        uid,
        nickname,
        email: emailClean,
        firstName,
        lastName,
        dob: localMatch?.dob || '',
        country: chosenCountry,
        address: localMatch?.address || '',
        avatarUrl: localMatch?.avatarUrl ?? fbUser.photoURL ?? null,
        liveBalance: resolvedLiveBalance,
        demoBalance: resolvedDemoBalance,
        currency: chosenCurrency,
        isOnline: !resolvedClosed,
        lastSeenLabel: resolvedClosed ? 'Closed' : 'Cloud active',
        licenseKey: localMatch?.licenseKey ?? null,
        vipIndicatorsEnabled: resolvedVipIndicators,
        vipMembersEnabled: localMatch?.vipMembersEnabled ?? false,
        reminderMessage: null,
        lockState: parsedLock,
        isClosed: resolvedClosed,
        closedReason: resolvedClosedReason,
        closedAtMs: resolvedClosed ? now : null,
        isCurrentSession: true,
        cloudOwnerUid: fbUser.uid,
        isCloudSynced: true,
        lastAdminBalanceSetAtMs: existingWallet?.lastAdminBalanceSetAtMs ?? 0,
        lastAdminVipUpdatedAtMs: existingWallet?.lastAdminVipUpdatedAtMs ?? 0,
        lastAdminMessageAtMs: existingWallet?.lastAdminMessageAtMs ?? 0,
        lastAdminLockUpdatedAtMs: existingWallet?.lastAdminLockUpdatedAtMs ?? 0,
        lastAdminCloseUpdatedAtMs: existingWallet?.lastAdminCloseUpdatedAtMs ?? 0,
      };

      try {
        await syncMyCloudWalletAndProfile({
          accountUid: uid,
          email: emailClean,
          nickname,
          country: chosenCountry,
          currency: chosenCurrency,
          liveBalance: resolvedLiveBalance,
          demoBalance: resolvedDemoBalance,
          isOnline: true,
          syncBalance: false,
        });
      } catch (syncErr) {
        console.error('Google Sign-In cloud profile sync warning:', syncErr);
      }

      const session: DemoAuthSession = {
        userId: id,
        email: emailClean,
        loggedInAtMs: now,
        lastActiveAtMs: now,
        rememberMe: true,
      };

      onRegisterUser(userRecord);
      onLoginComplete(userRecord, session, existingWallet ? 'login' : 'register');
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const rawMsg = err instanceof Error ? err.message : '';
      let msg = 'Google Sign-In failed. Please try again.';
      if (code === 'auth/popup-closed-by-user' || rawMsg.includes('popup-closed-by-user')) {
        msg = 'Google Sign-In cancelled.';
      } else if (code === 'auth/popup-blocked' || rawMsg.includes('popup-blocked')) {
        msg =
          'Popup was blocked by your browser. Please allow popups in Chrome or open the Shared App URL in a new tab.';
      } else if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
        msg = `This domain (${window.location.hostname}) is not authorized in Firebase Authentication → Authorized domains.`;
      } else if (code === 'auth/operation-not-allowed') {
        msg = 'Google Sign-In is disabled in Firebase Console → Authentication → Sign-in method.';
      } else if (code) {
        msg = `Google Sign-In failed (${code}). Please try again.`;
      }
      if (origin === 'register') setRegError(msg);
      else setLoginError(msg);
    } finally {
      setGoogleSubmitting(false);
    }
  };

  /* LOGIN: Real Firebase Email & Password Sign-In (live cloud sync + verified email gate) */
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginSuccessMsg(null);

    const emailClean = loginEmail.trim().toLowerCase();
    if (!emailClean || !loginPassword) {
      setLoginError('Please enter your email and password.');
      return;
    }

    setLoginSubmitting(true);
    try {
      const fbUser = await loginWithEmailPassword(emailClean, loginPassword);
      if (!fbUser.emailVerified) {
        setVerifyEmailStep({
          email: emailClean,
          uid: fbUser.uid,
          country: regCountry.trim() || 'Bangladesh',
          currency: regCurrency,
          origin: 'login',
        });
        setVerifyEmailCooldown(0);
        setVerifyEmailMsg({
          ok: false,
          text: `Your email (${emailClean}) is not verified yet. Please click the verification link in your inbox (or Spam/Junk folder), or send a new one below.`,
        });
        scrollToTopSmooth();
        return;
      }

      await completeVerifiedFirebaseSession(fbUser, { origin: 'login' });
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setLoginError(
          'Incorrect email or password. If you do not have an account yet, please switch to Registration.'
        );
      } else if (code === 'auth/invalid-email') {
        setLoginError('Please enter a valid email address.');
      } else if (code === 'auth/user-disabled') {
        setLoginError('This account has been disabled by administrator.');
      } else if (code === 'auth/too-many-requests') {
        setLoginError(
          'Too many failed login attempts. Please wait a few minutes or reset your password.'
        );
      } else if (code === 'auth/operation-not-allowed') {
        setLoginError('Email/Password sign-in is not enabled in Firebase Console.');
      } else if (code === 'auth/network-request-failed') {
        setLoginError('Network error. Please check your internet connection.');
      } else {
        setLoginError('Login failed. Please try again.');
      }
    } finally {
      setLoginSubmitting(false);
    }
  };

  /* LOGIN STEP 2: Verify 6-digit code */
  const verifyOtpCode = (digits: string[]) => {
    const entered = digits.join('');
    if (entered.length < 6) {
      setOtpError('Please enter the full 6-digit verification code.');
      return;
    }
    if (!pendingAuthUser || !generatedCode) {
      setOtpError('Verification session expired. Please request a new code.');
      return;
    }
    if (entered !== generatedCode) {
      setOtpError('Invalid verification code. Please check the top notification.');
      return;
    }

    const now = Date.now();
    const managedRec = buildManagedRecordFromAuth(pendingAuthUser);
    const session: DemoAuthSession = {
      userId: pendingAuthUser.id,
      email: pendingAuthUser.email,
      loggedInAtMs: now,
      lastActiveAtMs: now,
      rememberMe,
    };
    setBannerVisible(false);
    onLoginComplete(managedRec, session, 'login');
  };

  const handleOtpChange = (index: number, rawVal: string) => {
    const cleaned = rawVal.replace(/\D/g, '');
    if (cleaned.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < 6; i++) {
        next[i] = cleaned[i] ?? '';
      }
      setOtpDigits(next);
      setOtpError(null);
      const focusIdx = Math.min(5, cleaned.length);
      otpInputRefs.current[focusIdx]?.focus();
      if (next.every((d) => d.length === 1)) {
        verifyOtpCode(next);
      }
      return;
    }

    const next = [...otpDigits];
    next[index] = cleaned.slice(-1);
    setOtpDigits(next);
    setOtpError(null);

    if (cleaned && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
    if (next.every((d) => d.length === 1)) {
      verifyOtpCode(next);
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      verifyOtpCode(otpDigits);
    }
  };

  /* Forgot password handler: Real Firebase Password Reset Email */
  const handleForgotEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotSuccessMsg(null);
    const emailClean = forgotEmail.trim().toLowerCase();
    if (!emailClean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailClean)) {
      setForgotError('Please enter a valid registered email address.');
      return;
    }
    setForgotSaving(true);
    try {
      await sendFirebasePasswordReset(emailClean);
      setForgotSuccessMsg(
        `If an account exists for ${emailClean}, a password reset link has been sent. Please check your inbox and Spam/Junk folder.`
      );
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/invalid-email') {
        setForgotError('Please enter a valid email address.');
      } else if (code === 'auth/too-many-requests') {
        setForgotError('Too many reset requests. Please wait a few minutes and try again.');
      } else if (code === 'auth/network-request-failed') {
        setForgotError('Network error. Please check your internet connection.');
      } else {
        setForgotError('Could not send password reset email. Please try again.');
      }
    } finally {
      setForgotSaving(false);
    }
  };

  const handleForgotResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    if (!forgotTargetUser) {
      setForgotError('Reset session expired. Please try again.');
      return;
    }
    if (forgotNewPassword.length < 6) {
      setForgotError('New password must be at least 6 characters.');
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotError('Passwords do not match. Please confirm your new password.');
      return;
    }
    setForgotSaving(true);
    try {
      const salt = generateSalt();
      const passwordHash = await hashDemoPassword(forgotNewPassword, salt);
      const users = loadDemoAuthUsers();
      const nextUsers = users.map((u) =>
        u.id === forgotTargetUser.id ? { ...u, passwordSalt: salt, passwordHash } : u
      );
      saveDemoAuthUsers(nextUsers);
      const restoredEmail = forgotTargetUser.email;
      resetForgotFlow();
      setLoginEmail(restoredEmail);
      setLoginPassword('');
      setLoginSuccessMsg('Password saved. You can now sign in with your new password.');
    } catch {
      setForgotError('Could not update password. Please try again.');
    } finally {
      setForgotSaving(false);
    }
  };

  const headingTitle = verifyEmailStep
    ? 'Verify Your Email'
    : otpStep
    ? 'Two-Step Verification'
    : forgotStep !== 'closed'
    ? 'Reset Your Password'
    : tab === 'login'
    ? 'Sign In To Your Account'
    : 'Sign Up';

  const infoContent: Record<Exclude<InfoModalKind, null>, { title: string; body: string }> = {
    about: {
      title: 'About QUOTEX',
      body: 'QUOTEX is a modern web trading platform featuring real-time candlestick charts, customizable technical indicators, drawing tools, and an instant $10,000 demo practice balance.',
    },
    faq: {
      title: 'General Questions',
      body: 'New demo accounts start with $10,000.00 practice balance and $0.00 live balance. On your first registration you enter the platform directly; returning logins require the 6-digit verification code displayed in the top notification.',
    },
    financial: {
      title: 'Financial Questions',
      body: 'Practice demo funds can be refreshed anytime from the account menu. Live balances are managed inside the platform wallet section after signing in.',
    },
    verification: {
      title: 'Verification',
      body: 'Accounts use secure Firebase Authentication with email verification. Once your email is verified, your wallet, trades, and identity verification sync live across all devices.',
    },
    reviews: {
      title: 'Reviews',
      body: 'Traders value the clean dark interface, fast chart execution, multi-timeframe analytics, and mobile-ready layout across desktop and phone screens.',
    },
    contacts: {
      title: 'Contacts',
      body: 'ON SPOT GROUP LLC. Address: Main Street, P.O. Box 625, Charlestown, St. Kitts and Nevis. For assistance inside the platform, open the Help section after signing in.',
    },
    affiliate: {
      title: 'Affiliate Program',
      body: 'Affiliate tools are unavailable in this workspace. Sign in to explore trading charts, signals, and analytics.',
    },
    blog: {
      title: 'Trading Updates & Insights',
      body: 'Explore candlestick patterns, risk management guides, and multi-timeframe strategies directly inside the Analytics and VIP sections after signing in.',
    },
    agreement: {
      title: 'Service Agreement',
      body: 'Each email address may register only one account. Accounts start with $10,000 demo funds and $0 live balance, synced across devices once your email is verified.',
    },
    privacy: {
      title: 'Privacy Policy',
      body: 'Account authentication is secured by Firebase Authentication. Private profile and identity verification documents are restricted strictly to the account owner and authorized administrators.',
    },
    risk: {
      title: 'Risk Disclosure',
      body: 'Trading leveraged financial instruments involves significant risk and can result in the loss of invested capital. Practice responsibly on the $10,000 demo account before making financial decisions.',
    },
    rules: {
      title: 'Rules of Trading Operations',
      body: 'All trades execute based on the active asset chart feed, selected expiration duration, and stake amount configured in the right-hand trade panel.',
    },
    nontrading: {
      title: 'Non-Trading Operations Regulations',
      body: 'Account profile settings, currency preferences, and demo balance resets can be managed anytime inside the signed-in account workspace.',
    },
    payment: {
      title: 'Payment Policy',
      body: 'This demo workspace provides simulated deposit and withdrawal screens for practicing portfolio management. No real money transactions are processed.',
    },
    google: {
      title: 'Temporarily Unavailable',
      body: 'Google Sign-In is temporarily unavailable while a server update and maintenance are in progress. Please try again later or continue using your email and password.',
    },
    download: {
      title: 'QUOTEX App',
      body: 'You can use this web trading platform directly in any modern browser on Windows, macOS, iOS, or Android with full mobile responsive support.',
    },
    social: {
      title: 'Community & Social Channels',
      body: 'Follow official QUOTEX community announcements for platform updates, trading guides, and educational resources.',
    },
  };

  return (
    <div
      ref={scrollContainerRef}
      className="fixed inset-0 h-screen h-[100dvh] w-full bg-[#1C1F2D] text-white overflow-y-auto overflow-x-hidden auth-page-scroll select-none"
    >
      {/* Top Slide-Down 6-Digit Verification Notification Banner */}
      <LoginCodeBanner
        visible={bannerVisible}
        code={generatedCode}
        email={
          bannerPurpose === 'reset'
            ? forgotTargetUser?.email ?? forgotEmail
            : pendingAuthUser?.email ?? loginEmail
        }
        purpose={bannerPurpose}
        onDismiss={() => setBannerVisible(false)}
      />

      {/* UPPER HERO SECTION (Navbar + Heading + Auth Card + Glowing Chart Backdrop) */}
      <section className="relative w-full min-h-[760px] flex flex-col overflow-x-clip">
        <AuthChartBackdrop />

        {/* Top Navbar matching desktop screenshot & mobile IMG_0308 */}
        <header className="relative z-20 w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-14 h-[68px] sm:h-[76px] pt-[env(safe-area-inset-top)] flex items-center justify-between shrink-0">
          {/* Left Brand: icon-only on mobile/tablet (< lg), icon + QUOTEX wordmark on desktop (lg+) */}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              handleTabSwitch('login');
            }}
            className="flex items-center gap-2 sm:gap-2.5 cursor-pointer shrink-0"
            aria-label="QUOTEX Home"
          >
            <img
              src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
              alt="QUOTEX Logo"
              className="w-[30px] h-[30px] lg:w-[29px] lg:h-[29px] object-contain shrink-0"
            />
            <span className="hidden lg:inline text-[20px] font-extrabold tracking-[0.03em] text-white leading-none">
              QUOTEX
            </span>
          </button>

          {/* Center Nav Links (Desktop) */}
          <nav className="hidden lg:flex items-center gap-8 xl:gap-10">
            <button
              type="button"
              onClick={() => handleTabSwitch('register')}
              className="text-[13.5px] font-bold text-white/95 hover:text-[#289BFF] transition-colors cursor-pointer"
            >
              Demo account
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('about')}
              className="text-[13.5px] font-bold text-white/95 hover:text-[#289BFF] transition-colors cursor-pointer"
            >
              About us
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('faq')}
              className="text-[13.5px] font-bold text-white/95 hover:text-[#289BFF] transition-colors cursor-pointer"
            >
              FAQ
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('blog')}
              className="text-[13.5px] font-bold text-white/95 hover:text-[#289BFF] transition-colors cursor-pointer"
            >
              Blog
            </button>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 min-[340px]:gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleTabSwitch('login');
              }}
              className={`h-[34px] min-[340px]:h-[38px] px-2.5 min-[340px]:px-4 sm:px-5 rounded-[6px] lg:rounded-[4px] text-[12px] min-[340px]:text-[13.5px] lg:text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'login'
                  ? 'bg-[#2E3346] hover:bg-[#383F56] text-white'
                  : 'bg-[#2A2F41] hover:bg-[#353B50] text-white/90'
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleTabSwitch('register');
              }}
              className="h-[34px] min-[340px]:h-[38px] px-2.5 min-[340px]:px-4 sm:px-5 rounded-[6px] lg:rounded-[4px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[12px] min-[340px]:text-[13.5px] lg:text-[13px] font-bold shadow-[0_6px_20px_rgba(15,175,89,0.38)] transition-all cursor-pointer whitespace-nowrap"
            >
              Sign up
            </button>

            {/* Mobile 2-line Menu Toggle (=) matching IMG_0308 */}
            <button
              type="button"
              onClick={() => {
                setMobileLangOpen(false);
                setMobileMenuOpen(true);
              }}
              aria-label="Open menu"
              className="lg:hidden ml-0.5 w-[32px] h-[34px] min-[340px]:w-[38px] min-[340px]:h-[38px] rounded-[6px] hover:bg-white/[0.06] flex flex-col items-center justify-center gap-[5px] min-[340px]:gap-[6px] cursor-pointer shrink-0 transition-colors"
            >
              <span className="w-[20px] min-[340px]:w-[24px] h-[2.5px] rounded-full bg-white" />
              <span className="w-[20px] min-[340px]:w-[24px] h-[2.5px] rounded-full bg-white" />
            </button>

            {/* Language Indicator (Desktop) */}
            <div ref={langBoxRef} className="relative hidden lg:block pl-1">
              <button
                type="button"
                onClick={() => setLangOpen((v) => !v)}
                className="h-[36px] px-2 rounded-[4px] hover:bg-white/[0.06] flex items-center gap-1.5 text-[13px] font-bold text-white cursor-pointer transition-colors"
              >
                <Globe className="w-4 h-4 text-white/85" />
                <span>{lang}</span>
              </button>
              <AnimatePresence>
                {langOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-1.5 w-[124px] rounded-[6px] bg-[#252A3B] border border-[#3A4259] shadow-[0_14px_34px_rgba(0,0,0,0.5)] py-1 z-50"
                  >
                    {(['EN', 'BN'] as const).map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => {
                          setLang(code);
                          setLangOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left text-[12.5px] font-semibold flex items-center justify-between hover:bg-white/[0.06] cursor-pointer ${
                          lang === code ? 'text-[#289BFF]' : 'text-[#D6DCEB]'
                        }`}
                      >
                        <span>{code === 'EN' ? 'English' : 'বাংলা'}</span>
                        {lang === code && <Check className="w-3.5 h-3.5" />}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Centered Heading & Auth Card */}
        <main className="relative z-20 flex-1 flex flex-col items-center justify-start px-5 sm:px-6 pt-7 sm:pt-12 pb-16 sm:pb-24">
          <motion.h1
            key={headingTitle}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="text-[26px] sm:text-[34px] lg:text-[36px] font-extrabold text-white tracking-[-0.015em] text-center mb-6 sm:mb-8 leading-tight"
          >
            {headingTitle}
          </motion.h1>

          {/* Auth Card */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[460px] rounded-[8px] lg:rounded-[6px] bg-[#272C3D] border border-[#32384D] shadow-[0_24px_64px_rgba(0,0,0,0.42)] overflow-visible"
          >
            {/* Card Header Band with Centered Segmented Switcher */}
            {!verifyEmailStep && !otpStep && forgotStep === 'closed' && (
              <div className="px-5 pt-5 pb-4 lg:px-4 lg:py-4 rounded-t-[8px] lg:rounded-t-[6px]">
                <div className="flex items-center justify-center pb-4 lg:pb-0 border-b border-[#343A4E] lg:border-b-0">
                  <div className="inline-grid grid-cols-2 w-full max-w-[260px] lg:max-w-[212px] p-[4px] rounded-[6px] lg:rounded-[5px] bg-[#3C4155]">
                    <button
                      type="button"
                      onClick={() => handleTabSwitch('login', false)}
                      className={`h-[40px] lg:h-[34px] rounded-[5px] lg:rounded-[4px] text-[14px] lg:text-[13px] font-bold transition-all cursor-pointer ${
                        tab === 'login'
                          ? 'bg-[#2B3042] text-white shadow-[0_1px_4px_rgba(0,0,0,0.3)]'
                          : 'text-[#DCE1EE] hover:text-white'
                      }`}
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTabSwitch('register', false)}
                      className={`h-[40px] lg:h-[34px] rounded-[5px] lg:rounded-[4px] text-[14px] lg:text-[13px] font-bold transition-all cursor-pointer ${
                        tab === 'register'
                        ? 'bg-[#2B3042] text-white shadow-[0_1px_4px_rgba(0,0,0,0.3)]'
                        : 'text-[#DCE1EE] hover:text-white'
                    }`}
                  >
                    Registration
                  </button>
                </div>
                </div>
                <div className="hidden lg:block -mx-4 mt-4 border-b border-[#343A4E]" />
              </div>
            )}

            {/* EMAIL VERIFICATION LINK GATE */}
            {verifyEmailStep && (
              <div className="px-5 sm:px-9 py-8 flex flex-col items-center text-center gap-5">
                <div className="w-[62px] h-[62px] rounded-full bg-[#289BFF]/15 border border-[#289BFF]/45 flex items-center justify-center text-[#4FB2FF]">
                  <MailCheck className="w-7 h-7" />
                </div>

                <div className="space-y-2">
                  <h2 className="text-[19px] font-extrabold text-white">
                    Confirm Your Email Address
                  </h2>
                  <p className="text-[13px] text-[#AEB6CC] leading-relaxed">
                    We sent a verification link to{' '}
                    <strong className="text-white break-all">{verifyEmailStep.email}</strong>. Open
                    that email (check your <strong className="text-[#DCE1EE]">Spam / Junk</strong>{' '}
                    folder too) and click the link to activate your live account.
                  </p>
                </div>

                {verifyEmailMsg && (
                  <div
                    className={`w-full rounded-[6px] border px-3.5 py-2.5 text-[12.5px] font-medium leading-snug ${
                      verifyEmailMsg.ok
                        ? 'bg-[#0FAF59]/15 border-[#0FAF59]/45 text-[#6DF2A8]'
                        : 'bg-[#E05246]/15 border-[#E05246]/45 text-[#FF9B92]'
                    }`}
                  >
                    {verifyEmailMsg.text}
                  </div>
                )}

                <div className="w-full flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={verifyEmailChecking}
                    onClick={() => void handleCheckEmailVerified(false)}
                    className="w-full h-[46px] rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 text-white text-[14px] font-bold shadow-[0_8px_22px_rgba(15,175,89,0.28)] flex items-center justify-center gap-2 cursor-pointer transition-all"
                  >
                    <Check className="w-4 h-4 stroke-[2.8]" />
                    <span>
                      {verifyEmailChecking ? 'Checking...' : "I've Verified — Continue"}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={verifyEmailResending || verifyEmailCooldown > 0}
                    onClick={() => void handleResendVerificationEmail()}
                    className="w-full h-[42px] rounded-[5px] bg-[#343A4E] hover:bg-[#414962] disabled:opacity-60 text-white text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${verifyEmailResending ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {verifyEmailCooldown > 0
                        ? `Resend Link in ${verifyEmailCooldown}s`
                        : verifyEmailResending
                        ? 'Sending...'
                        : 'Resend Verification Email'}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    void clearVerifyEmailFlow(true);
                    setTab('login');
                    setLoginEmail(verifyEmailStep.email);
                    setLoginPassword('');
                  }}
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#9BA3BC] hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Use Another Email / Back to Login</span>
                </button>
              </div>
            )}

            {/* LOGIN TAB: Email & Password */}
            {tab === 'login' && !verifyEmailStep && !otpStep && forgotStep === 'closed' && (
              <form
                onSubmit={handleLoginSubmit}
                className="px-5 sm:px-10 pt-8 pb-8 flex flex-col gap-5"
              >
                {loginError && (
                  <div className="rounded-[5px] bg-[#E05246]/15 border border-[#E05246]/45 px-3.5 py-2.5 text-[12.5px] font-medium text-[#FF9B92]">
                    {loginError}
                  </div>
                )}

                {loginSuccessMsg && (
                  <div className="rounded-[5px] bg-[#0FAF59]/15 border border-[#0FAF59]/45 px-3.5 py-2.5 text-[12.5px] font-medium text-[#6DF2A8]">
                    {loginSuccessMsg}
                  </div>
                )}

                <FloatingInputBox label="Email" focused={loginFocusedField === 'email'}>
                  <input
                    type="email"
                    autoComplete="email"
                    value={loginEmail}
                    onFocus={() => setLoginFocusedField('email')}
                    onBlur={() => setLoginFocusedField(null)}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full h-full px-3.5 bg-transparent text-[13.5px] text-white focus:outline-none"
                  />
                </FloatingInputBox>

                <FloatingInputBox
                  label="Password"
                  focused={loginFocusedField === 'password'}
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((v) => !v)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="px-3 text-[#8C94AC] hover:text-white transition-colors cursor-pointer shrink-0"
                    >
                      {showLoginPassword ? (
                        <Eye className="w-[18px] h-[18px]" />
                      ) : (
                        <EyeOff className="w-[18px] h-[18px]" />
                      )}
                    </button>
                  }
                >
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onFocus={() => setLoginFocusedField('password')}
                    onBlur={() => setLoginFocusedField(null)}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full h-full pl-3.5 pr-1 bg-transparent text-[13.5px] text-white focus:outline-none"
                  />
                </FloatingInputBox>

                <div className="flex items-center justify-between gap-2 -mt-0.5">
                  <label
                    onClick={() => setRememberMe((v) => !v)}
                    className="flex items-center gap-2.5 cursor-pointer"
                  >
                    <SquareCheckbox
                      checked={rememberMe}
                      onChange={setRememberMe}
                      ariaLabel="Remember me"
                    />
                    <span className="text-[13px] font-medium text-white">Remember me</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setLoginError(null);
                      setLoginSuccessMsg(null);
                      setForgotEmail(loginEmail);
                      setForgotError(null);
                      setForgotStep('email');
                    }}
                    className="text-[13px] font-medium text-[#2A9BFF] hover:text-[#57B3FF] transition-colors cursor-pointer"
                  >
                    Forgot your password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loginSubmitting}
                  className="w-full h-[48px] rounded-[5px] bg-[#289BFF] hover:bg-[#3CA5FF] disabled:opacity-60 active:scale-[0.99] transition-all text-white text-[14px] font-bold shadow-[0_8px_22px_rgba(40,155,255,0.3)] flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <span>{loginSubmitting ? 'Checking...' : 'Sign in'}</span>
                  <span className="w-[20px] h-[20px] rounded-full bg-white/25 flex items-center justify-center">
                    <ArrowRight className="w-3 h-3 stroke-[2.8]" />
                  </span>
                </button>

                <div className="flex items-center gap-3 pt-2">
                  <div className="h-[1px] flex-1 bg-[#3A4056]" />
                  <span className="text-[12.5px] font-medium text-[#7B839C]">Sign in via</span>
                  <div className="h-[1px] flex-1 bg-[#3A4056]" />
                </div>

                <div className="flex flex-col items-center gap-2">
                  <button
                    type="button"
                    disabled={googleSubmitting}
                    onClick={() => void handleGoogleAuthClick('login')}
                    aria-label="Sign in via Google"
                    className="w-full max-w-[260px] h-[44px] px-4 rounded-[6px] border border-[#4D546B] hover:border-[#6E7796] hover:bg-white/[0.06] disabled:opacity-60 transition-all flex items-center justify-center gap-2.5 cursor-pointer text-[13px] font-bold text-white"
                  >
                    <GoogleLogoMark className="w-5 h-5 shrink-0" />
                    <span>{googleSubmitting ? 'Connecting Google...' : 'Continue with Google'}</span>
                  </button>
                  <span className="text-[11px] text-[#7B839C]">
                    Instant cross-device sync • Free & verified
                  </span>
                </div>
              </form>
            )}

            {/* LOGIN STEP 2: 6-Digit Verification Code */}
            {tab === 'login' && otpStep && (
              <div className="px-5 sm:px-9 py-7 flex flex-col gap-5">
                <div className="text-center space-y-1">
                  <div className="inline-flex items-center justify-center gap-2 text-[#289BFF]">
                    <ShieldCheck className="w-5 h-5" />
                    <span className="text-[13px] font-bold">6-Digit Code Sent</span>
                  </div>
                  <p className="text-[12px] text-[#8E96B0]">
                    Enter the verification code shown in the top notification for{' '}
                    <span className="text-white font-semibold">{pendingAuthUser?.email}</span>
                  </p>
                </div>

                {otpError && (
                  <div className="rounded-[5px] bg-[#E05246]/15 border border-[#E05246]/45 px-3.5 py-2.5 text-[12.5px] font-medium text-[#FF9B92] text-center">
                    {otpError}
                  </div>
                )}

                <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpInputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      aria-label={`Verification digit ${idx + 1}`}
                      className="h-[48px] sm:h-[52px] rounded-[5px] bg-[#1F2333] border border-[#4D546B] focus:border-[#289BFF] text-center font-mono-num text-[20px] font-extrabold text-white focus:outline-none transition-colors"
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => verifyOtpCode(otpDigits)}
                  className="w-full h-[48px] rounded-[5px] bg-[#289BFF] hover:bg-[#3CA5FF] active:scale-[0.99] transition-all text-white text-[14px] font-bold shadow-[0_8px_22px_rgba(40,155,255,0.3)] flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <span>Verify &amp; Login</span>
                  <span className="w-[20px] h-[20px] rounded-full bg-white/25 flex items-center justify-center">
                    <ArrowRight className="w-3 h-3 stroke-[2.8]" />
                  </span>
                </button>

                <div className="flex items-center justify-between text-[12.5px] pt-1">
                  <button
                    type="button"
                    onClick={resetOtpFlow}
                    className="inline-flex items-center gap-1.5 text-[#9BA3BC] hover:text-white font-semibold cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Login</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextCode = generateSixDigitCode();
                      setOtpDigits(['', '', '', '', '', '']);
                      setOtpError(null);
                      showCodeBanner(nextCode, 'login');
                      otpInputRefs.current[0]?.focus();
                    }}
                    className="inline-flex items-center gap-1.5 text-[#289BFF] hover:text-[#57B3FF] font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Resend Code</span>
                  </button>
                </div>
              </div>
            )}

            {/* FORGOT PASSWORD FLOW (Real Firebase Reset Email) */}
            {!verifyEmailStep && (forgotStep === 'email' || forgotStep === 'reset') && (
              <form
                onSubmit={(e) => void handleForgotEmailSubmit(e)}
                className="px-5 sm:px-9 py-7 flex flex-col gap-5"
              >
                <p className="text-[12.5px] text-[#9BA3BC] text-center">
                  Enter your registered email address and we&apos;ll send a secure password reset link to your inbox.
                </p>

                {forgotError && (
                  <div className="rounded-[5px] bg-[#E05246]/15 border border-[#E05246]/45 px-3.5 py-2.5 text-[12.5px] font-medium text-[#FF9B92]">
                    {forgotError}
                  </div>
                )}

                {forgotSuccessMsg && (
                  <div className="rounded-[5px] bg-[#0FAF59]/15 border border-[#0FAF59]/45 px-3.5 py-2.5 text-[12.5px] font-medium text-[#6DF2A8]">
                    {forgotSuccessMsg}
                  </div>
                )}

                <FloatingInputBox label="Email">
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    className="w-full h-full px-3.5 bg-transparent text-[13.5px] text-white focus:outline-none"
                  />
                </FloatingInputBox>

                <button
                  type="submit"
                  disabled={forgotSaving}
                  className="w-full h-[48px] rounded-[5px] bg-[#289BFF] hover:bg-[#3CA5FF] disabled:opacity-60 text-white text-[14px] font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{forgotSaving ? 'Sending Link...' : 'Send Reset Link'}</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.4]" />
                </button>

                <button
                  type="button"
                  onClick={resetForgotFlow}
                  className="inline-flex items-center justify-center gap-1.5 text-[12.5px] text-[#9BA3BC] hover:text-white font-semibold cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Login</span>
                </button>
              </form>
            )}

            {/* REGISTRATION TAB matching Screenshot 2 */}
            {tab === 'register' && !verifyEmailStep && forgotStep === 'closed' && (
              <form
                onSubmit={handleRegisterSubmit}
                className="px-5 sm:px-10 pt-7 pb-8 flex flex-col gap-[18px]"
              >
                {regError && (
                  <div className="rounded-[5px] bg-[#E05246]/15 border border-[#E05246]/45 px-3.5 py-2.5 text-[12.5px] font-medium text-[#FF9B92]">
                    {regError}
                  </div>
                )}

                {/* Country / Region of residence searchable dropdown */}
                <div ref={countryBoxRef} className="relative">
                  <FloatingInputBox
                    label="Country / Region of residence"
                    focused={countryDropdownOpen || regFocusedField === 'country'}
                    rightSlot={
                      <button
                        type="button"
                        onClick={() => setCountryDropdownOpen((v) => !v)}
                        aria-label="Toggle country list"
                        className="px-3 text-[#8C94AC] hover:text-white cursor-pointer shrink-0"
                      >
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${
                            countryDropdownOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    }
                  >
                    <Globe className="w-4 h-4 text-[#7D859F] ml-3.5 shrink-0 pointer-events-none" />
                    <input
                      type="text"
                      value={countryDropdownOpen ? countrySearch : regCountry}
                      onFocus={() => {
                        setRegFocusedField('country');
                        setCountryDropdownOpen(true);
                        setCountrySearch('');
                      }}
                      onBlur={() => setRegFocusedField(null)}
                      onChange={(e) => {
                        setCountrySearch(e.target.value);
                        setCountryDropdownOpen(true);
                      }}
                      placeholder="Search"
                      className="w-full h-full px-2.5 bg-transparent text-[13.5px] text-white placeholder-[#7B839C] focus:outline-none"
                    />
                  </FloatingInputBox>

                  <AnimatePresence>
                    {countryDropdownOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 2 }}
                        transition={{ duration: 0.14 }}
                        className="absolute left-0 right-0 mt-1.5 max-h-[210px] overflow-y-auto dark-scroll rounded-[6px] bg-[#212636] border border-[#3E4660] shadow-[0_18px_40px_rgba(0,0,0,0.6)] z-50 py-1"
                      >
                        {filteredCountries.length === 0 ? (
                          <div className="px-3.5 py-3 text-[12.5px] text-[#7B839C]">
                            No countries found
                          </div>
                        ) : (
                          filteredCountries.map((country) => (
                            <button
                              key={country}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                setRegCountry(country);
                                setCountrySearch('');
                                setCountryDropdownOpen(false);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-[13px] flex items-center justify-between hover:bg-white/[0.06] cursor-pointer ${
                                regCountry === country
                                  ? 'text-[#289BFF] font-bold'
                                  : 'text-[#DCE1EE] font-medium'
                              }`}
                            >
                              <span>{country}</span>
                              {regCountry === country && <Check className="w-3.5 h-3.5" />}
                            </button>
                          ))
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Currency dropdown */}
                <FloatingInputBox label="Currency" focused={regFocusedField === 'currency'}>
                  <div className="relative w-full h-full flex items-center">
                    <select
                      value={regCurrency}
                      onFocus={() => setRegFocusedField('currency')}
                      onBlur={() => setRegFocusedField(null)}
                      onChange={(e) => setRegCurrency(e.target.value as CurrencyCode)}
                      className="w-full h-full pl-3.5 pr-9 bg-transparent text-[13.5px] font-bold text-white focus:outline-none appearance-none cursor-pointer"
                    >
                      {CURRENCIES.map((cur) => (
                        <option key={cur.code} value={cur.code} className="bg-[#212636] text-white">
                          {cur.code}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#8C94AC] absolute right-3 pointer-events-none" />
                  </div>
                </FloatingInputBox>

                {/* Email */}
                <FloatingInputBox label="Email" focused={regFocusedField === 'email'}>
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={regEmail}
                    onFocus={() => setRegFocusedField('email')}
                    onBlur={() => setRegFocusedField(null)}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="w-full h-full px-3.5 bg-transparent text-[13.5px] text-white focus:outline-none"
                  />
                </FloatingInputBox>

                {/* Password */}
                <FloatingInputBox
                  label="Password"
                  focused={regFocusedField === 'password'}
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((v) => !v)}
                      aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                      className="px-3 text-[#8C94AC] hover:text-white transition-colors cursor-pointer shrink-0"
                    >
                      {showRegPassword ? (
                        <Eye className="w-[18px] h-[18px]" />
                      ) : (
                        <EyeOff className="w-[18px] h-[18px]" />
                      )}
                    </button>
                  }
                >
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={regPassword}
                    onFocus={() => setRegFocusedField('password')}
                    onBlur={() => setRegFocusedField(null)}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full h-full pl-3.5 pr-1 bg-transparent text-[13.5px] text-white focus:outline-none"
                  />
                </FloatingInputBox>

                {/* Promo code (optional) with divider + Apply */}
                <div>
                  <FloatingInputBox
                    label="Promo code (optional)"
                    focused={regFocusedField === 'promo'}
                    rightSlot={
                      <div className="flex items-center h-full shrink-0">
                        <span className="h-[22px] w-[1px] bg-[#3E455C]" />
                        <button
                          type="button"
                          onClick={handleApplyPromo}
                          className={`px-4 h-full text-[13px] font-bold transition-colors cursor-pointer ${
                            regPromoCode.trim().length > 0
                              ? 'text-[#289BFF] hover:text-[#57B3FF]'
                              : 'text-[#2B5D8C] hover:text-[#3A7BB8]'
                          }`}
                        >
                          Apply
                        </button>
                      </div>
                    }
                  >
                    <input
                      type="text"
                      value={regPromoCode}
                      onFocus={() => setRegFocusedField('promo')}
                      onBlur={() => setRegFocusedField(null)}
                      onChange={(e) => {
                        setRegPromoCode(e.target.value);
                        setPromoStatus(null);
                      }}
                      className="w-full h-full px-3.5 bg-transparent text-[13.5px] text-white uppercase focus:outline-none"
                    />
                  </FloatingInputBox>
                  {promoStatus && (
                    <div
                      className={`mt-1.5 text-[11.5px] font-medium ${
                        promoStatus.ok ? 'text-[#2CE07F]' : 'text-[#FF9B92]'
                      }`}
                    >
                      {promoStatus.msg}
                    </div>
                  )}
                </div>

                {/* Checkbox 1: 18+ & Service Agreement */}
                <div className="flex items-start gap-3 pt-0.5">
                  <div className="mt-0.5">
                    <SquareCheckbox
                      checked={regAgreedAge}
                      onChange={setRegAgreedAge}
                      ariaLabel="Confirm 18 years old or older and accept Service Agreement"
                    />
                  </div>
                  <span
                    onClick={() => setRegAgreedAge((v) => !v)}
                    className="text-[12.5px] font-medium text-[#E5E9F3] leading-snug cursor-pointer"
                  >
                    I confirm that I am 18 years old or older and accept{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setInfoModal('agreement');
                      }}
                      className="text-[#289BFF] hover:text-[#57B3FF] font-semibold cursor-pointer"
                    >
                      Service Agreement
                    </button>
                  </span>
                </div>

                {/* Checkbox 2: Non-US Tax Resident */}
                <div className="flex items-start gap-3 -mt-1">
                  <div className="mt-0.5">
                    <SquareCheckbox
                      checked={regAgreedNonUs}
                      onChange={setRegAgreedNonUs}
                      ariaLabel="Confirm not a citizen or resident of the US for tax purposes"
                    />
                  </div>
                  <span
                    onClick={() => setRegAgreedNonUs((v) => !v)}
                    className="text-[12.5px] font-medium text-[#E5E9F3] leading-snug cursor-pointer"
                  >
                    I declare and confirm that I am not a citizen or resident of the US for tax
                    purposes
                  </span>
                </div>

                {/* Bright blue Registration CTA */}
                <button
                  type="submit"
                  disabled={regSubmitting}
                  className="w-full h-[48px] mt-1 rounded-[5px] bg-[#289BFF] hover:bg-[#3CA5FF] disabled:opacity-60 active:scale-[0.99] transition-all text-white text-[14px] font-bold shadow-[0_8px_22px_rgba(40,155,255,0.3)] flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <span>{regSubmitting ? 'Creating Account...' : 'Registration'}</span>
                  <span className="w-[20px] h-[20px] rounded-full bg-white/25 flex items-center justify-center">
                    <ArrowRight className="w-3 h-3 stroke-[2.8]" />
                  </span>
                </button>

                <div className="flex items-center gap-3 pt-1">
                  <div className="h-[1px] flex-1 bg-[#3A4056]" />
                  <span className="text-[12.5px] font-medium text-[#7B839C]">Sign in via</span>
                  <div className="h-[1px] flex-1 bg-[#3A4056]" />
                </div>

                <div className="flex flex-col items-center gap-2">
                  <button
                    type="button"
                    disabled={googleSubmitting}
                    onClick={() => void handleGoogleAuthClick('register')}
                    aria-label="Sign in via Google"
                    className="w-full max-w-[260px] h-[44px] px-4 rounded-[6px] border border-[#4D546B] hover:border-[#6E7796] hover:bg-white/[0.06] disabled:opacity-60 transition-all flex items-center justify-center gap-2.5 cursor-pointer text-[13px] font-bold text-white"
                  >
                    <GoogleLogoMark className="w-5 h-5 shrink-0" />
                    <span>{googleSubmitting ? 'Connecting Google...' : 'Continue with Google'}</span>
                  </button>
                  <span className="text-[11px] text-[#7B839C]">
                    Starts with $0.00 Live & $10,000 Demo • Cloud synced
                  </span>
                </div>
              </form>
            )}
          </motion.div>
        </main>
      </section>

      {/* LOWER FOOTER SECTION matching Screenshot_2026-12-19_004738_d78037f2.png */}
      <footer className="relative z-10 w-full bg-[#1C1F2D] pt-10 sm:pt-14 pb-16 px-4 sm:px-8">
        <div className="max-w-[1160px] mx-auto">
          {/* Dark Rounded Footer Panel matching IMG_0309 (mobile) & desktop screenshot */}
          <div className="rounded-[18px] lg:rounded-[14px] bg-[#141722] px-7 sm:px-10 lg:px-12 py-10 sm:py-12">
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-[1.1fr_1fr_0.95fr_1.1fr_160px] gap-y-9 lg:gap-y-10 gap-x-8 items-start">
              {/* Brand */}
              <div className="md:col-span-3 lg:col-span-1">
                <button
                  type="button"
                  onClick={() => handleTabSwitch('login')}
                  className="text-[24px] font-extrabold tracking-[0.03em] text-white leading-none cursor-pointer hover:opacity-90 transition-opacity"
                >
                  QUOTEX
                </button>
              </div>

              {/* FAQ */}
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => setInfoModal('faq')}
                  className="inline-flex items-center gap-1 text-[13.5px] font-bold text-white hover:text-[#289BFF] transition-colors cursor-pointer w-fit"
                >
                  <span>FAQ</span>
                  <ChevronRight className="w-3.5 h-3.5 text-white/70" />
                </button>
                <div className="flex flex-col gap-2.5 text-[13px] font-medium text-[#8C94AC]">
                  <button
                    type="button"
                    onClick={() => setInfoModal('faq')}
                    className="text-left hover:text-white transition-colors cursor-pointer w-fit"
                  >
                    General questions
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoModal('financial')}
                    className="text-left hover:text-white transition-colors cursor-pointer w-fit"
                  >
                    Financial questions
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoModal('verification')}
                    className="text-left hover:text-white transition-colors cursor-pointer w-fit"
                  >
                    Verification
                  </button>
                </div>
              </div>

              {/* About us */}
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => setInfoModal('about')}
                  className="inline-flex items-center gap-1 text-[13.5px] font-bold text-white hover:text-[#289BFF] transition-colors cursor-pointer w-fit"
                >
                  <span>About us</span>
                  <ChevronRight className="w-3.5 h-3.5 text-white/70" />
                </button>
                <div className="flex flex-col gap-2.5 text-[13px] font-medium text-[#8C94AC]">
                  <button
                    type="button"
                    onClick={() => setInfoModal('reviews')}
                    className="text-left hover:text-white transition-colors cursor-pointer w-fit"
                  >
                    Reviews
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoModal('contacts')}
                    className="text-left hover:text-white transition-colors cursor-pointer w-fit"
                  >
                    Contacts
                  </button>
                </div>
              </div>

              {/* More */}
              <div className="flex flex-col gap-3">
                <span className="text-[13.5px] font-bold text-white w-fit">More</span>
                <div className="flex flex-col gap-2.5 text-[13px] font-medium text-[#8C94AC]">
                  <button
                    type="button"
                    onClick={() => handleTabSwitch('register')}
                    className="text-left hover:text-white transition-colors cursor-pointer w-fit"
                  >
                    Demo account
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoModal('affiliate')}
                    className="inline-flex items-center gap-1.5 text-left hover:text-white transition-colors cursor-pointer w-fit"
                  >
                    <span>Affiliate program</span>
                    <ExternalLink className="w-3 h-3 opacity-80" />
                  </button>
                </div>
              </div>

              {/* Download app + Social */}
              <div className="md:col-span-1 flex flex-col">
                <span className="text-[12px] lg:text-[11.5px] font-medium text-[#8C94AC] mb-3 lg:mb-2.5">
                  Download the app
                </span>
                <div className="grid grid-cols-1 gap-2.5 lg:gap-2 w-[168px] lg:w-[136px]">
                  <button
                    type="button"
                    onClick={() => setInfoModal('download')}
                    className="h-[44px] lg:h-[38px] px-3 lg:px-2.5 rounded-[7px] lg:rounded-[6px] bg-black border border-[#6E758A]/65 hover:border-white/80 flex items-center gap-2.5 lg:gap-2 text-left transition-colors cursor-pointer"
                  >
                    <GooglePlayIcon />
                    <div className="flex flex-col leading-none">
                      <span className="text-[8px] lg:text-[7px] font-semibold uppercase tracking-wide text-white/80">
                        GET IT ON
                      </span>
                      <span className="text-[13.5px] lg:text-[11.5px] font-bold text-white mt-[1.5px] lg:mt-[1px]">
                        Google Play
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setInfoModal('download')}
                    className="h-[44px] lg:h-[38px] px-3 lg:px-2.5 rounded-[7px] lg:rounded-[6px] bg-black border border-[#6E758A]/65 hover:border-white/80 flex items-center gap-2.5 lg:gap-2 text-left transition-colors cursor-pointer"
                  >
                    <AppleIcon />
                    <div className="flex flex-col leading-none">
                      <span className="text-[8px] lg:text-[7px] font-semibold uppercase tracking-wide text-white/80">
                        GET IT ON
                      </span>
                      <span className="text-[14px] lg:text-[12px] font-bold text-white mt-[1.5px] lg:mt-[1px]">
                        iOS
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setInfoModal('download')}
                    className="h-[44px] lg:h-[38px] px-3 lg:px-2.5 rounded-[7px] lg:rounded-[6px] bg-black border border-[#6E758A]/65 hover:border-white/80 flex items-center gap-2.5 lg:gap-2 text-left transition-colors cursor-pointer"
                  >
                    <WindowsIcon />
                    <div className="flex flex-col leading-none">
                      <span className="text-[8px] lg:text-[7px] font-semibold uppercase tracking-wide text-white/80">
                        INSTALL ON
                      </span>
                      <span className="text-[13.5px] lg:text-[11.5px] font-bold text-white mt-[1.5px] lg:mt-[1px]">
                        Windows
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setInfoModal('download')}
                    className="h-[44px] lg:h-[38px] px-3 lg:px-2.5 rounded-[7px] lg:rounded-[6px] bg-black border border-[#6E758A]/65 hover:border-white/80 flex items-center gap-2.5 lg:gap-2 text-left transition-colors cursor-pointer"
                  >
                    <MacOsBadgeIcon />
                    <div className="flex flex-col leading-none">
                      <span className="text-[8px] lg:text-[7px] font-semibold uppercase tracking-wide text-white/80">
                        INSTALL ON
                      </span>
                      <span className="text-[13.5px] lg:text-[11.5px] font-bold text-white mt-[1.5px] lg:mt-[1px]">
                        MacOS
                      </span>
                    </div>
                  </button>
                </div>

                <span className="text-[12px] lg:text-[11.5px] font-medium text-[#8C94AC] mt-6 lg:mt-5 mb-3 lg:mb-2.5">
                  Follow us on social media
                </span>
                <div className="grid grid-cols-1 gap-2.5 lg:gap-2 w-[168px] lg:w-[136px]">
                  <button
                    type="button"
                    onClick={() => setInfoModal('social')}
                    className="h-[40px] lg:h-[36px] px-3 rounded-[7px] lg:rounded-[6px] bg-[#162742] hover:bg-[#1E355A] border border-[#213B63]/70 flex items-center justify-center gap-2 text-[12.5px] lg:text-[11.5px] font-bold text-[#289BFF] transition-colors cursor-pointer"
                  >
                    <FacebookIcon />
                    <span>32K+</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoModal('social')}
                    className="h-[40px] lg:h-[36px] px-3 rounded-[7px] lg:rounded-[6px] bg-[#162742] hover:bg-[#1E355A] border border-[#213B63]/70 flex items-center justify-center gap-2 text-[12.5px] lg:text-[11.5px] font-bold text-[#289BFF] transition-colors cursor-pointer"
                  >
                    <InstagramIcon />
                    <span>110K+</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoModal('social')}
                    className="h-[40px] lg:h-[36px] px-3 rounded-[7px] lg:rounded-[6px] bg-[#162742] hover:bg-[#1E355A] border border-[#213B63]/70 flex items-center justify-center gap-2 text-[12.5px] lg:text-[11.5px] font-bold text-[#289BFF] transition-colors cursor-pointer"
                  >
                    <TelegramIcon />
                    <span>390K+</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Lower Regulations & Risk Warning Section */}
          <div className="pt-10 px-2 sm:px-6 grid grid-cols-1 md:grid-cols-[240px_1fr] gap-8 md:gap-12">
            {/* Left: Regulations */}
            <div className="flex flex-col gap-2.5">
              <span className="text-[12.5px] font-bold text-white mb-1">Regulations</span>
              <button
                type="button"
                onClick={() => setInfoModal('privacy')}
                className="text-left text-[12px] font-medium text-[#8C94AC] hover:text-white transition-colors cursor-pointer w-fit"
              >
                Privacy policy
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('agreement')}
                className="text-left text-[12px] font-medium text-[#8C94AC] hover:text-white transition-colors cursor-pointer w-fit"
              >
                Service agreement
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('risk')}
                className="text-left text-[12px] font-medium text-[#8C94AC] hover:text-white transition-colors cursor-pointer w-fit"
              >
                Risk disclosure
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('rules')}
                className="text-left text-[12px] font-medium text-[#8C94AC] hover:text-white transition-colors cursor-pointer w-fit"
              >
                Rules of trading operations
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('nontrading')}
                className="text-left text-[12px] font-medium text-[#8C94AC] hover:text-white transition-colors cursor-pointer w-fit"
              >
                Non-trading operations regulations
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('payment')}
                className="text-left text-[12px] font-medium text-[#8C94AC] hover:text-white transition-colors cursor-pointer w-fit"
              >
                Payment policy
              </button>
            </div>

            {/* Right: Company & Risk Warning */}
            <div className="text-[11.5px] text-[#8C94AC] leading-[1.6] space-y-4 max-w-[820px]">
              <p>
                ON SPOT GROUP LLC. Address: Main Street, P.O. Box 625, Charlestown, St. Kitts and
                Nevis.
              </p>
              <p>
                The website services are not available in a number of countries, including USA,
                Canada, Hong Kong, EEA countries, Israel, Russia as well as for persons under 18
                years of age.
              </p>
              <p>
                Risk Warning: Trading Forex and Leveraged Financial Instruments involves significant
                risk and can result in the loss of your invested capital. You should not invest more
                than you can afford to lose and should ensure that you fully understand the risks
                involved. Trading leveraged products may not be suitable for all investors. Trading
                non-leveraged products such as stocks also involves risk as the value of a stock can
                fall as well as rise, which could mean getting back less than you originally put in.
                Past performance is no guarantee of future results. Before trading, please take into
                consideration your level of experience, investment objectives and seek independent
                financial advice if necessary. It is the responsibility of the Client to ascertain
                whether he/she is permitted to use the services of the Quotex brand based on the
                legal requirements in his/her country of residence.
              </p>
              <div className="pt-2 space-y-1">
                <p>ON SPOT GROUP LLC is the owner of the market-qx.info domain.</p>
                <p>Copyright © 2026 Quotex. All rights reserved</p>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Full-Screen 2-Line Menu Overlay matching IMG_0310 */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-[130] lg:hidden bg-[#1C1F2D] flex flex-col justify-between"
          >
            {/* Top Bar inside Overlay */}
            <div className="w-full px-4 sm:px-6 h-[68px] pt-[env(safe-area-inset-top)] flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleTabSwitch('login');
                }}
                aria-label="QUOTEX Home"
                className="flex items-center cursor-pointer shrink-0"
              >
                <img
                  src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
                  alt="QUOTEX Logo"
                  className="w-[30px] h-[30px] object-contain"
                />
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleTabSwitch('login');
                  }}
                  className="h-[38px] px-4 rounded-[6px] bg-[#2D3244] hover:bg-[#383F56] text-white text-[13.5px] font-bold transition-colors cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileLangOpen(false);
                    setMobileMenuOpen(false);
                  }}
                  aria-label="Close menu"
                  className="w-[38px] h-[38px] rounded-[6px] hover:bg-white/[0.06] text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-6 h-6 stroke-[2.5]" />
                </button>
              </div>
            </div>

            {/* Center Vertical Navigation Links */}
            <nav className="flex-1 flex flex-col items-center justify-start pt-10 px-6 gap-11">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleTabSwitch('register');
                }}
                className="text-[17px] font-bold text-white hover:text-[#289BFF] transition-colors cursor-pointer"
              >
                Demo account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setInfoModal('about');
                }}
                className="text-[17px] font-bold text-white hover:text-[#289BFF] transition-colors cursor-pointer"
              >
                About us
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setInfoModal('faq');
                }}
                className="text-[17px] font-bold text-white hover:text-[#289BFF] transition-colors cursor-pointer"
              >
                FAQ
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setInfoModal('blog');
                }}
                className="text-[17px] font-bold text-white hover:text-[#289BFF] transition-colors cursor-pointer"
              >
                Blog
              </button>
            </nav>

            {/* Bottom Bar: Login + Sign up on left, Globe + EN on right */}
            <div className="px-4 sm:px-6 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleTabSwitch('login');
                  }}
                  className="h-[42px] px-5 rounded-[6px] bg-[#2E3346] hover:bg-[#383F56] text-white text-[14px] font-bold transition-colors cursor-pointer"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleTabSwitch('register');
                  }}
                  className="h-[42px] px-5 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[14px] font-bold shadow-[0_6px_20px_rgba(15,175,89,0.38)] transition-all cursor-pointer"
                >
                  Sign up
                </button>
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMobileLangOpen((v) => !v)}
                  className="h-[40px] px-2.5 rounded-[6px] hover:bg-white/[0.06] flex items-center gap-2 text-[14px] font-bold text-white cursor-pointer transition-colors"
                >
                  <Globe className="w-[18px] h-[18px] text-white/90" />
                  <span>{lang}</span>
                </button>
                <AnimatePresence>
                  {mobileLangOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.14 }}
                      className="absolute right-0 bottom-full mb-2 w-[128px] rounded-[6px] bg-[#252A3B] border border-[#3A4259] shadow-[0_14px_34px_rgba(0,0,0,0.5)] py-1 z-50"
                    >
                      {(['EN', 'BN'] as const).map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => {
                            setLang(code);
                            setMobileLangOpen(false);
                          }}
                          className={`w-full px-3 py-2 text-left text-[13px] font-semibold flex items-center justify-between hover:bg-white/[0.06] cursor-pointer ${
                            lang === code ? 'text-[#289BFF]' : 'text-[#D6DCEB]'
                          }`}
                        >
                          <span>{code === 'EN' ? 'English' : 'বাংলা'}</span>
                          {lang === code && <Check className="w-3.5 h-3.5" />}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compact Reset Password Popup Tab (New Password + Confirm Your Password) */}
      <AnimatePresence>
        {forgotStep === 'reset' && forgotTargetUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              setForgotStep('email');
              setForgotError(null);
            }}
            className="fixed inset-0 z-[145] bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <motion.form
              onSubmit={handleForgotResetSubmit}
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[400px] rounded-[8px] bg-[#272C3D] border border-[#3B425B] shadow-[0_24px_64px_rgba(0,0,0,0.68)] p-5 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-[17px] font-bold text-white leading-tight">
                    Set New Password
                  </h2>
                  <p className="text-[12px] text-[#8C94AC] mt-1 truncate">
                    {forgotTargetUser.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setForgotStep('email');
                    setForgotError(null);
                  }}
                  aria-label="Close reset password tab"
                  className="w-7 h-7 rounded-[5px] hover:bg-white/10 text-[#8C94AC] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {forgotError && (
                <div className="rounded-[5px] bg-[#E05246]/15 border border-[#E05246]/45 px-3.5 py-2.5 text-[12px] font-medium text-[#FF9B92]">
                  {forgotError}
                </div>
              )}

              <div className="pt-1 flex flex-col gap-4">
                <FloatingInputBox
                  label="New Password"
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => setShowForgotNewPassword((v) => !v)}
                      aria-label={showForgotNewPassword ? 'Hide password' : 'Show password'}
                      className="px-3 text-[#8C94AC] hover:text-white transition-colors cursor-pointer shrink-0"
                    >
                      {showForgotNewPassword ? (
                        <Eye className="w-[17px] h-[17px]" />
                      ) : (
                        <EyeOff className="w-[17px] h-[17px]" />
                      )}
                    </button>
                  }
                >
                  <input
                    type={showForgotNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={6}
                    required
                    value={forgotNewPassword}
                    onChange={(e) => {
                      setForgotNewPassword(e.target.value);
                      setForgotError(null);
                    }}
                    className="w-full h-full pl-3.5 pr-1 bg-transparent text-[13.5px] text-white focus:outline-none"
                  />
                </FloatingInputBox>

                <FloatingInputBox
                  label="Confirm Your Password"
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => setShowForgotConfirmPassword((v) => !v)}
                      aria-label={showForgotConfirmPassword ? 'Hide password' : 'Show password'}
                      className="px-3 text-[#8C94AC] hover:text-white transition-colors cursor-pointer shrink-0"
                    >
                      {showForgotConfirmPassword ? (
                        <Eye className="w-[17px] h-[17px]" />
                      ) : (
                        <EyeOff className="w-[17px] h-[17px]" />
                      )}
                    </button>
                  }
                >
                  <input
                    type={showForgotConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={6}
                    required
                    value={forgotConfirmPassword}
                    onChange={(e) => {
                      setForgotConfirmPassword(e.target.value);
                      setForgotError(null);
                    }}
                    className="w-full h-full pl-3.5 pr-1 bg-transparent text-[13.5px] text-white focus:outline-none"
                  />
                </FloatingInputBox>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setForgotStep('email');
                    setForgotError(null);
                  }}
                  className="flex-1 h-[42px] rounded-[5px] bg-[#363C52] hover:bg-[#414862] text-[#DCE1EE] text-[13px] font-bold cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={forgotSaving}
                  className="flex-[1.35] h-[42px] rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 text-white text-[13.5px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-[0_6px_18px_rgba(15,175,89,0.28)]"
                >
                  <span>{forgotSaving ? 'Saving...' : 'Save Password'}</span>
                  <Check className="w-4 h-4 stroke-[2.6]" />
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Info / Service Agreement / Policy Modal */}
      <AnimatePresence>
        {infoModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setInfoModal(null)}
            className="fixed inset-0 z-[140] bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[420px] rounded-[8px] bg-[#252A3B] border border-[#3A4259] shadow-[0_24px_60px_rgba(0,0,0,0.65)] p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-2.5">
                  {infoModal === 'google' && (
                    <span className="w-8 h-8 rounded-[6px] bg-[#F5A623]/15 border border-[#F5A623]/35 text-[#F5A623] flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-4 h-4" />
                    </span>
                  )}
                  <h2 className="text-[16px] font-bold text-white">
                    {infoContent[infoModal].title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setInfoModal(null)}
                  aria-label="Close modal"
                  className="w-7 h-7 rounded-[5px] hover:bg-white/10 text-[#8C94AC] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {infoModal === 'google' && (
                <div className="mb-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#F5A623]/12 border border-[#F5A623]/30 text-[11px] font-bold text-[#F5B94C]">
                  <span>Server update in progress</span>
                </div>
              )}
              <p className="text-[13px] text-[#C4CCE0] leading-relaxed mb-5">
                {infoContent[infoModal].body}
              </p>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="w-full h-[40px] rounded-[5px] bg-[#289BFF] hover:bg-[#3CA5FF] text-white text-[13px] font-bold cursor-pointer transition-colors"
              >
                Got it
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
