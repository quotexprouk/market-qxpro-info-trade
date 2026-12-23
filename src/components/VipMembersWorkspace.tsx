import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ShieldCheck,
  KeyRound,
  AlertCircle,
  RotateCcw,
  RefreshCw,
  Globe,
  TrendingUp,
  TrendingDown,
  Zap,
  Volume2,
  History,
  Tag,
  Mail,
  Lock,
  Clock,
  Eye,
  EyeOff,
  Search,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  AccountMode,
  CandleSignal,
  CurrencyCode,
  ManagedUserRecord,
  VipIndicatorConfig,
  VipSignalSpacingMode,
  VipSignalStrengthMode,
  VipSignalTimingMode,
} from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';
import { AccountProfileState } from './WorkspacePages';
import { LEADERBOARD_COUNTRY_OPTIONS, getLeaderboardFlagIcon } from '../data/countryFlags';
import type { PublicLeaderboardOverride } from '../firebase';
import {
  activateOrCheckDemoLicense,
  formatRemainingDuration,
  VipIndicatorsSession,
} from '../data/vipLicenses';
import { generateSixDigitDemoCode } from './VipAccessWorkspace';

export const VIP_INDICATORS_VERIFIED_EMAIL = 'vip_indicators@quotex.com';

export const isValidVipIndicatorsEmail = (raw: string): boolean => {
  return raw.trim().toLowerCase() === VIP_INDICATORS_VERIFIED_EMAIL;
};

export const VIP_VALID_LICENSES = [
  'QUOTEXVIP013',
  'QUOTEXVIP132',
  'QUOTEXVIP017',
  'QUOTEXVIP018',
  'QUOTEXVIP',
] as const;

export const isValidVipLicense = (raw: string): boolean => {
  const normalized = raw.trim().toUpperCase();
  return (VIP_VALID_LICENSES as readonly string[]).includes(normalized);
};

export type VipWorkspaceLang = 'en' | 'bn';

const VIP_LANG_STORAGE_KEY = 'qx_vip_workspace_lang_v1';

function useVipWorkspaceLang(): [VipWorkspaceLang, (next: VipWorkspaceLang) => void] {
  const [lang, setLangState] = useState<VipWorkspaceLang>(() => {
    try {
      const saved = localStorage.getItem(VIP_LANG_STORAGE_KEY);
      if (saved === 'bn' || saved === 'en') return saved;
    } catch {
      // Ignore storage error
    }
    return 'en';
  });

  const setLang = (next: VipWorkspaceLang) => {
    setLangState(next);
    try {
      localStorage.setItem(VIP_LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage error
    }
  };

  return [lang, setLang];
}

const VipLangSwitcher: React.FC<{
  lang: VipWorkspaceLang;
  onChange: (next: VipWorkspaceLang) => void;
}> = ({ lang, onChange }) => (
  <div
    className="inline-flex items-center p-[2px] rounded-[6px] bg-[#181C29] border border-[#2B3246] shrink-0"
    role="group"
    aria-label="Language Switcher"
  >
    <button
      type="button"
      onClick={() => onChange('en')}
      className={`h-[30px] px-2.5 rounded-[4px] text-[11px] font-extrabold tracking-[0.03em] cursor-pointer transition-colors ${
        lang === 'en'
          ? 'bg-[#0095FF] text-white'
          : 'text-[#8E96B0] hover:text-white'
      }`}
    >
      English
    </button>
    <button
      type="button"
      onClick={() => onChange('bn')}
      className={`h-[30px] px-2.5 rounded-[4px] text-[11px] font-extrabold cursor-pointer transition-colors ${
        lang === 'bn'
          ? 'bg-[#0095FF] text-white'
          : 'text-[#8E96B0] hover:text-white'
      }`}
    >
      বাংলা
    </button>
  </div>
);

interface VipLicenseGateModalProps {
  open: boolean;
  targetMode?: 'members' | 'indicators';
  onClose: () => void;
  onVerified: (licenseKey: string) => void;
}

export const VipLicenseGateModal: React.FC<VipLicenseGateModalProps> = ({
  open,
  targetMode = 'members',
  onClose,
  onVerified,
}) => {
  const isIndicatorsMode = targetMode === 'indicators';
  const [licenseInput, setLicenseInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setLicenseInput('');
      setErrorMsg(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = licenseInput.trim().toUpperCase();
    if (!cleaned) {
      setErrorMsg('Please enter your verification license key.');
      return;
    }
    if (!isValidVipLicense(cleaned)) {
      setErrorMsg('Invalid license key. Access is restricted to verified VIP license holders.');
      return;
    }
    setErrorMsg(null);
    onVerified(cleaned);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vip-license-modal-title"
      className="fixed inset-0 z-[115] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4 select-none"
      onClick={onClose}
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

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#262C3E] border border-[#363E57] mt-1">
            <img
              src={
                isIndicatorsMode
                  ? '/assets/icons/icon_tool_indicators.png'
                  : '/assets/icons/icon_live_vip.png'
              }
              alt={isIndicatorsMode ? 'VIP Indicators' : 'VIP Members'}
              className="w-[15px] h-[15px] object-contain shrink-0"
            />
            <span
              id="vip-license-modal-title"
              className="text-[11px] font-extrabold tracking-[0.06em] text-[#C89BFF] uppercase"
            >
              {isIndicatorsMode ? 'VIP Indicators Verification' : 'VIP Members Verification'}
            </span>
          </div>
        </div>

        {/* License Verification Form */}
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          <p className="text-[12.5px] text-[#9BA3BC] leading-relaxed text-center">
            {isIndicatorsMode
              ? 'Enter a valid VIP license key to unlock the VIP Indicators control panel on this device.'
              : 'Enter a valid VIP license key to unlock the VIP Members workspace on this device.'}
          </p>

          <div>
            <label
              htmlFor="vip-license-input"
              className="block text-[11px] font-bold uppercase tracking-[0.05em] text-[#8E96B0] mb-1.5"
            >
              Verification License
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="vip-license-input"
                type="text"
                autoFocus
                autoComplete="off"
                spellCheck={false}
                value={licenseInput}
                onChange={(e) => {
                  setLicenseInput(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Enter VIP license key..."
                className="w-full h-[42px] pl-9 pr-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13.5px] font-mono-num font-bold tracking-[0.04em] text-white placeholder-[#565E78] focus:outline-none uppercase"
              />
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
              onClick={onClose}
              className="h-[40px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[13px] font-bold cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 h-[40px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.99] text-white text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Verify License</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface VipIndicatorsGateModalProps {
  open: boolean;
  onClose: () => void;
  onGenerateDemoCode: (code: string) => void;
  onClearDemoCode: () => void;
  onVerified: (session: VipIndicatorsSession) => void;
}

export const VipIndicatorsGateModal: React.FC<VipIndicatorsGateModalProps> = ({
  open,
  onClose,
  onGenerateDemoCode,
  onClearDemoCode,
  onVerified,
}) => {
  const [tab, setTab] = useState<'demo' | 'permanent'>('demo');
  const [demoKeyInput, setDemoKeyInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState<'credentials' | 'code'>('credentials');
  const [expectedCode, setExpectedCode] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab('demo');
      setDemoKeyInput('');
      setEmailInput('');
      setPasswordInput('');
      setShowPassword(false);
      setStep('credentials');
      setExpectedCode(null);
      setCodeInput('');
      setErrorMsg(null);
    }
  }, [open]);

  if (!open) return null;

  const handleClose = () => {
    onClearDemoCode();
    onClose();
  };

  const handleSwitchTab = (nextTab: 'demo' | 'permanent') => {
    setTab(nextTab);
    setErrorMsg(null);
    setStep('credentials');
    setExpectedCode(null);
    setCodeInput('');
    onClearDemoCode();
  };

  const handleDemoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = activateOrCheckDemoLicense(demoKeyInput);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setErrorMsg(null);
    onClearDemoCode();
    onVerified(res.session);
  };

  const handleCredentialsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanPass = passwordInput.trim();
    if (!cleanEmail || !cleanPass) {
      setErrorMsg('Please enter both your verified email and license password.');
      return;
    }
    if (!isValidVipIndicatorsEmail(cleanEmail)) {
      setErrorMsg('Email is not authorized for lifetime VIP Indicators access.');
      return;
    }
    if (!isValidVipLicense(cleanPass)) {
      setErrorMsg('Invalid license password. Please double-check and try again.');
      return;
    }
    const code = generateSixDigitDemoCode();
    setExpectedCode(code);
    setCodeInput('');
    setStep('code');
    setErrorMsg(null);
    onGenerateDemoCode(code);
  };

  const handleResendCode = () => {
    const code = generateSixDigitDemoCode();
    setExpectedCode(code);
    setCodeInput('');
    setErrorMsg(null);
    onGenerateDemoCode(code);
  };

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.replace(/\D/g, '');
    if (cleaned.length !== 6) {
      setErrorMsg('Please enter the 6-digit verification code from the notification.');
      return;
    }
    if (!expectedCode || cleaned !== expectedCode) {
      setErrorMsg('Incorrect verification code. Please check the popup notification.');
      return;
    }
    setErrorMsg(null);
    onClearDemoCode();
    onVerified({
      verified: true,
      mode: 'permanent',
      email: emailInput.trim().toLowerCase(),
      licenseKey: passwordInput.trim().toUpperCase(),
      verifiedAt: Date.now(),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vip-ind-gate-title"
      className="fixed inset-0 z-[115] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4 select-none"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-[440px] rounded-[8px] bg-[#1F2433] border border-[#2F364B] shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Brand Header */}
        <div className="px-6 pt-6 pb-4 bg-[#181C29] border-b border-[#2A3145] flex flex-col items-center text-center">
          <div className="flex items-center gap-2.5 mb-2">
            <img
              src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
              alt="QUOTEX PRO Logo"
              className="w-[32px] h-[32px] object-contain shrink-0 theme-invert-icon"
            />
            <span className="text-[20px] font-extrabold tracking-[0.06em] text-white leading-none">
              QUOTEX PRO
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#262C3E] border border-[#363E57] mt-1">
            <img
              src="/assets/icons/icon_tool_indicators.png"
              alt="VIP Indicators"
              className="w-[15px] h-[15px] object-contain shrink-0"
            />
            <span
              id="vip-ind-gate-title"
              className="text-[11px] font-extrabold tracking-[0.06em] text-[#C89BFF] uppercase"
            >
              VIP Indicators Access
            </span>
          </div>

          {/* 2 Mode Tabs: Try Demo (Limited) | Lifetime Access */}
          <div className="grid grid-cols-2 gap-1.5 w-full mt-4 p-1 rounded-[6px] bg-[#11141E] border border-[#2A3145]">
            <button
              type="button"
              onClick={() => handleSwitchTab('demo')}
              className={`h-[34px] rounded-[4px] text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                tab === 'demo'
                  ? 'bg-[#0095FF] text-white'
                  : 'text-[#8E96B0] hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Try Demo (Limited)</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTab('permanent')}
              className={`h-[34px] rounded-[4px] text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                tab === 'permanent'
                  ? 'bg-[#0FAF59] text-white'
                  : 'text-[#8E96B0] hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Lifetime Access</span>
            </button>
          </div>
        </div>

        {/* TAB 1: Try Demo (Single Timed License Key — No Email / Password) */}
        {tab === 'demo' && (
          <form onSubmit={handleDemoSubmit} className="p-6 flex flex-col gap-4">
            <p className="text-[12.5px] text-[#9BA3BC] leading-relaxed text-center">
              Enter a timed Demo License Key to practice with VIP Indicators. Access automatically
              expires and turns off when your time ends.
            </p>

            <div>
              <label
                htmlFor="vip-demo-key-input"
                className="block text-[11px] font-bold uppercase tracking-[0.05em] text-[#8E96B0] mb-1.5"
              >
                Demo License Key
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="vip-demo-key-input"
                  type="text"
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                  value={demoKeyInput}
                  onChange={(e) => {
                    setDemoKeyInput(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="DEMO-1H-XXXXXX"
                  className="w-full h-[42px] pl-9 pr-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13.5px] font-mono-num font-bold tracking-[0.05em] text-white placeholder-[#565E78] focus:outline-none uppercase"
                />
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
                className="flex-1 h-[40px] px-4 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] active:scale-[0.99] text-white text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <Clock className="w-4 h-4" />
                <span>Start Demo Practice</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 2: Permanent / Lifetime Access (Email + License Password + 6-Digit Popup Code) */}
        {tab === 'permanent' && step === 'credentials' && (
          <form onSubmit={handleCredentialsSubmit} className="p-6 flex flex-col gap-4">
            <p className="text-[12.5px] text-[#9BA3BC] leading-relaxed text-center">
              Sign in once with your authorized email and license password. A 6-digit verification
              code will appear at the top to unlock permanent access on this device.
            </p>

            <div>
              <label
                htmlFor="vip-ind-email-input"
                className="block text-[11px] font-bold uppercase tracking-[0.05em] text-[#8E96B0] mb-1.5"
              >
                Authorized Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="vip-ind-email-input"
                  type="email"
                  autoFocus
                  autoComplete="email"
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Enter authorized email..."
                  className="w-full h-[42px] pl-9 pr-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0FAF59] text-[13px] font-semibold text-white placeholder-[#565E78] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="vip-ind-pass-input"
                className="block text-[11px] font-bold uppercase tracking-[0.05em] text-[#8E96B0] mb-1.5"
              >
                License Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="vip-ind-pass-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="off"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Enter license password..."
                  className="w-full h-[42px] pl-9 pr-10 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0FAF59] text-[13px] font-semibold text-white placeholder-[#565E78] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7D859F] hover:text-white cursor-pointer"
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
                <span>Send 6-Digit Code</span>
              </button>
            </div>
          </form>
        )}

        {tab === 'permanent' && step === 'code' && (
          <form onSubmit={handleCodeSubmit} className="p-6 flex flex-col gap-4">
            <p className="text-[12.5px] text-[#9BA3BC] leading-relaxed text-center">
              Enter the 6-digit verification code shown in the notification banner at the top of the
              screen to permanently unlock VIP Indicators on this device.
            </p>

            <div>
              <label
                htmlFor="vip-ind-code-input"
                className="block text-[11px] font-bold uppercase tracking-[0.05em] text-[#8E96B0] mb-1.5"
              >
                6-Digit Verification Code
              </label>
              <input
                id="vip-ind-code-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                autoComplete="one-time-code"
                value={codeInput}
                onChange={(e) => {
                  setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="000000"
                className="w-full h-[46px] px-4 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0FAF59] text-[20px] font-mono-num font-extrabold tracking-[0.35em] text-center text-white placeholder-[#464E68] focus:outline-none"
              />
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-[5px] bg-[#DE4A3F]/15 border border-[#DE4A3F]/40 text-[#FF7A70] text-[12px] font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-between text-[11.5px]">
              <button
                type="button"
                onClick={() => {
                  setStep('credentials');
                  setErrorMsg(null);
                  onClearDemoCode();
                }}
                className="text-[#8E96B0] hover:text-white font-semibold cursor-pointer"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={handleResendCode}
                className="text-[#0095FF] hover:text-[#3DB1FF] font-bold cursor-pointer"
              >
                Resend Code
              </button>
            </div>

            <button
              type="submit"
              className="w-full h-[42px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.99] text-white text-[13.5px] font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <Check className="w-4 h-4 stroke-[2.8]" />
              <span>Verify &amp; Unlock Lifetime Access</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export interface VipLeaderboardDraft {
  profitBalance: number;
  lossBalance: number;
  position: number;
  country: string;
}

interface VipMembersPageProps {
  accountEmail: string;
  accountId: string;
  accountMode: AccountMode;
  accountCurrency: CurrencyCode;
  liveBalance: number;
  profile: AccountProfileState;
  licenseKey: string | null;
  savedLeaderboardOverride: PublicLeaderboardOverride | null;
  managedUsers?: ManagedUserRecord[];
  leaderboardOverrides?: PublicLeaderboardOverride[];
  isGoogleSignedIn: boolean;
  googleEmail: string | null;
  onConnectGoogle: () => Promise<boolean>;
  onSaveLiveBalance: (nextBalance: number) => void;
  onSaveLeaderboardSettings: (
    draft: VipLeaderboardDraft
  ) => Promise<{ status: 'synced' | 'local' | 'error'; message?: string }>;
  onSaveUserLeaderboardOverride?: (
    user: ManagedUserRecord,
    draft: VipLeaderboardDraft
  ) => Promise<{ status: 'synced' | 'local' | 'error'; message?: string }>;
  onResetPersonalLeaderboard: () => Promise<void>;
  onRefreshAllLeaderboard: () => Promise<{ status: 'synced' | 'local'; message?: string }>;
  onSwitchToLive: () => void;
  onOpenMyAccount: () => void;
  onBackToVipAccess?: () => void;
  onBackToTrade: () => void;
}

export const VipMembersPage: React.FC<VipMembersPageProps> = ({
  accountEmail,
  accountId,
  accountMode,
  accountCurrency,
  liveBalance,
  profile,
  licenseKey,
  savedLeaderboardOverride,
  managedUsers = [],
  leaderboardOverrides = [],
  isGoogleSignedIn,
  googleEmail,
  onConnectGoogle,
  onSaveLiveBalance,
  onSaveLeaderboardSettings,
  onSaveUserLeaderboardOverride,
  onResetPersonalLeaderboard,
  onRefreshAllLeaderboard,
  onSwitchToLive,
  onOpenMyAccount,
  onBackToVipAccess,
  onBackToTrade,
}) => {
  const currencyCfg = getCurrencyConfig(accountCurrency);
  const [balanceInput, setBalanceInput] = useState<string>(liveBalance.toFixed(2));
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);

  // Fullscreen Tabs & Compact Modals for Leaderboard Control
  const [myLbPageOpen, setMyLbPageOpen] = useState(false);
  const [userLbListOpen, setUserLbListOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUserRecord | null>(null);
  const [userLbSearch, setUserLbSearch] = useState('');
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [refreshModalOpen, setRefreshModalOpen] = useState(false);
  const [actionBanner, setActionBanner] = useState<{
    text: string;
    tone: 'success' | 'warn' | 'error';
  } | null>(null);

  // Shared Leaderboard Editor states (used for both My Leaderboard & selected User Leaderboard)
  const [lbProfitInput, setLbProfitInput] = useState<string>(() =>
    savedLeaderboardOverride ? savedLeaderboardOverride.profitBalance.toFixed(2) : '0.00'
  );
  const [lbLossInput, setLbLossInput] = useState<string>(() =>
    savedLeaderboardOverride ? savedLeaderboardOverride.lossBalance.toFixed(2) : '0.00'
  );
  const [lbPosition, setLbPosition] = useState<number>(() =>
    savedLeaderboardOverride ? savedLeaderboardOverride.position : 0
  );
  const [lbCountry, setLbCountry] = useState<string>(
    () => savedLeaderboardOverride?.country || profile.country || 'Bangladesh'
  );
  const [lbSaving, setLbSaving] = useState(false);
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [lbNotice, setLbNotice] = useState<{
    text: string;
    tone: 'success' | 'warn' | 'error';
  } | null>(null);

  const lastSyncedSignatureRef = useRef<string | null>(null);
  useEffect(() => {
    if (editingUser) return;
    if (!savedLeaderboardOverride) {
      if (lastSyncedSignatureRef.current !== null) {
        lastSyncedSignatureRef.current = null;
        setLbProfitInput('0.00');
        setLbLossInput('0.00');
        setLbPosition(0);
        setLbCountry(profile.country || 'Bangladesh');
      }
      return;
    }
    const sig = [
      savedLeaderboardOverride.id,
      savedLeaderboardOverride.profitBalance,
      savedLeaderboardOverride.lossBalance,
      savedLeaderboardOverride.position,
      savedLeaderboardOverride.country,
    ].join('|');
    if (lastSyncedSignatureRef.current === sig) return;
    lastSyncedSignatureRef.current = sig;
    setLbProfitInput(savedLeaderboardOverride.profitBalance.toFixed(2));
    setLbLossInput(savedLeaderboardOverride.lossBalance.toFixed(2));
    setLbPosition(savedLeaderboardOverride.position);
    setLbCountry(savedLeaderboardOverride.country || 'Bangladesh');
  }, [savedLeaderboardOverride, profile.country, editingUser]);

  useEffect(() => {
    setBalanceInput(liveBalance.toFixed(2));
  }, [liveBalance]);

  // Escape key closes the topmost open tab/modal cleanly
  useEffect(() => {
    const anyOpen =
      resetModalOpen || refreshModalOpen || Boolean(editingUser) || myLbPageOpen || userLbListOpen;
    if (!anyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (resetModalOpen) setResetModalOpen(false);
        else if (refreshModalOpen) setRefreshModalOpen(false);
        else if (editingUser) {
          setEditingUser(null);
          setLbNotice(null);
        } else if (myLbPageOpen) {
          setMyLbPageOpen(false);
          setLbNotice(null);
        } else if (userLbListOpen) {
          setUserLbListOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resetModalOpen, refreshModalOpen, editingUser, myLbPageOpen, userLbListOpen]);

  const findUserOverride = (user: ManagedUserRecord): PublicLeaderboardOverride | undefined => {
    return leaderboardOverrides.find(
      (ov) =>
        (user.cloudOwnerUid && ov.ownerUid === user.cloudOwnerUid) ||
        ov.accountUid === user.uid ||
        ov.id === user.uid
    );
  };

  const openMyLeaderboardEditor = () => {
    setEditingUser(null);
    setLbProfitInput(
      savedLeaderboardOverride ? savedLeaderboardOverride.profitBalance.toFixed(2) : '0.00'
    );
    setLbLossInput(
      savedLeaderboardOverride ? savedLeaderboardOverride.lossBalance.toFixed(2) : '0.00'
    );
    setLbPosition(savedLeaderboardOverride ? savedLeaderboardOverride.position : 0);
    setLbCountry(savedLeaderboardOverride?.country || profile.country || 'Bangladesh');
    setLbNotice(null);
    setMyLbPageOpen(true);
  };

  const openUserLeaderboardEditor = (user: ManagedUserRecord) => {
    const existingOv = findUserOverride(user);
    setEditingUser(user);
    setLbProfitInput(existingOv ? existingOv.profitBalance.toFixed(2) : '0.00');
    setLbLossInput(existingOv ? existingOv.lossBalance.toFixed(2) : '0.00');
    setLbPosition(existingOv ? existingOv.position : 0);
    setLbCountry(existingOv?.country || user.country || 'Bangladesh');
    setLbNotice(null);
  };

  const closeEditorTab = () => {
    if (editingUser) {
      setEditingUser(null);
    } else {
      setMyLbPageOpen(false);
    }
    setLbNotice(null);
  };

  const filteredUsers = useMemo(() => {
    const q = userLbSearch.trim().toLowerCase();
    if (!q) return managedUsers;
    return managedUsers.filter(
      (u) =>
        u.nickname.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.country.toLowerCase().includes(q)
    );
  }, [managedUsers, userLbSearch]);

  const usdRate = currencyCfg.usdRate || 1;
  const liveUsd = liveBalance / usdRate;
  const currentTier =
    liveUsd >= 10000
      ? {
          id: 'vip' as const,
          label: 'VIP',
          profit: '+4% profit',
          icon: '/assets/icons/icon_live_vip.png',
          badgeClass: 'bg-[#8F4DFF]/20 border-[#A36BFF]/45 text-[#D8B8FF]',
        }
      : liveUsd >= 5000
      ? {
          id: 'pro' as const,
          label: 'PRO',
          profit: '+2% profit',
          icon: '/assets/icons/icon_live_pro.png',
          badgeClass: 'bg-[#FF8A00]/20 border-[#FF9E2C]/45 text-[#FFC470]',
        }
      : {
          id: 'standard' as const,
          label: 'STANDARD',
          profit: '+0% profit',
          icon: '/assets/icons/icon_live_plane.png',
          badgeClass: 'bg-[#2B3246] border-[#3B445E] text-[#AEB6CC]',
        };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = balanceInput.replace(/[^0-9.]/g, '');
    const parsed = parseFloat(cleaned);
    if (Number.isNaN(parsed) || parsed < 0) {
      setInputError('Please enter a valid non-negative balance amount.');
      return;
    }
    const clamped = Math.min(999_999_999.99, Number(parsed.toFixed(2)));
    setInputError(null);
    onSaveLiveBalance(clamped);
    setBalanceInput(clamped.toFixed(2));
    setSavedNotice('Live balance saved & activated on Live Account.');
    window.setTimeout(() => setSavedNotice(null), 3500);
  };

  const parsedLbProfit = Math.max(0, parseFloat(lbProfitInput.replace(/[^0-9.]/g, '')) || 0);
  const parsedLbLoss = Math.max(0, parseFloat(lbLossInput.replace(/[^0-9.]/g, '')) || 0);
  const previewNetLb = Number((parsedLbProfit - parsedLbLoss).toFixed(2));

  const handleConnectGoogleClick = async () => {
    setConnectingGoogle(true);
    setLbNotice(null);
    try {
      const ok = await onConnectGoogle();
      if (ok) {
        setLbNotice({
          text: 'Google connected! Leaderboard changes now publish live for all website users.',
          tone: 'success',
        });
      } else {
        setLbNotice({
          text: 'Google Sign-In was cancelled or blocked by the browser. Allow popups and try again.',
          tone: 'warn',
        });
      }
      window.setTimeout(() => setLbNotice(null), 5000);
    } finally {
      setConnectingGoogle(false);
    }
  };

  const handleSaveLeaderboardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const profitVal = Math.max(0, Math.min(100_000_000, Number(parsedLbProfit.toFixed(2))));
    const lossVal = Math.max(0, Math.min(100_000_000, Number(parsedLbLoss.toFixed(2))));
    const posVal = Math.max(0, Math.min(20, Math.round(lbPosition)));

    const draft: VipLeaderboardDraft = {
      profitBalance: profitVal,
      lossBalance: lossVal,
      position: posVal,
      country: lbCountry || 'Bangladesh',
    };

    setLbSaving(true);
    setLbNotice(null);
    try {
      const result = editingUser
        ? onSaveUserLeaderboardOverride
          ? await onSaveUserLeaderboardOverride(editingUser, draft)
          : { status: 'error' as const, message: 'User leaderboard editing is unavailable.' }
        : await onSaveLeaderboardSettings(draft);

      setLbProfitInput(profitVal.toFixed(2));
      setLbLossInput(lossVal.toFixed(2));
      setLbPosition(posVal);

      if (result.status === 'synced') {
        setLbNotice({
          text: editingUser
            ? `Saved & published ${editingUser.nickname || `#${editingUser.uid}`} live${posVal > 0 ? ` at Position #${posVal}` : ''}.`
            : `Saved & published live to all users${posVal > 0 ? ` at Position #${posVal}` : ''}.`,
          tone: 'success',
        });
      } else if (result.status === 'local') {
        setLbNotice({
          text:
            result.message ||
            'Saved on this device. Connect Google above to publish for all website users.',
          tone: 'warn',
        });
      } else {
        setLbNotice({
          text: result.message || 'Could not publish leaderboard settings to server.',
          tone: 'error',
        });
      }
      window.setTimeout(() => setLbNotice(null), 5500);
    } catch {
      setLbNotice({
        text: 'Could not save leaderboard settings. Please try again.',
        tone: 'error',
      });
    } finally {
      setLbSaving(false);
    }
  };

  const handlePersonalLeaderboardReset = async () => {
    setLbSaving(true);
    setActionBanner(null);
    try {
      await onResetPersonalLeaderboard();
      lastSyncedSignatureRef.current = null;
      setLbProfitInput('0.00');
      setLbLossInput('0.00');
      setLbPosition(0);
      setLbCountry(profile.country || 'Bangladesh');
      setResetModalOpen(false);
      setActionBanner({
        text: 'Personal account leaderboard profit/loss has been reset to $0.00.',
        tone: 'success',
      });
      window.setTimeout(() => setActionBanner(null), 4500);
    } finally {
      setLbSaving(false);
    }
  };

  const handleAllLeaderboardRefresh = async () => {
    setLbSaving(true);
    setActionBanner(null);
    try {
      const result = await onRefreshAllLeaderboard();
      lastSyncedSignatureRef.current = null;
      setLbProfitInput('0.00');
      setLbLossInput('0.00');
      setLbPosition(0);
      setLbCountry(profile.country || 'Bangladesh');
      setRefreshModalOpen(false);
      if (result.status === 'synced') {
        setActionBanner({
          text: 'All website members & active users leaderboard refreshed live across the platform.',
          tone: 'success',
        });
      } else {
        setActionBanner({
          text:
            result.message ||
            'All leaderboard rankings refreshed on this device. Connect Google to broadcast to all online users.',
          tone: 'warn',
        });
      }
      window.setTimeout(() => setActionBanner(null), 4500);
    } finally {
      setLbSaving(false);
    }
  };

  const formattedLive = `${currencyCfg.symbol}${liveBalance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  const isEditorOpen = myLbPageOpen || Boolean(editingUser);

  const handlePageCancel = () => {
    if (onBackToVipAccess) {
      onBackToVipAccess();
    } else {
      onBackToTrade();
    }
  };

  return (
    <div className="flex-1 min-h-0 bg-[#1C1F2D] overflow-y-auto overscroll-contain dark-scroll p-3 sm:p-5 lg:p-6 select-none">
      <div className="max-w-[1280px] mx-auto flex flex-col gap-4 sm:gap-5">
        {/* TOP CARD: LEADERBOARD CONTROL (Matches VIP ACCESS style — 4 clickable box buttons) */}
        <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-5 flex flex-col gap-4 shadow-[0_8px_28px_rgba(0,0,0,0.22)]">
          {/* Header Row: Brand + Green VERIFIED DEVICE + Corner X Cancel */}
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#2C3348]">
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
                  <span>VERIFIED DEVICE</span>
                </span>
              </div>

              <div className="min-w-0">
                <h1 className="text-[17px] sm:text-[19px] font-extrabold text-white leading-snug">
                  Leaderboard Control
                </h1>
                <p className="text-[12px] text-[#8E96B0] mt-0.5 leading-relaxed">
                  Open personal or user leaderboard editors, reset P&amp;L, or refresh all rankings below.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handlePageCancel}
              aria-label="Close Leaderboard Control"
              title="Back to VIP Access"
              className="w-[38px] h-[38px] rounded-[7px] bg-[#282E42] hover:bg-[#EC5543] border border-[#353E58] hover:border-[#EC5543] text-[#CBD3E6] hover:text-white flex items-center justify-center cursor-pointer transition-all shrink-0"
            >
              <X className="w-4 h-4 stroke-[2.6]" />
            </button>
          </div>

          {/* 4 Interactive Box Buttons Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
            {/* BOX 1: My Leaderboard */}
            <button
              type="button"
              onClick={openMyLeaderboardEditor}
              className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0FAF59]/65 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-[40px] h-[40px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/45 flex items-center justify-center shrink-0">
                  <Trophy className="w-[18px] h-[18px] text-[#2CE07F]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                    MY LEADERBOARD
                  </div>
                  <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                    {savedLeaderboardOverride
                      ? `${savedLeaderboardOverride.netProfit < 0 ? '-' : ''}$${Math.abs(
                          savedLeaderboardOverride.netProfit
                        ).toLocaleString('en-US', { maximumFractionDigits: 0 })}${
                          savedLeaderboardOverride.position > 0
                            ? ` • #${savedLeaderboardOverride.position}`
                            : ''
                        }`
                      : 'Edit & publish ranking'}
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>

            {/* BOX 2: User Leaderboard */}
            <button
              type="button"
              onClick={() => setUserLbListOpen(true)}
              className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-[40px] h-[40px] rounded-[8px] bg-[#14253B] border border-[#0095FF]/50 flex items-center justify-center shrink-0">
                  <Users className="w-[18px] h-[18px] text-[#4DB8FF]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                    USER LEADERBOARD
                  </div>
                  <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                    {managedUsers.length} {managedUsers.length === 1 ? 'user' : 'users'} to edit
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#4DB8FF] group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>

            {/* BOX 3: Leaderboard Reset */}
            <button
              type="button"
              onClick={() => setResetModalOpen(true)}
              className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#EC5543]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-[40px] h-[40px] rounded-[8px] bg-[#2D1A1C] border border-[#EC5543]/50 flex items-center justify-center shrink-0">
                  <RotateCcw className="w-[18px] h-[18px] text-[#FF887A]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                    LEADERBOARD RESET
                  </div>
                  <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                    Reset personal P&amp;L to $0
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FF887A] group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>

            {/* BOX 4: Leaderboard Refresh */}
            <button
              type="button"
              onClick={() => setRefreshModalOpen(true)}
              className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#8F4DFF]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-[40px] h-[40px] rounded-[8px] bg-[#211836] border border-[#6E34BC]/70 flex items-center justify-center shrink-0">
                  <RefreshCw className="w-[18px] h-[18px] text-[#D8B8FF]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                    LEADERBOARD REFRESH
                  </div>
                  <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                    Refresh all users live
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#D8B8FF] group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          </div>

          {actionBanner && (
            <div
              className={`px-3.5 py-2.5 rounded-[6px] text-[12px] font-bold border ${
                actionBanner.tone === 'success'
                  ? 'bg-[#0FAF59]/15 border-[#0FAF59]/45 text-[#2CE07F]'
                  : actionBanner.tone === 'warn'
                  ? 'bg-[#FF8A00]/15 border-[#FF8A00]/45 text-[#FFC470]'
                  : 'bg-[#EC5543]/15 border-[#EC5543]/45 text-[#FF7A70]'
              }`}
            >
              {actionBanner.text}
            </div>
          )}
        </div>

        {/* Account Profile Card (Edit Live Balance moved to Financial Access -> Set Balance) */}
        <div className="bg-[#212636] border border-[#2E354B] rounded-[8px] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between pb-3 border-b border-[#2C3348]">
              <h3 className="text-[14px] font-bold text-white">Account Profile</h3>
              <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[4px] bg-[#0FAF59]/15 text-[#2CE07F] text-[10.5px] font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Verified Device</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[12.5px]">
              <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                <span className="text-[#8E96B0]">Nickname</span>
                <span className="font-bold text-white">{profile.nickname || `#${accountId}`}</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                <span className="text-[#8E96B0]">Account UID</span>
                <span className="font-mono-num font-bold text-white">{accountId}</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29] gap-2">
                <span className="text-[#8E96B0] shrink-0">Email</span>
                <span className="font-semibold text-white truncate max-w-[210px]">
                  {accountEmail}
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                <span className="text-[#8E96B0]">Active License</span>
                <span className="font-mono-num font-bold text-[#C89BFF]">
                  {licenseKey || 'QUOTEXVIP'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {accountMode !== 'live' && (
              <button
                type="button"
                onClick={onSwitchToLive}
                className="h-[38px] px-4 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[12px] font-bold cursor-pointer transition-colors"
              >
                Switch to Live Account
              </button>
            )}
            <button
              type="button"
              onClick={onOpenMyAccount}
              className="h-[38px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#E4E7F0] text-[12px] font-bold cursor-pointer transition-colors"
            >
              Edit Profile in Account
            </button>
          </div>
        </div>
      </div>

      {/* FULLSCREEN TAB: USER LEADERBOARD LIST (With right-side Edit button per user) */}
      <AnimatePresence>
        {userLbListOpen && (
          <motion.div
            key="user-lb-list-overlay"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="keep-light-text fixed inset-0 z-[114] bg-[#151824] flex flex-col overflow-hidden"
          >
            <div className="shrink-0 bg-[#1B1F2E] border-b border-[#2C3348] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-[38px] h-[38px] rounded-[8px] bg-[#14253B] border border-[#0095FF]/50 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4 text-[#4DB8FF]" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-[15px] sm:text-[16px] font-extrabold text-white truncate">
                    User Leaderboard
                  </h2>
                  <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate">
                    Select any user and tap Edit to update their leaderboard profit, loss, position &amp; flag.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUserLbListOpen(false)}
                aria-label="Close User Leaderboard"
                className="w-[36px] h-[36px] rounded-[6px] bg-[#282E42] hover:bg-[#EC5543] text-[#CBD3E6] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4 stroke-[2.6]" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain dark-scroll p-4 sm:p-6">
              <div className="max-w-[960px] mx-auto flex flex-col gap-4">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#7D859F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={userLbSearch}
                    onChange={(e) => setUserLbSearch(e.target.value)}
                    placeholder="Search user by nickname, UID, email, or country..."
                    className="w-full h-[42px] pl-10 pr-9 rounded-[7px] bg-[#1E2333] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white placeholder-[#5D6682] focus:outline-none"
                  />
                  {userLbSearch && (
                    <button
                      type="button"
                      onClick={() => setUserLbSearch('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E96B0] hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {filteredUsers.length === 0 ? (
                  <div className="rounded-[8px] bg-[#212636] border border-[#2E354B] p-8 text-center text-[13px] text-[#8E96B0]">
                    No users found matching your search.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {filteredUsers.map((user) => {
                      const ov = findUserOverride(user);
                      const displayCountry = ov?.country || user.country || 'Bangladesh';
                      const netVal = ov ? ov.netProfit : null;
                      return (
                        <div
                          key={user.uid}
                          className="rounded-[8px] bg-[#212636] border border-[#2E354B] hover:border-[#3D4764] px-4 py-3.5 flex items-center justify-between gap-3 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {user.avatarUrl ? (
                              <img
                                src={user.avatarUrl}
                                alt={user.nickname}
                                className="w-[40px] h-[40px] rounded-full object-cover border border-[#3D4663] shrink-0"
                              />
                            ) : (
                              <div className="w-[40px] h-[40px] rounded-full bg-[#181C29] border border-[#323A52] flex items-center justify-center text-[13px] font-extrabold text-[#4DB8FF] shrink-0">
                                {(user.nickname || user.uid).slice(0, 2).toUpperCase()}
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[13.5px] font-extrabold text-white truncate">
                                  {user.nickname || `#${user.uid}`}
                                </span>
                                <span className="px-1.5 py-[2px] rounded bg-[#181C29] border border-[#2C3348] text-[10px] font-mono-num font-bold text-[#9BA3BC]">
                                  UID: {user.uid}
                                </span>
                                <img
                                  src={getLeaderboardFlagIcon(displayCountry)}
                                  alt={displayCountry}
                                  className="w-[15px] h-[15px] rounded-full object-cover shrink-0"
                                />
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11.5px] text-[#8E96B0]">
                                <span className="truncate max-w-[230px]">{user.email}</span>
                                {netVal !== null && (
                                  <span
                                    className={`font-mono-num font-extrabold ${
                                      netVal < 0 ? 'text-[#EC5543]' : 'text-[#2CE07F]'
                                    }`}
                                  >
                                    {netVal < 0 ? '-' : ''}$
                                    {Math.abs(netVal).toLocaleString('en-US', {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}
                                    {ov && ov.position > 0 ? ` • #${ov.position}` : ''}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openUserLeaderboardEditor(user)}
                            className="h-[36px] px-4 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] active:scale-[0.98] text-white text-[12px] font-extrabold cursor-pointer transition-all shrink-0"
                          >
                            Edit
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FULLSCREEN TAB: MY LEADERBOARD / USER LEADERBOARD EDITOR */}
      <AnimatePresence>
        {isEditorOpen && (
          <motion.div
            key="lb-editor-overlay"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="keep-light-text fixed inset-0 z-[116] bg-[#151824] flex flex-col overflow-hidden"
          >
            <div className="shrink-0 bg-[#1B1F2E] border-b border-[#2C3348] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-[38px] h-[38px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/45 flex items-center justify-center shrink-0">
                  <Globe className="w-4 h-4 text-[#2CE07F]" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-[15px] sm:text-[16px] font-extrabold text-white truncate">
                    {editingUser
                      ? `Edit Leaderboard — ${editingUser.nickname || `#${editingUser.uid}`}`
                      : 'My Leaderboard Control'}
                  </h2>
                  <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate">
                    {editingUser
                      ? `UID: ${editingUser.uid} • ${editingUser.email}`
                      : 'Update your personal leaderboard profit, loss, position & flag.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeEditorTab}
                aria-label="Close Leaderboard Editor"
                className="w-[36px] h-[36px] rounded-[6px] bg-[#282E42] hover:bg-[#EC5543] text-[#CBD3E6] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4 stroke-[2.6]" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain dark-scroll p-4 sm:p-6">
              <form
                onSubmit={handleSaveLeaderboardSubmit}
                className="max-w-[920px] mx-auto bg-[#212636] border border-[#2E354B] rounded-[10px] p-5 sm:p-6 flex flex-col gap-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#2C3348]">
                  <div className="flex flex-wrap items-center gap-2">
                    {isGoogleSignedIn ? (
                      <span className="px-2.5 py-1 rounded-[5px] text-[10.5px] font-bold bg-[#0FAF59]/15 border border-[#0FAF59]/40 text-[#2CE07F]">
                        Live Sync Active{googleEmail ? ` (${googleEmail})` : ''}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={connectingGoogle}
                        onClick={handleConnectGoogleClick}
                        className="h-[32px] px-3 rounded-[5px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                      >
                        {connectingGoogle ? 'Connecting...' : 'Connect Google to Sync All Users'}
                      </button>
                    )}
                    <span className="px-2.5 py-1 rounded-[5px] text-[10.5px] font-semibold bg-[#181C29] border border-[#2C3348] text-[#8E96B0]">
                      Resets Daily at 06:00 AM
                    </span>
                  </div>

                  <div className="text-[12.5px] font-extrabold font-mono-num">
                    <span className="text-[#8E96B0] mr-1.5 font-sans font-medium">
                      Leaderboard Display:
                    </span>
                    <span className={previewNetLb < 0 ? 'text-[#EC5543]' : 'text-[#2CE07F]'}>
                      {previewNetLb < 0
                        ? `-$${Math.abs(previewNetLb).toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })} (Loss)`
                        : `$${previewNetLb.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}`}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* 1. Profit Balance */}
                  <div>
                    <label
                      htmlFor="vip-lb-profit"
                      className="block text-[11.5px] font-bold text-[#9BA3BC] mb-1.5"
                    >
                      1. Set leaderboard profit balance
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] font-bold text-[#0FAF59] pointer-events-none">
                        $
                      </span>
                      <input
                        id="vip-lb-profit"
                        type="text"
                        inputMode="decimal"
                        value={lbProfitInput}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => setLbProfitInput(e.target.value.replace(/[^0-9.]/g, ''))}
                        placeholder="0.00"
                        className="w-full h-[42px] pl-7 pr-9 rounded-[6px] bg-[#161925] border border-[#323A52] focus:border-[#0FAF59] text-[13.5px] font-mono-num font-bold text-white placeholder-[#565E78] focus:outline-none"
                      />
                      {parsedLbProfit > 0 && (
                        <button
                          type="button"
                          onClick={() => setLbProfitInput('0.00')}
                          title="Set profit to 0"
                          className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-[2px] rounded bg-[#262C3E] hover:bg-[#343C54] text-[10px] font-bold text-[#9BA3BC] hover:text-white cursor-pointer"
                        >
                          0
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 2. Loss Balance */}
                  <div>
                    <label
                      htmlFor="vip-lb-loss"
                      className="block text-[11.5px] font-bold text-[#9BA3BC] mb-1.5"
                    >
                      2. Set leaderboard loss balance
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] font-bold text-[#EC5543] pointer-events-none">
                        $
                      </span>
                      <input
                        id="vip-lb-loss"
                        type="text"
                        inputMode="decimal"
                        value={lbLossInput}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => setLbLossInput(e.target.value.replace(/[^0-9.]/g, ''))}
                        placeholder="0.00"
                        className="w-full h-[42px] pl-7 pr-9 rounded-[6px] bg-[#161925] border border-[#323A52] focus:border-[#EC5543] text-[13.5px] font-mono-num font-bold text-white placeholder-[#565E78] focus:outline-none"
                      />
                      {parsedLbLoss > 0 && (
                        <button
                          type="button"
                          onClick={() => setLbLossInput('0.00')}
                          title="Set loss to 0"
                          className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-[2px] rounded bg-[#262C3E] hover:bg-[#343C54] text-[10px] font-bold text-[#9BA3BC] hover:text-white cursor-pointer"
                        >
                          0
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 3. Position */}
                  <div>
                    <label
                      htmlFor="vip-lb-position"
                      className="block text-[11.5px] font-bold text-[#9BA3BC] mb-1.5"
                    >
                      3. Select leaderboard position
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-bold text-[#7D859F] pointer-events-none">
                        #
                      </span>
                      <select
                        id="vip-lb-position"
                        value={lbPosition}
                        onChange={(e) => setLbPosition(Number(e.target.value))}
                        className="w-full h-[42px] pl-7 pr-3 rounded-[6px] bg-[#161925] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-bold text-white focus:outline-none cursor-pointer"
                      >
                        <option value={0} className="bg-[#1B1F2C] text-white">
                          Auto (By Net Profit)
                        </option>
                        {Array.from({ length: 20 }, (_, idx) => idx + 1).map((pos) => (
                          <option key={pos} value={pos} className="bg-[#1B1F2C] text-white">
                            Position #{pos}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* 4. Flag */}
                  <div>
                    <label
                      htmlFor="vip-lb-flag"
                      className="block text-[11.5px] font-bold text-[#9BA3BC] mb-1.5"
                    >
                      4. Change leaderboard flag
                    </label>
                    <div className="relative flex items-center">
                      <img
                        src={getLeaderboardFlagIcon(lbCountry)}
                        alt={lbCountry}
                        className="w-[18px] h-[18px] rounded-full object-cover absolute left-3 pointer-events-none"
                      />
                      <select
                        id="vip-lb-flag"
                        value={lbCountry}
                        onChange={(e) => setLbCountry(e.target.value)}
                        className="w-full h-[42px] pl-9 pr-3 rounded-[6px] bg-[#161925] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white focus:outline-none cursor-pointer"
                      >
                        {LEADERBOARD_COUNTRY_OPTIONS.map((opt) => (
                          <option key={opt.code} value={opt.name} className="bg-[#1B1F2C] text-white">
                            {opt.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <p className="text-[11.5px] text-[#7D859F] leading-relaxed">
                  Net Leaderboard = Profit − Loss. Set Profit to 0 to show a pure Loss, and pick any
                  Position #1–#20.
                </p>

                {lbNotice && (
                  <div
                    className={`px-3.5 py-2.5 rounded-[6px] text-[12px] font-semibold border ${
                      lbNotice.tone === 'success'
                        ? 'bg-[#0FAF59]/15 border-[#0FAF59]/40 text-[#2CE07F]'
                        : lbNotice.tone === 'warn'
                        ? 'bg-[#FF8A00]/15 border-[#FF8A00]/40 text-[#FFC470]'
                        : 'bg-[#EC5543]/15 border-[#EC5543]/40 text-[#FF7A70]'
                    }`}
                  >
                    {lbNotice.text}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#2C3348]">
                  <button
                    type="button"
                    onClick={closeEditorTab}
                    className="h-[40px] px-5 rounded-[6px] bg-[#2B3040] hover:bg-[#363E54] text-[#D6DBE8] text-[12.5px] font-bold cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={lbSaving}
                    className="h-[40px] px-6 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.99] text-white text-[12.5px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                  >
                    <Check className="w-4 h-4 stroke-[2.8]" />
                    <span>{lbSaving ? 'SAVING...' : 'SAVE LEADERBOARD'}</span>
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* COMPACT MODAL: LEADERBOARD RESET */}
      <AnimatePresence>
        {resetModalOpen && (
          <motion.div
            key="lb-reset-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => !lbSaving && setResetModalOpen(false)}
            className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[420px] rounded-[10px] bg-[#212636] border border-[#2E354B] shadow-[0_24px_60px_rgba(0,0,0,0.7)] overflow-hidden"
            >
              <div className="px-5 py-4 bg-[#181C29] border-b border-[#2C3348] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-[34px] h-[34px] rounded-[7px] bg-[#2D1A1C] border border-[#EC5543]/50 flex items-center justify-center shrink-0">
                    <RotateCcw className="w-4 h-4 text-[#FF887A]" />
                  </div>
                  <div>
                    <h3 className="text-[14.5px] font-extrabold text-white">Leaderboard Reset</h3>
                    <span className="text-[10.5px] font-bold text-[#FF887A] uppercase tracking-[0.04em]">
                      Personal Account
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setResetModalOpen(false)}
                  aria-label="Close Reset Dialog"
                  className="w-[32px] h-[32px] rounded-[6px] bg-[#282E42] hover:bg-[#EC5543] text-[#CBD3E6] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 flex flex-col gap-4">
                <p className="text-[12.5px] text-[#B5BDD4] leading-relaxed">
                  Resets only your personal Live account profit or loss on the leaderboard to{' '}
                  <span className="font-mono-num font-bold text-white">$0.00</span> regardless of
                  current P&amp;L.
                </p>

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={lbSaving}
                    onClick={() => setResetModalOpen(false)}
                    className="h-[38px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#363E54] text-[#D6DBE8] text-[12px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={lbSaving}
                    onClick={handlePersonalLeaderboardReset}
                    className="h-[38px] px-5 rounded-[6px] bg-[#EC5543] hover:bg-[#F56553] text-white text-[12px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5 stroke-[2.4]" />
                    <span>{lbSaving ? 'Resetting...' : 'Leaderboard Reset'}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* COMPACT MODAL: LEADERBOARD REFRESH */}
      <AnimatePresence>
        {refreshModalOpen && (
          <motion.div
            key="lb-refresh-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => !lbSaving && setRefreshModalOpen(false)}
            className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[420px] rounded-[10px] bg-[#212636] border border-[#2E354B] shadow-[0_24px_60px_rgba(0,0,0,0.7)] overflow-hidden"
            >
              <div className="px-5 py-4 bg-[#181C29] border-b border-[#2C3348] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-[34px] h-[34px] rounded-[7px] bg-[#14253B] border border-[#0095FF]/50 flex items-center justify-center shrink-0">
                    <RefreshCw className="w-4 h-4 text-[#4DB8FF]" />
                  </div>
                  <div>
                    <h3 className="text-[14.5px] font-extrabold text-white">Leaderboard Refresh</h3>
                    <span className="text-[10.5px] font-bold text-[#58B9FF] uppercase tracking-[0.04em]">
                      All Users • Daily 06:00 AM
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRefreshModalOpen(false)}
                  aria-label="Close Refresh Dialog"
                  className="w-[32px] h-[32px] rounded-[6px] bg-[#282E42] hover:bg-[#EC5543] text-[#CBD3E6] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 flex flex-col gap-4">
                <p className="text-[12.5px] text-[#B5BDD4] leading-relaxed">
                  Manually refreshes all website members &amp; active users profit/loss and rankings
                  now (also auto-refreshes every 24h at 06:00 AM).
                </p>

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={lbSaving}
                    onClick={() => setRefreshModalOpen(false)}
                    className="h-[38px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#363E54] text-[#D6DBE8] text-[12px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={lbSaving}
                    onClick={handleAllLeaderboardRefresh}
                    className="h-[38px] px-5 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[12px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50 shadow-[0_4px_14px_rgba(0,149,255,0.28)]"
                  >
                    <RefreshCw className="w-3.5 h-3.5 stroke-[2.4]" />
                    <span>{lbSaving ? 'Refreshing...' : 'All Refresh'}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface VipIndicatorsPageProps {
  accountEmail: string;
  accountId: string;
  profile: AccountProfileState;
  licenseKey: string | null;
  accessMode?: 'permanent' | 'demo' | 'admin';
  demoExpiresAtMs?: number | null;
  demoDurationLabel?: string | null;
  activePairSymbol: string;
  config: VipIndicatorConfig;
  latestActiveSignal: CandleSignal | null;
  utcNowMs: number;
  onSaveConfig: (next: VipIndicatorConfig) => void;
  onBackToTrade: () => void;
}

export const VipIndicatorsPage: React.FC<VipIndicatorsPageProps> = ({
  accountEmail,
  accountId,
  profile,
  licenseKey,
  accessMode = 'permanent',
  demoExpiresAtMs = null,
  demoDurationLabel = null,
  activePairSymbol,
  config,
  latestActiveSignal,
  utcNowMs,
  onSaveConfig,
  onBackToTrade,
}) => {
  const [lang, setLang] = useVipWorkspaceLang();
  const isBn = lang === 'bn';
  const [draft, setDraft] = useState<VipIndicatorConfig>(config);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const handleToggleEnabled = (nextEnabled: boolean) => {
    const nextCfg: VipIndicatorConfig = { ...draft, enabled: nextEnabled };
    setDraft(nextCfg);
    onSaveConfig(nextCfg);
    setSavedNotice(
      nextEnabled
        ? isBn
          ? 'ভিআইপি ইন্ডিকেটর চালু ও চার্টে অ্যাক্টিভ হয়েছে।'
          : 'VIP Indicators turned ON & active on chart.'
        : isBn
        ? 'ভিআইপি ইন্ডিকেটর বন্ধ করা হয়েছে।'
        : 'VIP Indicators turned OFF.'
    );
    window.setTimeout(() => setSavedNotice(null), 3000);
  };

  const handleSave = (returnToChart = false) => {
    onSaveConfig(draft);
    setSavedNotice(
      draft.enabled
        ? isBn
          ? 'ভিআইপি ইন্ডিকেটর চালু ও চার্টে সেভ হয়েছে।'
          : 'VIP Indicators ENABLED & saved to chart.'
        : isBn
        ? 'ভিআইপি ইন্ডিকেটর বন্ধ ও সেটিংস সেভ হয়েছে।'
        : 'VIP Indicators DISABLED & settings saved.'
    );
    window.setTimeout(() => setSavedNotice(null), 3500);
    if (returnToChart) {
      onBackToTrade();
    }
  };

  const spacingOptions: Array<{ id: VipSignalSpacingMode; label: string; desc: string }> = [
    {
      id: 'random_1_3',
      label: isBn ? '১–৩ ক্যান্ডেল পর পর (ডিফল্ট)' : '1–3 Candles (Default)',
      desc: isBn
        ? '১ থেকে ৩টি ক্যান্ডেল পর পর ১০০% একুরেট সিগন্যাল জেনারেট হবে'
        : 'Generates every 1 to 3 candles with 100% accuracy',
    },
    {
      id: 'fast_1_2',
      label: isBn ? 'ফাস্ট মোড (১–২ ক্যান্ডেল)' : 'Fast Mode (1–2 Candles)',
      desc: isBn
        ? 'ফাস্ট ফাস্ট ১ থেকে ২টি ক্যান্ডেল পর পর ১০০% একুরেট সিগন্যাল দিবে'
        : 'Fast signals every 1 to 2 candles with 100% accuracy',
    },
    {
      id: 'every_candle',
      label: isBn ? 'প্রতি ক্যান্ডেলে সিগন্যাল' : 'Every Candle Signal',
      desc: isBn
        ? 'প্রতিটি ক্যান্ডেলেই ১০০% একুরেট সিগন্যাল জেনারেট হবে'
        : 'Generates a 100% accurate signal on every candle',
    },
  ];

  const timingOptions: Array<{ id: VipSignalTimingMode; label: string; desc: string }> = [
    {
      id: 'exact_20',
      label: isBn ? '২০ সেকেন্ড আগে (ডিফল্ট)' : '20s Before Close (Default)',
      desc: isBn
        ? 'ক্যান্ডেল ক্লোজের ২০ সেকেন্ড আগে নেক্সট সিগন্যাল (১০০% একুরেট)'
        : 'Auto next-candle signal 20s before close (100% accurate)',
    },
    {
      id: 'exact_30',
      label: isBn ? '৩০ সেকেন্ড আগে' : '30s Before Close',
      desc: isBn
        ? 'ক্যান্ডেল ক্লোজের ৩০ সেকেন্ড আগে নেক্সট সিগন্যাল (১০০% একুরেট)'
        : 'Auto next-candle signal 30s before close (100% accurate)',
    },
    {
      id: 'before_1m',
      label: isBn ? '১ মিনিট আগে সিগন্যাল' : '1 Minute Before Candle',
      desc: isBn
        ? 'পরবর্তী ক্যান্ডেলের ১ মিনিট আগে সিগন্যাল দিবে (১০০% একুরেট)'
        : 'Generates next-candle signal 1 minute ahead (100% accurate)',
    },
  ];

  const strengthOptions: Array<{ id: VipSignalStrengthMode; label: string; desc: string }> = [
    {
      id: 'all_candles',
      label: isBn ? 'অল ক্যান্ডেল (ডিফল্ট)' : 'All Candles (Default)',
      desc: isBn
        ? 'কোনো ডজি লক ছাড়াই ডজি ও সব ন্যাচারাল ক্যান্ডেলে ১০০% একুরেট BUY ও SELL সিগন্যাল'
        : '100% accurate BUY & SELL signals across all natural candles including Doji',
    },
    {
      id: 'medium_only',
      label: isBn ? 'মিডিয়াম ক্যান্ডেল (ডোজি মুক্ত)' : 'Medium Candle (No Doji)',
      desc: isBn
        ? 'ডজি ছাড়া শুধু মিডিয়াম সাইজের বডি ক্যান্ডেলে ১০০% একুরেট BUY ও SELL সিগন্যাল'
        : '100% accurate BUY & SELL signals only on medium-body candles (no Doji)',
    },
    {
      id: 'strong_with_doji',
      label: isBn ? 'স্ট্রং ও ডজি ক্যান্ডেল' : 'Strong & Doji Candles',
      desc: isBn
        ? 'ম্যাক্স সাইজ নয়—মোটামুটি স্ট্রং ক্যান্ডেল ও ডজি ক্যান্ডেলে ১০০% একুরেট BUY ও SELL সিগন্যাল'
        : '100% accurate BUY & SELL signals on moderately strong (not max) & Doji candles',
    },
  ];

  const timingLabelShortEn =
    draft.timingMode === 'exact_30'
      ? '30s before candle close'
      : draft.timingMode === 'before_1m'
      ? '1 minute before next candle'
      : '20s before candle close';
  const timingLabelShortBn =
    draft.timingMode === 'exact_30'
      ? '৩০ সেকেন্ড বাকি থাকতে'
      : draft.timingMode === 'before_1m'
      ? '১ মিনিট আগে'
      : '২০ সেকেন্ড বাকি থাকতে';

  const isSignalTriggered =
    Boolean(latestActiveSignal) && utcNowMs >= (latestActiveSignal?.triggerAtMs ?? Infinity);

  const demoRemainingMs =
    accessMode === 'demo' && typeof demoExpiresAtMs === 'number'
      ? Math.max(0, demoExpiresAtMs - utcNowMs)
      : 0;
  const demoExpiringSoon = accessMode === 'demo' && demoRemainingMs > 0 && demoRemainingMs <= 300_000;

  // SIMPLIFIED DEMO PRACTICE PANEL — Only Master ON/OFF, 3 Signal Apply Sections & Save & Open Chart
  if (accessMode === 'demo') {
    return (
      <div className="flex-1 bg-[#1C1F2D] overflow-y-auto dark-scroll p-4 sm:p-6 select-none">
        <div className="max-w-[960px] mx-auto flex flex-col gap-5">
          {/* Minimal Demo Top Bar */}
          <div className="bg-[#212636] border border-[#2E354B] rounded-[8px] p-4 sm:px-6 sm:py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
                  alt="QUOTEX PRO Logo"
                  className="w-[28px] h-[28px] object-contain shrink-0 theme-invert-icon"
                />
                <span className="text-[18px] font-extrabold tracking-[0.05em] text-white leading-none">
                  QUOTEX PRO
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#0095FF]/15 border border-[#0095FF]/45 text-[#4DB8FF] text-[11px] font-extrabold tracking-[0.05em] uppercase">
                <Clock className="w-3.5 h-3.5" />
                <span>{isBn ? 'ডেমো প্র্যাকটিস' : 'Demo Practice'}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className={`h-[36px] px-3 rounded-[6px] border flex items-center gap-2 text-[12px] font-extrabold tabular-nums ${
                  demoExpiringSoon
                    ? 'bg-[#EC5543]/15 border-[#EC5543]/45 text-[#FF8C82]'
                    : 'bg-[#181C29] border-[#2E354B] text-[#2CE07F]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {formatRemainingDuration(demoRemainingMs)}
                  {demoDurationLabel ? ` (${demoDurationLabel})` : ''}
                </span>
              </div>

              <button
                type="button"
                onClick={onBackToTrade}
                className="h-[36px] px-3.5 rounded-[6px] bg-[#2B3040] hover:bg-[#363E54] text-white text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isBn ? 'চার্ট' : 'Chart'}</span>
              </button>

              <VipLangSwitcher lang={lang} onChange={setLang} />
            </div>
          </div>

          {/* Single Big Practice Control Card */}
          <div className="bg-[#212636] border border-[#2E354B] rounded-[8px] p-5 sm:p-7 flex flex-col gap-6">
            {/* Prominent ON / OFF Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#2C3348]">
              <div className="flex items-center gap-3.5">
                <div className="w-[46px] h-[46px] rounded-[8px] bg-[#28203D] border border-[#8E4DFF]/45 flex items-center justify-center shrink-0">
                  <img
                    src="/assets/icons/icon_tool_indicators.png"
                    alt="Indicator"
                    className="w-[24px] h-[24px] object-contain"
                  />
                </div>
                <div>
                  <h2 className="text-[17px] font-extrabold text-white">
                    {isBn ? 'ভিআইপি ইন্ডিকেটর কন্ট্রোল' : 'VIP Indicator Control'}
                  </h2>
                  <p className="text-[12px] text-[#8E96B0] mt-0.5">
                    {isBn
                      ? 'সময় শেষ হলে এই ডেমো এক্সেস অটোমেটিক্যালি বন্ধ হয়ে যাবে।'
                      : 'This demo practice access automatically turns off when time expires.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={draft.enabled}
                onClick={() => handleToggleEnabled(!draft.enabled)}
                className={`h-[44px] px-5 rounded-[7px] font-extrabold text-[13px] tracking-[0.04em] inline-flex items-center gap-3 cursor-pointer transition-all border shrink-0 ${
                  draft.enabled
                    ? 'bg-[#0FAF59] hover:bg-[#13C264] border-[#2CE07F]/60 text-white shadow-[0_0_18px_rgba(15,175,89,0.28)]'
                    : 'bg-[#252B3D] hover:bg-[#2E354B] border-[#EC5543]/55 text-[#FF8C82]'
                }`}
              >
                <span
                  className={`inline-flex items-center w-[42px] h-[22px] rounded-full p-[2px] shrink-0 transition-colors duration-200 ${
                    draft.enabled ? 'bg-white/30' : 'bg-[#EC5543]/25'
                  }`}
                >
                  <span
                    className={`w-[18px] h-[18px] rounded-full shadow-sm transition-transform duration-200 ${
                      draft.enabled ? 'translate-x-[20px] bg-white' : 'translate-x-0 bg-[#FF7A70]'
                    }`}
                  />
                </span>
                <span>
                  {draft.enabled
                    ? isBn
                      ? 'ইন্ডিকেটর ON'
                      : 'INDICATOR ON'
                    : isBn
                    ? 'ইন্ডিকেটর OFF'
                    : 'INDICATOR OFF'}
                </span>
              </button>
            </div>

            {/* 3 Signal Apply Sections */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-white">
                <Zap className="w-4 h-4 text-[#0095FF]" />
                <span>{isBn ? '১. সিগন্যাল ফ্রিকোয়েন্সি' : '1. Signal Frequency'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {spacingOptions.map((opt) => {
                  const active = draft.spacingMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, spacingMode: opt.id }))}
                      className={`p-3.5 rounded-[6px] border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#1D2D48] border-[#0095FF] text-white'
                          : 'bg-[#181C29] border-[#2C3348] text-[#B6BED4] hover:border-[#424B68]'
                      }`}
                    >
                      <div className="text-[12.5px] font-bold">{opt.label}</div>
                      <div className="text-[11px] text-[#8E96B0] mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-white">
                <TrendingUp className="w-4 h-4 text-[#0FAF59]" />
                <span>{isBn ? '২. সিগন্যাল সময়' : '2. Signal Timing'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {timingOptions.map((opt) => {
                  const active = draft.timingMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, timingMode: opt.id }))}
                      className={`p-3.5 rounded-[6px] border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#1D2D48] border-[#0095FF] text-white'
                          : 'bg-[#181C29] border-[#2C3348] text-[#B6BED4] hover:border-[#424B68]'
                      }`}
                    >
                      <div className="text-[12.5px] font-bold">{opt.label}</div>
                      <div className="text-[11px] text-[#8E96B0] mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-white">
                <TrendingDown className="w-4 h-4 text-[#C89BFF]" />
                <span>{isBn ? '৩. ক্যান্ডেল স্ট্রেংথ' : '3. Target Candle Strength'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {strengthOptions.map((opt) => {
                  const active = draft.strengthMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, strengthMode: opt.id }))}
                      className={`p-3.5 rounded-[6px] border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#1D2D48] border-[#0095FF] text-white'
                          : 'bg-[#181C29] border-[#2C3348] text-[#B6BED4] hover:border-[#424B68]'
                      }`}
                    >
                      <div className="text-[12.5px] font-bold">{opt.label}</div>
                      <div className="text-[11px] text-[#8E96B0] mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Save & Open Chart Action */}
            <div className="pt-4 border-t border-[#2C3348] flex flex-wrap items-center justify-between gap-3">
              <div>
                {savedNotice && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] bg-[#0FAF59]/15 border border-[#0FAF59]/40 text-[#2CE07F] text-[12px] font-bold">
                    <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                    <span>{savedNotice}</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  className="h-[42px] px-5 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[13px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all"
                >
                  <Check className="w-4 h-4 stroke-[2.8]" />
                  <span>{isBn ? 'সেভ' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  className="h-[42px] px-6 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[13px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all"
                >
                  <span>{isBn ? 'সেভ ও চার্ট ওপেন করুন' : 'Save & Open Chart'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-[#1C1F2D] overflow-y-auto dark-scroll p-4 sm:p-6 select-none">
      <div className="max-w-[1280px] mx-auto flex flex-col gap-5">
        {/* Top Corner Brand + VIP Indicators Identity Header (Same as VIP Members) */}
        <div className="bg-[#212636] border border-[#2E354B] rounded-[8px] p-4 sm:px-6 sm:py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          {/* Top Left Corner: QUOTEX PRO Brand Name + Logo + VIP Indicators Badge */}
          <div className="flex flex-wrap items-center gap-3.5">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
                alt="QUOTEX PRO Logo"
                className="w-[30px] h-[30px] object-contain shrink-0 theme-invert-icon"
              />
              <span className="text-[19px] font-extrabold tracking-[0.05em] text-white leading-none">
                QUOTEX PRO
              </span>
            </div>

            <span className="h-5 w-[1px] bg-[#323A52] hidden sm:inline-block" />

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[5px] bg-[#28203D] border border-[#8E4DFF]/45">
              <img
                src="/assets/icons/icon_tool_indicators.png"
                alt="Indicators Icon"
                className="w-[17px] h-[17px] object-contain shrink-0"
              />
              <img
                src="/assets/icons/icon_live_vip.png"
                alt="VIP Badge"
                className="w-[16px] h-[16px] object-contain shrink-0"
              />
              <span className="text-[11.5px] font-extrabold tracking-[0.05em] text-[#D7B6FF] uppercase">
                {isBn ? 'ভিআইপি ইন্ডিকেটর' : 'VIP Indicators'}
              </span>
            </div>
          </div>

          {/* Account Profile Picture, Email & UID + Back to Trade + Corner Language Switcher */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-3.5">
            <div className="flex items-center gap-3 bg-[#181C29] border border-[#2B3246] rounded-[6px] px-3.5 py-2">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt="Profile Avatar"
                  className="w-[36px] h-[36px] rounded-full object-cover border border-[#3E4661] shrink-0"
                />
              ) : (
                <img
                  src="/assets/icons/acc_avatar.png"
                  alt="Avatar"
                  className="w-[32px] h-[34px] object-contain shrink-0"
                />
              )}
              <div className="leading-tight min-w-0">
                <div className="text-[13px] font-bold text-white truncate">{accountEmail}</div>
                <div className="mt-1">
                  <span className="inline-block px-1.5 py-[2px] rounded-[3px] bg-[#262C3E] text-[10.5px] font-mono-num font-bold text-[#9BA3BC]">
                    UID: {accountId}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onBackToTrade}
              className="h-[38px] px-3.5 rounded-[6px] bg-[#2B3040] hover:bg-[#363E54] text-white text-[12.5px] font-bold inline-flex items-center gap-2 cursor-pointer transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isBn ? 'ট্রেড টার্মিনাল' : 'Trade Terminal'}</span>
            </button>

            <VipLangSwitcher lang={lang} onChange={setLang} />
          </div>
        </div>

        {/* Main Indicator Controls + VIP License Info Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.85fr] gap-5">
          {/* Left Panel: All Candlestick BUY/SELL Indicator Controls */}
          <div className="bg-[#212636] border border-[#2E354B] rounded-[8px] p-5 sm:p-6 flex flex-col gap-5">
            {/* Master Indicator Header + ON/OFF Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#2C3348]">
              <div className="flex items-center gap-3">
                <div className="w-[42px] h-[42px] rounded-[8px] bg-[#28203D] border border-[#8E4DFF]/45 flex items-center justify-center shrink-0">
                  <img
                    src="/assets/icons/icon_tool_indicators.png"
                    alt="VIP Indicator"
                    className="w-[22px] h-[22px] object-contain"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[16px] font-extrabold text-white">
                      {isBn
                        ? 'ভিআইপি ক্যান্ডেলস্টিক BUY / SELL ইন্ডিকেটর'
                        : 'VIP Candlestick BUY / SELL Indicator'}
                    </h2>
                    <span
                      className={`px-2 py-[2px] rounded-[4px] text-[10px] font-extrabold uppercase tracking-[0.04em] ${
                        draft.enabled
                          ? 'bg-[#0FAF59]/20 text-[#2CE07F] border border-[#0FAF59]/40'
                          : 'bg-[#2B3040] text-[#8E96B0] border border-[#3B4258]'
                      }`}
                    >
                      {draft.enabled ? (isBn ? 'চালু' : 'ON') : isBn ? 'বন্ধ' : 'OFF'}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#8E96B0] mt-0.5">
                    {isBn
                      ? `রানিং ক্যান্ডেলের ${timingLabelShortBn} পরবর্তী ক্যান্ডেলের জন্য ১০০% একুরেট BUY / SELL সিগন্যাল দেখাবে।`
                      : `100% accurate next-candle BUY / SELL signal shown ${timingLabelShortEn}.`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={draft.enabled}
                onClick={() => handleToggleEnabled(!draft.enabled)}
                className={`h-[40px] px-4 rounded-[7px] font-extrabold text-[12px] tracking-[0.04em] inline-flex items-center gap-3 cursor-pointer transition-all border shrink-0 ${
                  draft.enabled
                    ? 'bg-[#0FAF59] hover:bg-[#13C264] border-[#2CE07F]/60 text-white shadow-[0_0_18px_rgba(15,175,89,0.28)]'
                    : 'bg-[#252B3D] hover:bg-[#2E354B] border-[#EC5543]/55 text-[#FF8C82]'
                }`}
              >
                <span
                  className={`inline-flex items-center w-[40px] h-[22px] rounded-full p-[2px] shrink-0 transition-colors duration-200 ${
                    draft.enabled ? 'bg-white/30' : 'bg-[#EC5543]/25'
                  }`}
                >
                  <span
                    className={`w-[18px] h-[18px] rounded-full shadow-sm transition-transform duration-200 ${
                      draft.enabled
                        ? 'translate-x-[18px] bg-white'
                        : 'translate-x-0 bg-[#FF7A70]'
                    }`}
                  />
                </span>
                <span className="leading-none">
                  {draft.enabled
                    ? isBn
                      ? 'ইন্ডিকেটর চালু (ON)'
                      : 'INDICATOR ON'
                    : isBn
                    ? 'ইন্ডিকেটর বন্ধ (OFF)'
                    : 'INDICATOR OFF'}
                </span>
              </button>
            </div>

            {/* Control Group 1: Signal Candle Spacing */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-[12px] font-bold text-white">
                <Zap className="w-3.5 h-3.5 text-[#0095FF]" />
                <span>
                  {isBn ? 'সিগন্যাল তৈরির ফ্রিকোয়েন্সি' : 'Signal Generation Frequency'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {spacingOptions.map((opt) => {
                  const active = draft.spacingMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, spacingMode: opt.id }))}
                      className={`p-3 rounded-[6px] border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#1D2D48] border-[#0095FF] text-white'
                          : 'bg-[#181C29] border-[#2C3348] text-[#B6BED4] hover:border-[#424B68]'
                      }`}
                    >
                      <div className="text-[12px] font-bold">{opt.label}</div>
                      <div className="text-[10.5px] text-[#8E96B0] mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Control Group 2: Trigger Timing Window (20s Remaining) */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-[12px] font-bold text-white">
                <TrendingUp className="w-3.5 h-3.5 text-[#0FAF59]" />
                <span>
                  {isBn
                    ? 'রানিং ক্যান্ডেল সিগন্যাল সময় (২০ সেকেন্ড আগে)'
                    : 'Running Candle Signal Timing (20s Before Close)'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {timingOptions.map((opt) => {
                  const active = draft.timingMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, timingMode: opt.id }))}
                      className={`p-3 rounded-[6px] border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#1D2D48] border-[#0095FF] text-white'
                          : 'bg-[#181C29] border-[#2C3348] text-[#B6BED4] hover:border-[#424B68]'
                      }`}
                    >
                      <div className="text-[12px] font-bold">{opt.label}</div>
                      <div className="text-[10.5px] text-[#8E96B0] mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Control Group 3: Target Candle Strength */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-[12px] font-bold text-white">
                <TrendingDown className="w-3.5 h-3.5 text-[#C89BFF]" />
                <span>
                  {isBn
                    ? 'টার্গেট ক্যান্ডেল স্ট্রেংথ (ক্যান্ডেল ফিল্টার)'
                    : 'Target Candle Strength (Filter)'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {strengthOptions.map((opt) => {
                  const active = draft.strengthMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, strengthMode: opt.id }))}
                      className={`p-3 rounded-[6px] border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#1D2D48] border-[#0095FF] text-white'
                          : 'bg-[#181C29] border-[#2C3348] text-[#B6BED4] hover:border-[#424B68]'
                      }`}
                    >
                      <div className="text-[12px] font-bold">{opt.label}</div>
                      <div className="text-[10.5px] text-[#8E96B0] mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Control Group 4: Display & Alert Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  const nextCfg = { ...draft, showHistoricalSignals: !draft.showHistoricalSignals };
                  setDraft(nextCfg);
                  onSaveConfig(nextCfg);
                }}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-[6px] bg-[#181C29] border border-[#2C3348] hover:border-[#424B68] cursor-pointer"
              >
                <span className="flex items-center gap-2 text-[11.5px] font-bold text-white">
                  <History className="w-3.5 h-3.5 text-[#8E96B0]" />
                  <span>{isBn ? 'পূর্ববর্তী সিগন্যাল' : 'Past Signals'}</span>
                </span>
                <span
                  className={`px-2 py-[2px] rounded text-[10px] font-extrabold ${
                    draft.showHistoricalSignals
                      ? 'bg-[#0FAF59]/20 text-[#2CE07F]'
                      : 'bg-[#2B3040] text-[#8E96B0]'
                  }`}
                >
                  {draft.showHistoricalSignals ? (isBn ? 'চালু' : 'ON') : isBn ? 'বন্ধ' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextCfg = { ...draft, showDirectionText: !draft.showDirectionText };
                  setDraft(nextCfg);
                  onSaveConfig(nextCfg);
                }}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-[6px] bg-[#181C29] border border-[#2C3348] hover:border-[#424B68] cursor-pointer"
              >
                <span className="flex items-center gap-2 text-[11.5px] font-bold text-white">
                  <Tag className="w-3.5 h-3.5 text-[#8E96B0]" />
                  <span>{isBn ? 'BUY / SELL লেখা' : 'BUY / SELL Text'}</span>
                </span>
                <span
                  className={`px-2 py-[2px] rounded text-[10px] font-extrabold ${
                    draft.showDirectionText
                      ? 'bg-[#0FAF59]/20 text-[#2CE07F]'
                      : 'bg-[#2B3040] text-[#8E96B0]'
                  }`}
                >
                  {draft.showDirectionText ? (isBn ? 'চালু' : 'ON') : isBn ? 'বন্ধ' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextCfg = { ...draft, soundAlert: !draft.soundAlert };
                  setDraft(nextCfg);
                  onSaveConfig(nextCfg);
                }}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-[6px] bg-[#181C29] border border-[#2C3348] hover:border-[#424B68] cursor-pointer"
              >
                <span className="flex items-center gap-2 text-[11.5px] font-bold text-white">
                  <Volume2 className="w-3.5 h-3.5 text-[#8E96B0]" />
                  <span>{isBn ? 'সিগন্যাল সাউন্ড' : 'Signal Sound'}</span>
                </span>
                <span
                  className={`px-2 py-[2px] rounded text-[10px] font-extrabold ${
                    draft.soundAlert
                      ? 'bg-[#0FAF59]/20 text-[#2CE07F]'
                      : 'bg-[#2B3040] text-[#8E96B0]'
                  }`}
                >
                  {draft.soundAlert ? (isBn ? 'চালু' : 'ON') : isBn ? 'বন্ধ' : 'OFF'}
                </span>
              </button>
            </div>
          </div>

          {/* Right Panel: VIP Access Profile & Live Signal Status */}
          <div className="bg-[#212636] border border-[#2E354B] rounded-[8px] p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3.5">
              <div className="flex items-center justify-between pb-3 border-b border-[#2C3348]">
                <h3 className="text-[14px] font-bold text-white">
                  {isBn ? 'ভিআইপি ইন্ডিকেটর অ্যাক্সেস' : 'VIP Indicator Access'}
                </h3>
                <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[4px] bg-[#0FAF59]/15 text-[#2CE07F] text-[10.5px] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{isBn ? 'ভেরিফায়েড ডিভাইস' : 'Verified Device'}</span>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 text-[12.5px]">
                <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                  <span className="text-[#8E96B0]">{isBn ? 'নিকনেম' : 'Nickname'}</span>
                  <span className="font-bold text-white">{profile.nickname || `#${accountId}`}</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                  <span className="text-[#8E96B0]">{isBn ? 'অ্যাকাউন্ট ইউআইডি' : 'Account UID'}</span>
                  <span className="font-mono-num font-bold text-white">{accountId}</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                  <span className="text-[#8E96B0]">{isBn ? 'ইমেইল' : 'Email'}</span>
                  <span className="font-semibold text-white truncate max-w-[210px]">
                    {accountEmail}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                  <span className="text-[#8E96B0]">{isBn ? 'অ্যাক্টিভ লাইসেন্স' : 'Active License'}</span>
                  <span className="font-mono-num font-bold text-[#C89BFF]">
                    {licenseKey || 'QUOTEXVIP'}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                  <span className="text-[#8E96B0]">{isBn ? 'অ্যাক্টিভ পেয়ার' : 'Active Pair'}</span>
                  <span className="font-bold text-white">{activePairSymbol}</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                  <span className="text-[#8E96B0]">{isBn ? 'সিগন্যাল একুরেসি' : 'Live Signal Accuracy'}</span>
                  <span className="font-bold text-[#0FAF59]">
                    {draft.strengthMode === 'medium_only'
                      ? isBn
                        ? '১০০% নিশ্চিত (মিডিয়াম, ডোজি মুক্ত)'
                        : '100% Locked (Medium, No Doji)'
                      : draft.strengthMode === 'strong_with_doji'
                      ? isBn
                        ? '১০০% নিশ্চিত (স্ট্রং ও ডজি)'
                        : '100% Locked (Strong & Doji)'
                      : isBn
                      ? '১০০% নিশ্চিত (অল ন্যাচারাল ক্যান্ডেল)'
                      : '100% Locked (All Natural Candles)'}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-[6px] bg-[#181C29] border border-[#2C3348]">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#8E96B0] mb-1.5">
                {isBn ? 'বর্তমান চার্ট সিগন্যাল স্ট্যাটাস' : 'Current Chart Signal Status'}
              </div>
              {!draft.enabled ? (
                <div className="text-[12px] font-semibold text-[#8E96B0]">
                  {isBn
                    ? 'ইন্ডিকেটর বন্ধ আছে। চার্টে সিগন্যাল দেখতে চালু করে সেভ করুন।'
                    : 'Indicator is OFF. Turn it ON and click Save to display signals on the chart.'}
                </div>
              ) : isSignalTriggered && latestActiveSignal ? (
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-white">
                    {isBn ? 'পরবর্তী ক্যান্ডেল সিগন্যাল:' : 'Next Candle Signal:'}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-[4px] text-[11.5px] font-extrabold uppercase ${
                      latestActiveSignal.direction === 'buy'
                        ? 'bg-[#0FAF59]/20 text-[#2CE07F] border border-[#0FAF59]/45'
                        : 'bg-[#EC5543]/20 text-[#FF7A70] border border-[#EC5543]/45'
                    }`}
                  >
                    {latestActiveSignal.direction === 'buy' ? '▲ BUY' : '▼ SELL'} ({latestActiveSignal.strength.toUpperCase()})
                  </span>
                </div>
              ) : (
                <div className="text-[12px] font-semibold text-[#0095FF]">
                  {isBn
                    ? `রানিং ক্যান্ডেল বিশ্লেষণ চলছে — ${timingLabelShortBn} সিগন্যাল আসবে।`
                    : `Scanning running candle — signal triggers ${timingLabelShortEn}.`}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Indicator ON/OFF & Save Bar */}
        <div className="bg-[#212636] border border-[#2E354B] rounded-[8px] p-4 sm:px-6 sm:py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-[12.5px] font-bold text-[#AEB6CC]">
              {isBn ? 'কুইক পাওয়ার:' : 'Quick Power:'}
            </span>
            <button
              type="button"
              onClick={() => handleToggleEnabled(true)}
              className={`h-[36px] px-4 rounded-[5px] text-[12px] font-extrabold cursor-pointer transition-colors ${
                draft.enabled
                  ? 'bg-[#0FAF59] text-white'
                  : 'bg-[#2B3040] text-[#8E96B0] hover:text-white'
              }`}
            >
              {isBn ? 'চালু (ON)' : 'ON'}
            </button>
            <button
              type="button"
              onClick={() => handleToggleEnabled(false)}
              className={`h-[36px] px-4 rounded-[5px] text-[12px] font-extrabold cursor-pointer transition-colors ${
                !draft.enabled
                  ? 'bg-[#EC5543] text-white'
                  : 'bg-[#2B3040] text-[#8E96B0] hover:text-white'
              }`}
            >
              {isBn ? 'বন্ধ (OFF)' : 'OFF'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {savedNotice && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] bg-[#0FAF59]/15 border border-[#0FAF59]/40 text-[#2CE07F] text-[12px] font-bold">
                <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                <span>{savedNotice}</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => handleSave(false)}
              className="h-[40px] px-6 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.99] text-white text-[13px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all"
            >
              <Check className="w-4 h-4 stroke-[2.8]" />
              <span>{isBn ? 'সেভ করুন' : 'SAVE'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="h-[40px] px-5 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] active:scale-[0.99] text-white text-[13px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all"
            >
              <span>{isBn ? 'সেভ ও চার্ট ওপেন করুন' : 'Save & Open Chart'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

