import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  Plus,
  Menu,
  Eye,
  EyeOff,
  Pencil,
  RotateCw,
  Check,
  X,
} from 'lucide-react';
import { AccountMode, CurrencyCode } from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';
import { NotificationsPopover } from './NotificationsPopover';
import { useSettings } from '../context/SettingsContext';
import { GlobalNotificationRecord } from '../firebase';

interface TopHeaderProps {
  accountMode: AccountMode;
  liveBalance: number;
  demoBalance: number;
  accountCurrency: CurrencyCode;
  balanceHidden: boolean;
  dailyLossLimit: number | null;
  dailyNetLoss: number;
  accountEmail: string;
  accountId: string;
  unreadNotifications: number;
  globalNotifications?: GlobalNotificationRecord[];
  alerts: Array<{ id: string; symbol: string; price: number }>;
  onToggleAccountMode: (mode: AccountMode) => void;
  onToggleBalanceHidden: () => void;
  onOpenExchangeCurrency: () => void;
  onOpenDailyLimit: () => void;
  onRefillDemo: () => void;
  onSetDemoBalance: (val: number) => void;
  onOpenDeposit: () => void;
  onOpenWithdrawal: () => void;
  onOpenPayments: () => void;
  onOpenTrades: () => void;
  onOpenMyAccount: () => void;
  onOpenVipIndicators: () => void;
  onOpenVipMembers: () => void;
  onOpenVipAccess: () => void;
  onOpenLogout: () => void;
  onClearNotifications: () => void;
  onDecrementNotification: () => void;
  onNotificationAction: (action: 'deposit' | 'trader2026' | 'tournaments') => void;
  onToggleSidebar: () => void;
}

interface LiveTierInfo {
  id: 'standard' | 'pro' | 'vip';
  label: string;
  profitText: string;
  icon: string;
}

const getLiveTierInfo = (liveBalance: number, accountCurrency: CurrencyCode): LiveTierInfo => {
  const usdRate = getCurrencyConfig(accountCurrency).usdRate || 1;
  const liveUsd = liveBalance / usdRate;
  if (liveUsd >= 10000) {
    return {
      id: 'vip',
      label: 'VIP',
      profitText: '+4% profit',
      icon: '/assets/icons/icon_live_vip.png',
    };
  }
  if (liveUsd >= 5000) {
    return {
      id: 'pro',
      label: 'PRO',
      profitText: '+2% profit',
      icon: '/assets/icons/icon_live_pro.png',
    };
  }
  return {
    id: 'standard',
    label: 'STANDARD',
    profitText: '+0% profit',
    icon: '/assets/icons/icon_live_plane.png?v=2',
  };
};

interface AccountSwitcherPanelProps {
  accountMode: AccountMode;
  liveBalance: number;
  demoBalance: number;
  accountCurrency: CurrencyCode;
  currencySymbol: string;
  balanceHidden: boolean;
  dailyLossLimit: number | null;
  dailyNetLoss: number;
  accountEmail: string;
  accountId: string;
  onSelectMode: (mode: AccountMode) => void;
  onToggleBalanceHidden: () => void;
  onOpenExchangeCurrency: () => void;
  onOpenDailyLimit: () => void;
  onRefillDemo: () => void;
  onSetDemoBalance: (val: number) => void;
  onNavAction: (
    act:
      | 'deposit'
      | 'withdrawal'
      | 'payments'
      | 'trades'
      | 'account'
      | 'vipIndicators'
      | 'vipMembers'
      | 'vipAccess'
      | 'logout'
  ) => void;
}

const AccountSwitcherPanel: React.FC<AccountSwitcherPanelProps> = ({
  accountMode,
  liveBalance,
  demoBalance,
  accountCurrency,
  currencySymbol,
  balanceHidden,
  dailyLossLimit,
  dailyNetLoss,
  accountEmail,
  accountId,
  onSelectMode,
  onToggleBalanceHidden,
  onOpenExchangeCurrency,
  onOpenDailyLimit,
  onRefillDemo,
  onSetDemoBalance,
  onNavAction,
}) => {
  const { t } = useSettings();
  const [editingDemo, setEditingDemo] = useState(false);
  const [demoInput, setDemoInput] = useState(demoBalance.toFixed(2));
  const [refillSpinning, setRefillSpinning] = useState(false);

  const fmt = (n: number) =>
    `${currencySymbol}${n.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const handleSaveDemo = () => {
    const parsed = parseFloat(demoInput.replace(/[^0-9.]/g, ''));
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onSetDemoBalance(Math.min(9_999_999, Number(parsed.toFixed(2))));
    }
    setEditingDemo(false);
  };

  const handleTriggerRefill = (e: React.MouseEvent) => {
    e.stopPropagation();
    setRefillSpinning(true);
    onRefillDemo();
    setTimeout(() => setRefillSpinning(false), 500);
  };

  const limitReached = dailyLossLimit !== null && dailyNetLoss >= dailyLossLimit;
  const liveTier = getLiveTierInfo(liveBalance, accountCurrency);

  return (
    <div className="mob-panel-slide-in md:modal-pop-120fps fixed md:absolute left-2 right-2 top-[calc(50px+env(safe-area-inset-top,0px))] md:left-auto md:right-0 md:top-auto md:mt-1.5 md:w-[376px] max-w-[calc(100vw-16px)] md:max-w-none max-h-[calc(100dvh-60px-env(safe-area-inset-top,0px))] overflow-y-auto overflow-x-hidden dark-scroll bg-[#000000] border border-[#1E212B] rounded-[6px] p-[9px] shadow-[0_20px_50px_rgba(0,0,0,0.85)] flex items-stretch gap-1.5 z-50 select-none">
      {/* Left Column: Account Details & Live / Demo Switcher Card (#1C1F2D inside #000000 frame) */}
      <div className="flex-1 bg-[#1C1F2D] border border-[#262936] rounded-[6px] p-3 min-[340px]:p-3.5 flex flex-col min-w-0">
        {/* Top Tier Status (STANDARD / PRO / VIP) + Split Eye Button */}
        <div className="bg-[#282A38] rounded-[5px] flex items-stretch overflow-hidden mb-3">
          <div className="flex-1 px-2.5 py-2 flex items-center gap-2.5 min-w-0">
            {balanceHidden ? (
              <img
                src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
                alt="QUOTEX"
                className="w-[22px] h-[22px] object-contain shrink-0"
              />
            ) : (
              <img
                src={liveTier.icon}
                alt={liveTier.label}
                className="w-[21px] h-[21px] object-contain shrink-0"
              />
            )}
            <div className="leading-tight min-w-0">
              <div className="text-[10px] font-semibold text-[#8E96B0] tracking-[0.02em]">
                {balanceHidden ? '***:' : `${liveTier.label}:`}
              </div>
              <div className="text-[12px] font-bold text-white tracking-[0.02em]">
                {balanceHidden ? '*******' : liveTier.profitText}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleBalanceHidden}
            aria-label={balanceHidden ? 'Show balance' : 'Hide balance'}
            title={balanceHidden ? 'Show balance' : 'Hide balance'}
            className="w-[44px] border-l border-[#373A49] hover:bg-[#303344] flex items-center justify-center text-white/90 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            {balanceHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {/* Email & Account ID */}
        <div className="text-[12px] font-bold text-white truncate tracking-[0.01em]">
          {balanceHidden ? '***************' : accountEmail}
        </div>
        <div className="text-[11px] font-medium text-[#7D859F] tabular-nums mt-0.5 tracking-[0.02em]">
          ID: {balanceHidden ? '*******' : accountId}
        </div>

        {/* Currency Row + CHANGE button */}
        <div className="flex items-center gap-2 mt-2 pb-3 border-b border-[#333642]">
          <span className="text-[11.5px] text-[#7D859F]">
            {t('currencyLabel')} <strong className="text-white font-bold">{accountCurrency}</strong>
          </span>
          <button
            type="button"
            onClick={onOpenExchangeCurrency}
            className="px-2 py-[2.5px] rounded-[3px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[9.5px] font-bold tracking-[0.04em] cursor-pointer transition-colors"
          >
            {t('change')}
          </button>
        </div>

        {/* Live Account Radio Option */}
        <div className="py-3 border-b border-[#333642]">
          <button
            type="button"
            onClick={() => onSelectMode('live')}
            className="w-full flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <span
              className={`w-[15px] h-[15px] rounded-full flex items-center justify-center shrink-0 transition-colors ${
                accountMode === 'live'
                  ? 'border-[1.8px] border-white bg-transparent'
                  : 'border-[1.8px] border-[#666F8D] group-hover:border-[#9CA4BF]'
              }`}
            >
              {accountMode === 'live' && <span className="w-[7px] h-[7px] rounded-full bg-white" />}
            </span>
            <span className="text-[12px] font-semibold text-white">{t('liveAccountTitle')}</span>
          </button>

          <div className="pl-[25px] mt-1">
            <div className="text-[12.5px] font-bold text-white tabular-nums tracking-[0.02em]">
              {balanceHidden ? '*******' : fmt(liveBalance)}
            </div>
            <div
              className={`text-[10.5px] mt-1 leading-snug ${
                limitReached
                  ? 'text-[#EC5543] font-semibold'
                  : dailyLossLimit !== null
                  ? 'text-[#A8B1CC]'
                  : 'text-[#7D859F]'
              }`}
            >
              {dailyLossLimit === null
                ? t('limitNotSet')
                : limitReached
                ? `Daily limit reached (${fmt(dailyLossLimit)})`
                : `Daily limit: ${fmt(dailyLossLimit)}`}
            </div>
            <button
              type="button"
              onClick={onOpenDailyLimit}
              className="mt-1.5 text-[10px] font-bold tracking-[0.03em] text-[#0095FF] hover:text-[#3DB1FF] uppercase cursor-pointer"
            >
              {dailyLossLimit === null ? t('setLimit') : t('editLimit')}
            </button>
          </div>
        </div>

        {/* Demo Account Radio Option */}
        <div className="pt-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelectMode('demo')}
              className="flex items-center gap-2.5 text-left cursor-pointer group min-w-0"
            >
              <span
                className={`w-[15px] h-[15px] rounded-full flex items-center justify-center shrink-0 transition-colors ${
                  accountMode === 'demo'
                    ? 'border-[1.8px] border-white bg-transparent'
                    : 'border-[1.8px] border-[#666F8D] group-hover:border-[#9CA4BF]'
                }`}
              >
                {accountMode === 'demo' && <span className="w-[7px] h-[7px] rounded-full bg-white" />}
              </span>
              <span className="text-[12px] font-semibold text-white truncate">{t('demoAccountTitle')}</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDemoInput(demoBalance.toFixed(2));
                setEditingDemo((v) => !v);
              }}
              aria-label="Edit demo balance"
              title="Edit demo balance"
              className="text-[#8E96B0] hover:text-white p-0.5 cursor-pointer shrink-0"
            >
              <Pencil className="w-[13px] h-[13px]" />
            </button>
          </div>

          <div className="pl-[25px] mt-1">
            {editingDemo ? (
              <div className="flex items-center gap-1 mt-1">
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  value={demoInput}
                  onChange={(e) => setDemoInput(e.target.value.replace(/[^0-9.]/g, ''))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveDemo();
                    else if (e.key === 'Escape') setEditingDemo(false);
                  }}
                  className="w-[96px] h-[26px] px-2 rounded-[4px] bg-[#161925] border border-[#0095FF] text-[12px] font-bold text-white tabular-nums focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveDemo}
                  aria-label="Save demo balance"
                  className="w-[24px] h-[24px] rounded-[4px] bg-[#0FAF59] hover:bg-[#13C264] text-white flex items-center justify-center cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingDemo(false)}
                  aria-label="Cancel"
                  className="w-[24px] h-[24px] rounded-[4px] bg-[#32394E] hover:bg-[#3F4761] text-[#B6BED4] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-[12.5px] font-bold text-white tabular-nums tracking-[0.02em]">
                  {balanceHidden ? '*******' : fmt(demoBalance)}
                </span>
                {!balanceHidden && (
                  <button
                    type="button"
                    onClick={handleTriggerRefill}
                    aria-label="Refill demo balance"
                    title="Refill Demo Account"
                    className="text-white/80 hover:text-white cursor-pointer"
                  >
                    <RotateCw
                      className={`w-[13px] h-[13px] transition-transform duration-500 ${
                        refillSpinning ? 'rotate-[360deg]' : ''
                      }`}
                    />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Quick Links & Logout (Pure Black #000000) */}
      <div className="w-[106px] min-[340px]:w-[122px] sm:w-[132px] bg-[#000000] px-2.5 min-[340px]:px-3 py-3 flex flex-col justify-between shrink-0">
        <div className="flex flex-col gap-2.5">
          {(
            [
              [t('deposit'), 'deposit'],
              [t('withdrawal'), 'withdrawal'],
              [t('payments'), 'payments'],
              [t('trades'), 'trades'],
              [t('myAccount'), 'account'],
              ['VIP Indicators', 'vipIndicators'],
            ] as const
          ).map(([label, act]) => (
            <button
              key={act}
              type="button"
              onClick={() => onNavAction(act)}
              className="text-left text-[12px] font-semibold text-[#E8ECF7] hover:text-white transition-colors cursor-pointer"
            >
              {label}
            </button>
          ))}

          {/* Admin-only VIP ACCESS button at bottom of dark menu */}
          <button
            type="button"
            onClick={() => onNavAction('vipAccess')}
            className="keep-light-text mt-0.5 w-full h-[31px] px-2 rounded-[5px] bg-[#211836] hover:bg-[#2B1F48] border border-[#6E34BC] hover:border-[#8D4EE6] shadow-[0_0_10px_rgba(110,52,188,0.2)] flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
          >
            <img
              src="/assets/icons/icon_live_vip.png"
              alt="VIP Access"
              className="w-[13px] h-[13px] object-contain shrink-0"
            />
            <span className="text-[10.5px] font-extrabold tracking-[0.04em] uppercase bg-gradient-to-r from-[#EEDBFF] via-[#D8B4FF] to-[#F4CAFF] bg-clip-text text-transparent leading-none whitespace-nowrap">
              VIP ACCESS
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavAction('logout')}
          className="flex items-center gap-2 text-[#DE4A3F] hover:text-[#FF6256] text-[12px] font-semibold mt-4 pt-3 border-t border-[#1A1A1A] cursor-pointer"
        >
          <img
            src="/assets/icons/icon_logout.png"
            alt="Logout"
            className="w-[14px] h-[14px] object-contain shrink-0"
          />
          <span>{t('logout')}</span>
        </button>
      </div>
    </div>
  );
};

export const TopHeader: React.FC<TopHeaderProps> = ({
  accountMode,
  liveBalance,
  demoBalance,
  accountCurrency,
  balanceHidden,
  dailyLossLimit,
  dailyNetLoss,
  accountEmail,
  accountId,
  unreadNotifications,
  globalNotifications = [],
  alerts,
  onToggleAccountMode,
  onToggleBalanceHidden,
  onOpenExchangeCurrency,
  onOpenDailyLimit,
  onRefillDemo,
  onSetDemoBalance,
  onOpenDeposit,
  onOpenWithdrawal,
  onOpenPayments,
  onOpenTrades,
  onOpenMyAccount,
  onOpenVipIndicators,
  onOpenVipMembers,
  onOpenVipAccess,
  onOpenLogout,
  onClearNotifications,
  onDecrementNotification,
  onNotificationAction,
  onToggleSidebar,
}) => {
  const { t } = useSettings();
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('qx_read_global_notifs_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed as Record<string, boolean>;
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });
  const [allNotifsRead, setAllNotifsRead] = useState(false);

  const unreadGlobalCount = globalNotifications.reduce(
    (acc, gn) => (readNotifIds[gn.id] ? acc : acc + 1),
    0
  );
  const totalUnreadBadge = unreadNotifications + unreadGlobalCount;

  const mobileDropdownRef = useRef<HTMLDivElement>(null);
  const desktopDropdownRef = useRef<HTMLDivElement>(null);
  const mobileNotifRef = useRef<HTMLDivElement>(null);
  const desktopNotifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inAccount =
        mobileDropdownRef.current?.contains(target) ||
        desktopDropdownRef.current?.contains(target);
      if (!inAccount) {
        setAccountDropdownOpen(false);
      }
      const inNotif =
        mobileNotifRef.current?.contains(target) ||
        desktopNotifRef.current?.contains(target);
      if (!inNotif) {
        setNotificationsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountDropdownOpen(false);
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const persistReadMap = (next: Record<string, boolean>) => {
    try {
      localStorage.setItem('qx_read_global_notifs_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleMarkAllRead = () => {
    setAllNotifsRead(true);
    setReadNotifIds((prev) => {
      const next = { ...prev };
      for (const gn of globalNotifications) {
        next[gn.id] = true;
      }
      persistReadMap(next);
      return next;
    });
    onClearNotifications();
  };

  const handleMarkOneRead = (id: string) => {
    const isGlobal = globalNotifications.some((gn) => gn.id === id);
    setReadNotifIds((prev) => {
      const next = { ...prev, [id]: true };
      persistReadMap(next);
      return next;
    });
    if (!isGlobal) {
      onDecrementNotification();
    }
  };

  const currencyCfg = getCurrencyConfig(accountCurrency);
  const activeBalance = accountMode === 'live' ? liveBalance : demoBalance;
  const formattedBalance = activeBalance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const headerDisplayBalance = balanceHidden
    ? '*******'
    : `${currencyCfg.symbol}${formattedBalance}`;

  const handleNavAction = (
    act:
      | 'deposit'
      | 'withdrawal'
      | 'payments'
      | 'trades'
      | 'account'
      | 'vipIndicators'
      | 'vipMembers'
      | 'vipAccess'
      | 'logout'
  ) => {
    setAccountDropdownOpen(false);
    if (act === 'deposit') onOpenDeposit();
    else if (act === 'withdrawal') onOpenWithdrawal();
    else if (act === 'payments') onOpenPayments();
    else if (act === 'trades') onOpenTrades();
    else if (act === 'account') onOpenMyAccount();
    else if (act === 'vipIndicators') onOpenVipIndicators();
    else if (act === 'vipMembers') onOpenVipMembers();
    else if (act === 'vipAccess') onOpenVipAccess();
    else onOpenLogout();
  };

  const liveTier = getLiveTierInfo(liveBalance, accountCurrency);
  const accountIconSrc =
    accountMode === 'live' ? liveTier.icon : '/assets/icons/icon_demo_cap.png?v=2';

  return (
    <header
      className="mob-header-bar pt-[env(safe-area-inset-top,0px)] h-[calc(39.2px+env(safe-area-inset-top,0px))] md:pt-0 md:h-[63px] bg-[#1C1F2D] font-['Roboto',Arial,Helvetica,sans-serif] shrink-0 z-40 relative"
    >
      {/* MOBILE HEADER (< 768px) — exact equal 25.2px height (+5% downward expansion) & spacing matching IMG_0546 / IMG_0547 */}
      <div className="flex md:hidden items-start pt-[7px] justify-between flex-nowrap h-full w-full max-w-full overflow-hidden px-[10px] gap-[6px]">
        <div className="flex items-center flex-nowrap gap-[6px] min-w-0 flex-1 overflow-hidden">
          <div className="relative min-w-0 max-w-full flex-shrink flex items-center" ref={mobileDropdownRef}>
            <button
              onClick={() => {
                setNotificationsOpen(false);
                setAccountDropdownOpen((v) => !v);
              }}
              className="mob-press h-[25.2px] px-[8px] rounded-[4px] bg-[#2B3040] hover:bg-[#343B4F] flex items-center flex-nowrap gap-[6px] cursor-pointer min-w-0 max-w-full transition-colors leading-none"
            >
              {!balanceHidden && (
                <img
                  src={accountIconSrc}
                  alt="Account"
                  className="w-[14px] h-[14px] min-[340px]:w-[15px] min-[340px]:h-[14px] object-contain shrink-0"
                />
              )}
              <span
                className={`hidden min-[290px]:inline text-[9.5px] min-[340px]:text-[10.5px] font-bold tracking-[0.02em] leading-none shrink-0 whitespace-nowrap ${
                  balanceHidden
                    ? 'text-[#73798B]'
                    : accountMode === 'live'
                    ? 'text-[#0FAF59]'
                    : 'text-[#F5A623]'
                }`}
              >
                {balanceHidden ? '*******' : accountMode === 'live' ? 'LIVE' : 'DEMO'}
              </span>
              <span
                className={`text-[11px] min-[340px]:text-[12px] font-bold tabular-nums tracking-[0.02em] leading-none truncate min-w-0 whitespace-nowrap ${
                  balanceHidden ? 'text-[#8C93A8]' : 'text-white'
                }`}
              >
                {headerDisplayBalance}
              </span>
              <ChevronDown className="w-3 h-3 text-[#9BA3BC] shrink-0" />
            </button>
            {accountDropdownOpen && (
              <>
                <div
                  className="md:hidden fixed inset-0 top-[calc(39.2px+env(safe-area-inset-top,0px))] bg-black/45 backdrop-fade-120fps z-40"
                  onClick={() => setAccountDropdownOpen(false)}
                  aria-hidden="true"
                />
                <AccountSwitcherPanel
                  accountMode={accountMode}
                  liveBalance={liveBalance}
                  demoBalance={demoBalance}
                  accountCurrency={accountCurrency}
                  currencySymbol={currencyCfg.symbol}
                  balanceHidden={balanceHidden}
                  dailyLossLimit={dailyLossLimit}
                  dailyNetLoss={dailyNetLoss}
                  accountEmail={accountEmail}
                  accountId={accountId}
                  onSelectMode={(m) => {
                    onToggleAccountMode(m);
                    setAccountDropdownOpen(false);
                  }}
                  onToggleBalanceHidden={onToggleBalanceHidden}
                  onOpenExchangeCurrency={() => {
                    setAccountDropdownOpen(false);
                    onOpenExchangeCurrency();
                  }}
                  onOpenDailyLimit={() => {
                    setAccountDropdownOpen(false);
                    onOpenDailyLimit();
                  }}
                  onRefillDemo={onRefillDemo}
                  onSetDemoBalance={onSetDemoBalance}
                  onNavAction={handleNavAction}
                />
              </>
            )}
          </div>

          <div className="relative shrink-0 flex items-center" ref={mobileNotifRef}>
            <button
              onClick={() => {
                setAccountDropdownOpen(false);
                setNotificationsOpen((v) => !v);
              }}
              aria-label="Notifications"
              className={`mob-press h-[25.2px] px-[8px] rounded-[4px] transition-colors flex items-center flex-nowrap gap-[5px] cursor-pointer shrink-0 leading-none ${
                notificationsOpen ? 'bg-[#363E54]' : 'bg-[#2B3040] hover:bg-[#343B4F]'
              }`}
            >
              <img
                src="/assets/icons/icon_bell.png?v=2"
                alt="Notifications"
                className="w-[12px] h-[14px] min-[340px]:w-[13px] min-[340px]:h-[15px] object-contain theme-invert-icon shrink-0"
              />
              {totalUnreadBadge > 0 && (
                <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-[#E64D3D] text-white text-[9px] min-[340px]:text-[9.5px] font-bold flex items-center justify-center tabular-nums leading-none">
                  {totalUnreadBadge}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <>
                <div
                  className="md:hidden fixed inset-0 top-[calc(39.2px+env(safe-area-inset-top,0px))] bg-black/50 backdrop-fade-120fps z-40"
                  onClick={() => setNotificationsOpen(false)}
                  aria-hidden="true"
                />
                <div className="mob-notif-slide fixed left-2 right-2 top-[calc(43.2px+env(safe-area-inset-top,0px))] z-50">
                  <NotificationsPopover
                    alerts={alerts}
                    globalNotifications={globalNotifications}
                    unreadCount={totalUnreadBadge}
                    readIds={readNotifIds}
                    allRead={allNotifsRead}
                    onMarkAllRead={handleMarkAllRead}
                    onMarkOneRead={handleMarkOneRead}
                    onClose={() => setNotificationsOpen(false)}
                    onAction={(act) => {
                      setNotificationsOpen(false);
                      onNotificationAction(act);
                    }}
                  />
                </div>
              </>
            )}
          </div>
        </div>

        <button
          onClick={onOpenDeposit}
          className="mob-press-strong h-[25.2px] px-[10px] rounded-[4px] bg-[#0FAF59] hover:bg-[#13C264] transition-all flex items-center justify-center text-white text-[11.5px] min-[340px]:text-[12px] font-bold leading-none cursor-pointer whitespace-nowrap shrink-0"
        >
          {t('deposit')}
        </button>
      </div>

      {/* WINDOWS / DESKTOP HEADER (>= 768px) — Exact 63px height, 15px 10px 10px bar padding, 38px controls */}
      <div className="hidden md:flex items-stretch h-full relative">
        {/* Far-Left Hamburger aligned with 72px sidebar (60px centered nav) */}
        <button
          onClick={onToggleSidebar}
          aria-label="Open navigation menu"
          className="w-[72px] h-full pt-[5px] flex items-center justify-center text-[#9BA3BC] hover:text-white transition-colors shrink-0 cursor-pointer"
        >
          <Menu className="w-[21px] h-[21px] stroke-[1.8]" />
        </button>

        {/* Main Top Header Bar (height 63px, padding: 15px 10px 10px 10px -> 38px inner track) */}
        <div className="flex-1 flex items-center justify-between min-w-0 pt-[15px] pr-[10px] pb-[10px] pl-[10px]">
          {/* Left: QUOTEX Brand + Descriptor */}
          <div className="flex items-center gap-[9px] min-w-0 shrink-0">
            <img
              src="/assets/icons/logo_mark.png"
              alt="QUOTEX Logo"
              className="w-[23px] h-[23px] object-contain shrink-0 theme-invert-icon"
            />
            <span className="text-[18px] font-black tracking-[0.04em] text-white whitespace-nowrap shrink-0 leading-none">
              QUOTEX
            </span>
            <span className="hidden lg:inline-block w-[4px] h-[4px] rounded-full bg-[#4B5268] mx-[3px] shrink-0" />
            <span className="hidden lg:inline text-[11px] font-bold tracking-[0.06em] text-[#687089] whitespace-nowrap shrink-0 leading-none">
              {t('webTradingPlatform')}
            </span>
          </div>

          {/* Right Action Cluster (38px height, exact Bell + Account + Deposit/Withdrawal sizing) */}
          <div className="ml-auto flex items-center gap-2 lg:gap-[12px] h-[38px] shrink-0 z-10">
            {/* Notification Bell (66 x 38, bg #2B3040, padding 0 12px) */}
            <div className="relative" ref={desktopNotifRef}>
              <button
                onClick={() => {
                  setAccountDropdownOpen(false);
                  setNotificationsOpen((v) => !v);
                }}
                aria-label="Notifications"
                className={`h-[38px] px-[12px] rounded-[4px] transition-colors flex items-center gap-[8px] cursor-pointer shrink-0 ${
                  notificationsOpen ? 'bg-[#363E54]' : 'bg-[#2B3040] hover:bg-[#343B4F]'
                }`}
              >
                <img
                  src="/assets/icons/icon_bell.png?v=2"
                  alt="Notifications"
                  className="w-[16px] h-[18px] object-contain theme-invert-icon shrink-0"
                />
                {totalUnreadBadge > 0 && (
                  <span className="min-w-[19px] h-[19px] px-[5px] rounded-full bg-[#E64D3D] text-white text-[10.5px] font-bold flex items-center justify-center tabular-nums leading-none">
                    {totalUnreadBadge}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-[46px] z-50">
                  <NotificationsPopover
                    alerts={alerts}
                    globalNotifications={globalNotifications}
                    unreadCount={totalUnreadBadge}
                    readIds={readNotifIds}
                    allRead={allNotifsRead}
                    onMarkAllRead={handleMarkAllRead}
                    onMarkOneRead={handleMarkOneRead}
                    onAction={(act) => {
                      setNotificationsOpen(false);
                      onNotificationAction(act);
                    }}
                  />
                </div>
              )}
            </div>

            {/* Account Switcher (~150 x 38, bg #2B3040, padding 4px 12px) */}
            <div className="relative" ref={desktopDropdownRef}>
              <button
                onClick={() => {
                  setNotificationsOpen(false);
                  setAccountDropdownOpen((v) => !v);
                }}
                className="h-[38px] min-w-[126px] lg:min-w-[150px] py-[4px] px-2.5 lg:px-[12px] rounded-[4px] bg-[#2B3040] hover:bg-[#343B4F] transition-colors flex items-center justify-between gap-2 lg:gap-[10px] cursor-pointer shrink-0"
              >
                <div className="flex items-center gap-[9px] min-w-0">
                  {!balanceHidden && (
                    <img
                      src={accountIconSrc}
                      alt="Account"
                      className="w-[19px] h-[19px] object-contain shrink-0"
                    />
                  )}
                  <div className="flex flex-col items-start text-left leading-[1.15] min-w-0">
                    <span
                      className={`text-[10px] font-bold tracking-[0.03em] uppercase whitespace-nowrap ${
                        balanceHidden
                          ? 'text-[#73798B]'
                          : accountMode === 'live'
                          ? 'text-[#0FAF59]'
                          : 'text-[#F5A623]'
                      }`}
                    >
                      {balanceHidden
                        ? '*******'
                        : accountMode === 'live'
                        ? t('liveAccount')
                        : t('demoAccount')}
                    </span>
                    <span
                      className={`text-[13.5px] font-bold tabular-nums tracking-[0.02em] whitespace-nowrap mt-[1px] ${
                        balanceHidden ? 'text-[#8C93A8]' : 'text-white'
                      }`}
                    >
                      {headerDisplayBalance}
                    </span>
                  </div>
                </div>
                <ChevronDown className="w-[13px] h-[13px] text-[#9BA3BC] shrink-0" />
              </button>

              {accountDropdownOpen && (
                <AccountSwitcherPanel
                  accountMode={accountMode}
                  liveBalance={liveBalance}
                  demoBalance={demoBalance}
                  accountCurrency={accountCurrency}
                  currencySymbol={currencyCfg.symbol}
                  balanceHidden={balanceHidden}
                  dailyLossLimit={dailyLossLimit}
                  dailyNetLoss={dailyNetLoss}
                  accountEmail={accountEmail}
                  accountId={accountId}
                  onSelectMode={(m) => {
                    onToggleAccountMode(m);
                    setAccountDropdownOpen(false);
                  }}
                  onToggleBalanceHidden={onToggleBalanceHidden}
                  onOpenExchangeCurrency={() => {
                    setAccountDropdownOpen(false);
                    onOpenExchangeCurrency();
                  }}
                  onOpenDailyLimit={() => {
                    setAccountDropdownOpen(false);
                    onOpenDailyLimit();
                  }}
                  onRefillDemo={onRefillDemo}
                  onSetDemoBalance={onSetDemoBalance}
                  onNavAction={handleNavAction}
                />
              )}
            </div>

            {/* Deposit + Withdrawal Group (194 x 38, 14px Roboto bold) */}
            <div className="flex items-center gap-1.5 lg:gap-[8px] h-[38px] shrink-0">
              <button
                onClick={onOpenDeposit}
                className="h-[38px] px-2.5 lg:px-[14px] rounded-[4px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.98] transition-all text-white text-[13px] lg:text-[14px] font-bold leading-[18px] flex items-center gap-[6px] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-[14px] h-[14px] stroke-[2.6] shrink-0" />
                <span className="leading-[18px]">{t('deposit')}</span>
              </button>

              <button
                onClick={onOpenWithdrawal}
                className="h-[38px] px-2.5 lg:px-[14px] rounded-[4px] bg-[#3A4155] hover:bg-[#464F68] active:scale-[0.98] transition-all text-white text-[13px] lg:text-[14px] font-bold leading-[18px] flex items-center justify-center cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="leading-[18px]">{t('withdrawal')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
