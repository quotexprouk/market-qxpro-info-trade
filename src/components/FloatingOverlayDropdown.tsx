import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

const DROPDOWN_OPEN_EVENT = 'qx:floating-dropdown-open';
const EXIT_DURATION_MS = 160;
const VIEWPORT_MARGIN = 10;
const TRIGGER_GAP = 6;

interface FloatingOverlayPortalProps {
  open: boolean;
  triggerRef: React.RefObject<HTMLElement | null>;
  onRequestClose: () => void;
  maxHeight?: number;
  className?: string;
  children: (ctx: { placement: 'down' | 'up'; maxHeight: number; close: () => void }) => React.ReactNode;
}

interface PortalCoords {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
  placement: 'down' | 'up';
}

function getViewportBounds() {
  const vv = typeof window !== 'undefined' ? window.visualViewport : null;
  if (vv) {
    return {
      top: vv.offsetTop,
      left: vv.offsetLeft,
      width: vv.width,
      height: vv.height,
      bottom: vv.offsetTop + vv.height,
    };
  }
  const w = typeof window !== 'undefined' ? window.innerWidth : 390;
  const h = typeof window !== 'undefined' ? window.innerHeight : 844;
  return { top: 0, left: 0, width: w, height: h, bottom: h };
}

/**
 * Floating portal panel anchored to a trigger element.
 * Renders directly in document.body so parent overflow/scroll containers never clip
 * and opening/closing causes zero layout shift on the underlying page.
 */
export const FloatingOverlayPortal: React.FC<FloatingOverlayPortalProps> = ({
  open,
  triggerRef,
  onRequestClose,
  maxHeight = 280,
  className = '',
  children,
}) => {
  const instanceId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const exitTimerRef = useRef<number | null>(null);
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [coords, setCoords] = useState<PortalCoords | null>(null);

  const computePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vp = getViewportBounds();

    const availWidth = Math.max(180, vp.width - VIEWPORT_MARGIN * 2);
    const width = Math.min(rect.width, availWidth);
    const minLeft = vp.left + VIEWPORT_MARGIN;
    const maxLeft = vp.left + vp.width - VIEWPORT_MARGIN - width;
    const left = Math.max(minLeft, Math.min(maxLeft, rect.left));

    const spaceBelow = Math.max(0, vp.bottom - rect.bottom - TRIGGER_GAP - VIEWPORT_MARGIN);
    const spaceAbove = Math.max(0, rect.top - vp.top - TRIGGER_GAP - VIEWPORT_MARGIN);

    const minPreferred = Math.min(maxHeight, 210);
    const shouldFlipUp = spaceBelow < minPreferred && spaceAbove > spaceBelow;
    const placement: 'down' | 'up' = shouldFlipUp ? 'up' : 'down';

    if (placement === 'down') {
      const clampedMaxH = Math.max(110, Math.min(maxHeight, spaceBelow));
      setCoords({
        left,
        width,
        top: rect.bottom + TRIGGER_GAP,
        maxHeight: clampedMaxH,
        placement: 'down',
      });
    } else {
      const clampedMaxH = Math.max(110, Math.min(maxHeight, spaceAbove));
      const bottomOffset = window.innerHeight - rect.top + TRIGGER_GAP;
      setCoords({
        left,
        width,
        bottom: bottomOffset,
        maxHeight: clampedMaxH,
        placement: 'up',
      });
    }
  }, [maxHeight, triggerRef]);

  // Mount/unmount lifecycle with smooth reverse close animation
  useEffect(() => {
    if (open) {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      setClosing(false);
      setRendered(true);
      // Coordinate so only one floating dropdown stays open across the page
      window.dispatchEvent(new CustomEvent(DROPDOWN_OPEN_EVENT, { detail: instanceId }));
    } else if (rendered) {
      setClosing(true);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
      exitTimerRef.current = window.setTimeout(() => {
        exitTimerRef.current = null;
        setRendered(false);
        setClosing(false);
      }, EXIT_DURATION_MS);
    }
  }, [open, rendered, instanceId]);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, []);

  // Close automatically if another dropdown opens
  useEffect(() => {
    if (!open) return;
    const onOtherOpen = (e: Event) => {
      const custom = e as CustomEvent<string>;
      if (custom.detail !== instanceId) {
        onRequestClose();
      }
    };
    window.addEventListener(DROPDOWN_OPEN_EVENT, onOtherOpen);
    return () => window.removeEventListener(DROPDOWN_OPEN_EVENT, onOtherOpen);
  }, [open, instanceId, onRequestClose]);

  // Measure immediately before paint when opening
  useLayoutEffect(() => {
    if (!rendered) return;
    computePosition();
  }, [rendered, computePosition]);

  // Keep anchored on resize, visualViewport (mobile keyboard) changes, or outer container scroll
  useEffect(() => {
    if (!rendered) return;
    const handleReposition = (e?: Event) => {
      if (e && panelRef.current && e.target instanceof Node && panelRef.current.contains(e.target)) {
        return;
      }
      computePosition();
    };
    window.addEventListener('resize', handleReposition);
    window.addEventListener('orientationchange', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', handleReposition);
    vv?.addEventListener('scroll', handleReposition);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('orientationchange', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      vv?.removeEventListener('resize', handleReposition);
      vv?.removeEventListener('scroll', handleReposition);
    };
  }, [rendered, computePosition]);

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onRequestClose();
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onRequestClose, triggerRef]);

  if (!rendered || typeof document === 'undefined') return null;

  const placement = coords?.placement ?? 'down';
  const animClass =
    placement === 'down'
      ? closing
        ? 'fp-dd-close-down'
        : 'fp-dd-open-down'
      : closing
      ? 'fp-dd-close-up'
      : 'fp-dd-open-up';

  return createPortal(
    <>
      {/* Transparent shield prevents accidental taps on buttons/nav underneath while closing */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-[199] bg-transparent"
        style={{ touchAction: 'none' }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onRequestClose();
        }}
        onTouchMove={(e) => {
          e.preventDefault();
        }}
      />

      <div
        ref={panelRef}
        style={{
          position: 'fixed',
          left: coords ? `${coords.left}px` : undefined,
          width: coords ? `${coords.width}px` : undefined,
          top: coords?.top !== undefined ? `${coords.top}px` : undefined,
          bottom: coords?.bottom !== undefined ? `${coords.bottom}px` : undefined,
          maxHeight: coords ? `${coords.maxHeight}px` : `${maxHeight}px`,
          visibility: coords ? 'visible' : 'hidden',
          zIndex: 200,
        }}
        className={`rounded-[6px] bg-[#2B3040] border border-[#3B4258] shadow-[0_14px_36px_rgba(0,0,0,0.58)] overflow-hidden flex flex-col font-['Roboto',Arial,Helvetica,sans-serif] select-none ${animClass} ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        {children({
          placement,
          maxHeight: coords?.maxHeight ?? maxHeight,
          close: onRequestClose,
        })}
      </div>
    </>,
    document.body
  );
};

export interface FloatingSelectOption<T extends string | number> {
  value: T;
  label: string;
}

interface FloatingOverlaySelectProps<T extends string | number> {
  label: string;
  value: T;
  options: Array<FloatingSelectOption<T>>;
  placeholder?: string;
  leadingIcon?: React.ReactNode;
  triggerClassName?: string;
  labelClassName?: string;
  onChange: (value: T) => void;
  maxHeight?: number;
  disabled?: boolean;
  readOnly?: boolean;
  chevronClassName?: string;
  ariaLabel?: string;
}

export function FloatingOverlaySelect<T extends string | number>({
  label,
  value,
  options,
  placeholder = 'Select...',
  leadingIcon,
  triggerClassName = 'h-[52px] md:h-[42px] px-4 md:px-3 pr-10 rounded-[6px] md:rounded-[5px] text-[15px] md:text-[13px] font-semibold',
  labelClassName = 'left-3.5 md:left-3 text-[12px] md:text-[10.5px] text-[#8E96B0] md:text-[#7D859F]',
  onChange,
  maxHeight = 264,
  disabled = false,
  readOnly = false,
  chevronClassName = 'text-[#9BA3BC]',
  ariaLabel,
}: FloatingOverlaySelectProps<T>) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);
  const isBlocked = disabled || readOnly;

  const selectedOption = options.find((opt) => opt.value === value);
  const displayText = selectedOption ? selectedOption.label : placeholder;
  const isPlaceholder = !selectedOption;

  // Scroll selected option smoothly into view when opened
  useEffect(() => {
    if (!open) return;
    const tid = window.setTimeout(() => {
      selectedRef.current?.scrollIntoView({ block: 'nearest' });
    }, 30);
    return () => window.clearTimeout(tid);
  }, [open]);

  const handleClose = useCallback(() => setOpen(false), []);

  return (
    <div className="relative pt-[6px] md:pt-1.5">
      <span
        className={`absolute top-0 px-1.5 md:px-1 bg-[#212634] leading-none z-10 pointer-events-none ${labelClassName}`}
      >
        {label}
      </span>

      {leadingIcon && (
        <span className="absolute left-3.5 md:left-3 top-1/2 translate-y-[-25%] pointer-events-none z-10 flex items-center justify-center">
          {leadingIcon}
        </span>
      )}

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        tabIndex={readOnly ? -1 : undefined}
        aria-readonly={readOnly || undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel || label}
        onClick={() => {
          if (isBlocked) return;
          // Dismiss any previously focused editable input keyboard so dropdown sits cleanly
          if (document.activeElement instanceof HTMLElement && document.activeElement !== triggerRef.current) {
            document.activeElement.blur();
          }
          setOpen((v) => !v);
        }}
        className={`w-full border text-left flex items-center transition-colors focus:outline-none ${
          readOnly
            ? 'bg-transparent border-[#464D63] cursor-default pointer-events-none'
            : `bg-[#212634] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                open
                  ? 'border-[#0095FF]'
                  : 'border-[#434A61] md:border-[#32384D] hover:border-[#565E78]'
              }`
        } ${isPlaceholder && !readOnly ? 'text-[#6D7691]' : 'text-white'} ${triggerClassName}`}
      >
        <span className="truncate block w-full">{displayText}</span>
      </button>

      <ChevronDown
        className={`w-4 h-4 ${chevronClassName} absolute right-3.5 top-1/2 translate-y-[-25%] pointer-events-none transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open ? 'rotate-180 text-white' : ''
        }`}
      />

      <FloatingOverlayPortal
        open={open}
        triggerRef={triggerRef}
        onRequestClose={handleClose}
        maxHeight={maxHeight}
      >
        {({ close }) => (
          <div
            role="listbox"
            aria-label={ariaLabel || label}
            className="fp-dd-scroll overflow-y-auto dark-scroll py-1 divide-y divide-[#343B50]/60"
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={String(opt.value)}
                  ref={isSelected ? selectedRef : undefined}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  style={{ animationDelay: `${Math.min(idx, 10) * 14}ms` }}
                  onClick={() => {
                    onChange(opt.value);
                    close();
                  }}
                  className={`fp-dd-option w-full min-h-[44px] md:min-h-[38px] px-4 md:px-3.5 py-2 text-left text-[14.5px] md:text-[13px] flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#343B52] text-white font-semibold'
                      : 'text-[#DCE2F0] hover:bg-[#343B52]/75 active:bg-[#3B435C] font-normal'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && (
                    <Check className="w-4 h-4 text-[#0FAF59] stroke-[2.6] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </FloatingOverlayPortal>
    </div>
  );
}
