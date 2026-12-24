import React from 'react';
import type { CloudIdentityVerification } from '../firebase';

/**
 * Authoritative server-confirmed approval check.
 * Never returns true for pending, rejected, unreviewed, or unconfirmed local writes.
 */
export function isServerVerifiedIdentity(
  record?: CloudIdentityVerification | null
): boolean {
  if (!record) return false;
  return (
    record.verificationStatus === 'approved' &&
    record.isServerConfirmed === true &&
    record.reviewedAtMs > 0 &&
    Boolean(record.reviewedByUid)
  );
}

interface VerifiedShieldIconProps {
  className?: string;
  animate?: boolean;
}

/**
 * Exact rounded heraldic green shield with centered crisp white checkmark,
 * matching the uploaded reference screenshot (flat #0FAF59 fill, no glow/gradient).
 */
export const VerifiedShieldIcon: React.FC<VerifiedShieldIconProps> = ({
  className = 'w-[16px] h-[18px]',
  animate = false,
}) => {
  return (
    <svg
      viewBox="0 0 20 22"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} shrink-0 select-none ${animate ? 'iv-shield-reveal' : ''}`}
      aria-hidden="true"
    >
      <path
        d="M10 0.75C9.55 0.75 9.1 0.87 8.71 1.09C6.8 2.18 4.46 3.04 2.18 3.43C1.27 3.59 0.62 4.38 0.62 5.3V10.15C0.62 15.18 4.02 19.63 8.95 21.02L9.47 21.17C9.82 21.27 10.18 21.27 10.53 21.17L11.05 21.02C15.98 19.63 19.38 15.18 19.38 10.15V5.3C19.38 4.38 18.73 3.59 17.82 3.43C15.54 3.04 13.2 2.18 11.29 1.09C10.9 0.87 10.45 0.75 10 0.75Z"
        fill="#0FAF59"
      />
      <path
        d="M6.1 11.2L8.75 13.85L14.05 8.15"
        stroke="#FFFFFF"
        strokeWidth="2.35"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={animate ? 'iv-shield-check-draw' : undefined}
      />
    </svg>
  );
};

interface VerifiedShieldBadgeProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  animate?: boolean;
  className?: string;
}

/**
 * Exact Verified badge matching the reference screenshot:
 * flat bright green shield with white checkmark + bold white "Verified" text.
 * No glow, no gradients, no extra box/pill wrapper.
 */
export const VerifiedShieldBadge: React.FC<VerifiedShieldBadgeProps> = ({
  label = 'Verified',
  size = 'md',
  animate = false,
  className = '',
}) => {
  const iconClass =
    size === 'sm'
      ? 'w-[14px] h-[16px]'
      : size === 'lg'
      ? 'w-[18px] h-[20px]'
      : 'w-[15px] h-[17px] md:w-[14px] md:h-[16px]';

  const textClass =
    size === 'sm'
      ? 'text-[11.5px] leading-none'
      : size === 'lg'
      ? 'text-[15.5px] leading-none'
      : 'text-[14px] md:text-[12.5px] leading-none';

  const gapClass = size === 'sm' ? 'gap-[5px]' : size === 'lg' ? 'gap-[7px]' : 'gap-[6px]';

  return (
    <span
      className={`inline-flex items-center ${gapClass} font-bold text-white tracking-[-0.01em] select-none ${className}`}
    >
      <VerifiedShieldIcon className={iconClass} animate={animate} />
      <span className={`${textClass} text-white ${animate ? 'iv-verified-text-in' : ''}`}>
        {label}
      </span>
    </span>
  );
};
