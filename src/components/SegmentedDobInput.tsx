import React, { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';

export interface DobParts {
  day: string;
  month: string;
  year: string;
}

/**
 * Parses a stored date string (YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, or MM/DD/YYYY)
 * into individual DD / MM / YYYY segment strings for display.
 */
export function parseDobToParts(raw: string): DobParts {
  const value = (raw || '').trim();
  if (!value) return { day: '', month: '', year: '' };

  // ISO format: YYYY-MM-DD
  const isoMatch = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return {
      year: isoMatch[1],
      month: isoMatch[2].padStart(2, '0'),
      day: isoMatch[3].padStart(2, '0'),
    };
  }

  // Dash format: DD-MM-YYYY
  const dashMatch = value.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (dashMatch) {
    return {
      day: dashMatch[1].padStart(2, '0'),
      month: dashMatch[2].padStart(2, '0'),
      year: dashMatch[3],
    };
  }

  // Slash format: DD/MM/YYYY (fallback MM/DD/YYYY if second part > 12)
  const slashMatch = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const first = Number(slashMatch[1]);
    const second = Number(slashMatch[2]);
    if (second > 12 && first <= 12) {
      return {
        month: slashMatch[1].padStart(2, '0'),
        day: slashMatch[2].padStart(2, '0'),
        year: slashMatch[3],
      };
    }
    return {
      day: slashMatch[1].padStart(2, '0'),
      month: slashMatch[2].padStart(2, '0'),
      year: slashMatch[3],
    };
  }

  // Partial draft format stored while user is typing: e.g. "01-05-" or "01--2000"
  const partialDash = value.split('-');
  if (partialDash.length === 3 && value.length <= 10) {
    return {
      day: partialDash[0].replace(/\D/g, '').slice(0, 2),
      month: partialDash[1].replace(/\D/g, '').slice(0, 2),
      year: partialDash[2].replace(/\D/g, '').slice(0, 4),
    };
  }

  return { day: '', month: '', year: '' };
}

export function formatPartsToDraft(parts: DobParts): string {
  if (!parts.day && !parts.month && !parts.year) return '';
  if (parts.day.length === 2 && parts.month.length === 2 && parts.year.length === 4) {
    return `${parts.year}-${parts.month}-${parts.day}`;
  }
  return `${parts.day}-${parts.month}-${parts.year}`;
}

export interface DobValidationResult {
  valid: boolean;
  isoDate?: string;
  error?: string;
}

/**
 * Strictly validates DD-MM-YYYY against real calendar rules (including leap years)
 * and returns normalized YYYY-MM-DD for backend storage.
 */
export function validateAndFormatDob(raw: string): DobValidationResult {
  const parts = parseDobToParts(raw);
  if (!parts.day && !parts.month && !parts.year) {
    return { valid: false, error: 'Please enter your date of birth (DD-MM-YYYY).' };
  }
  if (parts.day.length !== 2 || parts.month.length !== 2 || parts.year.length !== 4) {
    return { valid: false, error: 'Please enter a complete date in DD-MM-YYYY format.' };
  }

  const day = Number(parts.day);
  const month = Number(parts.month);
  const year = Number(parts.year);
  const now = new Date();
  const currentYear = now.getFullYear();

  if (!Number.isInteger(year) || year < 1900 || year > currentYear) {
    return { valid: false, error: `Please enter a valid year between 1900 and ${currentYear}.` };
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return { valid: false, error: 'Month must be between 01 and 12.' };
  }
  if (!Number.isInteger(day) || day < 1 || day > 31) {
    return { valid: false, error: 'Day must be between 01 and 31.' };
  }

  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return { valid: false, error: 'Please enter a valid calendar date.' };
  }

  if (candidate.getTime() > now.getTime()) {
    return { valid: false, error: 'Date of birth cannot be in the future.' };
  }

  const isoDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { valid: true, isoDate };
}

type SegmentKey = 'day' | 'month' | 'year';

interface SegmentedDobInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  hasError?: boolean;
  disabled?: boolean;
  locked?: boolean;
}

export const SegmentedDobInput: React.FC<SegmentedDobInputProps> = ({
  value,
  onChange,
  hasError = false,
  disabled = false,
  locked = false,
}) => {
  const isBlocked = disabled || locked;
  const [parts, setParts] = useState<DobParts>(() => parseDobToParts(value));
  const [activeSegment, setActiveSegment] = useState<SegmentKey | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dayRef = useRef<HTMLInputElement>(null);
  const monthRef = useRef<HTMLInputElement>(null);
  const yearRef = useRef<HTMLInputElement>(null);
  const lastEmittedRef = useRef<string>(value);
  // Tracks whether the current segment should overwrite on next keystroke
  const freshOverwriteRef = useRef<SegmentKey | null>(null);

  useEffect(() => {
    if (value !== lastEmittedRef.current) {
      lastEmittedRef.current = value;
      setParts(parseDobToParts(value));
    }
  }, [value]);

  const commitParts = (next: DobParts) => {
    setParts(next);
    const serialized = formatPartsToDraft(next);
    lastEmittedRef.current = serialized;
    onChange(serialized);
  };

  const focusSegment = (seg: SegmentKey, selectOverwrite = true) => {
    const el = seg === 'day' ? dayRef.current : seg === 'month' ? monthRef.current : yearRef.current;
    if (!el) return;
    if (selectOverwrite) {
      freshOverwriteRef.current = seg;
    } else {
      freshOverwriteRef.current = null;
    }
    el.focus();
    setActiveSegment(seg);
  };

  const handleDigitInput = (seg: SegmentKey, digit: string) => {
    const isFresh = freshOverwriteRef.current === seg;
    freshOverwriteRef.current = null;

    if (seg === 'day') {
      const current = isFresh ? '' : parts.day;
      if (current.length === 0 || current.length >= 2) {
        if (digit >= '4' && digit <= '9') {
          const padded = `0${digit}`;
          commitParts({ ...parts, day: padded });
          window.setTimeout(() => focusSegment('month', true), 0);
        } else {
          commitParts({ ...parts, day: digit });
        }
      } else {
        // current has 1 digit (0, 1, 2, or 3)
        const combined = `${current}${digit}`;
        const num = Number(combined);
        if (combined === '00' || num > 31) {
          return; // reject impossible day values
        }
        commitParts({ ...parts, day: combined });
        window.setTimeout(() => focusSegment('month', true), 0);
      }
      return;
    }

    if (seg === 'month') {
      const current = isFresh ? '' : parts.month;
      if (current.length === 0 || current.length >= 2) {
        if (digit >= '2' && digit <= '9') {
          const padded = `0${digit}`;
          commitParts({ ...parts, month: padded });
          window.setTimeout(() => focusSegment('year', true), 0);
        } else {
          commitParts({ ...parts, month: digit });
        }
      } else {
        // current has 1 digit (0 or 1)
        const combined = `${current}${digit}`;
        const num = Number(combined);
        if (combined === '00' || num > 12) {
          return; // reject impossible month values
        }
        commitParts({ ...parts, month: combined });
        window.setTimeout(() => focusSegment('year', true), 0);
      }
      return;
    }

    // year (up to 4 digits)
    const current = isFresh ? '' : parts.year;
    if (current.length >= 4) {
      commitParts({ ...parts, year: digit });
    } else {
      commitParts({ ...parts, year: `${current}${digit}` });
    }
  };

  const handleKeyDown = (seg: SegmentKey, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isBlocked) {
      e.preventDefault();
      return;
    }
    const key = e.key;

    if (key === 'Tab' || key === 'Escape') {
      freshOverwriteRef.current = null;
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) {
      return;
    }

    if (/^[0-9]$/.test(key)) {
      e.preventDefault();
      handleDigitInput(seg, key);
      return;
    }

    if (key === '-' || key === '/' || key === '.') {
      e.preventDefault();
      if (seg === 'day') focusSegment('month', true);
      else if (seg === 'month') focusSegment('year', true);
      return;
    }

    if (key === 'ArrowRight') {
      e.preventDefault();
      if (seg === 'day') focusSegment('month', true);
      else if (seg === 'month') focusSegment('year', true);
      return;
    }

    if (key === 'ArrowLeft') {
      e.preventDefault();
      if (seg === 'year') focusSegment('month', true);
      else if (seg === 'month') focusSegment('day', true);
      return;
    }

    if (key === 'ArrowUp' || key === 'ArrowDown') {
      e.preventDefault();
      freshOverwriteRef.current = null;
      const delta = key === 'ArrowUp' ? 1 : -1;
      if (seg === 'day') {
        const cur = Number(parts.day) || (delta > 0 ? 0 : 1);
        const next = ((cur - 1 + delta + 31) % 31) + 1;
        commitParts({ ...parts, day: String(next).padStart(2, '0') });
      } else if (seg === 'month') {
        const cur = Number(parts.month) || (delta > 0 ? 0 : 1);
        const next = ((cur - 1 + delta + 12) % 12) + 1;
        commitParts({ ...parts, month: String(next).padStart(2, '0') });
      } else {
        const currentYear = new Date().getFullYear();
        const cur = Number(parts.year) || currentYear - 20;
        const next = Math.max(1900, Math.min(currentYear, cur + delta));
        commitParts({ ...parts, year: String(next) });
      }
      return;
    }

    if (key === 'Backspace') {
      e.preventDefault();
      freshOverwriteRef.current = null;
      const val = parts[seg];
      if (!val) {
        if (seg === 'year') {
          focusSegment('month', false);
        } else if (seg === 'month') {
          focusSegment('day', false);
        }
      } else {
        commitParts({ ...parts, [seg]: val.slice(0, -1) });
      }
      return;
    }

    if (key === 'Delete') {
      e.preventDefault();
      freshOverwriteRef.current = null;
      commitParts({ ...parts, [seg]: '' });
      return;
    }

    // Block all other printable characters (letters, spaces, symbols)
    if (key.length === 1) {
      e.preventDefault();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (isBlocked) {
      e.preventDefault();
      return;
    }
    const pasted = e.clipboardData.getData('text').trim();
    if (!pasted) return;
    const parsed = parseDobToParts(pasted);
    if (parsed.day || parsed.month || parsed.year) {
      e.preventDefault();
      commitParts(parsed);
      freshOverwriteRef.current = null;
      if (parsed.day.length === 2 && parsed.month.length === 2 && parsed.year.length < 4) {
        focusSegment('year', false);
      } else if (parsed.day.length === 2 && parsed.month.length < 2) {
        focusSegment('month', false);
      }
    }
  };

  const handleBlur = () => {
    window.setTimeout(() => {
      if (!containerRef.current?.contains(document.activeElement)) {
        setActiveSegment(null);
        freshOverwriteRef.current = null;
      }
    }, 0);
  };

  const handleSegmentChange = (seg: SegmentKey, rawNext: string) => {
    if (isBlocked) return;
    const digitsOnly = rawNext.replace(/\D/g, '');
    const prev = parts[seg];
    if (digitsOnly.length < prev.length) {
      freshOverwriteRef.current = null;
      commitParts({ ...parts, [seg]: digitsOnly });
      return;
    }
    if (!digitsOnly) return;
    const maxLen = seg === 'year' ? 4 : 2;
    const addedDigit = digitsOnly.slice(-1);
    if (digitsOnly.length >= maxLen && !freshOverwriteRef.current) {
      // Handle full segment typed/autofilled on mobile
      if (seg === 'day') {
        const sliced = digitsOnly.slice(-2);
        const num = Number(sliced);
        if (sliced === '00' || num > 31) return;
        commitParts({ ...parts, day: sliced });
        window.setTimeout(() => focusSegment('month', true), 0);
        return;
      }
      if (seg === 'month') {
        const sliced = digitsOnly.slice(-2);
        const num = Number(sliced);
        if (sliced === '00' || num > 12) return;
        commitParts({ ...parts, month: sliced });
        window.setTimeout(() => focusSegment('year', true), 0);
        return;
      }
      commitParts({ ...parts, year: digitsOnly.slice(0, 4) });
      return;
    }
    handleDigitInput(seg, addedDigit);
  };

  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isBlocked) return;
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT') return;
    if (!parts.day || parts.day.length < 2) {
      focusSegment('day', false);
    } else if (!parts.month || parts.month.length < 2) {
      focusSegment('month', false);
    } else {
      focusSegment('year', false);
    }
  };

  const isFocused = !locked && activeSegment !== null;

  const segmentClass = (seg: SegmentKey, widthClass: string) =>
    `${widthClass} h-[28px] md:h-[24px] text-center bg-transparent rounded-[3px] text-[15px] md:text-[13px] font-medium tabular-nums outline-none transition-colors caret-transparent select-none ${
      locked
        ? 'text-[#8E96B0] placeholder-[#565E78] pointer-events-none'
        : activeSegment === seg
        ? 'bg-[#0088F0] text-white placeholder-white/85'
        : 'text-white placeholder-[#565E78]'
    }`;

  return (
    <div className="relative pt-2 md:pt-1.5" ref={containerRef}>
      <span className="absolute left-3.5 md:left-3 top-0 px-1.5 md:px-1 bg-[#212634] text-[12px] md:text-[10.5px] text-[#8E96B0] md:text-[#7D859F] leading-none z-10">
        Date of birth
      </span>

      <div
        onClick={handleContainerClick}
        aria-readonly={locked || undefined}
        className={`relative w-full h-[52px] md:h-[40px] px-3.5 md:px-3 ${
          locked ? 'pr-9 md:pr-8' : ''
        } rounded-[6px] md:rounded-[5px] border flex items-center gap-1 transition-colors ${
          locked
            ? 'border-[#2B3144] bg-[#1B1F2C]/65 pointer-events-none select-none cursor-not-allowed'
            : hasError
            ? 'border-[#EE5253] bg-transparent cursor-text'
            : isFocused
            ? 'border-[#0095FF] bg-transparent cursor-text'
            : 'border-[#434A61] md:border-[#32384D] bg-transparent cursor-text'
        } ${disabled && !locked ? 'opacity-65 cursor-not-allowed' : ''}`}
      >
        <input
          ref={dayRef}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          aria-label="Day"
          aria-readonly={locked || undefined}
          readOnly={locked}
          tabIndex={locked ? -1 : undefined}
          disabled={isBlocked}
          value={parts.day}
          placeholder="DD"
          onChange={(e) => handleSegmentChange('day', e.target.value)}
          onFocus={() => {
            if (isBlocked) return;
            setActiveSegment('day');
            freshOverwriteRef.current = parts.day.length === 2 ? 'day' : null;
          }}
          onBlur={handleBlur}
          onKeyDown={(e) => handleKeyDown('day', e)}
          onPaste={handlePaste}
          className={segmentClass('day', 'w-[30px] md:w-[26px]')}
        />

        <span
          aria-hidden="true"
          className={`text-[15px] md:text-[13px] font-medium select-none px-[2px] pointer-events-none ${
            locked ? 'text-[#5F6882]' : 'text-[#7D859F]'
          }`}
        >
          -
        </span>

        <input
          ref={monthRef}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          aria-label="Month"
          aria-readonly={locked || undefined}
          readOnly={locked}
          tabIndex={locked ? -1 : undefined}
          disabled={isBlocked}
          value={parts.month}
          placeholder="MM"
          onChange={(e) => handleSegmentChange('month', e.target.value)}
          onFocus={() => {
            if (isBlocked) return;
            setActiveSegment('month');
            freshOverwriteRef.current = parts.month.length === 2 ? 'month' : null;
          }}
          onBlur={handleBlur}
          onKeyDown={(e) => handleKeyDown('month', e)}
          onPaste={handlePaste}
          className={segmentClass('month', 'w-[34px] md:w-[30px]')}
        />

        <span
          aria-hidden="true"
          className={`text-[15px] md:text-[13px] font-medium select-none px-[2px] pointer-events-none ${
            locked ? 'text-[#5F6882]' : 'text-[#7D859F]'
          }`}
        >
          -
        </span>

        <input
          ref={yearRef}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          aria-label="Year"
          aria-readonly={locked || undefined}
          readOnly={locked}
          tabIndex={locked ? -1 : undefined}
          disabled={isBlocked}
          value={parts.year}
          placeholder="YYYY"
          onChange={(e) => handleSegmentChange('year', e.target.value)}
          onFocus={() => {
            if (isBlocked) return;
            setActiveSegment('year');
            freshOverwriteRef.current = parts.year.length === 4 ? 'year' : null;
          }}
          onBlur={handleBlur}
          onKeyDown={(e) => handleKeyDown('year', e)}
          onPaste={handlePaste}
          className={segmentClass('year', 'w-[48px] md:w-[42px]')}
        />

        {locked && (
          <Lock
            aria-label="Locked after verification"
            className="w-3.5 h-3.5 text-[#6D7691] ml-auto shrink-0 pointer-events-none"
          />
        )}
      </div>

      {/* Reference-video-matched helper tooltip shown while editing Date of birth */}
      {isFocused && (
        <div
          role="tooltip"
          className="mo-popover-in absolute z-[98] left-0 right-0 top-[calc(100%+8px)] xl:right-auto xl:top-1/2 xl:-translate-y-1/2 xl:left-[calc(100%+14px)] xl:w-[270px] rounded-[6px] bg-white text-[#232838] px-3.5 py-2.5 text-[11px] leading-[1.45] font-medium shadow-[0_14px_34px_rgba(0,0,0,0.45)] pointer-events-none"
        >
          <span
            aria-hidden="true"
            className="hidden xl:block absolute -left-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-t-[6px] border-t-transparent border-b-[6px] border-b-transparent border-r-[6px] border-r-white"
          />
          It&apos;s not possible to change your birth date further. If you indicated it
          incorrectly, you will not be able to withdraw funds from your account.
        </div>
      )}
    </div>
  );
};
