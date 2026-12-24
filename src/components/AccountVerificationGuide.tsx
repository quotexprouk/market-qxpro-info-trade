import React from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CloudUpload,
  Globe,
  Loader2,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  VERIFICATION_COUNTRIES,
  VerificationCountry,
  findVerificationCountry,
} from '../data/verificationCountries';
import type {
  CloudIdentityVerification,
  IdentityDocumentType,
  IdentityRejectedSide,
} from '../firebase';
import { VerifiedShieldIcon, isServerVerifiedIdentity } from './VerifiedShieldBadge';

interface VerifyAccountIntroModalProps {
  open: boolean;
  onStart: () => void;
  onLater: () => void;
}

function VerifyBadgeIllustration() {
  return (
    <svg
      viewBox="0 0 88 80"
      className="w-[74px] h-[68px] shrink-0 select-none"
      fill="none"
      aria-hidden="true"
    >
      {/* Back tilted blue card shadow */}
      <rect
        x="18"
        y="12"
        width="54"
        height="40"
        rx="6"
        transform="rotate(-11 18 12)"
        fill="#1F66C9"
        opacity="0.45"
      />
      {/* Main tilted blue ID card */}
      <g transform="rotate(-11 14 14)">
        <rect x="14" y="14" width="54" height="39" rx="6" fill="#4BA3FF" />
        <rect x="14" y="14" width="54" height="39" rx="6" fill="url(#idCardGrad)" />
        {/* Photo placeholder square */}
        <rect x="20" y="23" width="16" height="19" rx="3" fill="#BFE2FF" />
        <circle cx="28" cy="30" r="3.4" fill="#3B8CEE" />
        <path
          d="M22.5 40c.8-3 2.8-4.5 5.5-4.5s4.7 1.5 5.5 4.5"
          fill="#3B8CEE"
        />
        {/* Text lines */}
        <rect x="41" y="25" width="20" height="3.6" rx="1.8" fill="#E3F2FF" />
        <rect x="41" y="32" width="16" height="3.2" rx="1.6" fill="#BFE2FF" />
        <rect x="41" y="38.5" width="12" height="3.2" rx="1.6" fill="#BFE2FF" />
      </g>
      {/* Green verified checkmark circle badge */}
      <circle cx="59" cy="48" r="14.5" fill="#2E374C" />
      <circle cx="59" cy="48" r="11.5" fill="#0FAF59" />
      <path
        d="M53.8 48.2l3.4 3.4 6.9-7.1"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <defs>
        <linearGradient
          id="idCardGrad"
          x1="14"
          y1="14"
          x2="68"
          y2="53"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#65B8FF" />
          <stop offset="1" stopColor="#2679E6" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export const MyAccountOnboardingSkeleton: React.FC = () => {
  return (
    <div
      className="flex-1 bg-[#1C1F2D] overflow-hidden select-none p-[10px]"
      aria-busy="true"
      aria-label="Loading account verification"
    >
      <div className="p-[14px] sm:p-[18px] bg-[#212634] rounded-[4px] min-h-full flex flex-col gap-5">
        {/* Sub-nav skeleton */}
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#2A3042]">
          <div className="flex items-center gap-2">
            {[76, 68, 56, 84, 58, 92, 68].map((w, i) => (
              <div
                key={i}
                className={`h-[32px] rounded-[4px] mo-skeleton-block ${i >= 3 ? 'hidden md:block' : ''}`}
                style={{ width: `${w}px` }}
              />
            ))}
          </div>
          <div className="hidden md:flex items-center gap-5">
            <div className="h-[30px] w-[96px] rounded-[4px] mo-skeleton-block" />
            <div className="h-[30px] w-[90px] rounded-[4px] mo-skeleton-block" />
            <div className="h-[30px] w-[82px] rounded-[4px] mo-skeleton-block" />
          </div>
        </div>

        {/* 4-column skeleton grid matching My Account frame at 00:04 */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[1.05fr_1.05fr_1fr_0.95fr] gap-6 pt-2 flex-1">
          {/* Col 1: Personal data */}
          <div className="xl:border-r xl:border-dashed xl:border-[#2E3448] xl:pr-6 flex flex-col gap-4">
            <div className="h-[14px] w-[108px] rounded-[3px] mo-skeleton-block" />
            <div className="flex items-center gap-3.5 pb-1">
              <div className="w-[62px] h-[62px] rounded-full mo-skeleton-block shrink-0" />
              <div className="flex flex-col gap-2 flex-1">
                <div className="h-[13px] w-[78%] rounded-[3px] mo-skeleton-block" />
                <div className="h-[11px] w-[42%] rounded-[3px] mo-skeleton-block" />
                <div className="h-[18px] w-[74px] rounded-[3px] mo-skeleton-block" />
              </div>
            </div>
            {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
              <div key={idx} className="h-[40px] w-full rounded-[5px] mo-skeleton-block" />
            ))}
            <div className="h-[40px] w-full rounded-[5px] mo-skeleton-block mt-1" />
          </div>

          {/* Col 2: Documents verification */}
          <div className="xl:border-r xl:border-dashed xl:border-[#2E3448] xl:pr-6 flex flex-col gap-3.5">
            <div className="h-[14px] w-[152px] rounded-[3px] mo-skeleton-block" />
            <div className="h-[196px] w-full rounded-[6px] mo-skeleton-block" />
          </div>

          {/* Col 3: Security */}
          <div className="xl:border-r xl:border-dashed xl:border-[#2E3448] xl:pr-6 flex flex-col gap-4">
            <div className="h-[14px] w-[76px] rounded-[3px] mo-skeleton-block" />
            <div className="h-[44px] w-[85%] rounded-[4px] mo-skeleton-block" />
            <div className="h-[26px] w-[70%] rounded-[4px] mo-skeleton-block" />
            <div className="h-[26px] w-[66%] rounded-[4px] mo-skeleton-block" />
            <div className="h-[1px] w-full bg-[#2A3042] my-1" />
            <div className="h-[64px] w-[80%] rounded-[4px] mo-skeleton-block" />
          </div>

          {/* Col 4: Preferences */}
          <div className="flex flex-col gap-4 pt-1">
            <div className="h-[42px] w-full rounded-[5px] mo-skeleton-block" />
            <div className="h-[42px] w-full rounded-[5px] mo-skeleton-block" />
            <div className="h-[18px] w-[128px] rounded-[3px] mo-skeleton-block mt-2" />
          </div>
        </div>
      </div>
    </div>
  );
};

export const VerifyAccountIntroModal: React.FC<VerifyAccountIntroModalProps> = ({
  open,
  onStart,
  onLater,
}) => {
  const [rendered, setRendered] = React.useState(open);
  const [exiting, setExiting] = React.useState(false);
  const exitTimerRef = React.useRef<number | null>(null);
  const exitingRef = React.useRef(false);
  const renderedRef = React.useRef(open);
  const onStartRef = React.useRef(onStart);
  const onLaterRef = React.useRef(onLater);

  onStartRef.current = onStart;
  onLaterRef.current = onLater;

  const clearExitTimer = React.useCallback(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  }, []);

  const triggerExit = React.useCallback(
    (action: 'start' | 'later') => {
      if (exitingRef.current || !renderedRef.current) return;
      exitingRef.current = true;
      setExiting(true);
      clearExitTimer();
      exitTimerRef.current = window.setTimeout(() => {
        exitTimerRef.current = null;
        exitingRef.current = false;
        renderedRef.current = false;
        setExiting(false);
        setRendered(false);
        if (action === 'start') onStartRef.current();
        else onLaterRef.current();
      }, 200);
    },
    [clearExitTimer]
  );

  // Sync with parent `open` prop ONLY (never re-run on `exiting`!)
  React.useEffect(() => {
    if (open) {
      clearExitTimer();
      exitingRef.current = false;
      renderedRef.current = true;
      setExiting(false);
      setRendered(true);
    } else if (renderedRef.current && !exitingRef.current) {
      exitingRef.current = true;
      setExiting(true);
      clearExitTimer();
      exitTimerRef.current = window.setTimeout(() => {
        exitTimerRef.current = null;
        exitingRef.current = false;
        renderedRef.current = false;
        setExiting(false);
        setRendered(false);
      }, 200);
    }
  }, [open, clearExitTimer]);

  // Clear pending timer only on unmount
  React.useEffect(() => {
    return () => {
      clearExitTimer();
    };
  }, [clearExitTimer]);

  // Allow Escape key to cancel/close cleanly
  React.useEffect(() => {
    if (!rendered) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        triggerExit('later');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [rendered, triggerExit]);

  if (!rendered) return null;

  return (
    <div
      className={`fixed inset-0 z-[110] bg-[#10141F]/76 backdrop-blur-[2.5px] flex items-center justify-center p-4 ${
        exiting ? 'mo-backdrop-out' : 'mo-backdrop-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-account-title"
      onClick={() => triggerExit('later')}
    >
      <div
        className={`w-full max-w-[480px] rounded-[10px] bg-[#2B3040] p-[30px] shadow-[0_24px_64px_rgba(0,0,0,0.68)] relative flex flex-col items-center text-center ${
          exiting ? 'mo-modal-out' : 'mo-modal-in'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => triggerExit('later')}
          aria-label="Close"
          className="absolute top-[18px] right-[18px] w-[28px] h-[28px] rounded-[5px] flex items-center justify-center text-[#9EA6BE] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-[18px] h-[18px] stroke-[2.2]" />
        </button>

        <div className="mt-[6px] mb-[14px]">
          <VerifyBadgeIllustration />
        </div>

        <h2
          id="verify-account-title"
          className="text-[22px] sm:text-[24px] font-bold text-white leading-tight tracking-[-0.01em]"
        >
          Verify your account
        </h2>

        <p className="mt-[10px] mb-[26px] max-w-[360px] text-[13.5px] sm:text-[14px] text-[#C4CBE0] leading-[1.45]">
          Verify your account to confirm your identity and unlock full access to all features.
        </p>

        <div className="w-full flex flex-col gap-[10px]">
          <button
            type="button"
            onClick={() => triggerExit('start')}
            className="w-full h-[44px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] hover:shadow-[0_6px_18px_rgba(15,175,89,0.28)] active:scale-[0.985] transition-all text-white text-[14px] font-bold cursor-pointer"
          >
            Start verification
          </button>
          <button
            type="button"
            onClick={() => triggerExit('later')}
            className="w-full h-[44px] rounded-[6px] bg-[#586077] hover:bg-[#666F88] active:scale-[0.985] transition-all text-white text-[14px] font-bold cursor-pointer"
          >
            Later
          </button>
        </div>
      </div>
    </div>
  );
};

interface VerificationStepPopoverProps {
  step: 1 | 2 | 3;
  title: string;
  body: string;
  italicNote?: string;
  caret: 'top' | 'bottom' | 'right';
  prevDisabled?: boolean;
  nextDisabled?: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  className?: string;
}

export const VerificationStepPopover: React.FC<VerificationStepPopoverProps> = ({
  step,
  title,
  body,
  italicNote,
  caret,
  prevDisabled = false,
  nextDisabled = false,
  onPrev,
  onNext,
  onClose,
  className = '',
}) => {
  return (
    <div
      key={`step-popover-${step}`}
      className={`mo-popover-in w-[272px] max-w-[calc(100vw-32px)] rounded-[8px] bg-[#4A556E] px-[18px] py-[16px] text-white shadow-[0_18px_40px_rgba(0,0,0,0.58)] relative z-[105] ${className}`}
      role="dialog"
      aria-label={title}
    >
      {/* Directional Caret Triangle */}
      {caret === 'top' && (
        <span
          aria-hidden="true"
          className="absolute -top-[8px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[9px] border-l-transparent border-r-[9px] border-r-transparent border-b-[9px] border-b-[#4A556E]"
        />
      )}
      {caret === 'bottom' && (
        <span
          aria-hidden="true"
          className="absolute -bottom-[8px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[9px] border-l-transparent border-r-[9px] border-r-transparent border-t-[9px] border-t-[#4A556E]"
        />
      )}
      {caret === 'right' && (
        <span
          aria-hidden="true"
          className="hidden xl:block absolute -right-[8px] top-[76px] w-0 h-0 border-t-[9px] border-t-transparent border-b-[9px] border-b-transparent border-l-[9px] border-l-[#4A556E]"
        />
      )}

      {/* Title + Close */}
      <div className="flex items-start justify-between gap-2 mb-[10px]">
        <h3 className="text-[14px] sm:text-[14.5px] font-bold text-white leading-[1.3] pr-1">
          {title}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close tutorial"
          className="text-[#CBD2E5] hover:text-white transition-colors shrink-0 mt-[1px] cursor-pointer"
        >
          <X className="w-[15px] h-[15px] stroke-[2.3]" />
        </button>
      </div>

      <p className="text-[12px] sm:text-[12.5px] text-[#E4E9F5] leading-[1.45]">{body}</p>

      {italicNote && (
        <p className="mt-[8px] text-[11.5px] italic text-[#DCE2F0] leading-[1.4]">
          {italicNote}
        </p>
      )}

      {/* Footer Nav */}
      <div className="mt-[14px] flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={prevDisabled}
          onClick={() => !prevDisabled && onPrev()}
          aria-label="Previous step"
          className={`w-[30px] h-[30px] rounded-[4px] bg-[#5E6A85] flex items-center justify-center transition-all active:scale-[0.94] shrink-0 ${
            prevDisabled
              ? 'opacity-45 cursor-not-allowed text-[#C6CEE0]'
              : 'hover:bg-[#6E7B98] text-white cursor-pointer'
          }`}
        >
          <ChevronLeft className="w-[16px] h-[16px] stroke-[2.4]" />
        </button>

        <div className="flex flex-col items-center gap-[5px]">
          <span className="text-[10px] font-extrabold tracking-[0.06em] uppercase text-white leading-none">
            STEP {step} OF 3
          </span>
          <div className="flex items-center gap-[5px]">
            {[1, 2, 3].map((dot) => (
              <span
                key={dot}
                className={`w-[5.5px] h-[5.5px] rounded-full transition-colors ${
                  dot === step ? 'bg-white' : 'bg-white/35'
                }`}
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={nextDisabled}
          onClick={() => !nextDisabled && onNext()}
          aria-label={step === 3 ? 'Finish tutorial' : 'Next step'}
          className={`w-[30px] h-[30px] rounded-[4px] bg-[#5E6A85] flex items-center justify-center transition-all active:scale-[0.94] shrink-0 ${
            nextDisabled
              ? 'opacity-45 cursor-not-allowed text-[#C6CEE0]'
              : 'hover:bg-[#6E7B98] text-white cursor-pointer'
          }`}
        >
          <ChevronRight className="w-[16px] h-[16px] stroke-[2.4]" />
        </button>
      </div>
    </div>
  );
};

export interface IdentityVerificationSubmitPayload {
  documentType: IdentityDocumentType;
  frontImageData: string;
  backImageData: string;
  frontFileName: string;
  backFileName: string;
}

interface IdentityVerificationModalProps {
  open: boolean;
  initialCountry?: string;
  verificationRecord?: CloudIdentityVerification | null;
  isCloudSignedIn?: boolean;
  onRequestGoogleSignIn?: () => void;
  onSubmitVerification?: (payload: IdentityVerificationSubmitPayload) => Promise<void>;
  onClose: () => void;
}

type ModalLang = 'en' | 'bn';
type DocumentTypeId = IdentityDocumentType;

const MAX_DATA_URL_CHARS = 280000;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('IMAGE_DECODE_FAILED'));
    img.src = src;
  });
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('FILE_READ_FAILED'));
    };
    reader.onerror = () => reject(new Error('FILE_READ_FAILED'));
    reader.readAsDataURL(blob);
  });
}

export async function compressImageForFirestore(
  file: File | null,
  existingDataUrl?: string
): Promise<string> {
  if (!file) {
    if (
      existingDataUrl &&
      existingDataUrl.length <= 320000 &&
      /^data:image\/(jpeg|jpg|png|webp);base64,/.test(existingDataUrl)
    ) {
      return existingDataUrl;
    }
    throw new Error('IMAGE_REQUIRED');
  }

  const rawUrl = await readBlobAsDataUrl(file);
  let img: HTMLImageElement;
  try {
    img = await loadImageElement(rawUrl);
  } catch {
    throw new Error('UNSUPPORTED_BROWSER_IMAGE');
  }

  const width = img.naturalWidth || 0;
  const height = img.naturalHeight || 0;
  if (width <= 0 || height <= 0) {
    throw new Error('UNSUPPORTED_BROWSER_IMAGE');
  }

  const scaleSteps = [1000, 820, 680, 560];
  const qualitySteps = [0.78, 0.62, 0.48, 0.36];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

  for (const maxDim of scaleSteps) {
    const ratio = Math.min(1, maxDim / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * ratio));
    const targetH = Math.max(1, Math.round(height * ratio));
    canvas.width = targetW;
    canvas.height = targetH;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const q of qualitySteps) {
      const encoded = canvas.toDataURL('image/jpeg', q);
      if (encoded.length <= MAX_DATA_URL_CHARS && /^data:image\/jpeg;base64,/.test(encoded)) {
        return encoded;
      }
    }
  }

  throw new Error('IMAGE_TOO_LARGE_AFTER_COMPRESS');
}

function formatCompletedDate(ms: number): string {
  if (!ms || ms <= 0) {
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date());
  }
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return '—';
  }
}

function StepRingIndicator({ label }: { label: string }) {
  return (
    <div className="relative w-[42px] h-[42px] shrink-0 flex items-center justify-center">
      <svg viewBox="0 0 42 42" className="w-[42px] h-[42px] -rotate-90" aria-hidden="true">
        <circle
          cx="21"
          cy="21"
          r="19"
          fill="#222634"
          stroke="#4F586E"
          strokeWidth="1.5"
        />
        <circle
          cx="21"
          cy="21"
          r="19"
          fill="none"
          stroke="#E5EAF5"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeDasharray="119.38"
          strokeDashoffset="76"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[12.5px] font-medium text-white tracking-[-0.01em] tabular-nums">
        {label}
      </span>
    </div>
  );
}

const CountryFlag: React.FC<{ country: VerificationCountry }> = ({ country }) => {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [country.code]);

  if (failed) {
    return (
      <span className="w-[22px] h-[15px] rounded-[2px] bg-[#3B445A] text-[8.5px] font-bold text-white flex items-center justify-center uppercase shrink-0">
        {country.code}
      </span>
    );
  }

  return (
    <img
      src={`https://flagcdn.com/w40/${country.code}.png`}
      srcSet={`https://flagcdn.com/w80/${country.code}.png 2x`}
      alt={`${country.name} flag`}
      onError={() => setFailed(true)}
      className="w-[22px] h-[15px] rounded-[2px] object-cover shrink-0 shadow-[0_0_0_1px_rgba(255,255,255,0.08)]"
      loading="lazy"
    />
  );
};

const IDENTITY_MODAL_COPY: Record<
  ModalLang,
  {
    code: string;
    label: string;
    header: string;
    stepWord: string;
    title: string;
    ackPrefix: string;
    ackLink: string;
    ackSuffix: string;
    continueBtn: string;
    aiNote: string;
    checkRequired: string;
    noticeTitle: string;
    noticeBody: string;
    closeNotice: string;
    docTitle: string;
    issuingCountry: string;
    documentType: string;
    requiredFields: string;
    docRequired: string;
    selectCountryTitle: string;
    searchPlaceholder: string;
    noCountryFound: string;
    docTypes: Record<DocumentTypeId, string>;
    uploadTitle: string;
    uploadSubtitle: string;
    frontSide: string;
    backSide: string;
    passportPhotoPage: string;
    chooseWord: string;
    orDragDrop: string;
    fileFormatNote: string;
    uploadFrontBtn: string;
    uploadBackBtn: string;
    uploadDocBtn: string;
    fileTooLarge: string;
    invalidFileType: string;
    expiredError: string;
    viewGuidelines: string;
    guidelinesTitle: string;
    guidelinesClose: string;
    guidelinesItems: string[];
    processingLabel: string;
    uploadedLabel: string;
    removeFile: string;
    nextPlaceholderTitle: string;
    nextPlaceholderBody: string;
    selectedSummary: string;
    backBtn: string;
    verifyingTitle: string;
    verifyingSubtitle: string;
    rejectedTitle: string;
    rejectedSubtitle: string;
    needsResubmission: string;
    identityDocLabel: string;
    defaultRejectionReason: string;
    startResubmissionBtn: string;
    approvedTitle: string;
    approvedCongrats: string;
    approvedDoneLine: string;
    completedOnLabel: string;
    signInRequiredMsg: string;
    signInGoogleBtn: string;
    submitFailedMsg: string;
    heicConvertMsg: string;
    previewLabel: string;
  }
> = {
  en: {
    code: 'En',
    label: 'English',
    header: 'Identity Verification',
    stepWord: 'Step',
    title: 'Data and Privacy',
    ackPrefix: 'I acknowledge that my personal data will be processed as described in the ',
    ackLink: 'Sumsub Notice of Personal Data Processing',
    ackSuffix: '.',
    continueBtn: 'Continue',
    aiNote: 'AI may guide you during verification.',
    checkRequired: 'Please tick the checkbox to continue.',
    noticeTitle: 'Notice of Personal Data Processing',
    noticeBody:
      'Your submitted identity information is processed solely for account verification and compliance review. You may return and withdraw your consent before completing submission.',
    closeNotice: 'Back',
    docTitle: 'Select type and issuing country of your identity document',
    issuingCountry: 'Issuing country',
    documentType: 'Document type',
    requiredFields: 'Required fields',
    docRequired: 'Please select a document type to continue.',
    selectCountryTitle: 'Select country',
    searchPlaceholder: 'Search',
    noCountryFound: 'No matching countries found',
    docTypes: {
      identity_card: 'Identity Card',
      national_id: 'National ID card',
      passport: 'Passport',
      residence_permit: 'Residence permit',
      driving_license: 'Driving license',
    },
    uploadTitle: 'Upload your document',
    uploadSubtitle: 'Ensure all details on the photo is visible and easy to read',
    frontSide: 'Front side',
    backSide: 'Back side',
    passportPhotoPage: 'Passport photo page',
    chooseWord: 'Choose',
    orDragDrop: 'or drag and drop',
    fileFormatNote: 'JPG, PNG, HEIC or WEBP (max 50 MB)',
    uploadFrontBtn: 'Upload Front side',
    uploadBackBtn: 'Upload Back side',
    uploadDocBtn: 'Upload document',
    fileTooLarge: 'File size must be under 50 MB.',
    invalidFileType: 'Please select a JPG, PNG, HEIC or WEBP image.',
    expiredError: 'Your document appears to be expired. Please upload a valid document.',
    viewGuidelines: 'View our guidelines',
    guidelinesTitle: 'Document upload guidelines',
    guidelinesClose: 'Got it',
    guidelinesItems: [
      'Upload a valid, unexpired government-issued identity document.',
      'Accepted file formats: JPG, PNG, HEIC, or WEBP (maximum 50 MB per file).',
      'Make sure all four corners and every text detail are clearly visible and in focus.',
      'Upload both the front side and back side for ID cards and driving licenses.',
      'Avoid screenshots, corrupted files, blurry photos, glare, or cropped images.',
    ],
    processingLabel: 'Validating file...',
    uploadedLabel: 'Uploaded',
    removeFile: 'Remove',
    nextPlaceholderTitle: 'Documents submitted for review',
    nextPlaceholderBody:
      'Your selected file(s) have passed upload format checks and are attached for manual identity verification review. Your document is not yet verified.',
    selectedSummary: 'Selected:',
    backBtn: 'Back',
    verifyingTitle: 'Verifying your ID',
    verifyingSubtitle: 'This may take few minutes. Please wait while we complete the check.',
    rejectedTitle: "Almost there! Let's fix a few things",
    rejectedSubtitle:
      "Some details couldn't be verified. Please review and resubmit the required information to complete your verification.",
    needsResubmission: 'Needs resubmission',
    identityDocLabel: 'Identity document',
    defaultRejectionReason:
      'The details on your document are not readable. Upload a clearer photo or a different document. Make sure all corners of the document are visible.',
    startResubmissionBtn: 'Start resubmission',
    approvedTitle: 'Identity Verification Complete',
    approvedCongrats: 'Congratulations! Your identity has been successfully verified.',
    approvedDoneLine: 'Your account verification is complete.',
    completedOnLabel: 'Verified on',
    signInRequiredMsg: 'Please sign in with Google to submit your documents for manual review.',
    signInGoogleBtn: 'Sign in with Google',
    submitFailedMsg: 'Could not submit your documents right now. Please try again.',
    heicConvertMsg:
      'This browser cannot process HEIC files for submission. Please upload a JPG, PNG, or WEBP photo.',
    previewLabel: 'Preview document',
  },
  bn: {
    code: 'Bn',
    label: 'বাংলা',
    header: 'পরিচয় যাচাইকরণ',
    stepWord: 'ধাপ',
    title: 'ডেটা এবং গোপনীয়তা',
    ackPrefix: 'আমি স্বীকার করছি যে আমার ব্যক্তিগত তথ্য ',
    ackLink: 'Sumsub ব্যক্তিগত তথ্য প্রক্রিয়াকরণ বিজ্ঞপ্তি',
    ackSuffix: '-এ বর্ণিত নিয়ম অনুযায়ী প্রক্রিয়া করা হবে।',
    continueBtn: 'চালিয়ে যান',
    aiNote: 'ভেরিফিকেশনের সময় AI আপনাকে গাইড করতে পারে।',
    checkRequired: 'চালিয়ে যেতে অনুগ্রহ করে বক্সে টিক দিন।',
    noticeTitle: 'ব্যক্তিগত তথ্য প্রক্রিয়াকরণ বিজ্ঞপ্তি',
    noticeBody:
      'আপনার প্রদান করা পরিচয় সংক্রান্ত তথ্য শুধুমাত্র অ্যাকাউন্ট ভেরিফিকেশন এবং কমপ্লায়েন্স যাচাইয়ের জন্য প্রক্রিয়া করা হবে। সাবমিশন সম্পন্ন করার আগে আপনি যেকোনো সময় পিছনে ফিরে যেতে পারবেন।',
    closeNotice: 'পিছনে যান',
    docTitle: 'আপনার পরিচয়পত্রের ধরন এবং ইস্যুকারী দেশ নির্বাচন করুন',
    issuingCountry: 'ইস্যুকারী দেশ',
    documentType: 'ডকুমেন্টের ধরন',
    requiredFields: 'আবশ্যকীয় ঘর',
    docRequired: 'চালিয়ে যেতে অনুগ্রহ করে একটি ডকুমেন্টের ধরন নির্বাচন করুন।',
    selectCountryTitle: 'দেশ নির্বাচন করুন',
    searchPlaceholder: 'অনুসন্ধান করুন',
    noCountryFound: 'কোনো দেশ পাওয়া যায়নি',
    docTypes: {
      identity_card: 'পরিচয়পত্র',
      national_id: 'জাতীয় পরিচয়পত্র (NID)',
      passport: 'পাসপোর্ট',
      residence_permit: 'রেসিডেন্স পারমিট',
      driving_license: 'ড্রাইভিং লাইসেন্স',
    },
    uploadTitle: 'আপনার ডকুমেন্ট আপলোড করুন',
    uploadSubtitle: 'ছবির সমস্ত তথ্য স্পষ্ট ও সহজে পড়া যায় তা নিশ্চিত করুন',
    frontSide: 'সামনের দিক',
    backSide: 'পিছনের দিক',
    passportPhotoPage: 'পাসপোর্টের ছবির পৃষ্ঠা',
    chooseWord: 'নির্বাচন করুন',
    orDragDrop: 'অথবা ড্র্যাগ অ্যান্ড ড্রপ করুন',
    fileFormatNote: 'JPG, PNG, HEIC অথবা WEBP (সর্বোচ্চ ৫০ MB)',
    uploadFrontBtn: 'সামনের দিক আপলোড করুন',
    uploadBackBtn: 'পিছনের দিক আপলোড করুন',
    uploadDocBtn: 'ডকুমেন্ট আপলোড করুন',
    fileTooLarge: 'ফাইলের আকার ৫০ MB এর কম হতে হবে।',
    invalidFileType: 'অনুগ্রহ করে JPG, PNG, HEIC বা WEBP ছবি নির্বাচন করুন।',
    expiredError: 'আপনার ডকুমেন্টের মেয়াদ উত্তীর্ণ বলে মনে হচ্ছে। অনুগ্রহ করে একটি বৈধ ডকুমেন্ট আপলোড করুন।',
    viewGuidelines: 'আমাদের নির্দেশিকা দেখুন',
    guidelinesTitle: 'ডকুমেন্ট আপলোডের নির্দেশিকা',
    guidelinesClose: 'বুঝেছি',
    guidelinesItems: [
      'মেয়াদ থাকা একটি বৈধ সরকারি পরিচয়পত্র আপলোড করুন।',
      'সমর্থিত ফাইল ফরম্যাট: JPG, PNG, HEIC অথবা WEBP (প্রতিটি ফাইল সর্বোচ্চ ৫০ MB)।',
      'ছবির চারটি কোণা এবং সমস্ত লেখা স্পষ্ট ও সহজে পড়া যায় তা নিশ্চিত করুন।',
      'পরিচয়পত্র ও ড্রাইভিং লাইসেন্সের জন্য সামনের এবং পিছনের উভয় দিক আপলোড করুন।',
      'স্ক্রিনশট, নষ্ট ফাইল, ঝাপসা ছবি, অতিরিক্ত আলো বা কাটা ছবি এড়িয়ে চলুন।',
    ],
    processingLabel: 'ফাইল যাচাই করা হচ্ছে...',
    uploadedLabel: 'আপলোড সম্পন্ন',
    removeFile: 'মুছুন',
    nextPlaceholderTitle: 'ডকুমেন্ট পর্যালোচনার জন্য জমা হয়েছে',
    nextPlaceholderBody:
      'আপনার নির্বাচিত ফাইলগুলো আপলোড ফরম্যাট যাচাই পাস করেছে এবং ম্যানুয়াল পরিচয় যাচাইয়ের জন্য সংযুক্ত হয়েছে। আপনার ডকুমেন্ট এখনো যাচাইকৃত নয়।',
    selectedSummary: 'নির্বাচিত:',
    backBtn: 'পিছনে যান',
    verifyingTitle: 'আপনার পরিচয়পত্র যাচাই করা হচ্ছে',
    verifyingSubtitle: 'এটি কয়েক মিনিট সময় নিতে পারে। অনুগ্রহ করে যাচাই সম্পন্ন হওয়া পর্যন্ত অপেক্ষা করুন।',
    rejectedTitle: 'প্রায় হয়ে গেছে! কিছু তথ্য সংশোধন করুন',
    rejectedSubtitle:
      'কিছু তথ্য যাচাই করা যায়নি। অনুগ্রহ করে পর্যালোচনা করে প্রয়োজনীয় তথ্য পুনরায় জমা দিন।',
    needsResubmission: 'পুনরায় জমা দেওয়া প্রয়োজন',
    identityDocLabel: 'পরিচয়পত্র (Identity document)',
    defaultRejectionReason:
      'আপনার ডকুমেন্টের তথ্য স্পষ্টভাবে পড়া যাচ্ছে না। একটি পরিষ্কার ছবি আপলোড করুন এবং নিশ্চিত করুন যে চারটি কোণাই দেখা যাচ্ছে।',
    startResubmissionBtn: 'পুনরায় জমা দেওয়া শুরু করুন',
    approvedTitle: 'পরিচয় যাচাইকরণ সম্পন্ন হয়েছে',
    approvedCongrats: 'অভিনন্দন! আপনার পরিচয় সফলভাবে যাচাই করা হয়েছে।',
    approvedDoneLine: 'আপনার অ্যাকাউন্ট ভেরিফিকেশন সম্পন্ন হয়েছে।',
    completedOnLabel: 'যাচাইয়ের তারিখ',
    signInRequiredMsg: 'ম্যানুয়াল রিভিউয়ের জন্য ডকুমেন্ট জমা দিতে অনুগ্রহ করে Google দিয়ে সাইন ইন করুন।',
    signInGoogleBtn: 'Google দিয়ে সাইন ইন করুন',
    submitFailedMsg: 'এই মুহূর্তে ডকুমেন্ট জমা দেওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
    heicConvertMsg:
      'এই ব্রাউজারটি HEIC ফাইল প্রক্রিয়া করতে পারছে না। অনুগ্রহ করে JPG, PNG অথবা WEBP ছবি আপলোড করুন।',
    previewLabel: 'ডকুমেন্ট প্রিভিউ',
  },
};

const DOCUMENT_TYPE_ORDER: DocumentTypeId[] = [
  'identity_card',
  'national_id',
  'passport',
  'residence_permit',
  'driving_license',
];

type ModalPhase =
  | 'initial'
  | 'loading'
  | 'settling'
  | 'document'
  | 'upload'
  | 'verifying'
  | 'rejected'
  | 'approved'
  | 'next';

interface UploadedDocFile {
  name: string;
  size: number;
  previewUrl: string;
  rawFile?: File;
  existingDataUrl?: string;
  isHeic?: boolean;
}

function PassportIllustration() {
  return (
    <div className="w-full rounded-[6px] bg-[#646E7D] px-[18px] py-[16px] mb-[18px] flex items-center justify-center">
      <div className="w-full h-[148px] rounded-[4px] border border-dashed border-[#4696FF] flex flex-col items-center justify-center gap-[4px]">
        <svg viewBox="0 0 124 128" className="w-[122px] h-[126px] select-none" fill="none" aria-hidden="true">
          {/* Top passport page */}
          <rect x="6" y="4" width="112" height="58" rx="6" fill="#FFFFFF" />
          <rect x="14" y="13" width="42" height="4.5" rx="2.25" fill="#BBD8FF" />
          <rect x="14" y="22" width="76" height="4" rx="2" fill="#D4E6FF" />
          <rect x="14" y="31" width="60" height="4" rx="2" fill="#D4E6FF" />
          <rect x="14" y="41" width="96" height="10" rx="2.5" fill="#2A8CFF" />
          {/* Bottom passport photo page */}
          <rect x="6" y="66" width="112" height="58" rx="6" fill="#FFFFFF" />
          {/* Left portrait box */}
          <rect x="14" y="75" width="38" height="41" rx="4" fill="#BBD8FF" />
          <circle cx="33" cy="91" r="8.5" fill="#3B93FF" />
          <path
            d="M19.5 113.5c1.8-6.8 6.8-10.5 13.5-10.5s11.7 3.7 13.5 10.5"
            fill="#3B93FF"
          />
          {/* Right info bars */}
          <rect x="60" y="77" width="48" height="4.5" rx="2.25" fill="#9FC7FF" />
          <rect x="60" y="86" width="34" height="4" rx="2" fill="#D4E6FF" />
          <rect x="60" y="95" width="44" height="4" rx="2" fill="#D4E6FF" />
          <rect x="60" y="106" width="22" height="5" rx="2" fill="#3B93FF" />
          <rect x="86" y="106" width="22" height="5" rx="2" fill="#BBD8FF" />
        </svg>
      </div>
    </div>
  );
}

interface UploadDropzoneCardProps {
  title: string;
  chooseWord: string;
  orDragDrop: string;
  uploadedLabel: string;
  processingLabel: string;
  removeFileLabel: string;
  file: UploadedDocFile | null;
  processing?: boolean;
  hasError?: boolean;
  onTriggerPick: () => void;
  onFileDrop: (file: File) => void;
  onRemove: () => void;
  onPreview?: () => void;
}

const UploadDropzoneCard: React.FC<UploadDropzoneCardProps> = ({
  title,
  chooseWord,
  orDragDrop,
  uploadedLabel,
  processingLabel,
  removeFileLabel,
  file,
  processing = false,
  hasError = false,
  onTriggerPick,
  onFileDrop,
  onRemove,
  onPreview,
}) => {
  const [dragActive, setDragActive] = React.useState(false);
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [file?.previewUrl]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (processing) return;
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) onFileDrop(dropped);
  };

  const isUploaded = Boolean(file && !hasError && !processing);
  const fileExt = file?.name.split('.').pop()?.toUpperCase() || 'IMG';

  return (
    <div
      role="button"
      tabIndex={processing ? -1 : 0}
      aria-busy={processing}
      aria-disabled={processing}
      onClick={() => {
        if (!processing) onTriggerPick();
      }}
      onKeyDown={(e) => {
        if (processing) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTriggerPick();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!processing) setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
      className={`w-full rounded-[8px] border px-[13px] py-[12px] flex items-center gap-[14px] transition-all duration-200 touch-manipulation select-none ${
        processing
          ? 'bg-[#1D2230] border-dashed border-[#4D86D9] opacity-85 pointer-events-none cursor-wait'
          : dragActive
          ? 'bg-[#1D2B42] border-dashed border-[#2685F6] shadow-[0_0_0_1px_rgba(38,133,246,0.3)] cursor-pointer'
          : hasError
          ? 'bg-[#1D202A] border-dashed border-[#DF5D45] hover:border-[#EE6F58] cursor-pointer active:scale-[0.992]'
          : isUploaded
          ? 'bg-[#1C202B] border-solid border-[#4E576D] hover:border-[#6A758E] cursor-pointer active:scale-[0.992]'
          : 'bg-[#1E222D] border-dashed border-[#5D667B] hover:border-[#2C88F7] hover:bg-[#23293A] cursor-pointer active:scale-[0.992]'
      }`}
    >
      <div
        onClick={(e) => {
          if (isUploaded && file && onPreview && !imgFailed) {
            e.stopPropagation();
            onPreview();
          }
        }}
        title={isUploaded && onPreview && !imgFailed ? 'Click to preview' : undefined}
        className={`w-[66px] h-[54px] rounded-[6px] flex items-center justify-center shrink-0 overflow-hidden relative transition-all duration-200 ${
          hasError && !processing
            ? 'bg-[#2E2528]'
            : isUploaded
            ? 'bg-[#141720] border border-white/10 hover:border-[#2C88F7] cursor-zoom-in'
            : 'bg-[#2D3241]'
        }`}
      >
        {processing ? (
          <Loader2 className="w-[22px] h-[22px] text-[#3B92FF] animate-spin" />
        ) : isUploaded && file ? (
          imgFailed ? (
            <span className="text-[10px] font-bold tracking-[0.04em] text-[#CBD4E8] uppercase">
              {fileExt}
            </span>
          ) : (
            <img
              src={file.previewUrl}
              alt={title}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          )
        ) : (
          <CloudUpload className="w-[24px] h-[24px] text-[#DCE4F5] stroke-[1.9]" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-[15px] font-bold text-white leading-tight flex items-center gap-1">
          <span className="truncate">{title}</span>
          <span className="text-[#EE5253] shrink-0">*</span>
        </div>

        {processing ? (
          <div className="mt-[4px] text-[12.5px] text-[#A9B5CC] leading-snug">
            {processingLabel}
          </div>
        ) : isUploaded ? (
          <div className="mt-[4px] text-[13px] text-[#C2CADB] leading-snug">
            {uploadedLabel}
          </div>
        ) : (
          <div className="mt-[4px] text-[13.5px] text-[#DCE3F2] leading-snug">
            <span className="text-[#2280FF] font-medium">{chooseWord}</span> {orDragDrop}
          </div>
        )}
      </div>

      {isUploaded && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={removeFileLabel}
          title={removeFileLabel}
          className="w-[32px] h-[32px] rounded-[6px] flex items-center justify-center text-[#DCE3F2] hover:text-white hover:bg-white/10 active:scale-[0.92] transition-all shrink-0 cursor-pointer"
        >
          <Trash2 className="w-[17px] h-[17px] stroke-[1.9]" />
        </button>
      )}
    </div>
  );
};

const DOC_ROW_STAGGER_CLASSES: Record<DocumentTypeId, string> = {
  identity_card: '[animation-delay:175ms]',
  national_id: '[animation-delay:225ms]',
  passport: '[animation-delay:275ms]',
  residence_permit: '[animation-delay:325ms]',
  driving_license: '[animation-delay:375ms]',
};

function BlueLoadingSpinner() {
  return (
    <svg
      viewBox="0 0 48 48"
      className="w-[46px] h-[46px] iv-spinner-arc shrink-0"
      fill="none"
      aria-label="Loading"
      role="status"
    >
      <circle
        cx="24"
        cy="24"
        r="19.5"
        stroke="#0B84F3"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeDasharray="88 36"
      />
    </svg>
  );
}

function VerifyingIdIllustration() {
  return (
    <div className="relative w-[132px] h-[112px] flex items-center justify-center mx-auto select-none">
      {/* Subtle pulsing blue halo */}
      <div className="iv-halo-pulse absolute inset-2 rounded-full bg-[#1C7DF7]/22 blur-[14px]" />
      {/* Floating layered ID card SVG matching reference video 00:15–00:19 */}
      <div className="iv-card-float relative w-[116px] h-[94px] flex items-center justify-center">
        <svg viewBox="0 0 116 94" className="w-[116px] h-[94px]" fill="none" aria-hidden="true">
          {/* Tilted back blue card */}
          <rect
            x="16"
            y="10"
            width="80"
            height="56"
            rx="8"
            transform="rotate(-8 16 10)"
            fill="#1D7AF2"
            opacity="0.92"
          />
          <rect
            x="16"
            y="10"
            width="80"
            height="56"
            rx="8"
            transform="rotate(-8 16 10)"
            fill="url(#ivBackCardGrad)"
          />
          {/* Front white layered ID card */}
          <rect
            x="20"
            y="22"
            width="80"
            height="56"
            rx="8"
            fill="#FFFFFF"
            filter="url(#ivSoftShadow)"
          />
          {/* Portrait slot */}
          <rect x="29" y="34" width="24" height="28" rx="4" fill="#BBD8FF" />
          <circle cx="41" cy="44" r="5" fill="#2A8CFF" />
          <path d="M32.5 58.5c1.5-4.5 4.8-6.5 8.5-6.5s7 2 8.5 6.5" fill="#2A8CFF" />
          {/* ID lines */}
          <rect x="61" y="35" width="30" height="5" rx="2.5" fill="#77B4FF" />
          <rect x="61" y="45" width="24" height="4" rx="2" fill="#C4DEFF" />
          <rect x="61" y="53" width="18" height="4" rx="2" fill="#DCEBFF" />
          <rect x="61" y="61" width="28" height="4" rx="2" fill="#2A8CFF" />
          <defs>
            <linearGradient id="ivBackCardGrad" x1="16" y1="10" x2="96" y2="66" gradientUnits="userSpaceOnUse">
              <stop stopColor="#4FA3FF" />
              <stop offset="1" stopColor="#1664D6" />
            </linearGradient>
            <filter id="ivSoftShadow" x="12" y="18" width="96" height="72" filterUnits="userSpaceOnUse">
              <feDropShadow dx="0" dy="6" stdDeviation="4" floodColor="#0F172A" floodOpacity="0.28" />
            </filter>
          </defs>
        </svg>
        {/* Subtle horizontal scanning gleam sweeping across the front ID card */}
        <div
          aria-hidden="true"
          className="iv-scan-sweep absolute left-[18px] right-[14px] top-1/2 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#1D8BFF] to-transparent shadow-[0_0_8px_#1D8BFF] pointer-events-none"
        />
      </div>
    </div>
  );
}

function VerificationSuccessIcon() {
  return (
    <div className="w-[74px] h-[82px] mx-auto flex items-center justify-center select-none">
      <VerifiedShieldIcon className="w-[68px] h-[75px]" animate />
    </div>
  );
}

export const IdentityVerificationModal: React.FC<IdentityVerificationModalProps> = ({
  open,
  initialCountry,
  verificationRecord = null,
  isCloudSignedIn = false,
  onRequestGoogleSignIn,
  onSubmitVerification,
  onClose,
}) => {
  const [lang, setLang] = React.useState<ModalLang>('en');
  const [langMenuOpen, setLangMenuOpen] = React.useState(false);
  const [selectedCountry, setSelectedCountry] = React.useState<VerificationCountry>(() =>
    findVerificationCountry(initialCountry)
  );
  const [countrySheetMounted, setCountrySheetMounted] = React.useState(false);
  const [countrySheetClosing, setCountrySheetClosing] = React.useState(false);
  const [countryQuery, setCountryQuery] = React.useState('');
  const [selectedDocType, setSelectedDocType] = React.useState<DocumentTypeId | null>(null);
  const [showDocWarning, setShowDocWarning] = React.useState(false);
  const [phase, setPhase] = React.useState<ModalPhase>('initial');
  const [isClosing, setIsClosing] = React.useState(false);
  const [shouldStaggerForm, setShouldStaggerForm] = React.useState(false);
  const [frontFile, setFrontFile] = React.useState<UploadedDocFile | null>(null);
  const [backFile, setBackFile] = React.useState<UploadedDocFile | null>(null);
  const [passportFile, setPassportFile] = React.useState<UploadedDocFile | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [processingSlot, setProcessingSlot] = React.useState<'front' | 'back' | 'passport' | null>(
    null
  );
  const [invalidSlots, setInvalidSlots] = React.useState<{
    front?: boolean;
    back?: boolean;
    passport?: boolean;
  }>({});
  const [rejectedSidesState, setRejectedSidesState] = React.useState<{
    front?: boolean;
    back?: boolean;
    passport?: boolean;
  }>({});
  const [isResubmissionMode, setIsResubmissionMode] = React.useState(false);
  const [rejectionAccordionOpen, setRejectionAccordionOpen] = React.useState(true);
  const [isStartingResubmit, setIsStartingResubmit] = React.useState(false);
  const [guidelinesOpen, setGuidelinesOpen] = React.useState(false);
  const [lightboxPreview, setLightboxPreview] = React.useState<{ title: string; url: string } | null>(
    null
  );
  const [isSubmittingContinue, setIsSubmittingContinue] = React.useState(false);
  const [stepAnimClass, setStepAnimClass] = React.useState<string>('');

  const langMenuRef = React.useRef<HTMLDivElement>(null);
  const countrySearchRef = React.useRef<HTMLInputElement>(null);
  const frontInputRef = React.useRef<HTMLInputElement>(null);
  const backInputRef = React.useRef<HTMLInputElement>(null);
  const passportInputRef = React.useRef<HTMLInputElement>(null);
  const sheetCloseTimerRef = React.useRef<number | null>(null);
  const modalCloseTimerRef = React.useRef<number | null>(null);
  const stepTransitionOutTimerRef = React.useRef<number | null>(null);
  const stepTransitionDoneTimerRef = React.useRef<number | null>(null);
  const fileProcessTimerRef = React.useRef<number | null>(null);
  const continueSubmitTimerRef = React.useRef<number | null>(null);
  const resubmitBtnTimerRef = React.useRef<number | null>(null);
  const validationRunIdRef = React.useRef(0);
  const isTransitioningRef = React.useRef(false);
  const previewsRef = React.useRef<string[]>([]);
  const prevStatusRef = React.useRef<string | null>(null);
  const wasOpenRef = React.useRef(false);

  const revokePreview = React.useCallback((url?: string | null) => {
    if (!url || !url.startsWith('blob:')) return;
    URL.revokeObjectURL(url);
    previewsRef.current = previewsRef.current.filter((item) => item !== url);
  }, []);

  const revokeAllPreviews = React.useCallback(() => {
    previewsRef.current.forEach((url) => {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    });
    previewsRef.current = [];
  }, []);

  const clearStepTimers = React.useCallback(() => {
    if (stepTransitionOutTimerRef.current) {
      window.clearTimeout(stepTransitionOutTimerRef.current);
      stepTransitionOutTimerRef.current = null;
    }
    if (stepTransitionDoneTimerRef.current) {
      window.clearTimeout(stepTransitionDoneTimerRef.current);
      stepTransitionDoneTimerRef.current = null;
    }
    if (fileProcessTimerRef.current) {
      window.clearTimeout(fileProcessTimerRef.current);
      fileProcessTimerRef.current = null;
    }
    if (continueSubmitTimerRef.current) {
      window.clearTimeout(continueSubmitTimerRef.current);
      continueSubmitTimerRef.current = null;
    }
    if (resubmitBtnTimerRef.current) {
      window.clearTimeout(resubmitBtnTimerRef.current);
      resubmitBtnTimerRef.current = null;
    }
    validationRunIdRef.current += 1;
    isTransitioningRef.current = false;
  }, []);

  // Clear pending timers and preview URLs on unmount
  React.useEffect(() => {
    return () => {
      if (sheetCloseTimerRef.current) window.clearTimeout(sheetCloseTimerRef.current);
      if (modalCloseTimerRef.current) window.clearTimeout(modalCloseTimerRef.current);
      clearStepTimers();
      revokeAllPreviews();
    };
  }, [clearStepTimers, revokeAllPreviews]);

  // Helper to seed resubmission upload screen with previous images & flagged sides
  const seedResubmissionState = React.useCallback(
    (rec: CloudIdentityVerification) => {
      revokeAllPreviews();
      setSelectedCountry(findVerificationCountry(rec.country || initialCountry || 'Bangladesh'));
      setSelectedDocType(rec.documentType);
      setIsResubmissionMode(true);
      setUploadError(null);
      setSubmitError(null);
      setInvalidSlots({});

      const isPass = rec.documentType === 'passport';
      const fallbackSides: IdentityRejectedSide[] = isPass ? ['passport'] : ['front', 'back'];
      const effectiveSides =
        rec.rejectedSides && rec.rejectedSides.length > 0 ? rec.rejectedSides : fallbackSides;

      setRejectedSidesState({
        front: effectiveSides.includes('front'),
        back: effectiveSides.includes('back'),
        passport: effectiveSides.includes('passport'),
      });

      if (isPass) {
        setFrontFile(null);
        setBackFile(null);
        setPassportFile(
          rec.frontImageData
            ? {
                name: rec.frontFileName || 'passport.jpg',
                size: 0,
                previewUrl: rec.frontImageData,
                existingDataUrl: rec.frontImageData,
              }
            : null
        );
      } else {
        setPassportFile(null);
        setFrontFile(
          rec.frontImageData
            ? {
                name: rec.frontFileName || 'front.jpg',
                size: 0,
                previewUrl: rec.frontImageData,
                existingDataUrl: rec.frontImageData,
              }
            : null
        );
        setBackFile(
          rec.backImageData
            ? {
                name: rec.backFileName || 'back.jpg',
                size: 0,
                previewUrl: rec.backImageData,
                existingDataUrl: rec.backImageData,
              }
            : null
        );
      }
    },
    [initialCountry, revokeAllPreviews]
  );

  // Sync modal opening & live backend status transitions cleanly
  React.useEffect(() => {
    const rawStatus = verificationRecord?.verificationStatus ?? null;
    const liveStatus =
      rawStatus === 'approved' && !isServerVerifiedIdentity(verificationRecord)
        ? 'pending'
        : rawStatus;

    if (!open) {
      wasOpenRef.current = false;
      prevStatusRef.current = liveStatus;
      clearStepTimers();
      setIsClosing(false);
      setLangMenuOpen(false);
      setShowDocWarning(false);
      setCountrySheetMounted(false);
      setCountrySheetClosing(false);
      setCountryQuery('');
      setUploadError(null);
      setSubmitError(null);
      setProcessingSlot(null);
      setInvalidSlots({});
      setRejectedSidesState({});
      setIsResubmissionMode(false);
      setIsStartingResubmit(false);
      setGuidelinesOpen(false);
      setLightboxPreview(null);
      setIsSubmittingContinue(false);
      setStepAnimClass('');
      setFrontFile(null);
      setBackFile(null);
      setPassportFile(null);
      revokeAllPreviews();
      setPhase('initial');
      setShouldStaggerForm(false);
      return undefined;
    }

    const justOpened = !wasOpenRef.current;
    const statusChanged = prevStatusRef.current !== liveStatus;
    wasOpenRef.current = true;
    prevStatusRef.current = liveStatus;

    // Live transition when admin approves or rejects while modal is already open!
    if (!justOpened) {
      if (statusChanged && liveStatus === 'approved') {
        clearStepTimers();
        setGuidelinesOpen(false);
        setLightboxPreview(null);
        setIsSubmittingContinue(false);
        setIsStartingResubmit(false);
        setIsResubmissionMode(false);
        setPhase('approved');
      } else if (statusChanged && liveStatus === 'rejected') {
        clearStepTimers();
        setGuidelinesOpen(false);
        setLightboxPreview(null);
        setIsSubmittingContinue(false);
        setIsStartingResubmit(false);
        setIsResubmissionMode(false);
        setRejectionAccordionOpen(true);
        setPhase('rejected');
      } else if (statusChanged && liveStatus === 'pending') {
        clearStepTimers();
        setIsSubmittingContinue(false);
        setIsStartingResubmit(false);
        setPhase('verifying');
      }
      return undefined;
    }

    // Fresh modal open
    clearStepTimers();
    setIsClosing(false);
    setLangMenuOpen(false);
    setShowDocWarning(false);
    setCountrySheetMounted(false);
    setCountrySheetClosing(false);
    setCountryQuery('');
    setUploadError(null);
    setSubmitError(null);
    setProcessingSlot(null);
    setInvalidSlots({});
    setRejectedSidesState({});
    setIsResubmissionMode(false);
    setIsStartingResubmit(false);
    setGuidelinesOpen(false);
    setLightboxPreview(null);
    setIsSubmittingContinue(false);
    setStepAnimClass('');
    setFrontFile(null);
    setBackFile(null);
    setPassportFile(null);
    revokeAllPreviews();
    setSelectedCountry(
      findVerificationCountry(verificationRecord?.country || initialCountry || 'Bangladesh')
    );

    if (liveStatus === 'approved') {
      setPhase('approved');
      setShouldStaggerForm(false);
      return undefined;
    }
    if (liveStatus === 'pending') {
      setPhase('verifying');
      setShouldStaggerForm(false);
      return undefined;
    }
    if (liveStatus === 'rejected') {
      setRejectionAccordionOpen(true);
      setPhase('rejected');
      setShouldStaggerForm(false);
      return undefined;
    }

    // No active verification yet: run initial intro spinner -> document type selection
    setSelectedDocType(null);
    setPhase('initial');
    setShouldStaggerForm(false);

    const t1 = window.setTimeout(() => setPhase('loading'), 620);
    const t2 = window.setTimeout(() => setPhase('settling'), 1880);
    const t3 = window.setTimeout(() => {
      setShouldStaggerForm(true);
      setPhase('document');
    }, 2200);
    const t4 = window.setTimeout(() => setShouldStaggerForm(false), 3100);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [open, initialCountry, verificationRecord, clearStepTimers, revokeAllPreviews]);

  React.useEffect(() => {
    if (countrySheetMounted && !countrySheetClosing) {
      const timer = window.setTimeout(() => {
        countrySearchRef.current?.focus();
      }, 220);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [countrySheetMounted, countrySheetClosing]);

  React.useEffect(() => {
    if (!langMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [langMenuOpen]);

  // Escape key closes topmost layer cleanly (lightbox -> guidelines -> country sheet -> language menu -> modal)
  React.useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (lightboxPreview) {
        setLightboxPreview(null);
        return;
      }
      if (guidelinesOpen) {
        setGuidelinesOpen(false);
        return;
      }
      if (countrySheetMounted && !countrySheetClosing) {
        setCountrySheetClosing(true);
        sheetCloseTimerRef.current = window.setTimeout(() => {
          setCountrySheetMounted(false);
          setCountrySheetClosing(false);
        }, 230);
        return;
      }
      if (langMenuOpen) {
        setLangMenuOpen(false);
        return;
      }
      if (!isClosing) {
        setIsClosing(true);
        modalCloseTimerRef.current = window.setTimeout(() => {
          onClose();
        }, 210);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    open,
    lightboxPreview,
    guidelinesOpen,
    countrySheetMounted,
    countrySheetClosing,
    langMenuOpen,
    isClosing,
    onClose,
  ]);

  const filteredCountries = React.useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    if (!q) return VERIFICATION_COUNTRIES;
    return VERIFICATION_COUNTRIES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
  }, [countryQuery]);

  if (!open) return null;

  const copy = IDENTITY_MODAL_COPY[lang];

  const handleRequestClose = () => {
    if (isClosing) return;
    setIsClosing(true);
    modalCloseTimerRef.current = window.setTimeout(() => {
      onClose();
    }, 210);
  };

  const openCountrySheet = () => {
    if (sheetCloseTimerRef.current) window.clearTimeout(sheetCloseTimerRef.current);
    setCountryQuery('');
    setCountrySheetClosing(false);
    setCountrySheetMounted(true);
  };

  const closeCountrySheet = () => {
    if (!countrySheetMounted || countrySheetClosing) return;
    setCountrySheetClosing(true);
    sheetCloseTimerRef.current = window.setTimeout(() => {
      setCountrySheetMounted(false);
      setCountrySheetClosing(false);
    }, 230);
  };

  const navigateToPhase = (
    target: 'document' | 'upload' | 'verifying' | 'rejected' | 'approved' | 'next',
    direction: 'forward' | 'backward'
  ) => {
    if (isTransitioningRef.current || target === phase) return;
    clearStepTimers();
    isTransitioningRef.current = true;
    setLangMenuOpen(false);
    setGuidelinesOpen(false);
    setLightboxPreview(null);
    setProcessingSlot(null);
    setIsSubmittingContinue(false);
    setIsStartingResubmit(false);
    setSubmitError(null);
    if (target === 'document') {
      setUploadError(null);
      setInvalidSlots({});
    }
    setShowDocWarning(false);
    setShouldStaggerForm(false);
    setStepAnimClass(direction === 'forward' ? 'iv-step-out-left' : 'iv-step-out-right');

    stepTransitionOutTimerRef.current = window.setTimeout(() => {
      setPhase(target);
      setStepAnimClass(direction === 'forward' ? 'iv-step-in-right' : 'iv-step-in-left');
      stepTransitionDoneTimerRef.current = window.setTimeout(() => {
        setStepAnimClass('');
        isTransitioningRef.current = false;
      }, 270);
    }, 180);
  };

  const handleContinueDocument = () => {
    if (!selectedDocType) {
      setShowDocWarning(true);
      return;
    }
    navigateToPhase('upload', 'forward');
  };

  const clearSlotFile = (slot: 'front' | 'back' | 'passport') => {
    if (slot === 'front') {
      revokePreview(frontFile?.previewUrl);
      setFrontFile(null);
    } else if (slot === 'back') {
      revokePreview(backFile?.previewUrl);
      setBackFile(null);
    } else {
      revokePreview(passportFile?.previewUrl);
      setPassportFile(null);
    }
  };

  const assignSelectedFile = (slot: 'front' | 'back' | 'passport', file: File) => {
    if (processingSlot !== null || isSubmittingContinue || isTransitioningRef.current) return;

    const runId = ++validationRunIdRef.current;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const allowedExts = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'];
    const allowedMimes = [
      'image/jpeg',
      'image/jpg',
      'image/pjpeg',
      'image/png',
      'image/webp',
      'image/heic',
      'image/heif',
      'image/heic-sequence',
      'image/heif-sequence',
    ];
    const isHeic = ext === 'heic' || ext === 'heif' || file.type.includes('heic') || file.type.includes('heif');
    const mimeAllowed = file.type === '' || allowedMimes.includes(file.type.toLowerCase());
    const extAllowed = allowedExts.includes(ext);
    const sizeAllowed = file.size > 0 && file.size <= 50 * 1024 * 1024;
    const startMs = Date.now();

    setProcessingSlot(slot);

    const finalizeInvalid = (errorMsg: string) => {
      if (validationRunIdRef.current !== runId) return;
      const elapsed = Date.now() - startMs;
      const wait = Math.max(0, 550 - elapsed);
      fileProcessTimerRef.current = window.setTimeout(() => {
        if (validationRunIdRef.current !== runId) return;
        fileProcessTimerRef.current = null;
        clearSlotFile(slot);
        setInvalidSlots((prev) => ({ ...prev, [slot]: true }));
        setUploadError(errorMsg);
        setProcessingSlot(null);
      }, wait);
    };

    const finalizeValid = (previewUrl: string) => {
      if (validationRunIdRef.current !== runId) {
        URL.revokeObjectURL(previewUrl);
        return;
      }
      const elapsed = Date.now() - startMs;
      const wait = Math.max(0, 550 - elapsed);
      fileProcessTimerRef.current = window.setTimeout(() => {
        if (validationRunIdRef.current !== runId) {
          URL.revokeObjectURL(previewUrl);
          return;
        }
        fileProcessTimerRef.current = null;
        previewsRef.current.push(previewUrl);
        const payload: UploadedDocFile = {
          name: file.name,
          size: file.size,
          previewUrl,
          rawFile: file,
          isHeic,
        };

        if (slot === 'front') {
          revokePreview(frontFile?.previewUrl);
          setFrontFile(payload);
        } else if (slot === 'back') {
          revokePreview(backFile?.previewUrl);
          setBackFile(payload);
        } else {
          revokePreview(passportFile?.previewUrl);
          setPassportFile(payload);
        }

        // Replacing a previously rejected side clears its individual rejection state
        setRejectedSidesState((prev) => (prev[slot] ? { ...prev, [slot]: false } : prev));
        setSubmitError(null);

        setInvalidSlots((prev) => {
          const next = { ...prev, [slot]: false };
          const stillHasInvalid = Boolean(next.front || next.back || next.passport);
          if (!stillHasInvalid) {
            setUploadError(null);
          }
          return next;
        });
        setProcessingSlot(null);
      }, wait);
    };

    if (!extAllowed || !mimeAllowed || !sizeAllowed) {
      finalizeInvalid(copy.expiredError);
      return;
    }

    const previewUrl = URL.createObjectURL(file);

    if (isHeic) {
      finalizeValid(previewUrl);
      return;
    }

    const probe = new Image();
    probe.onload = () => {
      if (probe.naturalWidth > 0 && probe.naturalHeight > 0) {
        finalizeValid(previewUrl);
      } else {
        URL.revokeObjectURL(previewUrl);
        finalizeInvalid(copy.expiredError);
      }
    };
    probe.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      finalizeInvalid(copy.expiredError);
    };
    probe.src = previewUrl;
  };

  const handleFileInputChange = (
    slot: 'front' | 'back' | 'passport',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    assignSelectedFile(slot, file);
  };

  const removeFile = (slot: 'front' | 'back' | 'passport') => {
    if (processingSlot === slot || isSubmittingContinue) return;
    clearSlotFile(slot);
    setInvalidSlots((prev) => {
      const next = { ...prev, [slot]: false };
      if (!next.front && !next.back && !next.passport) {
        setUploadError(null);
      }
      return next;
    });
  };

  const isPassportSelected = selectedDocType === 'passport';
  const adminRejectionReason =
    verificationRecord?.rejectionReason?.trim() || copy.defaultRejectionReason;

  const frontRejected = Boolean(isResubmissionMode && rejectedSidesState.front);
  const backRejected = Boolean(isResubmissionMode && rejectedSidesState.back);
  const passportRejected = Boolean(isResubmissionMode && rejectedSidesState.passport);

  const hasActiveInvalidSlot = isPassportSelected
    ? Boolean(invalidSlots.passport)
    : Boolean(invalidSlots.front || invalidSlots.back);
  const hasUnresolvedRejectedSlot = isPassportSelected
    ? passportRejected
    : Boolean(frontRejected || backRejected);

  const allRequiredUploaded = isPassportSelected
    ? Boolean(
        passportFile &&
          !hasActiveInvalidSlot &&
          !hasUnresolvedRejectedSlot &&
          !uploadError &&
          !processingSlot
      )
    : Boolean(
        frontFile &&
          backFile &&
          !hasActiveInvalidSlot &&
          !hasUnresolvedRejectedSlot &&
          !uploadError &&
          !processingSlot
      );

  const handleStartResubmission = () => {
    if (!verificationRecord || isStartingResubmit || isTransitioningRef.current) return;
    setIsStartingResubmit(true);
    resubmitBtnTimerRef.current = window.setTimeout(() => {
      resubmitBtnTimerRef.current = null;
      seedResubmissionState(verificationRecord);
      setIsStartingResubmit(false);
      navigateToPhase('upload', 'forward');
    }, 520);
  };

  const handleUploadPrimaryAction = async () => {
    if (isTransitioningRef.current || processingSlot !== null || isSubmittingContinue) return;
    setSubmitError(null);

    if (isPassportSelected) {
      if (!passportFile || invalidSlots.passport || passportRejected) {
        passportInputRef.current?.click();
        return;
      }
    } else {
      if (!frontFile || invalidSlots.front || frontRejected) {
        frontInputRef.current?.click();
        return;
      }
      if (!backFile || invalidSlots.back || backRejected) {
        backInputRef.current?.click();
        return;
      }
    }

    if (!allRequiredUploaded || !selectedDocType) return;

    if (!isCloudSignedIn) {
      setSubmitError(copy.signInRequiredMsg);
      return;
    }

    if (!onSubmitVerification) {
      setSubmitError(copy.submitFailedMsg);
      return;
    }

    setIsSubmittingContinue(true);
    try {
      const frontImageData = isPassportSelected
        ? await compressImageForFirestore(
            passportFile?.rawFile ?? null,
            passportFile?.existingDataUrl
          )
        : await compressImageForFirestore(frontFile?.rawFile ?? null, frontFile?.existingDataUrl);

      const backImageData = isPassportSelected
        ? ''
        : await compressImageForFirestore(backFile?.rawFile ?? null, backFile?.existingDataUrl);

      await onSubmitVerification({
        documentType: selectedDocType,
        frontImageData,
        backImageData,
        frontFileName: isPassportSelected
          ? passportFile?.name || 'passport.jpg'
          : frontFile?.name || 'front.jpg',
        backFileName: isPassportSelected ? '' : backFile?.name || 'back.jpg',
      });

      setIsResubmissionMode(false);
      setRejectedSidesState({});
      setIsSubmittingContinue(false);
      navigateToPhase('verifying', 'forward');
    } catch (err) {
      setIsSubmittingContinue(false);
      const code = err instanceof Error ? err.message : '';
      if (code === 'UNSUPPORTED_BROWSER_IMAGE') {
        setSubmitError(copy.heicConvertMsg);
      } else if (code === 'AUTH_REQUIRED') {
        setSubmitError(copy.signInRequiredMsg);
      } else if (code === 'ALREADY_APPROVED') {
        navigateToPhase('approved', 'forward');
      } else if (code === 'ALREADY_PENDING') {
        navigateToPhase('verifying', 'forward');
      } else {
        setSubmitError(copy.submitFailedMsg);
      }
    }
  };

  const uploadPrimaryLabel = isPassportSelected
    ? passportFile && !invalidSlots.passport && !passportRejected && !uploadError
      ? copy.continueBtn
      : copy.uploadDocBtn
    : !frontFile || invalidSlots.front || frontRejected
    ? copy.uploadFrontBtn
    : !backFile || invalidSlots.back || backRejected
    ? copy.uploadBackBtn
    : copy.continueBtn;

  const frontHasError = Boolean(
    invalidSlots.front || frontRejected || (uploadError && !frontFile && !backFile)
  );
  const backHasError = Boolean(
    invalidSlots.back || backRejected || (uploadError && !frontFile && !backFile)
  );
  const passportHasError = Boolean(
    invalidSlots.passport || passportRejected || (uploadError && !passportFile)
  );

  const hasPerSideRejectionBanner = isResubmissionMode && hasUnresolvedRejectedSlot;

  const modalHeightClass =
    phase === 'initial'
      ? 'h-[min(215px,calc(100vh-32px))]'
      : phase === 'loading' || phase === 'settling'
      ? 'h-[min(498px,calc(100vh-32px))]'
      : phase === 'verifying'
      ? 'h-[min(510px,calc(100vh-32px))]'
      : phase === 'approved'
      ? 'h-[min(510px,calc(100vh-32px))]'
      : phase === 'rejected'
      ? rejectionAccordionOpen
        ? 'h-[min(635px,calc(100vh-32px))]'
        : 'h-[min(570px,calc(100vh-32px))]'
      : phase === 'upload' && isPassportSelected
      ? uploadError || hasPerSideRejectionBanner
        ? 'h-[min(865px,calc(100vh-32px))]'
        : 'h-[min(785px,calc(100vh-32px))]'
      : phase === 'upload'
      ? hasPerSideRejectionBanner
        ? 'h-[min(845px,calc(100vh-32px))]'
        : uploadError || submitError
        ? 'h-[min(765px,calc(100vh-32px))]'
        : 'h-[min(685px,calc(100vh-32px))]'
      : phase === 'next'
      ? 'h-[min(560px,calc(100vh-32px))]'
      : 'h-[min(705px,calc(100vh-32px))]';

  const shouldStagger = phase === 'document' && shouldStaggerForm;

  return (
    <div
      className={`fixed inset-0 z-[120] bg-[#141722]/78 backdrop-blur-[4px] flex items-center justify-center p-4 ${
        isClosing ? 'iv-backdrop-out' : 'iv-backdrop-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="identity-verification-modal-title"
      onClick={handleRequestClose}
    >
      <div
        className={`w-full max-w-[490px] ${modalHeightClass} rounded-[8px] bg-[#2B3040] px-[30px] pt-[30px] pb-0 shadow-[0_26px_70px_rgba(0,0,0,0.72)] relative flex flex-col overflow-hidden transition-[height] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isClosing ? 'iv-modal-exit' : 'iv-modal-enter'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close icon matching reference video */}
        <button
          type="button"
          onClick={handleRequestClose}
          aria-label="Close"
          className="absolute top-[20px] right-[20px] w-[26px] h-[26px] rounded-[5px] flex items-center justify-center text-[#7E869E] hover:text-white hover:bg-white/10 transition-colors cursor-pointer z-10"
        >
          <X className="w-[18px] h-[18px] stroke-[2]" />
        </button>

        {/* Modal Header */}
        <div className="pb-[18px] pr-8 border-b border-dashed border-[#464E63] shrink-0">
          <h2
            id="identity-verification-modal-title"
            className="text-[19px] sm:text-[20px] font-bold text-white leading-tight tracking-[-0.01em]"
          >
            {copy.header}
          </h2>
        </div>

        {/* Phase 1: Initial blank compact modal (00:02–00:05) */}
        {phase === 'initial' && <div className="flex-1" />}

        {/* Phase 2 & 3: Centered blue circular spinner (00:06–00:11) */}
        {(phase === 'loading' || phase === 'settling') && (
          <div
            className={`flex-1 flex items-center justify-center pb-[30px] ${
              phase === 'settling' ? 'iv-fade-out' : 'iv-fade-in'
            }`}
          >
            <BlueLoadingSpinner />
          </div>
        )}

        {/* Phase 4, 5, Verifying, Rejected, Approved & Next ready view */}
        {(phase === 'document' ||
          phase === 'upload' ||
          phase === 'verifying' ||
          phase === 'rejected' ||
          phase === 'approved' ||
          phase === 'next') && (
          <div className="flex-1 flex flex-col overflow-y-auto iv-country-scroll">
            {/* Hidden real gallery/file inputs */}
            <input
              ref={frontInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
              onChange={(e) => handleFileInputChange('front', e)}
              className="hidden"
              aria-label="Upload front side"
            />
            <input
              ref={backInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
              onChange={(e) => handleFileInputChange('back', e)}
              className="hidden"
              aria-label="Upload back side"
            />
            <input
              ref={passportInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
              onChange={(e) => handleFileInputChange('passport', e)}
              className="hidden"
              aria-label="Upload passport photo page"
            />

            {/* Top bar: optional circular back arrow + Step 1/1 ring (hidden on verifying/rejected/approved) + Right-aligned EN/BN switcher */}
            <div
              className={`pt-[22px] flex items-center justify-between relative shrink-0 ${
                shouldStagger ? 'iv-stagger-up [animation-delay:0ms]' : ''
              }`}
            >
              <div className="inline-flex items-center gap-[10px] min-h-[40px]">
                {phase !== 'verifying' && phase !== 'rejected' && phase !== 'approved' && (
                  <>
                    {(phase === 'upload' || phase === 'next') && (
                      <button
                        type="button"
                        onClick={() => {
                          if (phase === 'next') navigateToPhase('upload', 'backward');
                          else if (isResubmissionMode) navigateToPhase('rejected', 'backward');
                          else navigateToPhase('document', 'backward');
                        }}
                        aria-label={copy.backBtn}
                        className="iv-back-btn-in w-[40px] h-[40px] rounded-full bg-[#1E222E] border border-[#4E576D] hover:bg-[#323A4E] active:scale-[0.94] text-white flex items-center justify-center transition-colors touch-manipulation cursor-pointer shrink-0"
                      >
                        <ChevronLeft className="w-[18px] h-[18px] stroke-[2.2]" />
                      </button>
                    )}
                    <span className="text-[14px] font-medium text-[#9CA6BD]">{copy.stepWord}</span>
                    <StepRingIndicator label="1/1" />
                  </>
                )}
              </div>

              <div className="relative" ref={langMenuRef}>
                <button
                  type="button"
                  onClick={() => setLangMenuOpen((v) => !v)}
                  aria-haspopup="listbox"
                  aria-expanded={langMenuOpen}
                  className="inline-flex items-center gap-[7px] h-[36px] px-[14px] rounded-full bg-[#1D202A]/90 border border-[#4B5368] hover:border-[#6B7691] text-white text-[13.5px] font-medium transition-colors cursor-pointer"
                >
                  <Globe className="w-[16px] h-[16px] text-[#DCE3F2] stroke-[1.9]" />
                  <span>{copy.code}</span>
                </button>

                {langMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Select modal language"
                    className="absolute right-0 top-[calc(100%+6px)] z-30 w-[148px] rounded-[8px] bg-[#1F2433] border border-[#3F4860] shadow-[0_14px_30px_rgba(0,0,0,0.58)] py-1 overflow-hidden"
                  >
                    {(['en', 'bn'] as ModalLang[]).map((option) => {
                      const isSelected = lang === option;
                      const optCopy = IDENTITY_MODAL_COPY[option];
                      return (
                        <button
                          key={option}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setLang(option);
                            setLangMenuOpen(false);
                          }}
                          className={`w-full px-3.5 py-2 text-left text-[13px] flex items-center justify-between transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#2B364E] text-white font-semibold'
                              : 'text-[#C8D0E4] hover:bg-[#272D3F] hover:text-white'
                          }`}
                        >
                          <span>
                            {optCopy.label} ({optCopy.code})
                          </span>
                          {isSelected && (
                            <Check className="w-[14px] h-[14px] text-[#1D82FF] stroke-[2.8]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {phase === 'document' && (
              <div className={`w-full max-w-[349px] mx-auto pt-[26px] flex flex-col ${stepAnimClass}`}>
                <h3
                  className={`text-[22px] sm:text-[23px] font-bold text-white leading-[1.28] tracking-[-0.015em] ${
                    shouldStagger ? 'iv-stagger-up [animation-delay:45ms]' : ''
                  }`}
                >
                  {copy.docTitle}
                </h3>

                {/* Issuing country selector row */}
                <div
                  className={`mt-[26px] ${
                    shouldStagger ? 'iv-stagger-up [animation-delay:95ms]' : ''
                  }`}
                >
                  <div className="text-[14.5px] font-medium text-[#D5DCEE]">
                    {copy.issuingCountry} <span className="text-[#EE5253]">*</span>
                  </div>
                  <button
                    type="button"
                    onClick={openCountrySheet}
                    className="mt-[10px] w-full flex items-center justify-between gap-3 py-[10px] px-2 -mx-2 rounded-[6px] hover:bg-white/[0.04] transition-colors cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-[12px] min-w-0">
                      <CountryFlag country={selectedCountry} />
                      <span className="text-[15.5px] font-medium text-white truncate">
                        {selectedCountry.name}
                      </span>
                    </span>
                    <ChevronDown className="w-[17px] h-[17px] text-[#C6CFE3] shrink-0" />
                  </button>
                </div>

                {/* Document type radio list */}
                <div className="mt-[24px]">
                  <div
                    className={`text-[14.5px] font-medium text-[#D5DCEE] mb-[8px] ${
                      shouldStagger ? 'iv-stagger-up [animation-delay:135ms]' : ''
                    }`}
                  >
                    {copy.documentType} <span className="text-[#EE5253]">*</span>
                  </div>

                  <div className="flex flex-col" role="radiogroup" aria-label={copy.documentType}>
                    {DOCUMENT_TYPE_ORDER.map((docId) => {
                      const isSelected = selectedDocType === docId;
                      return (
                        <button
                          key={docId}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => {
                            setSelectedDocType(docId);
                            setShowDocWarning(false);
                          }}
                          className={`w-full flex items-center justify-between gap-3 py-[11px] px-2 -mx-2 rounded-[6px] hover:bg-white/[0.04] transition-colors cursor-pointer text-left ${
                            shouldStagger ? `iv-stagger-up ${DOC_ROW_STAGGER_CLASSES[docId]}` : ''
                          }`}
                        >
                          <span className="text-[15.5px] font-normal text-white">
                            {copy.docTypes[docId]}
                          </span>
                          <span
                            className={`w-[22px] h-[22px] rounded-full border shrink-0 flex items-center justify-center transition-all duration-150 ${
                              isSelected
                                ? 'bg-[#1673F5] border-[#1673F5] shadow-[0_0_0_2px_rgba(22,115,245,0.22)]'
                                : 'bg-[#1B1F2B] border-[#616A80]'
                            }`}
                          >
                            {isSelected && (
                              <span className="iv-radio-dot-active w-[8px] h-[8px] rounded-full bg-white" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  className={`mt-[22px] text-[13px] text-[#9EA7BC] ${
                    shouldStagger ? 'iv-stagger-up [animation-delay:425ms]' : ''
                  }`}
                >
                  <span className="text-[#EE5253] mr-1">*</span>
                  {copy.requiredFields}
                </div>

                {showDocWarning && (
                  <p className="mt-[8px] text-[12px] text-[#FF887A] font-medium">
                    {copy.docRequired}
                  </p>
                )}

                <button
                  type="button"
                  disabled={!selectedDocType}
                  aria-disabled={!selectedDocType}
                  onClick={handleContinueDocument}
                  className={`mt-[12px] w-full h-[46px] rounded-[6px] text-[15px] font-medium transition-all duration-150 touch-manipulation ${
                    selectedDocType
                      ? 'bg-[#0C74E4] hover:bg-[#1982F0] active:scale-[0.985] text-white shadow-[0_2px_10px_rgba(12,116,228,0.24)] cursor-pointer'
                      : 'bg-[#0C5CA8]/55 text-white/65 cursor-not-allowed'
                  } ${shouldStagger ? 'iv-stagger-up [animation-delay:465ms]' : ''}`}
                >
                  {copy.continueBtn}
                </button>
              </div>
            )}

            {phase === 'upload' && selectedDocType && (
              <div className={`w-full max-w-[354px] mx-auto pt-[20px] flex flex-col ${stepAnimClass}`}>
                {isPassportSelected && (
                  <div
                    onClick={() => passportInputRef.current?.click()}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        passportInputRef.current?.click();
                      }
                    }}
                  >
                    <PassportIllustration />
                  </div>
                )}

                <h3 className="text-[23px] sm:text-[24px] font-bold text-white leading-[1.2] tracking-[-0.015em]">
                  {copy.uploadTitle}
                </h3>
                <p className="mt-[8px] text-[14px] sm:text-[14.5px] leading-[1.42] text-[#D7DFEE]">
                  {copy.uploadSubtitle}
                </p>

                {/* Document type summary + edit pencil icon (Screenshot 1) or rounded summary box (Screenshot 2) */}
                <div className="mt-[18px]">
                  <div className="text-[14.5px] font-medium text-[#D7DFEE]">
                    {copy.documentType}
                  </div>
                  {allRequiredUploaded ? (
                    <div className="mt-[10px] rounded-[6px] bg-[#343A4B]/80 px-[12px] py-[11px] flex items-center gap-[12px] min-w-0">
                      <CountryFlag country={selectedCountry} />
                      <span className="text-[15.5px] font-medium text-[#BFC8DC] truncate">
                        {copy.docTypes[selectedDocType]}
                      </span>
                    </div>
                  ) : (
                    <div className="mt-[10px] flex items-center justify-between gap-2">
                      <span className="flex items-center gap-[12px] min-w-0">
                        <CountryFlag country={selectedCountry} />
                        <span className="text-[15.5px] font-medium text-white truncate">
                          {copy.docTypes[selectedDocType]}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => navigateToPhase('document', 'backward')}
                        aria-label="Change document type"
                        className="w-[30px] h-[30px] rounded-[6px] flex items-center justify-center text-white hover:bg-white/12 active:scale-[0.92] transition-all touch-manipulation cursor-pointer shrink-0"
                      >
                        <Pencil className="w-[15px] h-[15px] stroke-[2.2]" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Upload Dropzone Cards + Per-Side Rejection Alert Banners (00:33-00:43) */}
                <div className="mt-[14px] flex flex-col gap-[12px]">
                  {isPassportSelected ? (
                    <div className="flex flex-col gap-[8px]">
                      <UploadDropzoneCard
                        title={copy.passportPhotoPage}
                        chooseWord={copy.chooseWord}
                        orDragDrop={copy.orDragDrop}
                        uploadedLabel={copy.uploadedLabel}
                        processingLabel={copy.processingLabel}
                        removeFileLabel={copy.removeFile}
                        file={passportFile}
                        processing={processingSlot === 'passport'}
                        hasError={passportHasError}
                        onTriggerPick={() => passportInputRef.current?.click()}
                        onFileDrop={(f) => assignSelectedFile('passport', f)}
                        onRemove={() => removeFile('passport')}
                        onPreview={
                          passportFile
                            ? () =>
                                setLightboxPreview({
                                  title: copy.passportPhotoPage,
                                  url: passportFile.previewUrl,
                                })
                            : undefined
                        }
                      />
                      {passportRejected && (
                        <div
                          role="alert"
                          className="rounded-[6px] bg-[#382C34] border border-[#5B3C43] px-[14px] py-[12px] flex items-start gap-[10px] iv-fade-in"
                        >
                          <AlertCircle className="w-[17px] h-[17px] text-[#E65D49] shrink-0 mt-[2px] stroke-[2]" />
                          <div className="min-w-0 text-[13px] leading-[1.42]">
                            <p className="text-[#E6ECF8]">{adminRejectionReason}</p>
                            <button
                              type="button"
                              onClick={() => setGuidelinesOpen(true)}
                              className="mt-[5px] text-[#1A84FF] hover:text-[#4EA0FF] hover:underline font-medium transition-colors cursor-pointer"
                            >
                              {copy.viewGuidelines}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col gap-[8px]">
                        <UploadDropzoneCard
                          title={copy.frontSide}
                          chooseWord={copy.chooseWord}
                          orDragDrop={copy.orDragDrop}
                          uploadedLabel={copy.uploadedLabel}
                          processingLabel={copy.processingLabel}
                          removeFileLabel={copy.removeFile}
                          file={frontFile}
                          processing={processingSlot === 'front'}
                          hasError={frontHasError}
                          onTriggerPick={() => frontInputRef.current?.click()}
                          onFileDrop={(f) => assignSelectedFile('front', f)}
                          onRemove={() => removeFile('front')}
                          onPreview={
                            frontFile
                              ? () =>
                                  setLightboxPreview({
                                    title: copy.frontSide,
                                    url: frontFile.previewUrl,
                                  })
                              : undefined
                          }
                        />
                        {frontRejected && (
                          <div
                            role="alert"
                            className="rounded-[6px] bg-[#382C34] border border-[#5B3C43] px-[14px] py-[12px] flex items-start gap-[10px] iv-fade-in"
                          >
                            <AlertCircle className="w-[17px] h-[17px] text-[#E65D49] shrink-0 mt-[2px] stroke-[2]" />
                            <div className="min-w-0 text-[13px] leading-[1.42]">
                              <p className="text-[#E6ECF8]">{adminRejectionReason}</p>
                              <button
                                type="button"
                                onClick={() => setGuidelinesOpen(true)}
                                className="mt-[5px] text-[#1A84FF] hover:text-[#4EA0FF] hover:underline font-medium transition-colors cursor-pointer"
                              >
                                {copy.viewGuidelines}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-[8px]">
                        <UploadDropzoneCard
                          title={copy.backSide}
                          chooseWord={copy.chooseWord}
                          orDragDrop={copy.orDragDrop}
                          uploadedLabel={copy.uploadedLabel}
                          processingLabel={copy.processingLabel}
                          removeFileLabel={copy.removeFile}
                          file={backFile}
                          processing={processingSlot === 'back'}
                          hasError={backHasError}
                          onTriggerPick={() => backInputRef.current?.click()}
                          onFileDrop={(f) => assignSelectedFile('back', f)}
                          onRemove={() => removeFile('back')}
                          onPreview={
                            backFile
                              ? () =>
                                  setLightboxPreview({
                                    title: copy.backSide,
                                    url: backFile.previewUrl,
                                  })
                              : undefined
                          }
                        />
                        {backRejected && (
                          <div
                            role="alert"
                            className="rounded-[6px] bg-[#382C34] border border-[#5B3C43] px-[14px] py-[12px] flex items-start gap-[10px] iv-fade-in"
                          >
                            <AlertCircle className="w-[17px] h-[17px] text-[#E65D49] shrink-0 mt-[2px] stroke-[2]" />
                            <div className="min-w-0 text-[13px] leading-[1.42]">
                              <p className="text-[#E6ECF8]">{adminRejectionReason}</p>
                              <button
                                type="button"
                                onClick={() => setGuidelinesOpen(true)}
                                className="mt-[5px] text-[#1A84FF] hover:text-[#4EA0FF] hover:underline font-medium transition-colors cursor-pointer"
                              >
                                {copy.viewGuidelines}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Inline Invalid Document Error Alert matching Screenshot 1 */}
                {uploadError && (
                  <div
                    role="alert"
                    className="mt-[14px] rounded-[6px] bg-[#382C34] border border-[#5B3C43] px-[14px] py-[13px] flex items-start gap-[10px] iv-fade-in"
                  >
                    <AlertCircle className="w-[18px] h-[18px] text-[#E65D49] shrink-0 mt-[2px] stroke-[2]" />
                    <div className="min-w-0 text-[13.5px] leading-[1.42]">
                      <p className="text-[#E6ECF8]">{uploadError}</p>
                      <button
                        type="button"
                        onClick={() => setGuidelinesOpen(true)}
                        className="mt-[6px] text-[#1A84FF] hover:text-[#4EA0FF] hover:underline font-medium transition-colors cursor-pointer"
                      >
                        {copy.viewGuidelines}
                      </button>
                    </div>
                  </div>
                )}

                {/* Submission / Auth error banner */}
                {submitError && (
                  <div
                    role="alert"
                    className="mt-[12px] rounded-[6px] bg-[#382C34] border border-[#5B3C43] px-[14px] py-[12px] flex flex-col gap-2 iv-fade-in"
                  >
                    <div className="flex items-start gap-[10px] text-[13px] text-[#FFD0C9] leading-[1.4]">
                      <AlertCircle className="w-[17px] h-[17px] text-[#E65D49] shrink-0 mt-[2px]" />
                      <span>{submitError}</span>
                    </div>
                    {!isCloudSignedIn && onRequestGoogleSignIn && (
                      <button
                        type="button"
                        onClick={onRequestGoogleSignIn}
                        className="self-start ml-[27px] h-[32px] px-3 rounded-[5px] bg-[#1A84FF] hover:bg-[#3293FF] text-white text-[12px] font-bold cursor-pointer transition-colors"
                      >
                        {copy.signInGoogleBtn}
                      </button>
                    )}
                  </div>
                )}

                <p className="mt-[14px] text-center text-[13px] sm:text-[13.5px] text-[#A2ACC2]">
                  {copy.fileFormatNote}
                </p>

                <div className="mt-[18px] text-[13px] text-[#A2ACC2]">
                  <span className="text-[#EE5253] mr-1">*</span>
                  {copy.requiredFields}
                </div>

                <button
                  type="button"
                  disabled={processingSlot !== null || isSubmittingContinue}
                  aria-busy={isSubmittingContinue}
                  onClick={() => void handleUploadPrimaryAction()}
                  className={`mt-[10px] w-full h-[46px] rounded-[6px] text-white text-[15px] font-medium transition-all duration-150 touch-manipulation flex items-center justify-center gap-2 ${
                    processingSlot !== null || isSubmittingContinue
                      ? 'bg-[#0B73E0]/75 cursor-wait'
                      : 'bg-[#0B73E0] hover:bg-[#1982F0] active:scale-[0.985] shadow-[0_2px_10px_rgba(11,115,224,0.22)] cursor-pointer'
                  }`}
                >
                  {isSubmittingContinue ? (
                    <span className="iv-dot-loader" aria-label="Submitting">
                      <span />
                      <span />
                      <span />
                    </span>
                  ) : (
                    <span>{uploadPrimaryLabel}</span>
                  )}
                </button>
              </div>
            )}

            {/* VERIFYING YOUR ID SCREEN (Reference Video 00:15–00:19) */}
            {phase === 'verifying' && (
              <div
                className={`w-full max-w-[356px] mx-auto flex-1 flex flex-col items-center justify-center text-center pt-[24px] pb-[12px] ${stepAnimClass}`}
              >
                <VerifyingIdIllustration />
                <h3 className="mt-[26px] text-[24px] sm:text-[25px] font-bold text-white leading-tight tracking-[-0.015em]">
                  {copy.verifyingTitle}
                </h3>
                <p className="mt-[12px] text-[14.5px] leading-[1.48] text-[#BFC8DC] max-w-[300px]">
                  {copy.verifyingSubtitle}
                </p>
              </div>
            )}

            {/* ALMOST THERE! REJECTION / NEEDS RESUBMISSION SCREEN (Reference Video 00:20–00:32) */}
            {phase === 'rejected' && (
              <div className={`w-full max-w-[356px] mx-auto pt-[32px] flex flex-col ${stepAnimClass}`}>
                <h3 className="text-[24px] sm:text-[25px] font-bold text-white leading-[1.2] tracking-[-0.015em]">
                  {copy.rejectedTitle}
                </h3>
                <p className="mt-[12px] text-[14.5px] leading-[1.45] text-[#CBD3E6]">
                  {copy.rejectedSubtitle}
                </p>

                <div className="mt-[26px] text-[14px] font-medium text-[#A2ACC2]">
                  {copy.needsResubmission}
                </div>

                {/* Expandable Identity document accordion card */}
                <div className="mt-[10px] rounded-[8px] bg-[#222634] border border-[#3E475F] overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={rejectionAccordionOpen}
                    onClick={() => setRejectionAccordionOpen((v) => !v)}
                    className="w-full px-[16px] py-[14px] flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <span className="text-[15.5px] font-bold text-white">
                      {copy.identityDocLabel}
                    </span>
                    {rejectionAccordionOpen ? (
                      <ChevronUp className="w-[18px] h-[18px] text-[#C8D0E5] shrink-0" />
                    ) : (
                      <ChevronDown className="w-[18px] h-[18px] text-[#C8D0E5] shrink-0" />
                    )}
                  </button>

                  <div className="px-[16px] pb-[15px]">
                    <p
                      className={`text-[13.5px] leading-[1.46] text-[#BFC8DC] ${
                        rejectionAccordionOpen ? '' : 'truncate'
                      }`}
                    >
                      {adminRejectionReason}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isStartingResubmit}
                  aria-busy={isStartingResubmit}
                  onClick={handleStartResubmission}
                  className={`mt-[26px] w-full h-[46px] rounded-[6px] text-white text-[15px] font-medium transition-all duration-150 touch-manipulation flex items-center justify-center ${
                    isStartingResubmit
                      ? 'bg-[#0B73E0]/80 cursor-wait'
                      : 'bg-[#0B73E0] hover:bg-[#1982F0] active:scale-[0.985] shadow-[0_2px_10px_rgba(11,115,224,0.22)] cursor-pointer'
                  }`}
                >
                  {isStartingResubmit ? (
                    <span className="iv-dot-loader" aria-label="Starting resubmission">
                      <span />
                      <span />
                      <span />
                    </span>
                  ) : (
                    <span>{copy.startResubmissionBtn}</span>
                  )}
                </button>
              </div>
            )}

            {/* IDENTITY VERIFICATION COMPLETE (ADMIN APPROVED) */}
            {phase === 'approved' && (
              <div
                className={`w-full max-w-[356px] mx-auto flex-1 flex flex-col items-center justify-center text-center pt-[22px] pb-[8px] ${stepAnimClass}`}
              >
                <VerificationSuccessIcon />
                <h3 className="mt-[22px] text-[22px] sm:text-[23px] font-bold text-white leading-[1.24] tracking-[-0.01em]">
                  {copy.approvedTitle}
                </h3>
                <p className="mt-[10px] text-[14px] leading-[1.48] text-[#C8D0E5] max-w-[310px]">
                  {copy.approvedCongrats}
                </p>
                <p className="mt-[4px] text-[13.5px] leading-[1.48] text-[#9EA8C2]">
                  {copy.approvedDoneLine}
                </p>
                {verificationRecord && (
                  <div className="mt-[16px] inline-flex items-center gap-2 px-3.5 py-2 rounded-[6px] bg-[#132920] border border-[#0FAF59]/50 text-[12.5px] text-[#5EF0A0] font-semibold">
                    <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                    <span>
                      {copy.completedOnLabel}:{' '}
                      {formatCompletedDate(verificationRecord.reviewedAtMs)}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleRequestClose}
                  className="mt-[24px] w-full h-[46px] rounded-[6px] bg-[#0B73E0] hover:bg-[#1982F0] active:scale-[0.985] text-white text-[15px] font-medium transition-all cursor-pointer"
                >
                  {copy.continueBtn}
                </button>
              </div>
            )}

            {phase === 'next' && (
              <div className={`w-full max-w-[349px] mx-auto pt-[54px] flex flex-col text-center ${stepAnimClass}`}>
                <div className="w-12 h-12 rounded-full bg-[#1673F5]/20 border border-[#1673F5]/50 text-[#3B92FF] flex items-center justify-center mx-auto mb-4">
                  <Check className="w-6 h-6 stroke-[2.8]" />
                </div>
                <h3 className="text-[20px] font-bold text-white leading-snug">
                  {copy.nextPlaceholderTitle}
                </h3>
                <p className="mt-2.5 text-[13.5px] leading-[1.55] text-[#C2CADF]">
                  {copy.nextPlaceholderBody}
                </p>
                {selectedDocType && (
                  <div className="mt-4 flex flex-col gap-2">
                    <div className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-[6px] bg-[#1E2332] border border-[#3B445C] text-[12.5px] text-[#DCE3F2]">
                      <CountryFlag country={selectedCountry} />
                      <span>
                        {copy.selectedSummary}{' '}
                        <strong className="text-white">{selectedCountry.name}</strong> •{' '}
                        <strong className="text-white">{copy.docTypes[selectedDocType]}</strong>
                      </span>
                    </div>
                    <div className="flex items-center justify-center gap-2">
                      {isPassportSelected && passportFile && (
                        <img
                          src={passportFile.previewUrl}
                          alt={copy.passportPhotoPage}
                          className="w-[74px] h-[52px] rounded-[5px] object-cover border border-[#48526B]"
                        />
                      )}
                      {!isPassportSelected && frontFile && (
                        <img
                          src={frontFile.previewUrl}
                          alt={copy.frontSide}
                          className="w-[74px] h-[52px] rounded-[5px] object-cover border border-[#48526B]"
                        />
                      )}
                      {!isPassportSelected && backFile && (
                        <img
                          src={backFile.previewUrl}
                          alt={copy.backSide}
                          className="w-[74px] h-[52px] rounded-[5px] object-cover border border-[#48526B]"
                        />
                      )}
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => navigateToPhase('upload', 'backward')}
                  className="mt-6 w-full h-[44px] rounded-[6px] bg-[#3E475F] hover:bg-[#4B5571] active:scale-[0.985] text-white text-[14px] font-medium transition-all duration-150 touch-manipulation cursor-pointer"
                >
                  {copy.backBtn}
                </button>
              </div>
            )}

            {/* Footer matching exact uploaded Powered by sumsub logo */}
            <div
              className={`mt-auto pt-[26px] pb-[18px] flex items-center justify-center select-none shrink-0 ${
                shouldStagger ? 'iv-stagger-up [animation-delay:505ms]' : ''
              }`}
            >
              <img
                src="/assets/icons/powered_by_sumsub.png"
                alt="Powered by sumsub"
                className="h-[13px] w-auto object-contain select-none"
                draggable={false}
              />
            </div>
          </div>
        )}

        {/* In-modal Document Lightbox Preview (Reference Video 00:05–00:08) */}
        {lightboxPreview && (
          <div
            className="absolute inset-0 z-50 bg-[#1B1F2B]/98 backdrop-blur-[3px] flex flex-col p-[24px] iv-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={lightboxPreview.title}
            onClick={() => setLightboxPreview(null)}
          >
            <div
              className="flex items-center justify-between gap-3 pb-[14px] border-b border-dashed border-[#464E63] shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-[17px] font-bold text-white truncate">
                {lightboxPreview.title}
              </h3>
              <button
                type="button"
                onClick={() => setLightboxPreview(null)}
                aria-label="Close preview"
                className="w-[28px] h-[28px] rounded-[5px] flex items-center justify-center text-[#9EA7BC] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-[18px] h-[18px] stroke-[2.2]" />
              </button>
            </div>
            <div
              className="flex-1 flex items-center justify-center py-5 min-h-0"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={lightboxPreview.url}
                alt={lightboxPreview.title}
                className="max-h-full max-w-full rounded-[8px] object-contain shadow-[0_14px_38px_rgba(0,0,0,0.65)]"
              />
            </div>
          </div>
        )}

        {/* In-modal Document Upload Guidelines overlay */}
        {guidelinesOpen && (
          <div
            className="absolute inset-0 z-40 bg-[#1B1F2B]/96 backdrop-blur-[2px] flex flex-col p-[26px] iv-fade-in"
            role="dialog"
            aria-modal="true"
            aria-labelledby="doc-guidelines-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-[16px] border-b border-dashed border-[#464E63]">
              <h3
                id="doc-guidelines-title"
                className="text-[18px] font-bold text-white leading-snug"
              >
                {copy.guidelinesTitle}
              </h3>
              <button
                type="button"
                onClick={() => setGuidelinesOpen(false)}
                aria-label="Close guidelines"
                className="w-[28px] h-[28px] rounded-[5px] flex items-center justify-center text-[#9EA7BC] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-[18px] h-[18px] stroke-[2.2]" />
              </button>
            </div>

            <ul className="mt-[18px] flex-1 overflow-y-auto iv-country-scroll space-y-[12px] pr-1">
              {copy.guidelinesItems.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-[10px] text-[13.5px] leading-[1.48] text-[#D7DFEE]"
                >
                  <span className="mt-[7px] w-[5px] h-[5px] rounded-full bg-[#1A84FF] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => setGuidelinesOpen(false)}
              className="mt-[18px] w-full h-[44px] rounded-[6px] bg-[#0B73E0] hover:bg-[#1982F0] active:scale-[0.985] text-white text-[14.5px] font-medium transition-all cursor-pointer shrink-0"
            >
              {copy.guidelinesClose}
            </button>
          </div>
        )}

        {/* Select country bottom-sheet overlay matching reference video (00:18–00:21) */}
        {countrySheetMounted && (
          <div
            className={`absolute inset-0 z-40 bg-[#0F131D]/55 flex flex-col justify-end ${
              countrySheetClosing ? 'iv-fade-out' : 'iv-fade-in'
            }`}
            onClick={closeCountrySheet}
          >
            <div
              className={`w-full h-[80%] rounded-t-[20px] bg-[#252A38] border-t border-white/10 shadow-[0_-18px_46px_rgba(0,0,0,0.55)] flex flex-col px-[24px] pt-[24px] pb-[10px] ${
                countrySheetClosing ? 'iv-sheet-down' : 'iv-sheet-up'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 shrink-0">
                <h3 className="text-[21px] font-bold text-white tracking-[-0.01em]">
                  {copy.selectCountryTitle}
                </h3>
                <button
                  type="button"
                  onClick={closeCountrySheet}
                  aria-label="Close country selector"
                  className="w-[28px] h-[28px] rounded-[6px] flex items-center justify-center text-[#E2E8F5] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-[18px] h-[18px] stroke-[2.2]" />
                </button>
              </div>

              {/* Search box */}
              <div className="mt-[18px] h-[46px] px-[14px] rounded-[8px] bg-[#1F2432] border border-[#92AAD0]/75 focus-within:border-[#6EA8FE] flex items-center gap-[10px] shrink-0">
                <Search className="w-[17px] h-[17px] text-[#B8C2D8] shrink-0" />
                <input
                  ref={countrySearchRef}
                  type="text"
                  value={countryQuery}
                  onChange={(e) => setCountryQuery(e.target.value)}
                  placeholder={copy.searchPlaceholder}
                  className="w-full bg-transparent text-[15px] text-white placeholder-[#9EA7BC] focus:outline-none"
                />
                {countryQuery && (
                  <button
                    type="button"
                    onClick={() => setCountryQuery('')}
                    aria-label="Clear search"
                    className="text-[#9EA7BC] hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Scrollable alphabetical country list with crisp video-matched hover highlight */}
              <div className="mt-[12px] flex-1 overflow-y-auto iv-country-scroll -mx-2 px-2">
                {filteredCountries.length === 0 ? (
                  <div className="py-10 text-center text-[14px] text-[#9EA7BC]">
                    {copy.noCountryFound}
                  </div>
                ) : (
                  <div className="flex flex-col gap-[1px] pb-3">
                    {filteredCountries.map((country) => {
                      const isCurrent = country.code === selectedCountry.code;
                      return (
                        <button
                          key={country.code}
                          type="button"
                          onClick={() => {
                            setSelectedCountry(country);
                            closeCountrySheet();
                          }}
                          className={`w-full flex items-center gap-[14px] px-2.5 py-[12px] rounded-[4px] text-left transition-colors duration-100 cursor-pointer ${
                            isCurrent
                              ? 'bg-[#363E52] hover:bg-[#4A5368] text-white'
                              : 'text-white hover:bg-[#4A5368]'
                          }`}
                        >
                          <CountryFlag country={country} />
                          <span className="text-[15.5px] font-medium truncate flex-1">
                            {country.name}
                          </span>
                          {isCurrent && (
                            <Check className="w-[15px] h-[15px] text-[#288CFF] stroke-[2.8] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};


