import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Globe,
  HelpCircle,
  Info,
  Loader2,
  Lock,
  Pencil,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import { CurrencyCode } from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';
import { TIMEZONE_OPTIONS, useSettings } from '../context/SettingsContext';
import {
  IdentityVerificationModal,
  IdentityVerificationSubmitPayload,
  MyAccountOnboardingSkeleton,
  VerificationStepPopover,
  VerifyAccountIntroModal,
} from './AccountVerificationGuide';
import { SegmentedDobInput, validateAndFormatDob } from './SegmentedDobInput';
import {
  VerifiedShieldBadge,
  VerifiedShieldIcon,
  isServerVerifiedIdentity,
} from './VerifiedShieldBadge';
import type { CloudIdentityVerification } from '../firebase';

export type WorkspaceSubTab =
  | 'withdrawal'
  | 'payments'
  | 'trades'
  | 'account'
  | 'market'
  | 'tournaments'
  | 'analytics';

interface SubNavHeaderProps {
  activeTab: WorkspaceSubTab;
  accountCurrency: CurrencyCode;
  currencySymbol: string;
  liveBalance: number;
  onSelectTab: (tab: WorkspaceSubTab) => void;
  onOpenExchangeCurrency: () => void;
  showRightBalances?: boolean;
}

export const SubNavHeader: React.FC<SubNavHeaderProps> = ({
  activeTab,
  accountCurrency,
  currencySymbol,
  liveBalance,
  onSelectTab,
  onOpenExchangeCurrency,
  showRightBalances = true,
}) => {
  const tabs: Array<{ id: WorkspaceSubTab; label: string }> = [
    { id: 'withdrawal', label: 'Withdrawal' },
    { id: 'payments', label: 'Payments' },
    { id: 'trades', label: 'Trades' },
    { id: 'account', label: 'My account' },
    { id: 'market', label: 'Market' },
    { id: 'tournaments', label: 'Tournaments' },
    { id: 'analytics', label: 'Analytics' },
  ];

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileDropdownRef = useRef<HTMLDivElement>(null);
  const activeTabObj = tabs.find((t) => t.id === activeTab) ?? tabs[0];
  const otherTabs = tabs.filter((t) => t.id !== activeTab);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (mobileDropdownRef.current && !mobileDropdownRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [mobileMenuOpen]);

  const curCfg = getCurrencyConfig(accountCurrency);
  const formattedBal = `${liveBalance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}${currencySymbol}`;

  return (
    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-4 md:border-b md:border-[#2A3042]">
      {/* Mobile Collapsible Single-Button Dropdown (< md) matching IMG_0321 & IMG_0322 */}
      <div className="relative md:hidden w-full" ref={mobileDropdownRef}>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-expanded={mobileMenuOpen}
          className="w-full h-[50px] px-4 rounded-[6px] bg-[#464D62] hover:bg-[#4F576E] text-white text-[15.5px] font-bold flex items-center justify-between transition-colors cursor-pointer"
        >
          <span>{activeTabObj.label}</span>
          {mobileMenuOpen ? (
            <ChevronUp className="w-[18px] h-[18px] text-[#DCE2F0] stroke-[2.4] shrink-0" />
          ) : (
            <ChevronDown className="w-[18px] h-[18px] text-[#DCE2F0] stroke-[2.4] shrink-0" />
          )}
        </button>

        {mobileMenuOpen && (
          <div className="mt-2 w-full rounded-[6px] bg-[#2B3040] border border-[#363D52] overflow-hidden divide-y divide-[#363D52] shadow-[0_12px_28px_rgba(0,0,0,0.4)]">
            {otherTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSelectTab(t.id);
                }}
                className="w-full h-[46px] px-4 text-left text-[15px] font-bold text-white hover:bg-[#353B4F] active:bg-[#3C4359] flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Desktop/Tablet Horizontal Pill Nav (>= md) */}
      <div className="hidden md:inline-flex items-center bg-[#232838] rounded-[6px] p-1 overflow-x-auto no-scrollbar max-w-full">
        {tabs.map((t) => {
          const active = t.id === activeTab;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTab(t.id)}
              className={`px-3.5 sm:px-4 py-2 rounded-[4px] text-[12px] sm:text-[12.5px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#363C50] text-white shadow-sm'
                  : 'text-[#8E96B0] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Right Currency & Balance Summary (hidden on mobile per screenshot) */}
      {showRightBalances && (
        <div className="hidden md:flex flex-wrap items-center gap-5 sm:gap-7 shrink-0">
          <div>
            <div className="text-[10.5px] text-[#7D859F] mb-0.5">My current currency</div>
            <div className="flex items-center gap-2">
              <span className="w-[18px] h-[18px] rounded-full bg-[#3A4159] text-[#D6DBE8] text-[10px] font-bold flex items-center justify-center">
                {curCfg.symbol}
              </span>
              <span className="text-[13px] font-bold text-white">{accountCurrency}</span>
              <button
                type="button"
                onClick={onOpenExchangeCurrency}
                className="px-2 py-[2px] rounded-[3px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[9.5px] font-bold tracking-[0.03em] cursor-pointer"
              >
                CHANGE
              </button>
            </div>
          </div>

          <div className="text-right">
            <div className="text-[10.5px] text-[#7D859F] mb-0.5">Available for withdrawal</div>
            <div className="text-[14px] font-extrabold text-white tabular-nums">{formattedBal}</div>
          </div>

          <div className="text-right">
            <div className="text-[10.5px] text-[#7D859F] mb-0.5">In the account</div>
            <div className="text-[14px] font-extrabold text-white tabular-nums">{formattedBal}</div>
          </div>
        </div>
      )}
    </div>
  );
};

export interface AccountProfileState {
  nickname: string;
  firstName: string;
  lastName: string;
  dob: string;
  country: string;
  address: string;
  twoFactorLogin: boolean;
  twoFactorWithdraw: boolean;
  language: string;
  timezone: string;
  uploadedDocName: string | null;
  avatarUrl?: string | null;
}

interface AccountPageProps {
  accountEmail: string;
  accountId: string;
  accountCurrency: CurrencyCode;
  currencySymbol: string;
  liveBalance: number;
  profile: AccountProfileState;
  onboardingUserKey: string;
  onboardingStatusReady: boolean;
  onboardingCompleted: boolean;
  onCompleteOnboarding: () => void;
  onSaveProfile: (next: AccountProfileState) => void;
  onNavigateTab: (tab: WorkspaceSubTab) => void;
  onOpenExchangeCurrency: () => void;
  onDeleteAccountClick: () => void;
  verificationRecord?: CloudIdentityVerification | null;
  isCloudSignedIn?: boolean;
  onRequestGoogleSignIn?: () => void;
  onSubmitVerification?: (payload: IdentityVerificationSubmitPayload) => Promise<void>;
}

export const AccountPage: React.FC<AccountPageProps> = ({
  accountEmail,
  accountId,
  accountCurrency,
  currencySymbol,
  liveBalance,
  profile,
  onboardingUserKey,
  onboardingStatusReady,
  onboardingCompleted,
  onCompleteOnboarding,
  onSaveProfile,
  onNavigateTab,
  onOpenExchangeCurrency,
  onDeleteAccountClick,
  verificationRecord = null,
  isCloudSignedIn = false,
  onRequestGoogleSignIn,
  onSubmitVerification,
}) => {
  const { settings, updateSettings } = useSettings();
  const [draft, setDraft] = useState<AccountProfileState>(profile);
  useEffect(() => {
    setDraft(profile);
  }, [profile]);
  const [savedToast, setSavedToast] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [dobError, setDobError] = useState<string | null>(null);
  const [step2Hint, setStep2Hint] = useState<string | null>(null);
  const [docExpanded, setDocExpanded] = useState(true);
  const [changingPass, setChangingPass] = useState(false);
  const [passMsg, setPassMsg] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const savedToastTimerRef = useRef<number | null>(null);

  const isServerApproved = isServerVerifiedIdentity(verificationRecord);
  const isPersonalInfoLocked = isServerApproved;
  const lockedFirstName = verificationRecord?.firstName?.trim() || profile.firstName;
  const lockedLastName = verificationRecord?.lastName?.trim() || profile.lastName;
  const lockedDob = verificationRecord?.dob?.trim() || profile.dob;
  const lockedAddress = verificationRecord?.address?.trim() || profile.address;
  const prevServerApprovedRef = useRef<boolean>(isServerApproved);
  const prevStatusForBadgeRef = useRef<string | null>(
    verificationRecord?.verificationStatus ?? null
  );
  const [badgeTransitioning, setBadgeTransitioning] = useState(false);
  const [badgeJustApproved, setBadgeJustApproved] = useState(false);
  const badgeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const prevApproved = prevServerApprovedRef.current;
    const prevStatus = prevStatusForBadgeRef.current;
    prevServerApprovedRef.current = isServerApproved;
    prevStatusForBadgeRef.current = verificationRecord?.verificationStatus ?? null;

    if (!prevApproved && isServerApproved && prevStatus === 'pending') {
      if (badgeTimerRef.current) window.clearTimeout(badgeTimerRef.current);
      setBadgeTransitioning(true);
      setBadgeJustApproved(true);
      badgeTimerRef.current = window.setTimeout(() => {
        badgeTimerRef.current = null;
        setBadgeTransitioning(false);
      }, 340);
    } else if (!isServerApproved) {
      if (badgeTimerRef.current) {
        window.clearTimeout(badgeTimerRef.current);
        badgeTimerRef.current = null;
      }
      setBadgeTransitioning(false);
      setBadgeJustApproved(false);
    }
  }, [isServerApproved, verificationRecord?.verificationStatus]);

  useEffect(() => {
    return () => {
      if (badgeTimerRef.current) window.clearTimeout(badgeTimerRef.current);
    };
  }, []);

  const isIdentitySaved = Boolean(
    profile.firstName.trim() &&
      profile.lastName.trim() &&
      profile.dob.trim() &&
      profile.address.trim()
  );
  const isDraftIdentityComplete = Boolean(
    draft.firstName.trim() &&
      draft.lastName.trim() &&
      draft.dob.trim() &&
      draft.address.trim()
  );

  // One-time My Account onboarding state (never replays once completed for this user)
  const [onboardingSkeletonActive, setOnboardingSkeletonActive] = useState(false);
  const [onboardingRevealed, setOnboardingRevealed] = useState(false);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [identityModalOpen, setIdentityModalOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState<1 | 2 | 3 | null>(null);
  const onboardingTriggeredForKeyRef = useRef<string | null>(null);
  const onboardingTimerRef = useRef<number | null>(null);
  const onboardingCompletionSentForKeyRef = useRef<string | null>(null);

  const markOnboardingDoneOnce = () => {
    if (onboardingCompletionSentForKeyRef.current === onboardingUserKey) return;
    onboardingCompletionSentForKeyRef.current = onboardingUserKey;
    onCompleteOnboarding();
  };

  useEffect(() => {
    return () => {
      if (onboardingTimerRef.current) {
        window.clearTimeout(onboardingTimerRef.current);
        onboardingTimerRef.current = null;
      }
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (savedToastTimerRef.current) {
        window.clearTimeout(savedToastTimerRef.current);
        savedToastTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!onboardingStatusReady) return;

    if (onboardingCompleted) {
      if (onboardingTimerRef.current) {
        window.clearTimeout(onboardingTimerRef.current);
        onboardingTimerRef.current = null;
      }
      setOnboardingSkeletonActive(false);
      // Do not close manually opened identity modal if the user just transitioned into it from step 3
      return;
    }

    if (onboardingTriggeredForKeyRef.current === onboardingUserKey) return;
    onboardingTriggeredForKeyRef.current = onboardingUserKey;
    setOnboardingSkeletonActive(true);
    setOnboardingRevealed(false);

    onboardingTimerRef.current = window.setTimeout(() => {
      onboardingTimerRef.current = null;
      setOnboardingSkeletonActive(false);
      setOnboardingRevealed(true);
      setVerifyModalOpen(true);
    }, 750);
  }, [onboardingStatusReady, onboardingCompleted, onboardingUserKey]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    // After identity verification approval, allow independent Nickname (and Country) updates
    // while keeping First Name, Last Name, Date of Birth, and Address permanently locked.
    if (isPersonalInfoLocked) {
      setDobError(null);
      setStep2Hint(null);
      setIsSaving(true);
      const nextLockedProfile: AccountProfileState = {
        ...profile,
        nickname: draft.nickname.trim() || `#${accountId}`,
        country: draft.country,
        firstName: lockedFirstName,
        lastName: lockedLastName,
        dob: lockedDob,
        address: lockedAddress,
        uploadedDocName: profile.uploadedDocName,
      };
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        setDraft(nextLockedProfile);
        onSaveProfile(nextLockedProfile);
        setIsSaving(false);
        setSavedToast(true);
        if (savedToastTimerRef.current) window.clearTimeout(savedToastTimerRef.current);
        savedToastTimerRef.current = window.setTimeout(() => setSavedToast(false), 2600);
      }, 320);
      return;
    }

    // Validate required personal fields & calendar date before saving
    if (!draft.firstName.trim() || !draft.lastName.trim() || !draft.address.trim()) {
      setDobError(null);
      setStep2Hint('Please fill in First Name, Last Name, Date of birth, and Address.');
      return;
    }

    const dobValidation = validateAndFormatDob(draft.dob);
    if (!dobValidation.valid || !dobValidation.isoDate) {
      setStep2Hint(null);
      setDobError(dobValidation.error || 'Please enter a valid date in DD-MM-YYYY format.');
      return;
    }

    setDobError(null);
    setStep2Hint(null);
    setIsSaving(true);

    const normalizedNext: AccountProfileState = {
      ...profile,
      ...draft,
      nickname: draft.nickname.trim() || `#${accountId}`,
      firstName: draft.firstName.trim(),
      lastName: draft.lastName.trim(),
      address: draft.address.trim(),
      dob: dobValidation.isoDate, // consistent YYYY-MM-DD storage format
      // Never mark account verified simply from saving personal info
      uploadedDocName: profile.uploadedDocName,
    };

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      setDraft(normalizedNext);
      onSaveProfile(normalizedNext);
      setIsSaving(false);
      setDocExpanded(true);
      setSavedToast(true);
      if (savedToastTimerRef.current) window.clearTimeout(savedToastTimerRef.current);
      savedToastTimerRef.current = window.setTimeout(() => setSavedToast(false), 2600);
      if (tutorialStep === 2) {
        setTutorialStep(3);
      }
    }, 450);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAvatarError('Please select a valid image file.');
      return;
    }
    setAvatarError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!rawUrl) return;

      const img = new Image();
      img.onload = () => {
        const maxDim = 320;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const updated = { ...draft, avatarUrl: rawUrl };
          setDraft(updated);
          onSaveProfile(updated);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressedUrl = canvas.toDataURL('image/webp', 0.88) || rawUrl;
        const updated = { ...draft, avatarUrl: compressedUrl };
        setDraft(updated);
        onSaveProfile(updated);
      };
      img.onerror = () => {
        const updated = { ...draft, avatarUrl: rawUrl };
        setDraft(updated);
        onSaveProfile(updated);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = () => {
    setAvatarError(null);
    const updated = { ...draft, avatarUrl: null };
    setDraft(updated);
    onSaveProfile(updated);
  };

  if (!onboardingStatusReady || onboardingSkeletonActive) {
    return <MyAccountOnboardingSkeleton />;
  }

  return (
    <div
      className={`flex-1 bg-[#1C1F2D] overflow-y-auto dark-scroll select-none ${
        onboardingRevealed ? 'mo-page-reveal' : ''
      }`}
    >
      <div className="m-[10px] p-[14px] sm:p-[18px] bg-[#212634] rounded-[4px] min-h-[calc(100%-20px)]">
        <SubNavHeader
          activeTab="account"
          accountCurrency={accountCurrency}
          currencySymbol={currencySymbol}
          liveBalance={liveBalance}
          onSelectTab={onNavigateTab}
          onOpenExchangeCurrency={onOpenExchangeCurrency}
        />

        {/* 4-Column Account Grid (stacked cleanly on mobile matching IMG_0321-0323) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[1.05fr_1.05fr_1fr_0.95fr] gap-6 pt-3 md:pt-5 relative">
          {/* Column 1: Personal data */}
          <form
            onSubmit={handleSave}
            className="xl:border-r xl:border-dashed xl:border-[#2E3448] xl:pr-6 flex flex-col gap-4 md:gap-3.5"
          >
            <h3 className="text-[19px] md:text-[14px] font-bold text-white">Personal data:</h3>

            {/* Avatar + Upload Profile Picture + Email + ID + Status */}
            <div
              className={`flex items-center gap-4 md:gap-3.5 pb-1 relative ${
                tutorialStep === 1
                  ? 'z-[95] bg-[#212634] rounded-[8px] p-3 -m-3 mb-0 ring-1 ring-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.45)]'
                  : ''
              }`}
            >
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
                aria-label="Upload profile picture"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                title="Upload profile picture"
                className="relative shrink-0 group cursor-pointer focus:outline-none"
              >
                {draft.avatarUrl ? (
                  <img
                    src={draft.avatarUrl}
                    alt="Profile Avatar"
                    className="w-[78px] h-[78px] md:w-[62px] md:h-[62px] rounded-full object-cover border-2 border-[#3E4661] group-hover:border-[#0095FF] transition-colors"
                  />
                ) : (
                  <img
                    src="/assets/icons/acc_avatar.png"
                    alt="Profile Avatar"
                    className="w-[78px] h-[80px] md:w-[62px] md:h-[64px] object-contain group-hover:opacity-85 transition-opacity"
                  />
                )}
                <span className="absolute -top-0.5 -right-0.5 w-[26px] h-[26px] md:w-[22px] md:h-[22px] rounded-[6px] md:rounded-full bg-[#363C50] group-hover:bg-[#0095FF] border border-[#464D66] group-hover:border-[#0095FF] flex items-center justify-center text-[#9EA6BE] group-hover:text-white transition-colors">
                  <Camera className="w-3.5 h-3.5 md:w-3 md:h-3" />
                </span>
              </button>

              <div className="min-w-0">
                <div className="text-[15.5px] md:text-[12.5px] font-bold text-white truncate">
                  {accountEmail}
                </div>
                <div className="text-[13.5px] md:text-[11px] text-[#C6CCE0] md:text-[#8E96B0] tabular-nums mt-1 md:mt-0.5">
                  ID: {accountId}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1.5 md:mt-1 min-h-[20px]">
                  {isServerApproved ? (
                    badgeTransitioning ? (
                      <span
                        className="inline-flex items-center gap-1.5 text-[12px] md:text-[11px] font-bold text-[#C6CCE0] leading-none"
                        aria-live="polite"
                      >
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0FAF59]" />
                        <span>Updating...</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setTutorialStep(null);
                          setIdentityModalOpen(true);
                        }}
                        aria-label="Verified account"
                        className="inline-flex items-center leading-none cursor-pointer hover:opacity-90 transition-opacity"
                      >
                        <VerifiedShieldBadge size="md" animate={badgeJustApproved} />
                      </button>
                    )
                  ) : verificationRecord?.verificationStatus === 'pending' ||
                    (verificationRecord?.verificationStatus === 'approved' && !isServerApproved) ? (
                    <button
                      type="button"
                      onClick={() => {
                        setTutorialStep(null);
                        setIdentityModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-1.5 py-[3px] md:py-[2px] rounded-[3px] bg-[#D98A16] hover:bg-[#EB9B22] text-white text-[11px] md:text-[10px] font-bold leading-none cursor-pointer transition-colors"
                    >
                      <Clock className="w-2.5 h-2.5 stroke-[2.8]" />
                      <span>Pending review</span>
                    </button>
                  ) : verificationRecord?.verificationStatus === 'rejected' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setTutorialStep(null);
                        setIdentityModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-1.5 py-[3px] md:py-[2px] rounded-[3px] bg-[#E64D3D] hover:bg-[#F25C4D] text-white text-[11px] md:text-[10px] font-bold leading-none cursor-pointer transition-colors"
                    >
                      <AlertCircle className="w-2.5 h-2.5 stroke-[2.8]" />
                      <span>Needs resubmission</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setTutorialStep(null);
                        setVerifyModalOpen(true);
                      }}
                      title="Start manual verification"
                      className="inline-flex items-center gap-1 px-1.5 py-[3px] md:py-[2px] rounded-[3px] bg-[#E64D3D] hover:bg-[#F25C4D] text-white text-[11px] md:text-[10px] font-bold leading-none cursor-pointer transition-colors"
                    >
                      <X className="w-2.5 h-2.5 stroke-[3]" />
                      <span>Not verified</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="hidden md:inline-block text-[10.5px] font-bold text-[#0095FF] hover:text-[#3CB0FF] cursor-pointer transition-colors"
                  >
                    {draft.avatarUrl ? 'Change photo' : 'Upload photo'}
                  </button>
                  {draft.avatarUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      className="text-[11.5px] md:text-[10.5px] font-semibold text-[#8E96B0] hover:text-[#EC5543] cursor-pointer transition-colors"
                    >
                      Remove
                    </button>
                  )}
                </div>
                {avatarError && (
                  <div className="text-[11px] md:text-[10.5px] text-[#EC5543] mt-1">{avatarError}</div>
                )}
              </div>

              {tutorialStep === 1 && (
                <VerificationStepPopover
                  step={1}
                  title="Check your verification status"
                  body="Verification confirms your identity and gives you full access."
                  italicNote="Complete the next steps to get verified."
                  caret="top"
                  prevDisabled
                  onPrev={() => {}}
                  onNext={() => setTutorialStep(2)}
                  onClose={() => {
                    setTutorialStep(null);
                    markOnboardingDoneOnce();
                  }}
                  className="absolute top-[calc(100%+14px)] left-1/2 -translate-x-1/2"
                />
              )}
            </div>

            {/* Spotlight wrapper for Step 2: Personal data form fields + Save */}
            <div
              className={`flex flex-col gap-4 md:gap-3.5 relative transition-all duration-200 ${
                tutorialStep === 2
                  ? 'z-[95] bg-[#212634] rounded-[8px] p-3 -m-3 mt-0 ring-1 ring-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.45)]'
                  : ''
              }`}
            >
              {tutorialStep === 2 && (
                <VerificationStepPopover
                  step={2}
                  title="Fill in your personal details"
                  body="Enter your details and save."
                  caret="bottom"
                  onPrev={() => {
                    setStep2Hint(null);
                    setTutorialStep(1);
                  }}
                  onNext={() => {
                    if (!isPersonalInfoLocked && !isIdentitySaved && isDraftIdentityComplete) {
                      onSaveProfile(draft);
                    }
                    setStep2Hint(null);
                    setTutorialStep(3);
                  }}
                  onClose={() => {
                    setStep2Hint(null);
                    setTutorialStep(null);
                    markOnboardingDoneOnce();
                  }}
                  className="absolute bottom-[calc(100%+14px)] left-1/2 -translate-x-1/2"
                />
              )}

              {/* Nickname */}
              <div className="relative pt-2 md:pt-1.5">
                <span className="absolute left-3.5 md:left-3 top-0 px-1.5 md:px-1 bg-[#212634] text-[12px] md:text-[10.5px] text-[#8E96B0] md:text-[#7D859F] leading-none z-10">
                  Nickname
                </span>
                <input
                  type="text"
                  value={draft.nickname}
                  onChange={(e) => setDraft({ ...draft, nickname: e.target.value })}
                  className="w-full h-[52px] md:h-[40px] px-4 md:px-3 rounded-[6px] md:rounded-[5px] border border-[#434A61] md:border-[#32384D] bg-transparent text-[15px] md:text-[13px] font-medium text-white focus:outline-none focus:border-[#0095FF]"
                />
              </div>

              {/* First Name */}
              <div className="relative pt-2 md:pt-1.5">
                <span className="absolute left-3.5 md:left-3 top-0 px-1.5 md:px-1 bg-[#212634] text-[12px] md:text-[10.5px] text-[#8E96B0] md:text-[#7D859F] leading-none z-10">
                  First Name
                </span>
                <input
                  type="text"
                  value={isPersonalInfoLocked ? lockedFirstName : draft.firstName}
                  readOnly={isPersonalInfoLocked}
                  disabled={isPersonalInfoLocked}
                  tabIndex={isPersonalInfoLocked ? -1 : undefined}
                  aria-readonly={isPersonalInfoLocked || undefined}
                  onChange={(e) => {
                    if (isPersonalInfoLocked) return;
                    setStep2Hint(null);
                    setDraft({ ...draft, firstName: e.target.value });
                  }}
                  placeholder="Empty"
                  className={`w-full h-[52px] md:h-[40px] px-4 md:px-3 ${
                    isPersonalInfoLocked ? 'pr-9 md:pr-8' : ''
                  } rounded-[6px] md:rounded-[5px] border text-[15px] md:text-[13px] placeholder-[#565E78] focus:outline-none ${
                    isPersonalInfoLocked
                      ? 'border-[#2B3144] bg-[#1B1F2C]/65 text-[#8E96B0] pointer-events-none select-none cursor-not-allowed'
                      : 'border-[#434A61] md:border-[#32384D] bg-transparent text-white focus:border-[#0095FF]'
                  }`}
                />
                {isPersonalInfoLocked && (
                  <Lock
                    aria-label="Locked after verification"
                    className="w-3.5 h-3.5 text-[#6D7691] absolute right-3.5 md:right-3 top-1/2 translate-y-[-25%] pointer-events-none"
                  />
                )}
              </div>

              {/* Last Name */}
              <div className="relative pt-2 md:pt-1.5">
                <span className="absolute left-3.5 md:left-3 top-0 px-1.5 md:px-1 bg-[#212634] text-[12px] md:text-[10.5px] text-[#8E96B0] md:text-[#7D859F] leading-none z-10">
                  Last Name
                </span>
                <input
                  type="text"
                  value={isPersonalInfoLocked ? lockedLastName : draft.lastName}
                  readOnly={isPersonalInfoLocked}
                  disabled={isPersonalInfoLocked}
                  tabIndex={isPersonalInfoLocked ? -1 : undefined}
                  aria-readonly={isPersonalInfoLocked || undefined}
                  onChange={(e) => {
                    if (isPersonalInfoLocked) return;
                    setStep2Hint(null);
                    setDraft({ ...draft, lastName: e.target.value });
                  }}
                  placeholder="Empty"
                  className={`w-full h-[52px] md:h-[40px] px-4 md:px-3 ${
                    isPersonalInfoLocked ? 'pr-9 md:pr-8' : ''
                  } rounded-[6px] md:rounded-[5px] border text-[15px] md:text-[13px] placeholder-[#565E78] focus:outline-none ${
                    isPersonalInfoLocked
                      ? 'border-[#2B3144] bg-[#1B1F2C]/65 text-[#8E96B0] pointer-events-none select-none cursor-not-allowed'
                      : 'border-[#434A61] md:border-[#32384D] bg-transparent text-white focus:border-[#0095FF]'
                  }`}
                />
                {isPersonalInfoLocked && (
                  <Lock
                    aria-label="Locked after verification"
                    className="w-3.5 h-3.5 text-[#6D7691] absolute right-3.5 md:right-3 top-1/2 translate-y-[-25%] pointer-events-none"
                  />
                )}
              </div>

              {/* Date of birth (DD-MM-YYYY segmented input matching reference video) */}
              <SegmentedDobInput
                value={isPersonalInfoLocked ? lockedDob : draft.dob}
                hasError={!isPersonalInfoLocked && Boolean(dobError)}
                disabled={isSaving || isPersonalInfoLocked}
                locked={isPersonalInfoLocked}
                onChange={(nextDob) => {
                  if (isPersonalInfoLocked) return;
                  setStep2Hint(null);
                  setDobError(null);
                  setDraft((prev) => ({ ...prev, dob: nextDob }));
                }}
              />
              {!isPersonalInfoLocked && dobError && (
                <div className="text-[11.5px] font-medium text-[#FF7A6B] -mt-2">{dobError}</div>
              )}

              {/* Email + Verified tag */}
              <div className="relative pt-2 md:pt-1.5">
                <span className="absolute left-3.5 md:left-3 top-0 px-1.5 md:px-1 bg-[#212634] text-[12px] md:text-[10.5px] text-[#8E96B0] md:text-[#7D859F] leading-none z-10">
                  Email
                </span>
                <span className="absolute right-3.5 md:right-3 top-0 px-1.5 md:px-1 bg-[#212634] text-[12px] md:text-[10px] font-bold text-[#0FAF59] leading-none z-10">
                  Verified
                </span>
                <input
                  type="email"
                  readOnly
                  value={accountEmail}
                  className="w-full h-[52px] md:h-[40px] px-4 md:px-3 rounded-[6px] md:rounded-[5px] border border-[#434A61] md:border-[#32384D] bg-transparent text-[15px] md:text-[13px] text-[#B8C0D6] md:text-[#8E96B0] focus:outline-none"
                />
              </div>

              {/* Country */}
              <div className="relative pt-2 md:pt-1.5">
                <span className="absolute left-3.5 md:left-3 top-0 px-1.5 md:px-1 bg-[#212634] text-[12px] md:text-[10.5px] text-[#8E96B0] md:text-[#7D859F] leading-none z-10">
                  Country
                </span>
                <select
                  value={draft.country}
                  onChange={(e) => setDraft({ ...draft, country: e.target.value })}
                  className="w-full h-[52px] md:h-[40px] px-4 md:px-3 pr-10 rounded-[6px] md:rounded-[5px] border border-[#434A61] md:border-[#32384D] bg-[#212634] text-[15px] md:text-[13px] text-white focus:outline-none focus:border-[#0095FF] appearance-none cursor-pointer"
                >
                  <option value="">Select country</option>
                  <option value="Bangladesh">Bangladesh</option>
                  <option value="United States">United States</option>
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="India">India</option>
                  <option value="Brazil">Brazil</option>
                  <option value="Malaysia">Malaysia</option>
                  <option value="Indonesia">Indonesia</option>
                  <option value="United Arab Emirates">United Arab Emirates</option>
                </select>
                <ChevronDown className="w-4 h-4 text-[#9BA3BC] absolute right-3.5 top-1/2 translate-y-[-25%] pointer-events-none" />
              </div>

              {/* Address */}
              <div className="relative pt-2 md:pt-1.5">
                <span className="absolute left-3.5 md:left-3 top-0 px-1.5 md:px-1 bg-[#212634] text-[12px] md:text-[10.5px] text-[#8E96B0] md:text-[#7D859F] leading-none z-10">
                  Address
                </span>
                <input
                  type="text"
                  value={isPersonalInfoLocked ? lockedAddress : draft.address}
                  readOnly={isPersonalInfoLocked}
                  disabled={isPersonalInfoLocked}
                  tabIndex={isPersonalInfoLocked ? -1 : undefined}
                  aria-readonly={isPersonalInfoLocked || undefined}
                  onChange={(e) => {
                    if (isPersonalInfoLocked) return;
                    setStep2Hint(null);
                    setDraft({ ...draft, address: e.target.value });
                  }}
                  placeholder="Empty"
                  className={`w-full h-[52px] md:h-[40px] px-4 md:px-3 ${
                    isPersonalInfoLocked ? 'pr-9 md:pr-8' : ''
                  } rounded-[6px] md:rounded-[5px] border text-[15px] md:text-[13px] placeholder-[#565E78] focus:outline-none ${
                    isPersonalInfoLocked
                      ? 'border-[#2B3144] bg-[#1B1F2C]/65 text-[#8E96B0] pointer-events-none select-none cursor-not-allowed'
                      : 'border-[#434A61] md:border-[#32384D] bg-transparent text-white focus:border-[#0095FF]'
                  }`}
                />
                {isPersonalInfoLocked && (
                  <Lock
                    aria-label="Locked after verification"
                    className="w-3.5 h-3.5 text-[#6D7691] absolute right-3.5 md:right-3 top-1/2 translate-y-[-25%] pointer-events-none"
                  />
                )}
              </div>

              {!isPersonalInfoLocked && step2Hint && (
                <div className="text-[11.5px] font-medium text-[#FF7A6B] -mt-1">{step2Hint}</div>
              )}

              <button
                type="submit"
                disabled={isSaving}
                className={`mt-1 h-[48px] md:h-[40px] w-full rounded-[6px] md:rounded-[5px] bg-[#0088F0] transition-all text-white text-[14.5px] md:text-[13px] font-bold flex items-center justify-center gap-2 ${
                  isSaving
                    ? 'opacity-85 cursor-wait'
                    : 'hover:bg-[#1997FA] active:scale-[0.99] cursor-pointer'
                }`}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>Saving...</span>
                  </>
                ) : savedToast ? (
                  '✓ Saved'
                ) : (
                  'Save'
                )}
              </button>
            </div>
          </form>

          {/* Column 2: Documents verification */}
          <div className="pt-6 md:pt-0 border-t border-dashed border-[#343B52] md:border-t-0 xl:border-r xl:border-dashed xl:border-[#2E3448] xl:pr-6 flex flex-col gap-3.5">
            <h3 className="text-[19px] md:text-[14px] font-bold text-white">Documents verification:</h3>

            <div
              className={`relative ${
                tutorialStep === 3
                  ? 'z-[95] rounded-[8px] ring-2 ring-[#0088F0]/55 shadow-[0_0_0_4px_rgba(0,136,240,0.16)]'
                  : ''
              }`}
            >
              {tutorialStep === 3 && (
                <VerificationStepPopover
                  step={3}
                  title="Upload a valid ID to complete verification"
                  body="To confirm your identity, please upload photos or scans to the «Documents verification» section."
                  italicNote="After this step, your documents will be reviewed."
                  caret="right"
                  onPrev={() => setTutorialStep(2)}
                  onNext={() => {
                    setTutorialStep(null);
                    markOnboardingDoneOnce();
                    setIdentityModalOpen(true);
                  }}
                  onClose={() => {
                    setTutorialStep(null);
                    markOnboardingDoneOnce();
                  }}
                  className="absolute bottom-[calc(100%+14px)] left-1/2 -translate-x-1/2 xl:bottom-auto xl:left-auto xl:translate-x-0 xl:right-[calc(100%+18px)] xl:top-[-4px]"
                />
              )}

              {isServerApproved ? (
                <div className="mo-doc-reveal rounded-[6px] bg-[#12271E] border border-[#0FAF59]/65 p-4 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2">
                    <VerifiedShieldIcon
                      className="w-[18px] h-[20px]"
                      animate={badgeJustApproved}
                    />
                    <span className="text-[13.5px] font-bold text-white">
                      Identity Verification Complete
                    </span>
                  </div>
                  <p className="text-[12px] text-[#C9E9D6] leading-relaxed">
                    Congratulations! Your identity has been successfully verified. Your account
                    verification is complete.
                  </p>
                  {verificationRecord && verificationRecord.reviewedAtMs > 0 && (
                    <div className="text-[11px] text-[#8CD9AE] font-medium">
                      Verified on{' '}
                      {new Intl.DateTimeFormat('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      }).format(new Date(verificationRecord.reviewedAtMs))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setIdentityModalOpen(true)}
                    className="mt-1 self-start text-[11.5px] font-bold text-[#2CE07F] hover:text-[#5EF0A0] hover:underline cursor-pointer"
                  >
                    View verification summary
                  </button>
                </div>
              ) : verificationRecord?.verificationStatus === 'pending' ||
                (verificationRecord?.verificationStatus === 'approved' && !isServerApproved) ? (
                <div className="mo-doc-reveal rounded-[6px] bg-[#282115] border border-[#F5A623]/60 p-4 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-[20px] h-[20px] rounded-full bg-[#F5A623] text-[#1C1F2D] flex items-center justify-center shrink-0">
                      <Clock className="w-3 h-3 stroke-[2.8]" />
                    </span>
                    <span className="text-[13.5px] font-bold text-[#FFC470]">
                      Verifying your ID
                    </span>
                  </div>
                  <p className="text-[12px] text-[#F1DFC0] leading-relaxed">
                    Your documents have been submitted and are waiting for manual admin review.
                    This may take a few minutes.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIdentityModalOpen(true)}
                    className="mt-1 w-full h-[38px] rounded-[5px] bg-[#D98A16] hover:bg-[#EB9B22] text-white text-[12.5px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>View Verification Status</span>
                  </button>
                </div>
              ) : verificationRecord?.verificationStatus === 'rejected' ? (
                <div className="mo-doc-reveal rounded-[6px] bg-[#2D1C22] border border-[#EC5543]/65 p-4 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-[20px] h-[20px] rounded-full bg-[#EC5543] text-white flex items-center justify-center shrink-0">
                      <AlertCircle className="w-3 h-3 stroke-[2.8]" />
                    </span>
                    <span className="text-[13.5px] font-bold text-[#FF9C93]">
                      Needs resubmission
                    </span>
                  </div>
                  <p className="text-[12px] text-[#F4D0CD] leading-relaxed">
                    {verificationRecord.rejectionReason ||
                      "Some details couldn't be verified. Please review and resubmit your documents."}
                  </p>
                  <button
                    type="button"
                    onClick={() => setIdentityModalOpen(true)}
                    className="mt-1 w-full h-[38px] rounded-[5px] bg-[#0088F0] hover:bg-[#1997FA] text-white text-[12.5px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Resubmit Documents</span>
                  </button>
                </div>
              ) : !isIdentitySaved && tutorialStep !== 3 ? (
                <div className="rounded-[6px] bg-[#2B1F2B]/70 border border-[#5E303C] p-4 flex items-center gap-3">
                  <span className="w-[22px] h-[22px] rounded-full bg-[#8D3947] text-[#212634] flex items-center justify-center shrink-0">
                    <AlertCircle className="w-3.5 h-3.5 stroke-[2.8]" />
                  </span>
                  <p className="text-[12.5px] text-[#E6B8BF] leading-[1.45]">
                    You need fill identity information before verification your account.
                  </p>
                </div>
              ) : (
                <div className="mo-doc-reveal rounded-[6px] bg-[#1D283C] border border-[#0088F0]/70 p-4">
                  <button
                    type="button"
                    onClick={() => setDocExpanded((v) => !v)}
                    className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-[18px] h-[18px] rounded-full bg-[#0088F0] text-white flex items-center justify-center shrink-0">
                        <Info className="w-3 h-3 stroke-[3]" />
                      </span>
                      <span className="text-[13px] font-bold text-white">
                        Verification of documents
                      </span>
                    </div>
                    {docExpanded ? (
                      <ChevronUp className="w-4 h-4 text-[#9BA3BC]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#9BA3BC]" />
                    )}
                  </button>

                  {docExpanded && (
                    <div className="mt-3">
                      <p className="text-[11.5px] text-[#C8D0E5] leading-relaxed mb-3.5">
                        Please upload a color photo or scanned image of your regular civil passport,
                        driving license, or National Identity card.
                      </p>

                      <button
                        type="button"
                        onClick={() => {
                          setTutorialStep(null);
                          markOnboardingDoneOnce();
                          setIdentityModalOpen(true);
                        }}
                        className="w-full h-[40px] rounded-[5px] bg-[#0088F0] hover:bg-[#1997FA] active:scale-[0.985] text-white text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Documents</span>
                      </button>

                      <p className="text-[10px] text-[#7D859F] leading-snug mt-3">
                        Account verification means the provision of an official document certifying
                        the Client&apos;s identity. This procedure can be initiated by the
                        Company&apos;s security department at any time.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Column 3: Security matching IMG_0323 */}
          <div className="pt-6 md:pt-0 border-t border-dashed border-[#343B52] md:border-t-0 xl:border-r xl:border-dashed xl:border-[#2E3448] xl:pr-6 flex flex-col gap-5 md:gap-4">
            <h3 className="text-[19px] md:text-[14px] font-bold text-white">Security:</h3>

            <div className="flex items-start gap-3 md:gap-2.5">
              <span className="w-[22px] h-[22px] md:w-[18px] md:h-[18px] rounded-full bg-[#0FAF59] text-white flex items-center justify-center mt-0.5 shrink-0">
                <Check className="w-3.5 h-3.5 md:w-3 md:h-3 stroke-[3]" />
              </span>
              <div>
                <div className="text-[16px] md:text-[13px] font-bold text-white leading-tight">
                  Two-step verification
                </div>
                <div className="flex items-center gap-2 text-[14px] md:text-[11.5px] text-[#9AA2BA] md:text-[#7D859F] mt-1.5 md:mt-0.5">
                  <span>Receiving codes via Email</span>
                  <Pencil className="w-3.5 h-3.5 md:w-3 md:h-3 text-[#0095FF] fill-[#0095FF]/20" />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-4 md:gap-3 pb-6 md:pb-4 border-b border-dashed border-[#343B52] md:border-solid md:border-[#2A3042]">
              <label className="flex items-center gap-3.5 md:gap-3 cursor-pointer">
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.twoFactorLogin}
                  onClick={() => {
                    const next = { ...draft, twoFactorLogin: !draft.twoFactorLogin };
                    setDraft(next);
                    onSaveProfile(next);
                  }}
                  className={`w-[46px] h-[26px] md:w-[40px] md:h-[22px] rounded-full border-[1.5px] border-[#0277E8] transition-colors relative cursor-pointer shrink-0 ${
                    draft.twoFactorLogin ? 'bg-[#0277E8]' : 'bg-[#212634]'
                  }`}
                >
                  <span
                    className={`absolute top-1/2 -translate-y-1/2 w-[18px] h-[18px] md:w-[15px] md:h-[15px] rounded-full transition-all duration-150 ${
                      draft.twoFactorLogin
                        ? 'left-[22px] md:left-[20px] bg-white'
                        : 'left-[2.5px] md:left-[2px] bg-[#0277E8]'
                    }`}
                  />
                </button>
                <span className="text-[15.5px] md:text-[12.5px] font-bold md:font-semibold text-white">
                  To enter the platform
                </span>
              </label>

              <label className="flex items-center gap-3.5 md:gap-3 cursor-pointer">
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.twoFactorWithdraw}
                  onClick={() => {
                    const next = { ...draft, twoFactorWithdraw: !draft.twoFactorWithdraw };
                    setDraft(next);
                    onSaveProfile(next);
                  }}
                  className={`w-[46px] h-[26px] md:w-[40px] md:h-[22px] rounded-full border-[1.5px] border-[#0277E8] transition-colors relative cursor-pointer shrink-0 ${
                    draft.twoFactorWithdraw ? 'bg-[#0277E8]' : 'bg-[#212634]'
                  }`}
                >
                  <span
                    className={`absolute top-1/2 -translate-y-1/2 w-[18px] h-[18px] md:w-[15px] md:h-[15px] rounded-full transition-all duration-150 ${
                      draft.twoFactorWithdraw
                        ? 'left-[22px] md:left-[20px] bg-white'
                        : 'left-[2.5px] md:left-[2px] bg-[#0277E8]'
                    }`}
                  />
                </button>
                <span className="text-[15.5px] md:text-[12.5px] font-bold md:font-semibold text-white">
                  To withdraw funds
                </span>
              </label>
            </div>

            <div className="flex items-start gap-3 md:gap-2.5 pb-6 md:pb-0 border-b border-dashed border-[#343B52] md:border-b-0">
              <Lock className="w-[18px] h-[18px] md:w-4 md:h-4 text-[#7D859F] mt-0.5 shrink-0 fill-[#7D859F]" />
              <div className="flex-1">
                <div className="text-[16px] md:text-[13px] font-bold text-white leading-tight">
                  Password
                </div>
                <div className="text-[14px] md:text-[11.5px] text-[#9AA2BA] md:text-[#7D859F] mt-1.5 md:mt-0.5">
                  Change your account password
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setChangingPass((v) => !v);
                    setPassMsg(null);
                  }}
                  className="mt-2.5 md:mt-1.5 text-[14.5px] md:text-[12px] font-bold text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer"
                >
                  Change
                </button>

                {changingPass && (
                  <div className="mt-2.5 p-2.5 rounded-[5px] bg-[#222738] border border-[#32384D] flex flex-col gap-2">
                    <input
                      type="password"
                      placeholder="Current password"
                      className="h-[34px] px-2.5 rounded-[4px] bg-[#191D2A] border border-[#32384D] text-[12px] text-white"
                    />
                    <input
                      type="password"
                      placeholder="New password"
                      className="h-[34px] px-2.5 rounded-[4px] bg-[#191D2A] border border-[#32384D] text-[12px] text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setChangingPass(false);
                        setPassMsg('Password updated (Demo)');
                      }}
                      className="h-[32px] rounded-[4px] bg-[#0095FF] text-white text-[11.5px] font-bold cursor-pointer"
                    >
                      Update Password
                    </button>
                  </div>
                )}

                {passMsg && (
                  <div className="mt-2 text-[11px] font-semibold text-[#0FAF59]">{passMsg}</div>
                )}
              </div>
            </div>
          </div>

          {/* Column 4: Language, Timezone & Delete My account matching IMG_0323 */}
          <div className="flex flex-col gap-5 md:gap-4 pt-1">
            <div className="relative pt-2 md:pt-1.5">
              <span className="absolute left-3.5 md:left-3 top-0 px-1.5 md:px-1 bg-[#212634] text-[12px] md:text-[10.5px] text-[#8E96B0] md:text-[#7D859F] leading-none z-10">
                Language
              </span>
              <Globe className="w-[18px] h-[18px] md:w-4 md:h-4 text-[#9BA3BC] absolute left-3.5 md:left-3 top-1/2 translate-y-[-25%] pointer-events-none z-10" />
              <select
                value={draft.language}
                onChange={(e) => {
                  const next = { ...draft, language: e.target.value };
                  setDraft(next);
                  onSaveProfile(next);
                }}
                className="w-full h-[52px] md:h-[42px] pl-10 md:pl-9 pr-10 rounded-[6px] md:rounded-[5px] border border-[#434A61] md:border-[#32384D] bg-[#212634] text-[15px] md:text-[13px] font-semibold text-white focus:outline-none focus:border-[#0095FF] appearance-none cursor-pointer"
              >
                <option value="English">English</option>
                <option value="Bengali">বাংলা (Bengali)</option>
                <option value="Hindi">हिन्दी (Hindi)</option>
                <option value="Spanish">Español</option>
                <option value="Portuguese">Português</option>
              </select>
              <ChevronDown className="w-4 h-4 text-[#9BA3BC] absolute right-3.5 top-1/2 translate-y-[-25%] pointer-events-none" />
            </div>

            <div className="relative pt-2 md:pt-1.5">
              <span className="absolute left-3.5 md:left-3 top-0 px-1.5 md:px-1 bg-[#212634] text-[12px] md:text-[10.5px] text-[#8E96B0] md:text-[#7D859F] leading-none z-10">
                Timezone
              </span>
              <select
                value={settings.timezoneOffsetMin}
                onChange={(e) => {
                  const nextOffset = Number(e.target.value);
                  const found = TIMEZONE_OPTIONS.find((tz) => tz.offsetMin === nextOffset);
                  updateSettings({ timezoneOffsetMin: nextOffset });
                  const next = { ...draft, timezone: found?.label ?? '(UTC+06:00) Dhaka / Almaty' };
                  setDraft(next);
                  onSaveProfile(next);
                }}
                className="w-full h-[52px] md:h-[42px] px-4 md:px-3 pr-10 rounded-[6px] md:rounded-[5px] border border-[#434A61] md:border-[#32384D] bg-[#212634] text-[15px] md:text-[13px] font-semibold text-white focus:outline-none focus:border-[#0095FF] appearance-none cursor-pointer"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz.offsetMin} value={tz.offsetMin}>
                    {tz.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#9BA3BC] absolute right-3.5 top-1/2 translate-y-[-25%] pointer-events-none" />
            </div>

            <div className="mt-1 py-5 md:py-0 border-t border-b border-dashed border-[#343B52] md:border-none">
              <button
                type="button"
                onClick={onDeleteAccountClick}
                className="inline-flex items-center gap-2.5 md:gap-2 text-[#E64D3D] hover:text-[#FF6256] text-[15.5px] md:text-[12px] font-bold w-fit cursor-pointer"
              >
                <X className="w-[18px] h-[18px] md:w-3.5 md:h-3.5 stroke-[2.8]" />
                <span>Delete My account</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Dim spotlight overlay during 3-step verification tutorial */}
      {tutorialStep !== null && (
        <div
          className="fixed inset-0 z-[90] bg-[#10141F]/72 backdrop-blur-[1px] mo-backdrop-in cursor-pointer"
          aria-hidden="true"
          onClick={() => {
            setStep2Hint(null);
            setTutorialStep(null);
            markOnboardingDoneOnce();
          }}
        />
      )}

      {/* Verify your account intro modal */}
      <VerifyAccountIntroModal
        open={verifyModalOpen && tutorialStep === null && !identityModalOpen}
        onStart={() => {
          setVerifyModalOpen(false);
          setTutorialStep(1);
        }}
        onLater={() => {
          setVerifyModalOpen(false);
          markOnboardingDoneOnce();
        }}
      />

      {/* Identity Verification (Data and Privacy + Real-time Manual Review) modal */}
      <IdentityVerificationModal
        open={identityModalOpen}
        initialCountry={draft.country || profile.country}
        verificationRecord={verificationRecord}
        isCloudSignedIn={isCloudSignedIn}
        onRequestGoogleSignIn={onRequestGoogleSignIn}
        onSubmitVerification={onSubmitVerification}
        onClose={() => {
          setIdentityModalOpen(false);
          markOnboardingDoneOnce();
        }}
      />
    </div>
  );
};

interface TournamentItem {
  id: string;
  title: string;
  banner: string;
  badgeText: string;
  prizePool: string;
  entryFee: string;
  duration: string;
  status: 'active' | 'completed';
  participants: number;
  winner?: string;
}

const ACTIVE_TOURNAMENTS: TournamentItem[] = [
  {
    id: 'tour-2026',
    title: 'Trader of the Year 2026',
    banner: '/assets/tournaments/tour_2026.png',
    badgeText: 'ACTIVE NOW',
    prizePool: '300000 $',
    entryFee: '50 $',
    duration: '1 month',
    status: 'active',
    participants: 4218,
  },
  {
    id: 'tour-wed',
    title: 'Crazy Wednesday',
    banner: '/assets/tournaments/tour_wednesday.png',
    badgeText: 'UNTIL START: 1 DAY(S)',
    prizePool: '10000 $',
    entryFee: '10 $',
    duration: '1 day',
    status: 'active',
    participants: 1580,
  },
  {
    id: 'tour-fri',
    title: 'Free Friday',
    banner: '/assets/tournaments/tour_friday.png',
    badgeText: 'UNTIL START: 3 DAY(S)',
    prizePool: '1000 $',
    entryFee: '0 $',
    duration: '1 day',
    status: 'active',
    participants: 6912,
  },
  {
    id: 'tour-wknd',
    title: 'Weekend Battle',
    banner: '/assets/tournaments/tour_weekend.png',
    badgeText: 'UNTIL START: 4 DAY(S)',
    prizePool: '5000 $',
    entryFee: '1 $',
    duration: '2 days',
    status: 'active',
    participants: 2490,
  },
];

const COMPLETED_TOURNAMENTS: TournamentItem[] = [
  {
    id: 'comp-1',
    title: 'Autumn Champions Cup',
    banner: '/assets/tournaments/tour_2026.png',
    badgeText: 'COMPLETED',
    prizePool: '50000 $',
    entryFee: '25 $',
    duration: '14 days',
    status: 'completed',
    participants: 3820,
    winner: 'Trader_Rifat88',
  },
  {
    id: 'comp-2',
    title: 'October OTC Sprint',
    banner: '/assets/tournaments/tour_wednesday.png',
    badgeText: 'COMPLETED',
    prizePool: '10000 $',
    entryFee: '10 $',
    duration: '1 day',
    status: 'completed',
    participants: 1940,
    winner: 'AlphaScalp_PRO',
  },
  {
    id: 'comp-3',
    title: 'Free Friday Classic',
    banner: '/assets/tournaments/tour_friday.png',
    badgeText: 'COMPLETED',
    prizePool: '1000 $',
    entryFee: '0 $',
    duration: '1 day',
    status: 'completed',
    participants: 7415,
    winner: 'DhakaFX_99',
  },
  {
    id: 'comp-4',
    title: 'Weekend Battle #42',
    banner: '/assets/tournaments/tour_weekend.png',
    badgeText: 'COMPLETED',
    prizePool: '5000 $',
    entryFee: '1 $',
    duration: '2 days',
    status: 'completed',
    participants: 3104,
    winner: 'BD_Quant',
  },
];

export const TournamentsPage: React.FC = () => {
  const [tab, setTab] = useState<'active' | 'completed'>('active');
  const [selectedTournament, setSelectedTournament] = useState<TournamentItem | null>(null);
  const [joinedIds, setJoinedIds] = useState<Record<string, boolean>>({});

  const list = tab === 'active' ? ACTIVE_TOURNAMENTS : COMPLETED_TOURNAMENTS;

  return (
    <div className="flex-1 bg-[#1C1F2D] overflow-y-auto dark-scroll select-none relative">
      <div className="m-[10px] p-[16px] sm:p-[20px] bg-[#212634] rounded-[4px] min-h-[calc(100%-20px)]">
        <h1 className="text-[20px] font-bold text-white mb-4">Tournaments</h1>

        {/* ACTIVE 4 / COMPLETED Tabs */}
        <div className="flex items-center gap-8 border-b border-[#2D3346] mb-6">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`pb-3 text-[12px] font-bold tracking-[0.04em] flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
              tab === 'active'
                ? 'border-[#0095FF] text-white'
                : 'border-transparent text-[#7D859F] hover:text-white'
            }`}
          >
            <span>ACTIVE</span>
            <span className="min-w-[19px] h-[19px] px-1 rounded-full bg-[#0095FF] text-white text-[10.5px] font-bold flex items-center justify-center">
              4
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('completed')}
            className={`pb-3 text-[12px] font-bold tracking-[0.04em] flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
              tab === 'completed'
                ? 'border-[#0095FF] text-white'
                : 'border-transparent text-[#7D859F] hover:text-white'
            }`}
          >
            <span>COMPLETED</span>
            <span className="min-w-[19px] h-[19px] px-1 rounded-full bg-[#32384D] text-[#B8C0D6] text-[10.5px] font-bold flex items-center justify-center">
              {COMPLETED_TOURNAMENTS.length}
            </span>
          </button>
        </div>

        {/* Section Divider Heading */}
        <div className="flex items-center gap-4 mb-6">
          <span className="flex-1 h-[1px] bg-[#2D3346]" />
          <span className="text-[15px] sm:text-[16px] font-bold text-white">
            {tab === 'active'
              ? 'Available for participation (4)'
              : `Completed tournaments (${COMPLETED_TOURNAMENTS.length})`}
          </span>
          <span className="flex-1 h-[1px] bg-[#2D3346]" />
        </div>

        {/* 2x2 Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {list.map((tr) => {
            const isJoined = Boolean(joinedIds[tr.id]);
            return (
              <div
                key={tr.id}
                className="rounded-[6px] overflow-hidden bg-[#353A4D] border border-[#3E455B] shadow-lg flex flex-col"
              >
                {/* Top Cropped Banner Image */}
                <div className="relative w-full aspect-[713/175] overflow-hidden bg-[#121622]">
                  <img
                    src={tr.banner}
                    alt={tr.title}
                    className={`w-full h-full object-cover block ${
                      tr.status === 'completed' ? 'brightness-75 saturate-75' : ''
                    }`}
                  />
                  {tr.status === 'completed' && (
                    <div className="absolute inset-0 bg-gradient-to-r from-[#0F131F]/85 via-[#0F131F]/35 to-[#0F131F]/80 flex items-center justify-between px-5">
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded-[3px] bg-[#454D66] text-white text-[10px] font-bold tracking-wide mb-2">
                          COMPLETED
                        </span>
                        <div className="text-[19px] font-extrabold text-white">{tr.title}</div>
                        <div className="text-[11px] text-[#B6BED4] mt-0.5">
                          Winner: <strong className="text-[#0FAF59]">{tr.winner}</strong>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10.5px] font-bold text-[#9BA3BC]">PRIZE POOL</div>
                        <div className="text-[20px] font-extrabold text-[#0FAF59] tabular-nums">
                          {tr.prizePool}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Body */}
                <div className="p-4 sm:p-5 flex flex-col items-center gap-4">
                  <div className="flex items-center justify-center gap-10 sm:gap-14 w-full">
                    <div className="text-center">
                      <div className="text-[18px] font-extrabold text-white tabular-nums">
                        {tr.entryFee}
                      </div>
                      <div className="text-[11px] text-[#9EA6BE] mt-0.5">Entry fee</div>
                    </div>
                    <div className="w-[1px] h-[36px] bg-[#484F66]" />
                    <div className="text-center">
                      <div className="text-[18px] font-extrabold text-white">{tr.duration}</div>
                      <div className="text-[11px] text-[#9EA6BE] mt-0.5">Duration</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedTournament(tr)}
                    className={`w-full h-[38px] rounded-[4px] transition-colors text-white text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      isJoined
                        ? 'bg-[#0FAF59] hover:bg-[#13C264]'
                        : 'bg-[#4E5466] hover:bg-[#5B6278]'
                    }`}
                  >
                    <span>{isJoined ? 'Joined · View Details' : 'Details'}</span>
                    <Info className="w-3.5 h-3.5 opacity-90" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tournament Details Modal */}
      {selectedTournament && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setSelectedTournament(null)}
        >
          <div
            className="w-full max-w-[460px] bg-[#23273A] border border-[#383F56] rounded-[8px] shadow-2xl overflow-hidden text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={selectedTournament.banner}
              alt={selectedTournament.title}
              className="w-full aspect-[713/175] object-cover"
            />
            <div className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#F5A623]" />
                  <h3 className="text-[16px] font-bold">{selectedTournament.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTournament(null)}
                  className="text-[#8E96B0] hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2 text-[12.5px] mb-4">
                <div className="flex justify-between py-1.5 border-b border-[#32384E]">
                  <span className="text-[#8E96B0]">Prize Pool</span>
                  <span className="font-bold text-[#0FAF59]">{selectedTournament.prizePool}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[#32384E]">
                  <span className="text-[#8E96B0]">Entry Fee</span>
                  <span className="font-bold">{selectedTournament.entryFee}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[#32384E]">
                  <span className="text-[#8E96B0]">Duration</span>
                  <span className="font-bold">{selectedTournament.duration}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-[#8E96B0]">Participants</span>
                  <span className="font-bold tabular-nums">
                    {selectedTournament.participants.toLocaleString()}
                  </span>
                </div>
              </div>

              {selectedTournament.status === 'active' ? (
                <button
                  type="button"
                  onClick={() => {
                    setJoinedIds((prev) => ({
                      ...prev,
                      [selectedTournament.id]: !prev[selectedTournament.id],
                    }));
                  }}
                  className={`w-full h-[38px] rounded-[5px] font-bold text-[13px] cursor-pointer ${
                    joinedIds[selectedTournament.id]
                      ? 'bg-[#0FAF59] hover:bg-[#13C264]'
                      : 'bg-[#0095FF] hover:bg-[#1AA1FF]'
                  }`}
                >
                  {joinedIds[selectedTournament.id]
                    ? '✓ Registered (Demo Tournament)'
                    : 'Participate (Demo)'}
                </button>
              ) : (
                <div className="p-2.5 rounded-[5px] bg-[#1C1F2D] text-center text-[12px] text-[#9EA6BE]">
                  Winner: <strong className="text-[#0FAF59]">{selectedTournament.winner}</strong>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface PromoCodeItem {
  code: string;
  expiry: string;
  bonusLabel: string;
}

interface MarketCardConfig {
  id: string;
  title: string;
  icon: string;
  description: string;
  initialCountLabel?: string;
}

const MARKET_CARDS: MarketCardConfig[] = [
  {
    id: 'risk-free',
    title: 'Risk Free',
    icon: '/assets/icons/mkt_risk_free.png',
    description: 'Protects a losing trade by returning the trade amount directly to your account.',
  },
  {
    id: 'cashback',
    title: 'Cashback',
    icon: '/assets/icons/mkt_cashback.png',
    description: 'Returns a percentage of negative trading volume back to your balance.',
  },
  {
    id: 'deposit-bonus',
    title: 'Deposit Bonus',
    icon: '/assets/icons/mkt_deposit_bonus.png',
    description: 'Increases your live deposit amount by 30% to 100% when activated before funding.',
  },
  {
    id: 'turnover',
    title: 'Percentage of turnover',
    icon: '/assets/icons/mkt_turnover.png',
    description: 'Earn extra bonus rewards based on total completed trading volume.',
  },
  {
    id: 'balance-bonus',
    title: 'Balance Bonus',
    icon: '/assets/icons/mkt_balance_bonus.png',
    description: 'Credits an instant bonus boost to your trading balance.',
  },
  {
    id: 'cancel-x',
    title: 'Cancel X points',
    icon: '/assets/icons/mkt_cancel_x.png',
    description: 'Compensates losing points with instant risk-protection credits.',
  },
];

interface MarketPageProps {
  accountCurrency: CurrencyCode;
  currencySymbol: string;
  liveBalance: number;
  onNavigateTab: (tab: WorkspaceSubTab) => void;
  onOpenExchangeCurrency: () => void;
  onUsePromoForDeposit: (promoCode: string) => void;
}

export const MarketPage: React.FC<MarketPageProps> = ({
  accountCurrency,
  currencySymbol,
  liveBalance,
  onNavigateTab,
  onOpenExchangeCurrency,
  onUsePromoForDeposit,
}) => {
  const [promosByCard, setPromosByCard] = useState<Record<string, PromoCodeItem[]>>({
    'deposit-bonus': [
      { code: 'DEPOSIT30 (30%)', expiry: '29/10/2030', bonusLabel: 'DEPOSIT30' },
      { code: 'DEPOSIT40 (40%)', expiry: '29/10/2030', bonusLabel: 'DEPOSIT40' },
      { code: 'DEPOSIT50 (50%)', expiry: '29/10/2030', bonusLabel: 'DEPOSIT50' },
      { code: 'WINTER100 (100%)', expiry: '31/12/2030', bonusLabel: 'WINTER100' },
    ],
  });
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [promoModalCard, setPromoModalCard] = useState<MarketCardConfig | null>(null);
  const [promoInput, setPromoInput] = useState('');
  const [infoCard, setInfoCard] = useState<string | null>(null);

  const handleAddPromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoModalCard || !promoInput.trim()) return;
    const clean = promoInput.trim().toUpperCase();
    const newItem: PromoCodeItem = {
      code: `${clean} (Active)`,
      expiry: '31/12/2030',
      bonusLabel: clean,
    };
    setPromosByCard((prev) => ({
      ...prev,
      [promoModalCard.id]: [newItem, ...(prev[promoModalCard.id] ?? [])],
    }));
    setPromoInput('');
    setPromoModalCard(null);
  };

  return (
    <div className="flex-1 bg-[#1C1F2D] overflow-y-auto dark-scroll select-none relative">
      <div className="m-[10px] p-[14px] sm:p-[18px] bg-[#212634] rounded-[4px] min-h-[calc(100%-20px)]">
        <SubNavHeader
          activeTab="market"
          accountCurrency={accountCurrency}
          currencySymbol={currencySymbol}
          liveBalance={liveBalance}
          onSelectTab={onNavigateTab}
          onOpenExchangeCurrency={onOpenExchangeCurrency}
          showRightBalances={false}
        />

        {/* 3x2 Market Cards Grid matching Screenshot 010446 */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 pt-5">
          {MARKET_CARDS.map((card) => {
            const list = promosByCard[card.id] ?? [];
            const isExpanded = Boolean(expandedCards[card.id]);
            const visibleList = isExpanded ? list : list.slice(0, 3);

            return (
              <div
                key={card.id}
                className="rounded-[6px] bg-[#212636] border border-[#2C3246] p-4 flex flex-col justify-between min-h-[346px] relative"
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={card.icon}
                      alt={card.title}
                      className="w-[48px] h-[48px] rounded-[10px] object-contain shrink-0"
                    />
                    <div>
                      <h3 className="text-[16px] font-bold text-white leading-tight">
                        {card.title}
                      </h3>
                      <div
                        className={`text-[10px] font-bold tracking-[0.04em] uppercase mt-1 ${
                          list.length > 0 ? 'text-[#0FAF59]' : 'text-[#6A728D]'
                        }`}
                      >
                        {list.length} PROMO CODES AVAILABLE
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setInfoCard((c) => (c === card.id ? null : card.id))}
                    aria-label={`${card.title} info`}
                    className="text-[#4B536E] hover:text-[#9BA3BC] cursor-pointer p-1"
                  >
                    <HelpCircle className="w-4 h-4" />
                  </button>
                </div>

                {infoCard === card.id && (
                  <div className="mt-2 p-2.5 rounded-[5px] bg-[#181C28] border border-[#32384E] text-[11px] text-[#B6BED4] leading-relaxed">
                    {card.description}
                  </div>
                )}

                {/* Middle Table / Empty Box */}
                <div className="mt-4 flex-1 flex flex-col">
                  <div className="grid grid-cols-[1.2fr_1fr_auto] text-[9.5px] font-bold tracking-[0.04em] text-[#666E88] uppercase px-2 mb-2">
                    <span>PROMO CODE</span>
                    <span className="text-center">STATUS</span>
                    <span className="text-right">USING</span>
                  </div>

                  {list.length === 0 ? (
                    <div className="flex-1 rounded-[5px] border border-[#2C3246] bg-[#1D2231] flex flex-col items-center justify-center p-5 text-center gap-2.5 min-h-[168px]">
                      <img
                        src="/assets/icons/mkt_empty_box.png"
                        alt="No promo codes"
                        className="w-[31px] h-[24px] object-contain opacity-65"
                      />
                      <p className="text-[11px] text-[#6E7691] max-w-[235px] leading-relaxed">
                        You don&apos;t have a promo code history yet. You can add a promo code using
                        the button below.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {visibleList.map((item) => (
                        <div
                          key={item.code}
                          className="h-[48px] px-3 rounded-[5px] bg-[#292F43] flex items-center justify-between gap-2 text-[11.5px]"
                        >
                          <span className="font-bold text-white truncate">{item.code}</span>
                          <span className="flex items-center gap-1.5 text-[#9EA6BE] tabular-nums shrink-0">
                            <span className="w-[15px] h-[15px] rounded-full bg-[#3A425C] flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 text-[#B8C0D6]" />
                            </span>
                            <span>{item.expiry}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => onUsePromoForDeposit(item.bonusLabel)}
                            className="inline-flex items-center gap-0.5 text-[#0095FF] hover:text-[#3DB1FF] font-bold shrink-0 cursor-pointer"
                          >
                            <span>Use it</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Footer: Show all + Enter promo code */}
                <div className="flex items-center justify-between pt-4 mt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedCards((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                    }
                    className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#C8D0E5] hover:text-white cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5 text-[#9EA6BE]" />
                    <span>{isExpanded ? 'Show less' : 'Show all'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPromoInput('');
                      setPromoModalCard(card);
                    }}
                    className="h-[34px] px-4 rounded-[4px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.98] transition-all text-white text-[12px] font-bold cursor-pointer"
                  >
                    Enter promo code
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Enter Promo Code Modal */}
      {promoModalCard && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPromoModalCard(null)}
        >
          <form
            onSubmit={handleAddPromo}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[380px] bg-[#23273A] border border-[#383F56] rounded-[8px] shadow-2xl p-5 text-white"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[15px] font-bold">
                Enter Promo Code · {promoModalCard.title}
              </h3>
              <button
                type="button"
                onClick={() => setPromoModalCard(null)}
                className="text-[#8E96B0] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[11.5px] text-[#8E96B0] mb-3">
              Try codes like <strong className="text-white">WINTER100</strong> or{' '}
              <strong className="text-white">QUOTEXPRO50</strong> to activate a bonus.
            </p>
            <input
              type="text"
              autoFocus
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value)}
              placeholder="Enter promo code..."
              className="w-full h-[40px] px-3 rounded-[5px] bg-[#1C1F2D] border border-[#383F56] text-[13.5px] font-bold uppercase text-white placeholder-[#5C647E] focus:outline-none focus:border-[#0FAF59] mb-4"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPromoModalCard(null)}
                className="flex-1 h-[36px] rounded-[5px] bg-[#363C52] hover:bg-[#444C66] text-[12.5px] font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 h-[36px] rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] text-[12.5px] font-bold cursor-pointer"
              >
                Activate Code
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
