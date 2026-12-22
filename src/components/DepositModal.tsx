import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, ChevronRight, Clock, X } from 'lucide-react';
import {
  DEPOSIT_CATEGORIES,
  DEPOSIT_METHODS_BY_CATEGORY,
  DepositCategoryId,
  DepositPaymentMethod,
} from '../data/depositMethods';
import { CurrencyCode } from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';

interface DepositModalProps {
  accountCurrency: CurrencyCode;
  onClose: () => void;
  onDeposit: (amount: number, methodName?: string) => void;
}

const CategoryIcon: React.FC<{ id: DepositCategoryId; className?: string }> = ({
  id,
  className = 'w-[18px] h-[18px]',
}) => {
  if (id === 'popular') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <path d="M13.5 2.2c.2 2.4-1.2 4.3-2.7 5.7-.9.8-1.5 1.9-1.5 3.1 0 .5.1 1 .3 1.4-1.2-.8-1.9-2.2-1.8-3.8C5.4 10.6 4 13.2 4 15.8 4 19.8 7.5 22 12 22s8-2.6 8-7.1c0-3.4-2.1-6.5-4.3-8.6-.9-.9-1.6-2.4-2.2-4.1zm-1.4 16.5c-1.8 0-3.1-1.1-3.1-2.7 0-1.2.8-2.3 1.8-3.2.4 1.1 1.1 1.8 2 2.2.3-1.1.9-2 1.7-2.6.8 1.2 1.3 2.4 1.3 3.5 0 1.7-1.6 2.8-3.7 2.8z" />
      </svg>
    );
  }
  if (id === 'epay') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <path d="M4.5 5A2.5 2.5 0 0 0 2 7.5v9A2.5 2.5 0 0 0 4.5 19h14a2.5 2.5 0 0 0 2.5-2.5V15h-4.2a2.8 2.8 0 0 1 0-5.6H21V7.5A2.5 2.5 0 0 0 18.5 5h-14zm12.3 5.9a1.3 1.3 0 0 0 0 2.6h4.7v-2.6h-4.7zm.2 1.3a.8.8 0 1 1 1.6 0 .8.8 0 0 1-1.6 0z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2.5 3.7 7.25v9.5L12 21.5l8.3-4.75v-9.5L12 2.5z" />
    </svg>
  );
};

export const DepositModal: React.FC<DepositModalProps> = ({
  accountCurrency,
  onClose,
  onDeposit,
}) => {
  const [activeCategory, setActiveCategory] = useState<DepositCategoryId>('popular');
  const [selectedMethod, setSelectedMethod] = useState<DepositPaymentMethod | null>(null);
  const [amountInput, setAmountInput] = useState('10');
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [mobileCompactTabs, setMobileCompactTabs] = useState(false);

  const desktopScrollRef = useRef<HTMLDivElement>(null);
  const mobileScrollRef = useRef<HTMLDivElement>(null);
  const desktopSectionRefs = useRef<Record<DepositCategoryId, HTMLDivElement | null>>({
    popular: null,
    epay: null,
    crypto: null,
  });
  const mobileSectionRefs = useRef<Record<DepositCategoryId, HTMLDivElement | null>>({
    popular: null,
    epay: null,
    crypto: null,
  });
  const programScrollLockRef = useRef<number>(0);

  const currencyCfg = getCurrencyConfig(accountCurrency);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedMethod) {
          setSelectedMethod(null);
          setDoneMessage(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, selectedMethod]);

  const handleSelectMethod = (method: DepositPaymentMethod, isMobileView: boolean) => {
    const minAmt = isMobileView && method.mobileMinAmount ? method.mobileMinAmount : method.minAmount;
    setSelectedMethod(method);
    setAmountInput(String(minAmt));
    setDoneMessage(null);
  };

  const scrollDesktopTo = (catId: DepositCategoryId) => {
    setActiveCategory(catId);
    const container = desktopScrollRef.current;
    const section = desktopSectionRefs.current[catId];
    if (!container || !section) return;
    programScrollLockRef.current = Date.now() + 550;
    const targetTop = Math.max(0, section.offsetTop - 4);
    container.scrollTo({ top: targetTop, behavior: 'smooth' });
  };

  const scrollMobileTo = (catId: DepositCategoryId) => {
    setActiveCategory(catId);
    const container = mobileScrollRef.current;
    const section = mobileSectionRefs.current[catId];
    if (!container || !section) return;
    programScrollLockRef.current = Date.now() + 550;
    const stickyOffset = 58;
    const targetTop = Math.max(0, section.offsetTop - stickyOffset);
    container.scrollTo({ top: targetTop, behavior: 'smooth' });
  };

  const handleDesktopScroll = () => {
    if (Date.now() < programScrollLockRef.current) return;
    const container = desktopScrollRef.current;
    if (!container) return;
    const scrollTop = container.scrollTop;
    const cryptoEl = desktopSectionRefs.current.crypto;
    const epayEl = desktopSectionRefs.current.epay;
    if (cryptoEl && scrollTop >= cryptoEl.offsetTop - 60) {
      setActiveCategory('crypto');
    } else if (epayEl && scrollTop >= epayEl.offsetTop - 60) {
      setActiveCategory('epay');
    } else {
      setActiveCategory('popular');
    }
  };

  const handleMobileScroll = () => {
    const container = mobileScrollRef.current;
    if (!container) return;
    const scrollTop = container.scrollTop;
    setMobileCompactTabs(scrollTop > 48);
    if (Date.now() < programScrollLockRef.current) return;
    const cryptoEl = mobileSectionRefs.current.crypto;
    const epayEl = mobileSectionRefs.current.epay;
    if (cryptoEl && scrollTop >= cryptoEl.offsetTop - 95) {
      setActiveCategory('crypto');
    } else if (epayEl && scrollTop >= epayEl.offsetTop - 95) {
      setActiveCategory('epay');
    } else {
      setActiveCategory('popular');
    }
  };

  const renderMethodCard = (
    method: DepositPaymentMethod,
    isMobileView: boolean
  ) => {
    const minVal = isMobileView && method.mobileMinAmount ? method.mobileMinAmount : method.minAmount;
    const minLabel = `Min. $${minVal.toFixed(2)}`;

    return (
      <button
        key={`${isMobileView ? 'm' : 'd'}-${method.id}`}
        type="button"
        onClick={() => handleSelectMethod(method, isMobileView)}
        className={`w-full bg-white hover:bg-[#F7F9FC] active:scale-[0.992] transition-all text-left flex items-center justify-between gap-2 cursor-pointer select-none shadow-[0_1px_2px_rgba(0,0,0,0.08)] ${
          isMobileView
            ? 'min-h-[58px] px-3.5 py-2.5 rounded-[7px]'
            : method.lastUsed
            ? 'h-[56px] px-[10px] rounded-[4px]'
            : 'h-[52px] px-[10px] rounded-[4px]'
        }`}
      >
        <div className={`flex items-center min-w-0 flex-1 ${isMobileView ? 'gap-3' : 'gap-[9px]'}`}>
          <div
            className={`shrink-0 flex items-center justify-center ${
              method.isWideIcon
                ? isMobileView
                  ? 'w-[42px] h-[30px]'
                  : 'w-[34px] h-[24px]'
                : isMobileView
                ? 'w-[34px] h-[34px]'
                : 'w-[28px] h-[28px]'
            }`}
          >
            <img
              src={method.icon}
              alt={method.name}
              draggable={false}
              className="max-w-full max-h-full object-contain select-none"
            />
          </div>

          <div className="min-w-0 flex flex-col justify-center">
            <span
              className={`font-semibold text-[#1E2334] leading-[1.18] truncate ${
                isMobileView ? 'text-[16px]' : 'text-[12.5px]'
              }`}
            >
              {method.name}
            </span>

            {method.lastUsed ? (
              <span
                className={`mt-1 inline-flex items-center gap-1 rounded-[4px] bg-[#E8ECF2] text-[#4C556A] font-semibold leading-none w-fit ${
                  isMobileView ? 'px-1.5 py-[4px] text-[11px]' : 'px-1.5 py-[3px] text-[10px]'
                }`}
              >
                <Clock className={isMobileView ? 'w-[11px] h-[11px]' : 'w-[10px] h-[10px]'} />
                <span>Last used</span>
              </span>
            ) : (
              <span
                className={`mt-[2px] text-[#8E96A9] font-medium leading-[1.18] tabular-nums ${
                  isMobileView ? 'text-[12.5px]' : 'text-[10.5px]'
                }`}
              >
                {minLabel}
              </span>
            )}
          </div>
        </div>

        {method.repeat ? (
          <span
            className={`keep-light-text shrink-0 rounded-[4px] bg-[#0FAF59] hover:bg-[#13C264] text-white font-bold flex items-center justify-center leading-none transition-colors ${
              isMobileView
                ? 'h-[36px] px-4 text-[14px]'
                : 'h-[29px] px-[12px] text-[11.5px]'
            }`}
          >
            Repeat
          </span>
        ) : (
          <ChevronRight
            className={`shrink-0 text-[#B4BAC9] stroke-[2.2] ${
              isMobileView ? 'w-[19px] h-[19px]' : 'w-[14px] h-[14px]'
            }`}
          />
        )}
      </button>
    );
  };

  const renderCheckoutStep = (isMobileView: boolean) => {
    if (!selectedMethod) return null;
    const minVal =
      isMobileView && selectedMethod.mobileMinAmount
        ? selectedMethod.mobileMinAmount
        : selectedMethod.minAmount;
    const quickPresets = [minVal, 50, 100, 250].filter(
      (v, idx, arr) => arr.indexOf(v) === idx
    );

    return (
      <div className={`flex flex-col ${isMobileView ? 'p-4' : 'px-8 pb-8 pt-2'} text-white`}>
        <button
          type="button"
          onClick={() => {
            setSelectedMethod(null);
            setDoneMessage(null);
          }}
          className="inline-flex items-center gap-2 text-[#9DA5BC] hover:text-white text-[13px] font-semibold w-fit mb-4 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to payment methods</span>
        </button>

        <div className="rounded-[8px] bg-[#363B4A] border border-[#464D63] p-4 sm:p-5 max-w-[520px] w-full mx-auto">
          <div className="flex items-center gap-3 pb-4 border-b border-[#464D63]">
            <div className="w-[46px] h-[46px] rounded-[8px] bg-white p-1.5 flex items-center justify-center shrink-0">
              <img
                src={selectedMethod.icon}
                alt={selectedMethod.name}
                className="max-w-full max-h-full object-contain"
              />
            </div>
            <div>
              <div className="text-[16px] font-bold text-white">{selectedMethod.name}</div>
              <div className="text-[12px] text-[#9DA5BC] tabular-nums">
                Min. ${minVal.toFixed(2)}
              </div>
            </div>
          </div>

          {doneMessage ? (
            <div className="py-6 flex flex-col items-center text-center gap-3">
              <CheckCircle2 className="w-11 h-11 text-[#0FAF59]" />
              <p className="text-[14px] font-semibold text-white">{doneMessage}</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedMethod(null);
                  setDoneMessage(null);
                  onClose();
                }}
                className="keep-light-text mt-2 px-6 py-2.5 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white font-bold text-[13px] cursor-pointer"
              >
                Back to Chart
              </button>
            </div>
          ) : (
            <div className="pt-4">
              <div className="grid grid-cols-4 gap-2 mb-3.5">
                {quickPresets.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmountInput(String(val))}
                    className={`py-2 rounded-[6px] text-[13px] font-bold tabular-nums border cursor-pointer transition-colors ${
                      Number(amountInput) === val
                        ? 'bg-[#0FAF59]/20 border-[#0FAF59] text-[#22D674]'
                        : 'bg-[#2B3040] border-[#485066] text-[#DCE1EE] hover:border-[#626C87]'
                    }`}
                  >
                    ${val}
                  </button>
                ))}
              </div>

              <label className="block text-[11.5px] font-medium text-[#9DA5BC] mb-1.5">
                Deposit Amount ({accountCurrency})
              </label>
              <input
                type="number"
                min={minVal}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full h-[44px] px-3.5 rounded-[6px] bg-[#232735] border border-[#485066] text-[15px] font-bold text-white tabular-nums focus:outline-none focus:border-[#0FAF59] mb-4"
              />

              <button
                type="button"
                onClick={() => {
                  const n = Math.max(minVal, Number(amountInput) || minVal);
                  onDeposit(n, selectedMethod.name);
                  setDoneMessage(
                    `${currencyCfg.symbol}${n.toFixed(2)} deposit submitted via ${selectedMethod.name}.`
                  );
                }}
                className="keep-light-text w-full h-[44px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.99] transition-all text-white font-bold text-[14px] cursor-pointer"
              >
                Deposit with {selectedMethod.name}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="backdrop-fade-120fps fixed inset-0 z-50 bg-[#1B1F2E]/78 backdrop-blur-[5px] flex items-center justify-center md:p-4 font-['Roboto',Arial,Helvetica,sans-serif]"
      onClick={onClose}
    >
      {/* ====================================================================
          DESKTOP / WINDOWS VERSION (>= 768px)
          Exact DevTools computed match:
          - dialog: 844x540 inner + 30px padding = 904x600 outer, #2B3040
          - left radiogroup: 260x475
          - right cards grid: 550.36x295.9 (2 cols, 8px gap, 56px first / 52px rows)
         ==================================================================== */}
      <div
        className="hidden md:flex flex-col w-full max-w-[904px] h-[min(600px,calc(100vh-32px))] p-[30px] bg-[#2B3040] rounded-[6px] shadow-[0_28px_70px_rgba(0,0,0,0.65)] overflow-hidden modal-pop-120fps select-none relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close deposit modal"
          className="absolute top-[28px] right-[30px] p-1 text-[#9DA5BC] hover:text-white transition-colors cursor-pointer z-10"
        >
          <X className="w-[18px] h-[18px] stroke-[2]" />
        </button>

        {/* Header (65px height budget above 475px content grid) */}
        <div className="shrink-0 h-[65px] flex items-start">
          <h2 className="text-[20px] font-bold text-white leading-[24px] tracking-[-0.01em] pt-[2px]">
            Deposit
          </h2>
        </div>

        {/* Body */}
        {selectedMethod ? (
          <div className="flex-1 min-h-0 overflow-y-auto dark-scroll flex items-center">
            <div className="w-full">{renderCheckoutStep(false)}</div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex gap-[20px]">
            {/* Left Category Sidebar — exact 260 x 475 */}
            <div
              role="radiogroup"
              aria-label="Payment methods"
              className="w-[260px] h-full shrink-0 flex flex-col gap-[6px]"
            >
              {DEPOSIT_CATEGORIES.map((cat) => {
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => scrollDesktopTo(cat.id)}
                    className={`w-full h-[94px] shrink-0 text-left rounded-[6px] px-[14px] py-[12px] transition-all cursor-pointer flex items-start gap-[10px] ${
                      isActive
                        ? 'keep-light-text bg-[#0FAF59] border border-[#0FAF59]'
                        : 'bg-[#363B4A] hover:bg-[#3D4354] border border-[#454B5E]'
                    }`}
                  >
                    <div
                      className={`mt-[1px] shrink-0 ${
                        isActive ? 'text-white' : 'text-[#E3E7F2]'
                      }`}
                    >
                      <CategoryIcon id={cat.id} className="w-[15px] h-[15px]" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-extrabold text-white tracking-[0.02em] leading-[1.2] uppercase">
                        {cat.tabLabel}
                      </div>
                      <div
                        className={`text-[11px] font-medium mt-[2px] leading-[1.2] ${
                          isActive ? 'text-white/85' : 'text-[#9DA5BC]'
                        }`}
                      >
                        {cat.countLabel}
                      </div>

                      {/* Mini payment preview icons row */}
                      <div className="flex items-center gap-[5px] mt-[10px]">
                        {cat.previewIcons.map((iconSrc, idx) => (
                          <span
                            key={`${cat.id}-prev-${idx}`}
                            className="w-[18px] h-[18px] flex items-center justify-center shrink-0"
                          >
                            <img
                              src={iconSrc}
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="max-w-full max-h-full object-contain"
                            />
                          </span>
                        ))}
                        {cat.moreCount && (
                          <span
                            className={`h-[17px] px-[4px] rounded-[3px] text-[9.5px] font-bold flex items-center justify-center leading-none tabular-nums ${
                              isActive
                                ? 'bg-white text-[#1E2334]'
                                : 'bg-[#2B3040] border border-[#525A70] text-white'
                            }`}
                          >
                            +{cat.moreCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Scrollable Payment Methods List (564px outer -> ~550.36px card grid + scrollbar) */}
            <div
              ref={desktopScrollRef}
              onScroll={handleDesktopScroll}
              className="flex-1 min-w-0 h-full overflow-y-auto pr-[10px] deposit-desktop-scroll"
            >
              <div className="flex flex-col gap-[20px] pb-4">
                {DEPOSIT_CATEGORIES.map((cat) => {
                  const methods = DEPOSIT_METHODS_BY_CATEGORY[cat.id];
                  return (
                    <div
                      key={cat.id}
                      ref={(el) => {
                        desktopSectionRefs.current[cat.id] = el;
                      }}
                    >
                      <h3 className="text-[14.5px] font-bold text-white mb-[10px] leading-[18px]">
                        {cat.sectionTitle} ({cat.count})
                      </h3>
                      <div className="grid grid-cols-2 gap-[8px]">
                        {methods.map((method) => renderMethodCard(method, false))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ====================================================================
          MOBILE VERSION (< 768px)
          Exact match to IMG_0350 / IMG_0351 / IMG_0352
         ==================================================================== */}
      <div
        className="flex md:hidden flex-col w-full h-[100dvh] bg-[#2B3040] overflow-hidden select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Header (matches IMG_0350: Deposit + X + dashed divider) */}
        <div
          className={`shrink-0 flex items-center justify-between px-4 transition-all duration-150 ${
            mobileCompactTabs && !selectedMethod
              ? 'h-0 opacity-0 overflow-hidden py-0 border-b-0'
              : 'h-[58px] opacity-100 border-b border-dashed border-[#495066]'
          }`}
        >
          <h2 className="text-[22px] font-bold text-white leading-none tracking-[-0.01em]">
            Deposit
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close deposit"
            className="p-1.5 -mr-1.5 text-[#9DA5BC] hover:text-white active:scale-95 transition-all cursor-pointer"
          >
            <X className="w-[22px] h-[22px] stroke-[2.2]" />
          </button>
        </div>

        {selectedMethod ? (
          <div className="flex-1 overflow-y-auto dark-scroll">
            {renderCheckoutStep(true)}
          </div>
        ) : (
          <div
            ref={mobileScrollRef}
            onScroll={handleMobileScroll}
            className="flex-1 overflow-y-auto no-scrollbar"
          >
            {/* 3-Column Category Tabs (taller with icons at top, compact single row sticky when scrolled) */}
            <div
              className={`sticky top-0 z-20 bg-[#2B3040] px-3 transition-all duration-150 ${
                mobileCompactTabs ? 'py-2.5 shadow-[0_6px_16px_rgba(0,0,0,0.28)]' : 'pt-4 pb-2'
              }`}
            >
              <div className="grid grid-cols-3 gap-2">
                {DEPOSIT_CATEGORIES.map((cat) => {
                  const isActive = activeCategory === cat.id;
                  return (
                    <button
                      key={`m-tab-${cat.id}`}
                      type="button"
                      onClick={() => scrollMobileTo(cat.id)}
                      className={`w-full rounded-[7px] flex flex-col items-center justify-center transition-all cursor-pointer active:scale-[0.98] ${
                        mobileCompactTabs ? 'h-[36px] py-0' : 'h-[66px] py-2 gap-1.5'
                      } ${
                        isActive
                          ? 'keep-light-text bg-[#0FAF59] border border-[#14C466] text-white'
                          : 'bg-[#363A4A] border border-[#495066] text-white'
                      }`}
                    >
                      {!mobileCompactTabs && (
                        <CategoryIcon id={cat.id} className="w-[21px] h-[21px]" />
                      )}
                      <span
                        className={`font-extrabold tracking-[0.03em] uppercase leading-none ${
                          mobileCompactTabs ? 'text-[12px]' : 'text-[11.5px]'
                        }`}
                      >
                        {cat.tabLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stacked Payment Method Sections */}
            <div className="px-3 pt-3 pb-10 flex flex-col gap-6">
              {DEPOSIT_CATEGORIES.map((cat) => {
                const methods = DEPOSIT_METHODS_BY_CATEGORY[cat.id];
                return (
                  <div
                    key={`m-sec-${cat.id}`}
                    ref={(el) => {
                      mobileSectionRefs.current[cat.id] = el;
                    }}
                  >
                    <h3 className="text-[19px] font-bold text-white mb-3 px-0.5 leading-tight tracking-[-0.01em]">
                      {cat.sectionTitle} ({cat.count})
                    </h3>
                    <div className="flex flex-col gap-[7px]">
                      {methods.map((method) => renderMethodCard(method, true))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
