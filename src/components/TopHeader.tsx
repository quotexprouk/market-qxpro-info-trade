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
    icon: '/assets/icons/icon_live_plane.png',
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
    <div className="absolute left-0 md:left-auto md:right-0 mt-1.5 w-[316px] sm:w-[356px] bg-[#1F2433] border border-[#2F364B] rounded-[6px] shadow-[0_20px_50px_rgba(0,0,0,0.75)] flex overflow-hidden z-50 select-none">
      {/* Left Column: Account Details & Live / Demo Switcher */}
      <div className="flex-1 p-3.5 flex flex-col min-w-0">
        {/* Top Tier Status (STANDARD / PRO / VIP) + Eye Button Card */}
        <div className="bg-[#262C3E] rounded-[5px] flex items-stretch overflow-hidden mb-3">
          <div className="flex-1 px-2.5 py-2 flex items-center gap-2.5 min-w-0">
            <img
              src={liveTier.icon}
              alt={liveTier.label}
              className="w-[21px] h-[21px] object-contain shrink-0"
            />
            <div className="leading-tight min-w-0">
              <div className="text-[10px] font-semibold text-[#8E96B0] tracking-[0.02em]">
                {liveTier.label}:
              </div>
              <div className="text-[12px] font-bold text-white">{liveTier.profitText}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleBalanceHidden}
            aria-label={balanceHidden ? 'Show balance' : 'Hide balance'}
            title={balanceHidden ? 'Show balance' : 'Hide balance'}
            className="w-[44px] border-l border-[#333B52] hover:bg-[#2E354A] flex items-center justify-center text-[#9EA6BE] hover:text-white transition-colors cursor-pointer shrink-0"
          >
            {balanceHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {/* Email & Account ID */}
        <div className="text-[12px] font-bold text-white truncate">{accountEmail}</div>
        <div className="text-[11px] font-medium text-[#7D859F] tabular-nums mt-0.5">
          ID: {accountId}
        </div>

        {/* Currency Row + CHANGE button */}
        <div className="flex items-center gap-2 mt-2 pb-3 border-b border-[#2E354A]">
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
        <div className="py-3 border-b border-[#2E354A]">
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
            <div className="text-[12.5px] font-bold text-white tabular-nums">
              {balanceHidden ? '******' : fmt(liveBalance)}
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
                <span className="text-[12.5px] font-bold text-white tabular-nums">
                  {balanceHidden ? '******' : fmt(demoBalance)}
                </span>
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
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Quick Links & Logout (Dark Panel #0A0C12) */}
      <div className="w-[126px] sm:w-[138px] bg-[#0A0C12] p-3.5 flex flex-col justify-between shrink-0">
        <div className="flex flex-col gap-2.5">
          {(
            [
              [t('deposit'), 'deposit'],
              [t('withdrawal'), 'withdrawal'],
              [t('payments'), 'payments'],
              [t('trades'), 'trades'],
              [t('myAccount'), 'account'],
              ['VIP Indicators', 'vipIndicators'],
              ['VIP Members', 'vipMembers'],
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
        </div>

        <button
          type="button"
          onClick={() => onNavAction('logout')}
          className="flex items-center gap-2 text-[#DE4A3F] hover:text-[#FF6256] text-[12px] font-semibold mt-4 pt-3 border-t border-[#1C202E] cursor-pointer"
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
  onOpenLogout,
  onClearNotifications,
  onDecrementNotification,
  onNotificationAction,
  onToggleSidebar,
}) => {
  const { t } = useSettings();
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<Record<string, boolean>>({});
  const [allNotifsRead, setAllNotifsRead] = useState(false);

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

  const handleMarkAllRead = () => {
    setAllNotifsRead(true);
    onClearNotifications();
  };

  const handleMarkOneRead = (id: string) => {
    setReadNotifIds((prev) => ({ ...prev, [id]: true }));
    onDecrementNotification();
  };

  const currencyCfg = getCurrencyConfig(accountCurrency);
  const activeBalance = accountMode === 'live' ? liveBalance : demoBalance;
  const formattedBalance = activeBalance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const headerDisplayBalance = balanceHidden
    ? '••••••'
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
    else onOpenLogout();
  };

  const liveTier = getLiveTierInfo(liveBalance, accountCurrency);
  const accountIconSrc =
    accountMode === 'live' ? liveTier.icon : '/assets/icons/icon_demo_cap.png';

  return (
    <header className="h-[46px] md:h-[54px] xl:h-[58px] bg-[#1C1F2D] shrink-0 z-40 relative">
      {/* MOBILE HEADER (< 768px) */}
      <div className="flex md:hidden items-center justify-between h-full px-2.5 gap-2">
        <div className="flex items-center gap-2">
          <div className="relative" ref={mobileDropdownRef}>
            <button
              onClick={() => {
                setNotificationsOpen(false);
                setAccountDropdownOpen((v) => !v);
              }}
              className="h-[32px] px-2.5 rounded-[6px] bg-[#2B3040] hover:bg-[#343B4F] flex items-center gap-1.5 cursor-pointer"
            >
              <img
                src={accountIconSrc}
                alt="Account"
                className="w-[15px] h-[15px] object-contain shrink-0"
              />
              <span
                className={`text-[11px] font-extrabold tracking-[0.03em] ${
                  accountMode === 'live' ? 'text-[#0FAF59]' : 'text-[#F5A623]'
                }`}
              >
                {accountMode === 'live' ? 'LIVE' : 'DEMO'}
              </span>
              <span className="text-[12.5px] font-bold text-white tabular-nums">
                {headerDisplayBalance}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#9BA3BC]" />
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

          <div className="relative" ref={mobileNotifRef}>
            <button
              onClick={() => {
                setAccountDropdownOpen(false);
                setNotificationsOpen((v) => !v);
              }}
              aria-label="Notifications"
              className={`h-[32px] px-2.5 rounded-[6px] transition-colors flex items-center gap-1.5 cursor-pointer ${
                notificationsOpen ? 'bg-[#363E54]' : 'bg-[#2B3040] hover:bg-[#343B4F]'
              }`}
            >
              <img
                src="/assets/icons/icon_bell.png"
                alt="Notifications"
                className="w-[14px] h-[16px] object-contain"
              />
              {unreadNotifications > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#E64D3D] text-white text-[10px] font-bold flex items-center justify-center tabular-nums leading-none">
                  {unreadNotifications}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="fixed left-2 right-2 top-[50px] z-50">
                <NotificationsPopover
                  alerts={alerts}
                  unreadCount={unreadNotifications}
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
        </div>

        <button
          onClick={onOpenDeposit}
          className="h-[32px] px-3.5 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.98] transition-all text-white text-[12.5px] font-bold cursor-pointer shrink-0"
        >
          Deposit
        </button>
      </div>

      {/* WINDOWS / DESKTOP HEADER (>= 768px) */}
      <div className="hidden md:flex items-center justify-between h-full pr-3 lg:pr-4 relative">
        {/* Left: Hamburger + QUOTEX Brand + Descriptor */}
        <div className="flex items-center h-full min-w-0 z-10">
          <button
            onClick={onToggleSidebar}
            aria-label="Open navigation menu"
            className="w-[70px] xl:w-[74px] h-full flex items-center justify-center text-[#9BA3BC] hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <Menu className="w-[22px] h-[22px] stroke-[1.8]" />
          </button>

          <div className="flex items-center gap-2.5 pl-1.5 min-w-0">
            <img
              src="/assets/icons/logo_mark.png"
              alt="QUOTEX Logo"
              className="w-[24px] h-[24px] xl:w-[25px] xl:h-[25px] object-contain shrink-0 theme-invert-icon"
            />
            <span className="text-[18px] xl:text-[19px] font-extrabold tracking-[0.04em] text-white whitespace-nowrap shrink-0 leading-none">
              QUOTEX
            </span>
            <span className="inline-block w-[4px] h-[4px] rounded-full bg-[#4B5268] mx-1 shrink-0" />
            <span className="text-[10.5px] xl:text-[11px] font-bold tracking-[0.07em] text-[#687089] whitespace-nowrap shrink-0">
              {t('webTradingPlatform')}
            </span>
          </div>
        </div>

        {/* Center: 50% Deposit Bonus Rocket Banner (cropped from uploaded screenshot) */}
        <div className="hidden lg:flex items-center justify-center pointer-events-none absolute inset-x-0 top-0 bottom-0 z-0">
          <button
            type="button"
            onClick={onOpenDeposit}
            title="Get a 50% bonus on your deposit!"
            className="pointer-events-auto flex items-center justify-center hover:brightness-110 active:scale-[0.985] transition-all cursor-pointer"
          >
            <img
              src="/assets/icons/promo_banner.png"
              alt="Get a 50% bonus on your deposit! 50%"
              className="h-[46px] xl:h-[50px] w-auto object-contain select-none"
            />
          </button>
        </div>

        {/* Right: Notification Bell + Account Switcher + Deposit + Withdrawal */}
        <div className="flex items-center gap-2.5 shrink-0 z-10">
          <div className="relative" ref={desktopNotifRef}>
            <button
              onClick={() => {
                setAccountDropdownOpen(false);
                setNotificationsOpen((v) => !v);
              }}
              aria-label="Notifications"
              className={`h-[36px] xl:h-[38px] px-3 rounded-[6px] transition-colors flex items-center gap-2 cursor-pointer shrink-0 ${
                notificationsOpen ? 'bg-[#363E54]' : 'bg-[#2B3040] hover:bg-[#343B4F]'
              }`}
            >
              <img
                src="/assets/icons/icon_bell.png"
                alt="Notifications"
                className="w-[15px] h-[17px] object-contain theme-invert-icon"
              />
              {unreadNotifications > 0 && (
                <span className="min-w-[20px] h-[19px] px-1.5 rounded-full bg-[#E64D3D] text-white text-[10.5px] font-bold flex items-center justify-center tabular-nums leading-none">
                  {unreadNotifications}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 top-[46px] xl:top-[48px] z-50">
                <NotificationsPopover
                  alerts={alerts}
                  unreadCount={unreadNotifications}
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

          <div className="relative" ref={desktopDropdownRef}>
            <button
              onClick={() => {
                setNotificationsOpen(false);
                setAccountDropdownOpen((v) => !v);
              }}
              className="h-[36px] xl:h-[38px] px-3.5 rounded-[6px] bg-[#2B3040] hover:bg-[#343B4F] transition-colors flex items-center gap-2.5 cursor-pointer shrink-0"
            >
              <img
                src={accountIconSrc}
                alt="Account"
                className="w-[20px] h-[20px] object-contain shrink-0"
              />
              <div className="flex flex-col items-start text-left leading-none">
                <span
                  className={`text-[9px] xl:text-[9.5px] font-extrabold tracking-[0.04em] uppercase ${
                    accountMode === 'live' ? 'text-[#0FAF59]' : 'text-[#F5A623]'
                  }`}
                >
                  {accountMode === 'live' ? t('liveAccount') : t('demoAccount')}
                </span>
                <span className="text-[12.5px] xl:text-[13.5px] font-bold text-white tabular-nums mt-[2px]">
                  {headerDisplayBalance}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#9BA3BC] ml-0.5 shrink-0" />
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

          <button
            onClick={onOpenDeposit}
            className="h-[36px] xl:h-[38px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.98] transition-all text-white text-[13px] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.6]" />
            <span>{t('deposit')}</span>
          </button>

          <button
            onClick={onOpenWithdrawal}
            className="flex h-[36px] xl:h-[38px] px-4 rounded-[6px] bg-[#3A4155] hover:bg-[#464F68] active:scale-[0.98] transition-all text-white text-[13px] font-bold items-center cursor-pointer whitespace-nowrap shrink-0"
          >
            {t('withdrawal')}
          </button>
        </div>
      </div>
    </header>
  );
};
