import React, { useEffect } from 'react';
import { SidebarSection } from './LeftSidebar';
import { useSettings } from '../context/SettingsContext';

interface NavigationDrawerProps {
  open: boolean;
  activeSection: SidebarSection;
  email: string;
  onClose: () => void;
  onSelectSection: (section: SidebarSection) => void;
  onOpenDeposit: () => void;
  onOpenWithdrawal: () => void;
  onOpenTransactions: () => void;
  onOpenTrades: () => void;
  onOpenAbout: () => void;
  onLogout: () => void;
}

export const NavigationDrawer: React.FC<NavigationDrawerProps> = ({
  open,
  activeSection,
  email,
  onClose,
  onSelectSection,
  onOpenDeposit,
  onOpenWithdrawal,
  onOpenTransactions,
  onOpenTrades,
  onOpenAbout,
  onLogout,
}) => {
  const { t } = useSettings();
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="backdrop-fade-120fps fixed inset-0 z-50 bg-[#141723]/65 backdrop-blur-[2px] flex select-none"
      onClick={onClose}
    >
      <aside
        className="slide-panel-120fps w-[209px] h-full bg-[#1C1F2D] flex flex-col justify-between shadow-2xl overflow-y-auto no-scrollbar"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Close X + Centered Icon Navigation */}
        <div className="flex flex-col">
          {/* Blue X aligned with top-left corner menu position */}
          <div className="h-[54px] xl:h-[58px] flex items-center pl-[36px] shrink-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="w-[26px] h-[26px] flex items-center justify-center rounded-[5px] hover:bg-white/5 transition-colors cursor-pointer"
            >
              <img
                src="/assets/icons/icon_drawer_close.png"
                alt="Close"
                className="w-[13px] h-[13px] object-contain"
              />
            </button>
          </div>

          {/* Centered vertical icon stack matching screenshot */}
          <nav className="flex flex-col items-center gap-1.5 [@media(min-height:880px)]:gap-2.5 pt-2 pb-4 px-3">
            {/* TRADE */}
            <button
              type="button"
              onClick={() => {
                onSelectSection('trade');
                onClose();
              }}
              className={`w-[64px] py-2 [@media(min-height:880px)]:py-2.5 rounded-[7px] flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeSection === 'trade'
                  ? 'bg-[#0095FF] text-white'
                  : 'text-[#D6DBE8] hover:bg-[#262B3D]'
              }`}
            >
              <img
                src="/assets/icons/icon_trade.png"
                alt="Trade"
                className="w-[21px] h-[19px] object-contain theme-invert-icon"
              />
              <span className="text-[9.5px] font-bold tracking-[0.04em] leading-none">
                {t('navTrade')}
              </span>
            </button>

            {/* SUPPORT */}
            <button
              type="button"
              onClick={() => {
                onSelectSection('support');
                onClose();
              }}
              className={`w-[64px] py-1.5 [@media(min-height:880px)]:py-2 rounded-[7px] flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeSection === 'support'
                  ? 'bg-[#2B3040] text-white'
                  : 'text-[#D6DBE8] hover:bg-[#262B3D]'
              }`}
            >
              <img
                src="/assets/icons/icon_support.png"
                alt="Support"
                className="w-[19px] h-[19px] object-contain theme-invert-icon"
              />
              <span className="text-[9.5px] font-bold tracking-[0.03em] leading-none">
                {t('navSupport')}
              </span>
            </button>

            {/* ACCOUNT */}
            <button
              type="button"
              onClick={() => {
                onSelectSection('account');
                onClose();
              }}
              className={`w-[64px] py-1.5 [@media(min-height:880px)]:py-2 rounded-[7px] flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeSection === 'account'
                  ? 'bg-[#2B3040] text-white'
                  : 'text-[#D6DBE8] hover:bg-[#262B3D]'
              }`}
            >
              <img
                src="/assets/icons/icon_account.png"
                alt="Account"
                className="w-[19px] h-[19px] object-contain theme-invert-icon"
              />
              <span className="text-[9.5px] font-bold tracking-[0.03em] leading-none">
                {t('navAccount')}
              </span>
            </button>

            {/* TOURNAMENTS */}
            <button
              type="button"
              onClick={() => {
                onSelectSection('tournaments');
                onClose();
              }}
              className={`relative w-[64px] py-1.5 [@media(min-height:880px)]:py-2 rounded-[7px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                activeSection === 'tournaments'
                  ? 'bg-[#2B3040] text-white'
                  : 'text-[#D6DBE8] hover:bg-[#262B3D]'
              }`}
            >
              <span className="absolute top-0.5 right-2 w-[16px] h-[16px] rounded-full bg-[#0095FF] text-white text-[9.5px] font-bold flex items-center justify-center leading-none">
                4
              </span>
              <img
                src="/assets/icons/icon_tournaments.png"
                alt="Tournaments"
                className="w-[21px] h-[20px] object-contain theme-invert-icon"
              />
              <span className="text-[9px] font-bold tracking-[0.02em] leading-[1.15] text-center">
                {t('navTournaments') === 'TOURNAMENTS' ? (
                  <>
                    TOURNA-
                    <br />
                    MENTS
                  </>
                ) : (
                  t('navTournaments')
                )}
              </span>
            </button>

            {/* MARKET */}
            <button
              type="button"
              onClick={() => {
                onSelectSection('market');
                onClose();
              }}
              className={`relative w-[64px] py-1.5 [@media(min-height:880px)]:py-2 rounded-[7px] flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeSection === 'market'
                  ? 'bg-[#2B3040] text-white'
                  : 'text-[#D6DBE8] hover:bg-[#262B3D]'
              }`}
            >
              <span className="absolute top-0.5 right-2 w-[16px] h-[16px] rounded-full bg-[#0095FF] text-white text-[9.5px] font-bold flex items-center justify-center leading-none">
                4
              </span>
              <img
                src="/assets/icons/icon_market.png"
                alt="Market"
                className="w-[21px] h-[21px] object-contain theme-invert-icon"
              />
              <span className="text-[9.5px] font-bold tracking-[0.03em] leading-none">
                {t('navMarket')}
              </span>
            </button>

            {/* MORE */}
            <button
              type="button"
              onClick={() => {
                onSelectSection('more');
                onClose();
              }}
              className={`w-[64px] py-1.5 [@media(min-height:880px)]:py-2 rounded-[7px] flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeSection === 'more'
                  ? 'bg-[#2B3040] text-white'
                  : 'text-[#D6DBE8] hover:bg-[#262B3D]'
              }`}
            >
              <img
                src="/assets/icons/icon_more.png"
                alt="More"
                className="w-[20px] h-[8px] object-contain my-0.5 theme-invert-icon"
              />
              <span className="text-[9.5px] font-bold tracking-[0.03em] leading-none">
                {t('navMore')}
              </span>
            </button>

            {/* TRADER OF THE YEAR 2026 Banner */}
            <button
              type="button"
              onClick={() => {
                onSelectSection('trader2026');
                onClose();
              }}
              title="Trader of the Year 2026"
              className="mt-1 rounded-[8px] overflow-hidden border border-[#3B4258] hover:border-[#0095FF] transition-colors cursor-pointer shadow-md"
            >
              <img
                src="/assets/icons/trader_2026.png"
                alt="Trader of the Year 2026"
                className="w-[58px] h-[72px] object-cover block"
              />
            </button>
          </nav>
        </div>

        {/* Bottom Account Info, Links & Logout */}
        <div className="border-t border-[#333642] px-[34px] pt-5 pb-6 flex flex-col shrink-0">
          <div className="text-[12px] font-medium text-[#7C8398] truncate mb-4" title={email}>
            {email}
          </div>

          <div className="flex flex-col items-start gap-2.5 [@media(min-height:880px)]:gap-3 text-[13.5px] font-semibold text-[#E8ECF7]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDeposit();
              }}
              className="hover:text-[#0095FF] transition-colors cursor-pointer text-left"
            >
              {t('deposit')}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWithdrawal();
              }}
              className="hover:text-[#0095FF] transition-colors cursor-pointer text-left"
            >
              {t('withdrawal')}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTransactions();
              }}
              className="hover:text-[#0095FF] transition-colors cursor-pointer text-left"
            >
              {t('transactions')}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTrades();
              }}
              className="hover:text-[#0095FF] transition-colors cursor-pointer text-left"
            >
              {t('tradesTab')}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectSection('account');
              }}
              className="hover:text-[#0095FF] transition-colors cursor-pointer text-left"
            >
              {t('myAccount')}
            </button>
          </div>

          <div className="flex flex-col items-start gap-2.5 [@media(min-height:880px)]:gap-3 mt-6 text-[12.5px] font-medium text-[#D6DBE8]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAbout();
              }}
              className="hover:text-white transition-colors cursor-pointer text-left"
            >
              {t('aboutUs')}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectSection('support');
              }}
              className="hover:text-white transition-colors cursor-pointer text-left"
            >
              {t('navSupport')}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="mt-7 flex items-center gap-2.5 text-[13px] font-semibold text-[#DE4A3F] hover:text-[#F05B50] transition-colors cursor-pointer text-left"
          >
            <img
              src="/assets/icons/icon_logout.png"
              alt="Logout"
              className="w-[14px] h-[13px] object-contain shrink-0"
            />
            <span>{t('logout')}</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
