import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Check, ShieldCheck, KeyRound, AlertCircle, RotateCcw, Globe } from 'lucide-react';
import { AccountMode, CurrencyCode } from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';
import { AccountProfileState } from './WorkspacePages';
import { LEADERBOARD_COUNTRY_OPTIONS, getLeaderboardFlagIcon } from '../data/countryFlags';
import type { PublicLeaderboardOverride } from '../firebase';

export const VIP_VALID_LICENSES = [
  'QUOTEXVIP013',
  'QUOTEXVIP017',
  'QUOTEXVIP132',
  'QUOTEXVIP018',
  'QUOTEXVIP',
] as const;

export const isValidVipLicense = (raw: string): boolean => {
  const normalized = raw.trim().toUpperCase();
  return (VIP_VALID_LICENSES as readonly string[]).includes(normalized);
};

interface VipLicenseGateModalProps {
  open: boolean;
  onClose: () => void;
  onVerified: (licenseKey: string) => void;
}

export const VipLicenseGateModal: React.FC<VipLicenseGateModalProps> = ({
  open,
  onClose,
  onVerified,
}) => {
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
              src="/assets/icons/icon_live_vip.png"
              alt="VIP Members"
              className="w-[15px] h-[15px] object-contain shrink-0"
            />
            <span
              id="vip-license-modal-title"
              className="text-[11px] font-extrabold tracking-[0.06em] text-[#C89BFF] uppercase"
            >
              VIP Members Verification
            </span>
          </div>
        </div>

        {/* License Verification Form */}
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          <p className="text-[12.5px] text-[#9BA3BC] leading-relaxed text-center">
            Enter a valid VIP license key to unlock the VIP Members workspace on this device.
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
  isGoogleSignedIn: boolean;
  googleEmail: string | null;
  onConnectGoogle: () => Promise<boolean>;
  onSaveLiveBalance: (nextBalance: number) => void;
  onSaveLeaderboardSettings: (
    draft: VipLeaderboardDraft
  ) => Promise<{ status: 'synced' | 'local' | 'error'; message?: string }>;
  onResetLeaderboardSettings: () => Promise<void>;
  onSwitchToLive: () => void;
  onOpenMyAccount: () => void;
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
  isGoogleSignedIn,
  googleEmail,
  onConnectGoogle,
  onSaveLiveBalance,
  onSaveLeaderboardSettings,
  onResetLeaderboardSettings,
  onSwitchToLive,
  onOpenMyAccount,
  onBackToTrade,
}) => {
  const currencyCfg = getCurrencyConfig(accountCurrency);
  const [balanceInput, setBalanceInput] = useState<string>(liveBalance.toFixed(2));
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);

  // 4 Leaderboard control states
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
  const [lbNotice, setLbNotice] = useState<{ text: string; tone: 'success' | 'warn' | 'error' } | null>(null);

  const lastSyncedSignatureRef = useRef<string | null>(null);
  useEffect(() => {
    if (!savedLeaderboardOverride) {
      lastSyncedSignatureRef.current = null;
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
  }, [savedLeaderboardOverride]);

  useEffect(() => {
    setBalanceInput(liveBalance.toFixed(2));
  }, [liveBalance]);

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

    setLbSaving(true);
    setLbNotice(null);
    try {
      const result = await onSaveLeaderboardSettings({
        profitBalance: profitVal,
        lossBalance: lossVal,
        position: posVal,
        country: lbCountry || 'Bangladesh',
      });
      setLbProfitInput(profitVal.toFixed(2));
      setLbLossInput(lossVal.toFixed(2));
      setLbPosition(posVal);
      if (result.status === 'synced') {
        setLbNotice({
          text: `Saved & published live to all users${posVal > 0 ? ` at Position #${posVal}` : ''}.`,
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

  const handleResetLeaderboard = async () => {
    setLbSaving(true);
    try {
      await onResetLeaderboardSettings();
      lastSyncedSignatureRef.current = null;
      setLbProfitInput('0.00');
      setLbLossInput('0.00');
      setLbPosition(0);
      setLbCountry(profile.country || 'Bangladesh');
      setLbNotice({ text: 'Custom leaderboard settings cleared.', tone: 'success' });
      window.setTimeout(() => setLbNotice(null), 3000);
    } finally {
      setLbSaving(false);
    }
  };

  const formattedLive = `${currencyCfg.symbol}${liveBalance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  return (
    <div className="flex-1 bg-[#1B1F2C] overflow-y-auto dark-scroll p-4 sm:p-6 select-none">
      <div className="max-w-[1280px] mx-auto flex flex-col gap-5">
        {/* Top Corner Brand + VIP Identity Header */}
        <div className="bg-[#212636] border border-[#2E354B] rounded-[8px] p-4 sm:px-6 sm:py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          {/* Top Left Corner: QUOTEX PRO Brand Name + Logo + VIP Members Badge */}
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
                src="/assets/icons/icon_live_vip.png"
                alt="VIP Members Badge"
                className="w-[18px] h-[18px] object-contain shrink-0"
              />
              <span className="text-[11.5px] font-extrabold tracking-[0.05em] text-[#D7B6FF] uppercase">
                VIP Members
              </span>
            </div>
          </div>

          {/* Account Profile Picture, Email & UID + Back to Trade */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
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
              <span>Trade Terminal</span>
            </button>
          </div>
        </div>

        {/* VIP Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.95fr] gap-5">
          {/* Left Panel: Current Live Balance & Edit Live Balance Control */}
          <div className="bg-[#212636] border border-[#2E354B] rounded-[8px] p-5 sm:p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#2C3348]">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#8E96B0]">
                  Current Live Balance ({accountCurrency})
                </div>
                <div className="text-[32px] sm:text-[36px] font-extrabold font-mono-num text-white leading-tight mt-1">
                  {formattedLive}
                </div>
              </div>

              <div
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-[6px] border ${currentTier.badgeClass}`}
              >
                <img
                  src={currentTier.icon}
                  alt={currentTier.label}
                  className="w-[20px] h-[20px] object-contain shrink-0"
                />
                <div className="leading-tight">
                  <div className="text-[10px] font-bold uppercase tracking-[0.04em] opacity-85">
                    {currentTier.label} STATUS
                  </div>
                  <div className="text-[12px] font-extrabold">{currentTier.profit}</div>
                </div>
              </div>
            </div>

            {/* Edit Live Balance Form */}
            <form onSubmit={handleSaveSubmit} className="flex flex-col gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="vip-edit-balance-input"
                    className="text-[13px] font-bold text-white"
                  >
                    Edit Live Balance
                  </label>
                  <span className="text-[11px] text-[#7D859F]">
                    Saved directly to Live Account
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] font-bold text-[#8E96B0] pointer-events-none">
                      {currencyCfg.symbol}
                    </span>
                    <input
                      id="vip-edit-balance-input"
                      type="text"
                      inputMode="decimal"
                      value={balanceInput}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => {
                        setBalanceInput(e.target.value.replace(/[^0-9.]/g, ''));
                        if (inputError) setInputError(null);
                      }}
                      placeholder="Enter live balance amount..."
                      className="w-full h-[46px] pl-9 pr-3.5 rounded-[6px] bg-[#161925] border border-[#343C54] focus:border-[#0095FF] text-[16px] font-mono-num font-bold text-white placeholder-[#565E78] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="h-[46px] px-7 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.99] text-white text-[13.5px] font-extrabold tracking-[0.03em] inline-flex items-center justify-center gap-2 cursor-pointer transition-all shrink-0"
                  >
                    <Check className="w-4 h-4 stroke-[2.6]" />
                    <span>SAVE</span>
                  </button>
                </div>
              </div>

              {/* Quick Balance Presets */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-[#7D859F] mr-1">Quick set:</span>
                {[1000, 5000, 10000, 25000, 50000].map((presetUsd) => {
                  const presetLocal = Number((presetUsd * usdRate).toFixed(2));
                  return (
                    <button
                      key={presetUsd}
                      type="button"
                      onClick={() => {
                        setBalanceInput(presetLocal.toFixed(2));
                        setInputError(null);
                      }}
                      className="px-2.5 py-1.5 rounded-[5px] bg-[#282E42] hover:bg-[#323A52] border border-[#353E58] text-[11.5px] font-mono-num font-bold text-[#D6DBE8] cursor-pointer transition-colors"
                    >
                      {currencyCfg.symbol}
                      {presetLocal.toLocaleString('en-US', {
                        maximumFractionDigits: 0,
                      })}
                    </button>
                  );
                })}
              </div>

              {inputError && (
                <div className="text-[12px] font-semibold text-[#EC5543]">{inputError}</div>
              )}

              {savedNotice && (
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-[6px] bg-[#0FAF59]/15 border border-[#0FAF59]/40 text-[#2CE07F] text-[12.5px] font-bold">
                  <Check className="w-4 h-4 stroke-[2.8]" />
                  <span>{savedNotice}</span>
                </div>
              )}
            </form>
          </div>

          {/* Right Panel: VIP Member Details & Tier Benefits */}
          <div className="bg-[#212636] border border-[#2E354B] rounded-[8px] p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3.5">
              <div className="flex items-center justify-between pb-3 border-b border-[#2C3348]">
                <h3 className="text-[14px] font-bold text-white">VIP Member Profile</h3>
                <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[4px] bg-[#0FAF59]/15 text-[#2CE07F] text-[10.5px] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verified Device</span>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 text-[12.5px]">
                <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                  <span className="text-[#8E96B0]">Nickname</span>
                  <span className="font-bold text-white">{profile.nickname || `#${accountId}`}</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                  <span className="text-[#8E96B0]">Account UID</span>
                  <span className="font-mono-num font-bold text-white">{accountId}</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                  <span className="text-[#8E96B0]">Email</span>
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
                  className="flex-1 h-[38px] px-3 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[12px] font-bold cursor-pointer transition-colors"
                >
                  Switch to Live Account
                </button>
              )}
              <button
                type="button"
                onClick={onOpenMyAccount}
                className="flex-1 h-[38px] px-3 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#E4E7F0] text-[12px] font-bold cursor-pointer transition-colors"
              >
                Edit Profile in Account
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Compact Section: 4 VIP Leaderboard Control Options */}
        <form
          onSubmit={handleSaveLeaderboardSubmit}
          className="bg-[#212636] border border-[#2E354B] rounded-[8px] p-4 sm:p-5 flex flex-col gap-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#2C3348]">
            <div className="flex flex-wrap items-center gap-2">
              <Globe className="w-4 h-4 text-[#0095FF]" />
              <h3 className="text-[13.5px] font-bold text-white">Leaderboard Controls</h3>
              {isGoogleSignedIn ? (
                <span className="px-2 py-[2px] rounded-[4px] text-[10px] font-bold bg-[#0FAF59]/15 text-[#2CE07F]">
                  Live Sync Active{googleEmail ? ` (${googleEmail})` : ''}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={connectingGoogle}
                  onClick={handleConnectGoogleClick}
                  className="px-2.5 py-[3px] rounded-[4px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[10.5px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                >
                  {connectingGoogle ? 'Connecting...' : 'Connect Google to Sync All Users'}
                </button>
              )}
            </div>

            <div className="text-[11.5px] font-bold font-mono-num">
              <span className="text-[#8E96B0] mr-1.5 font-sans font-medium">
                Leaderboard Display:
              </span>
              <span className={previewNetLb < 0 ? 'text-[#EC5543]' : 'text-[#0FAF59]'}>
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

          {/* 4 Compact Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* 1/ Set leaderboard profit balance */}
            <div>
              <label
                htmlFor="vip-lb-profit"
                className="block text-[11px] font-bold text-[#9BA3BC] mb-1"
              >
                1. Set leaderboard profit balance
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[12px] font-bold text-[#0FAF59] pointer-events-none">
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
                  className="w-full h-[36px] pl-6 pr-8 rounded-[5px] bg-[#161925] border border-[#323A52] focus:border-[#0FAF59] text-[12.5px] font-mono-num font-bold text-white placeholder-[#565E78] focus:outline-none"
                />
                {parsedLbProfit > 0 && (
                  <button
                    type="button"
                    onClick={() => setLbProfitInput('0.00')}
                    title="Set profit to 0"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 px-1.5 py-[1px] rounded bg-[#262C3E] hover:bg-[#343C54] text-[10px] font-bold text-[#9BA3BC] hover:text-white cursor-pointer"
                  >
                    0
                  </button>
                )}
              </div>
            </div>

            {/* 2/ Set leaderboard loss balance */}
            <div>
              <label
                htmlFor="vip-lb-loss"
                className="block text-[11px] font-bold text-[#9BA3BC] mb-1"
              >
                2. Set leaderboard loss balance
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[12px] font-bold text-[#EC5543] pointer-events-none">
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
                  className="w-full h-[36px] pl-6 pr-8 rounded-[5px] bg-[#161925] border border-[#323A52] focus:border-[#EC5543] text-[12.5px] font-mono-num font-bold text-white placeholder-[#565E78] focus:outline-none"
                />
                {parsedLbLoss > 0 && (
                  <button
                    type="button"
                    onClick={() => setLbLossInput('0.00')}
                    title="Set loss to 0"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 px-1.5 py-[1px] rounded bg-[#262C3E] hover:bg-[#343C54] text-[10px] font-bold text-[#9BA3BC] hover:text-white cursor-pointer"
                  >
                    0
                  </button>
                )}
              </div>
            </div>

            {/* 3/ Set leaderboard position number */}
            <div>
              <label
                htmlFor="vip-lb-position"
                className="block text-[11px] font-bold text-[#9BA3BC] mb-1"
              >
                3. Select leaderboard position
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11.5px] font-bold text-[#7D859F] pointer-events-none">
                  #
                </span>
                <select
                  id="vip-lb-position"
                  value={lbPosition}
                  onChange={(e) => setLbPosition(Number(e.target.value))}
                  className="w-full h-[36px] pl-6 pr-2.5 rounded-[5px] bg-[#161925] border border-[#323A52] focus:border-[#0095FF] text-[12px] font-bold text-white focus:outline-none cursor-pointer"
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

            {/* 4/ Change leaderboard flag */}
            <div>
              <label
                htmlFor="vip-lb-flag"
                className="block text-[11px] font-bold text-[#9BA3BC] mb-1"
              >
                4. Change leaderboard flag
              </label>
              <div className="relative flex items-center">
                <img
                  src={getLeaderboardFlagIcon(lbCountry)}
                  alt={lbCountry}
                  className="w-[16px] h-[16px] rounded-full object-cover absolute left-2.5 pointer-events-none"
                />
                <select
                  id="vip-lb-flag"
                  value={lbCountry}
                  onChange={(e) => setLbCountry(e.target.value)}
                  className="w-full h-[36px] pl-8 pr-2.5 rounded-[5px] bg-[#161925] border border-[#323A52] focus:border-[#0095FF] text-[12px] font-semibold text-white focus:outline-none cursor-pointer"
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

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
            <div className="text-[11px] text-[#7D859F]">
              Net Leaderboard = Profit − Loss. Set Profit to 0 to show a pure Loss, and pick any
              Position #1–#20.
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {savedLeaderboardOverride && (
                <button
                  type="button"
                  disabled={lbSaving}
                  onClick={handleResetLeaderboard}
                  className="h-[34px] px-3 rounded-[5px] bg-[#2B3040] hover:bg-[#353C54] text-[#AEB6CC] hover:text-white text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
              <button
                type="submit"
                disabled={lbSaving}
                className="h-[34px] px-5 rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.99] text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                <span>{lbSaving ? 'SAVING...' : 'SAVE LEADERBOARD'}</span>
              </button>
            </div>
          </div>

          {lbNotice && (
            <div
              className={`px-3 py-2 rounded-[5px] text-[11.5px] font-semibold border ${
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
        </form>
      </div>
    </div>
  );
};
