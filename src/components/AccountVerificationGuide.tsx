import React from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Globe,
  Pencil,
  Search,
  X,
} from 'lucide-react';
import {
  VERIFICATION_COUNTRIES,
  VerificationCountry,
  findVerificationCountry,
} from '../data/verificationCountries';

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

export const VerifyAccountIntroModal: React.FC<VerifyAccountIntroModalProps> = ({
  open,
  onStart,
  onLater,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[110] bg-[#10141F]/75 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-account-title"
      onClick={onLater}
    >
      <div
        className="w-full max-w-[480px] rounded-[10px] bg-[#2B3040] p-[30px] shadow-[0_24px_64px_rgba(0,0,0,0.65)] relative flex flex-col items-center text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onLater}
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
            onClick={onStart}
            className="w-full h-[44px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.99] transition-all text-white text-[14px] font-bold cursor-pointer"
          >
            Start verification
          </button>
          <button
            type="button"
            onClick={onLater}
            className="w-full h-[44px] rounded-[6px] bg-[#586077] hover:bg-[#666F88] active:scale-[0.99] transition-all text-white text-[14px] font-bold cursor-pointer"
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
      className={`w-[272px] max-w-[calc(100vw-32px)] rounded-[8px] bg-[#4A556E] px-[18px] py-[16px] text-white shadow-[0_18px_40px_rgba(0,0,0,0.58)] relative z-[105] ${className}`}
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
          className={`w-[30px] h-[30px] rounded-[4px] bg-[#5E6A85] flex items-center justify-center transition-colors shrink-0 ${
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
          className={`w-[30px] h-[30px] rounded-[4px] bg-[#5E6A85] flex items-center justify-center transition-colors shrink-0 ${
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

interface IdentityVerificationModalProps {
  open: boolean;
  initialCountry?: string;
  onClose: () => void;
}

type ModalLang = 'en' | 'bn';
type DocumentTypeId =
  | 'identity_card'
  | 'national_id'
  | 'passport'
  | 'residence_permit'
  | 'driving_license';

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
    uploadedLabel: string;
    removeFile: string;
    nextPlaceholderTitle: string;
    nextPlaceholderBody: string;
    selectedSummary: string;
    backBtn: string;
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
    uploadedLabel: 'Uploaded',
    removeFile: 'Remove',
    nextPlaceholderTitle: 'Documents attached locally',
    nextPlaceholderBody: 'Your selected image(s) are ready for the next verification step.',
    selectedSummary: 'Selected:',
    backBtn: 'Back',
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
    uploadedLabel: 'আপলোড সম্পন্ন',
    removeFile: 'মুছুন',
    nextPlaceholderTitle: 'ডকুমেন্ট জমা দেওয়ার জন্য প্রস্তুত',
    nextPlaceholderBody: 'আপনার ছবি সফলভাবে যুক্ত হয়েছে। পরবর্তী ধাপ এখান থেকে শুরু হবে।',
    selectedSummary: 'নির্বাচিত:',
    backBtn: 'পিছনে যান',
  },
};

const DOCUMENT_TYPE_ORDER: DocumentTypeId[] = [
  'identity_card',
  'national_id',
  'passport',
  'residence_permit',
  'driving_license',
];

type ModalPhase = 'initial' | 'loading' | 'settling' | 'document' | 'upload' | 'next';

interface UploadedDocFile {
  name: string;
  size: number;
  previewUrl: string;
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
  removeFileLabel: string;
  file: UploadedDocFile | null;
  onTriggerPick: () => void;
  onFileDrop: (file: File) => void;
  onRemove: () => void;
}

const UploadDropzoneCard: React.FC<UploadDropzoneCardProps> = ({
  title,
  chooseWord,
  orDragDrop,
  uploadedLabel,
  removeFileLabel,
  file,
  onTriggerPick,
  onFileDrop,
  onRemove,
}) => {
  const [dragActive, setDragActive] = React.useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) onFileDrop(dropped);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onTriggerPick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTriggerPick();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
      className={`w-full rounded-[6px] border border-dashed p-[12px] flex items-center gap-[14px] transition-all duration-150 active:scale-[0.992] touch-manipulation cursor-pointer select-none ${
        dragActive
          ? 'bg-[#1D2B42] border-[#2685F6] shadow-[0_0_0_1px_rgba(38,133,246,0.3)]'
          : file
          ? 'bg-[#1C2637] border-[#0FAF59]/75 hover:border-[#14C467] hover:bg-[#1E2B3D]'
          : 'bg-[#1E222D] border-[#5D667B] hover:border-[#2C88F7] hover:bg-[#23293A]'
      }`}
    >
      <div className="w-[66px] h-[62px] rounded-[6px] bg-[#2D3241] flex items-center justify-center shrink-0 overflow-hidden relative">
        {file ? (
          <img
            src={file.previewUrl}
            alt={title}
            className="w-full h-full object-cover"
          />
        ) : (
          <CloudUpload className="w-[26px] h-[26px] text-[#DCE4F5] stroke-[1.9]" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-[15px] font-bold text-white leading-tight flex items-center gap-1">
          <span>{title}</span>
          <span className="text-[#EE5253]">*</span>
        </div>

        {file ? (
          <div className="mt-[4px] flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#18C96A] shrink-0">
              <Check className="w-3.5 h-3.5 stroke-[2.8]" />
              {uploadedLabel}:
            </span>
            <span className="text-[12.5px] text-[#D8E0F0] truncate">{file.name}</span>
          </div>
        ) : (
          <div className="mt-[4px] text-[13.5px] text-[#DCE3F2] leading-snug">
            <span className="text-[#2280FF] font-medium">{chooseWord}</span> {orDragDrop}
          </div>
        )}
      </div>

      {file && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={removeFileLabel}
          title={removeFileLabel}
          className="w-[26px] h-[26px] rounded-[5px] flex items-center justify-center text-[#9EA8BE] hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4 stroke-[2.2]" />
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

export const IdentityVerificationModal: React.FC<IdentityVerificationModalProps> = ({
  open,
  initialCountry,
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
  const isTransitioningRef = React.useRef(false);
  const previewsRef = React.useRef<string[]>([]);

  const revokePreview = React.useCallback((url?: string | null) => {
    if (!url) return;
    URL.revokeObjectURL(url);
    previewsRef.current = previewsRef.current.filter((item) => item !== url);
  }, []);

  const revokeAllPreviews = React.useCallback(() => {
    previewsRef.current.forEach((url) => URL.revokeObjectURL(url));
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

  // Exact video timing sequence when modal opens
  React.useEffect(() => {
    if (!open) {
      clearStepTimers();
      setIsClosing(false);
      setLangMenuOpen(false);
      setShowDocWarning(false);
      setCountrySheetMounted(false);
      setCountrySheetClosing(false);
      setCountryQuery('');
      setUploadError(null);
      setStepAnimClass('');
      setFrontFile(null);
      setBackFile(null);
      setPassportFile(null);
      revokeAllPreviews();
      setPhase('initial');
      setShouldStaggerForm(false);
      return undefined;
    }

    clearStepTimers();
    setIsClosing(false);
    setLangMenuOpen(false);
    setShowDocWarning(false);
    setCountrySheetMounted(false);
    setCountrySheetClosing(false);
    setCountryQuery('');
    setSelectedDocType(null);
    setUploadError(null);
    setStepAnimClass('');
    setFrontFile(null);
    setBackFile(null);
    setPassportFile(null);
    revokeAllPreviews();
    setSelectedCountry(findVerificationCountry(initialCountry || 'Bangladesh'));
    setPhase('initial');
    setShouldStaggerForm(false);

    // 00:02–00:05 compact modal -> 00:06 blue spinner -> 00:09 fade out -> 00:12 staggered form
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
  }, [open, initialCountry, clearStepTimers, revokeAllPreviews]);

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

  // Escape key closes topmost layer cleanly (country sheet -> language menu -> modal)
  React.useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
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
  }, [open, countrySheetMounted, countrySheetClosing, langMenuOpen, isClosing, onClose]);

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

  const navigateToPhase = (target: 'document' | 'upload' | 'next', direction: 'forward' | 'backward') => {
    if (isTransitioningRef.current || target === phase) return;
    clearStepTimers();
    isTransitioningRef.current = true;
    setLangMenuOpen(false);
    setUploadError(null);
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

  const assignSelectedFile = (slot: 'front' | 'back' | 'passport', file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const allowedExts = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'];
    if (!file.type.startsWith('image/') && !allowedExts.includes(ext)) {
      setUploadError(copy.invalidFileType);
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setUploadError(copy.fileTooLarge);
      return;
    }
    setUploadError(null);
    const previewUrl = URL.createObjectURL(file);
    previewsRef.current.push(previewUrl);
    const payload: UploadedDocFile = {
      name: file.name,
      size: file.size,
      previewUrl,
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
    setUploadError(null);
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

  const isPassportSelected = selectedDocType === 'passport';

  const handleUploadPrimaryAction = () => {
    if (isTransitioningRef.current) return;
    if (isPassportSelected) {
      if (!passportFile) {
        passportInputRef.current?.click();
        return;
      }
      navigateToPhase('next', 'forward');
      return;
    }

    if (!frontFile) {
      frontInputRef.current?.click();
      return;
    }
    if (!backFile) {
      backInputRef.current?.click();
      return;
    }
    navigateToPhase('next', 'forward');
  };

  const uploadPrimaryLabel = isPassportSelected
    ? passportFile
      ? copy.continueBtn
      : copy.uploadDocBtn
    : !frontFile
    ? copy.uploadFrontBtn
    : !backFile
    ? copy.uploadBackBtn
    : copy.continueBtn;

  const modalHeightClass =
    phase === 'initial'
      ? 'h-[min(215px,calc(100vh-32px))]'
      : phase === 'loading' || phase === 'settling'
      ? 'h-[min(498px,calc(100vh-32px))]'
      : phase === 'upload' && isPassportSelected
      ? 'h-[min(785px,calc(100vh-32px))]'
      : phase === 'upload'
      ? 'h-[min(675px,calc(100vh-32px))]'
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

        {/* Phase 4, 5 & 6: Document selection, Upload screen, Next ready view */}
        {(phase === 'document' || phase === 'upload' || phase === 'next') && (
          <div className="flex-1 flex flex-col overflow-y-auto iv-country-scroll">
            {/* Hidden real gallery/file inputs */}
            <input
              ref={frontInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,.jpg,.jpeg,.png,.webp,.heic"
              onChange={(e) => handleFileInputChange('front', e)}
              className="hidden"
              aria-label="Upload front side"
            />
            <input
              ref={backInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,.jpg,.jpeg,.png,.webp,.heic"
              onChange={(e) => handleFileInputChange('back', e)}
              className="hidden"
              aria-label="Upload back side"
            />
            <input
              ref={passportInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,.jpg,.jpeg,.png,.webp,.heic"
              onChange={(e) => handleFileInputChange('passport', e)}
              className="hidden"
              aria-label="Upload passport photo page"
            />

            {/* Top bar: optional circular back arrow + Step 1/1 ring + Right-aligned EN/BN switcher */}
            <div
              className={`pt-[22px] flex items-center justify-between relative shrink-0 ${
                shouldStagger ? 'iv-stagger-up [animation-delay:0ms]' : ''
              }`}
            >
              <div className="inline-flex items-center gap-[10px]">
                {(phase === 'upload' || phase === 'next') && (
                  <button
                    type="button"
                    onClick={() =>
                      navigateToPhase(phase === 'next' ? 'upload' : 'document', 'backward')
                    }
                    aria-label={copy.backBtn}
                    className="iv-back-btn-in w-[40px] h-[40px] rounded-full bg-[#1E222E] border border-[#4E576D] hover:bg-[#323A4E] active:scale-[0.94] text-white flex items-center justify-center transition-colors touch-manipulation cursor-pointer shrink-0"
                  >
                    <ChevronLeft className="w-[18px] h-[18px] stroke-[2.2]" />
                  </button>
                )}
                <span className="text-[14px] font-medium text-[#9CA6BD]">{copy.stepWord}</span>
                <StepRingIndicator label="1/1" />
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

                {/* Document type summary + edit pencil icon */}
                <div className="mt-[18px]">
                  <div className="text-[14.5px] font-medium text-[#D7DFEE]">
                    {copy.documentType}
                  </div>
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
                </div>

                {/* Upload Dropzone Cards */}
                <div className="mt-[14px] flex flex-col gap-[12px]">
                  {isPassportSelected ? (
                    <UploadDropzoneCard
                      title={copy.passportPhotoPage}
                      chooseWord={copy.chooseWord}
                      orDragDrop={copy.orDragDrop}
                      uploadedLabel={copy.uploadedLabel}
                      removeFileLabel={copy.removeFile}
                      file={passportFile}
                      onTriggerPick={() => passportInputRef.current?.click()}
                      onFileDrop={(f) => assignSelectedFile('passport', f)}
                      onRemove={() => removeFile('passport')}
                    />
                  ) : (
                    <>
                      <UploadDropzoneCard
                        title={copy.frontSide}
                        chooseWord={copy.chooseWord}
                        orDragDrop={copy.orDragDrop}
                        uploadedLabel={copy.uploadedLabel}
                        removeFileLabel={copy.removeFile}
                        file={frontFile}
                        onTriggerPick={() => frontInputRef.current?.click()}
                        onFileDrop={(f) => assignSelectedFile('front', f)}
                        onRemove={() => removeFile('front')}
                      />
                      <UploadDropzoneCard
                        title={copy.backSide}
                        chooseWord={copy.chooseWord}
                        orDragDrop={copy.orDragDrop}
                        uploadedLabel={copy.uploadedLabel}
                        removeFileLabel={copy.removeFile}
                        file={backFile}
                        onTriggerPick={() => backInputRef.current?.click()}
                        onFileDrop={(f) => assignSelectedFile('back', f)}
                        onRemove={() => removeFile('back')}
                      />
                    </>
                  )}
                </div>

                <p className="mt-[12px] text-center text-[13px] sm:text-[13.5px] text-[#A2ACC2]">
                  {copy.fileFormatNote}
                </p>

                {uploadError && (
                  <p className="mt-[8px] text-center text-[12px] font-medium text-[#FF887A]">
                    {uploadError}
                  </p>
                )}

                <div className="mt-[18px] text-[13px] text-[#A2ACC2]">
                  <span className="text-[#EE5253] mr-1">*</span>
                  {copy.requiredFields}
                </div>

                <button
                  type="button"
                  onClick={handleUploadPrimaryAction}
                  className="mt-[10px] w-full h-[46px] rounded-[6px] bg-[#0B73E0] hover:bg-[#1982F0] active:scale-[0.985] shadow-[0_2px_10px_rgba(11,115,224,0.22)] text-white text-[15px] font-medium transition-all duration-150 touch-manipulation cursor-pointer"
                >
                  {uploadPrimaryLabel}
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


