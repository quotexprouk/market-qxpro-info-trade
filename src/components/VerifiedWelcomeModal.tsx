import React, { useEffect } from 'react';
import {
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
  ArrowRight,
  ExternalLink,
  MessageCircle,
} from 'lucide-react';

const WELCOME_STORAGE_PREFIX = 'qx_welcome_shown_v1_';
const QUOTEX_WHITE_LOGO = '/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png';
const QUOTEX_WORDMARK_LOGO = '/assets/aistudio/quotex-io-logo-png_seeklogo-431725_172db27a.png';

function normalizeWelcomeKey(userKey: string): string {
  return String(userKey || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');
}

export function hasSeenWelcomeForUser(userKey: string): boolean {
  const clean = normalizeWelcomeKey(userKey);
  if (!clean) return true;
  try {
    return localStorage.getItem(`${WELCOME_STORAGE_PREFIX}${clean}`) === '1';
  } catch {
    return false;
  }
}

export function markWelcomeSeenForUser(userKey: string): void {
  const clean = normalizeWelcomeKey(userKey);
  if (!clean) return;
  try {
    localStorage.setItem(`${WELCOME_STORAGE_PREFIX}${clean}`, '1');
  } catch {
    // Ignore storage errors (private mode quota, etc.)
  }
}

interface VerifiedWelcomeModalProps {
  open: boolean;
  accountEmail: string;
  accountId: string;
  demoBalance: number;
  currencySymbol: string;
  onClose: () => void;
  onOpenMyAccount: () => void;
}

interface OfficialChannelItem {
  id: string;
  name: string;
  handle: string;
  href: string;
  iconBg: string;
  icon: React.ReactNode;
}

const OFFICIAL_CHANNELS: OfficialChannelItem[] = [
  {
    id: 'telegram',
    name: 'Telegram',
    handle: '@quotex_official',
    href: 'https://t.me/quotex_official',
    iconBg: 'bg-[#229ED9]',
    icon: (
      <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white" aria-hidden="true">
        <path d="M21.94 4.33a1.25 1.25 0 0 0-1.32-.2L2.88 11.2a1.15 1.15 0 0 0 .06 2.16l4.47 1.44 1.72 5.34a.95.95 0 0 0 1.63.36l2.52-2.66 4.78 3.5a1.2 1.2 0 0 0 1.88-.72l3.18-15.1a1.25 1.25 0 0 0-1.18-1.19ZM9.56 14.3l8.67-5.58a.25.25 0 0 1 .3.4l-7.17 6.53a.75.75 0 0 0-.24.47l-.25 2.75-1.41-4.38a.25.25 0 0 1 .1-.19Z" />
      </svg>
    ),
  },
  {
    id: 'instagram',
    name: 'Instagram',
    handle: '@quotex_io',
    href: 'https://www.instagram.com/quotex_io/',
    iconBg: 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF]',
    icon: (
      <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-white" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" className="fill-white stroke-none" />
      </svg>
    ),
  },
  {
    id: 'facebook',
    name: 'Facebook',
    handle: 'facebook.com/quotexio',
    href: 'https://www.facebook.com/quotexio/',
    iconBg: 'bg-[#1877F2]',
    icon: (
      <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white" aria-hidden="true">
        <path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.6V3.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V10H7.6v3h2.7v8h3.2Z" />
      </svg>
    ),
  },
  {
    id: 'support',
    name: 'Live Support',
    handle: 't.me/Trader_rifat_132',
    href: 'https://t.me/Trader_rifat_132',
    iconBg: 'bg-[#0FAF59]',
    icon: <MessageCircle className="w-5 h-5 text-white" strokeWidth={2.2} />,
  },
];

export const VerifiedWelcomeModal: React.FC<VerifiedWelcomeModalProps> = ({
  open,
  accountEmail,
  accountId,
  demoBalance,
  currencySymbol,
  onClose,
  onOpenMyAccount,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const formattedDemoBalance = `${currencySymbol}${demoBalance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  return (
    <div
      className="fixed inset-0 z-[118] flex items-center justify-center p-4 bg-[#0D101B]/80 backdrop-blur-sm keep-light-text"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verified-welcome-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[520px] max-h-[92vh] overflow-y-auto rounded-2xl border border-[#2E3750] bg-[#1C2131] shadow-[0_24px_80px_rgba(0,0,0,0.65)] text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Official Brand Banner */}
        <div className="relative overflow-hidden border-b border-[#2A334A] bg-gradient-to-br from-[#232B42] via-[#1C2338] to-[#15242A] px-6 pt-6 pb-5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close welcome message"
            className="absolute right-4 top-4 w-8 h-8 rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3 mb-4 pr-10">
            <div className="w-11 h-11 rounded-xl bg-[#0E1320] border border-[#2E3954] flex items-center justify-center shrink-0">
              <img
                src={QUOTEX_WHITE_LOGO}
                alt="QUOTEX logo"
                className="w-7 h-7 object-contain"
              />
            </div>
            <img
              src={QUOTEX_WORDMARK_LOGO}
              alt="QUOTEX"
              className="h-6 object-contain brightness-0 invert opacity-95"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0FAF59]/15 border border-[#0FAF59]/40 px-3 py-1 text-[12px] font-semibold text-[#3EE086] mb-3">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Email Verified</span>
          </div>

          <h2
            id="verified-welcome-title"
            className="text-[22px] sm:text-[24px] font-bold tracking-tight text-white leading-snug"
          >
            Welcome to QUOTEX
          </h2>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#B6C2D9]">
            Your email verification is complete and your brand-new trading account is ready to use.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2E3954] bg-[#141928]/85 px-3.5 py-2.5 text-[12.5px]">
            <span className="font-medium text-white truncate max-w-[290px]">
              {accountEmail || 'Verified Account'}
            </span>
            <span className="font-mono text-[#8FA1C0] shrink-0">
              ID: {accountId || '—'}
            </span>
          </div>
        </div>

        {/* Welcome Highlights */}
        <div className="px-6 py-5 space-y-5">
          <div className="grid gap-2.5">
            <div className="flex items-start gap-3 rounded-xl border border-[#2A334A] bg-[#232A3E]/80 px-3.5 py-3">
              <div className="w-9 h-9 rounded-lg bg-[#0FAF59]/15 border border-[#0FAF59]/30 flex items-center justify-center shrink-0 mt-0.5">
                <Wallet className="w-4 h-4 text-[#3EE086]" />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-white">
                  {formattedDemoBalance} Demo Balance Ready
                </p>
                <p className="text-[12.5px] text-[#9AA9C2] leading-snug mt-0.5">
                  Practice freely with your demo balance before switching to live trading.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-[#2A334A] bg-[#232A3E]/80 px-3.5 py-3">
              <div className="w-9 h-9 rounded-lg bg-[#2B82FF]/15 border border-[#2B82FF]/30 flex items-center justify-center shrink-0 mt-0.5">
                <Sparkles className="w-4 h-4 text-[#6EA8FF]" />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-white">
                  Clean Fresh Start
                </p>
                <p className="text-[12.5px] text-[#9AA9C2] leading-snug mt-0.5">
                  Your new account begins completely fresh with zero previous trade or financial history.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-[#2A334A] bg-[#232A3E]/80 px-3.5 py-3">
              <div className="w-9 h-9 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30 flex items-center justify-center shrink-0 mt-0.5">
                <ShieldCheck className="w-4 h-4 text-[#FBBF24]" />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-white">
                  Verify Your Identity Anytime
                </p>
                <p className="text-[12.5px] text-[#9AA9C2] leading-snug mt-0.5">
                  Submit your verification details inside My Account to receive the green Verified shield badge after admin approval.
                </p>
              </div>
            </div>
          </div>

          {/* Official Follow Channels with Brand Logos */}
          <div className="pt-1 border-t border-[#2A334A]">
            <div className="flex items-center justify-between mb-3 pt-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#9AA9C2]">
                Follow Our Official Channels
              </h3>
              <img
                src={QUOTEX_WHITE_LOGO}
                alt="QUOTEX mark"
                className="w-4 h-4 object-contain opacity-65"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {OFFICIAL_CHANNELS.map((channel) => (
                <a
                  key={channel.id}
                  href={channel.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-3 rounded-xl border border-[#2E3750] bg-[#171C2B] hover:border-[#415072] hover:bg-[#1F263A] px-3 py-2.5 transition-colors"
                >
                  <div
                    className={`w-9 h-9 rounded-lg ${channel.iconBg} flex items-center justify-center shrink-0 shadow-sm`}
                  >
                    {channel.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-white leading-tight truncate">
                      {channel.name}
                    </p>
                    <p className="text-[11.5px] text-[#8FA1C0] truncate mt-0.5">
                      {channel.handle}
                    </p>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-[#6E7FA0] group-hover:text-white shrink-0 transition-colors" />
                </a>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={onOpenMyAccount}
              className="flex-1 h-11 rounded-xl border border-[#323D59] bg-[#252D42] hover:bg-[#2D3752] text-white text-[13.5px] font-semibold transition-colors cursor-pointer"
            >
              Verify Identity
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-11 rounded-xl bg-[#0FAF59] hover:bg-[#0D9A4E] text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Start Trading</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
