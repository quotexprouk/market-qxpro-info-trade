import React from 'react';
import { useSettings } from '../context/SettingsContext';

export type SidebarSection =
  | 'trade'
  | 'support'
  | 'account'
  | 'tournaments'
  | 'market'
  | 'more'
  | 'analytics'
  | 'trader2026'
  | 'joinus'
  | 'help'
  | 'settings'
  | 'vipIndicators'
  | 'vipMembers'
  | 'vipAccess'
  | 'withdrawal'
  | 'payments'
  | 'trades';

interface LeftSidebarProps {
  collapsed: boolean;
  activeSection: SidebarSection;
  settingsOpen?: boolean;
  soundMuted: boolean;
  isFullscreen: boolean;
  onSelectSection: (section: SidebarSection) => void;
  onToggleCollapse: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  collapsed,
  activeSection,
  settingsOpen,
  soundMuted,
  isFullscreen,
  onSelectSection,
  onToggleCollapse,
  onToggleMute,
  onToggleFullscreen,
}) => {
  const { t } = useSettings();
  if (collapsed) {
    return null;
  }

  return (
    <aside className="hidden md:flex w-[72px] px-[6px] bg-[#1C1F2D] flex-col items-center justify-between pb-2 pt-0.5 shrink-0 z-30 select-none overflow-y-auto no-scrollbar">
      {/* Top primary navigation — exact 60px centered column matching nav.FOuNe */}
      <nav className="w-[60px] flex flex-col items-center gap-[6px] [@media(min-height:860px)]:gap-[8px]">
        {/* TRADE */}
        <button
          onClick={() => onSelectSection('trade')}
          className={`w-[60px] h-[54px] [@media(min-height:860px)]:h-[60px] py-[8px] [@media(min-height:860px)]:py-[10px] px-0 rounded-[7px] flex flex-col items-center justify-center gap-[5px] transition-colors cursor-pointer ${
            activeSection === 'trade'
              ? 'bg-[#026FD3] text-white'
              : 'text-[#D6DBE8] hover:bg-[#262B3D]'
          }`}
        >
          <img
            src="/assets/icons/icon_trade.png"
            alt="Trade"
            className="w-[18px] h-[16px] [@media(min-height:860px)]:w-[20px] [@media(min-height:860px)]:h-[18px] object-contain theme-invert-icon"
          />
          <span className="text-[8px] sm:text-[8.5px] font-bold tracking-[0.04em] leading-none">
            {t('navTrade')}
          </span>
        </button>

        {/* SUPPORT */}
        <button
          onClick={() => onSelectSection('support')}
          className={`w-[60px] h-[54px] [@media(min-height:860px)]:h-[60px] py-[8px] [@media(min-height:860px)]:py-[10px] px-0 rounded-[7px] flex flex-col items-center justify-center gap-[5px] transition-colors cursor-pointer ${
            activeSection === 'support'
              ? 'bg-[#026FD3] text-white'
              : 'text-[#D6DBE8] hover:bg-[#262B3D]'
          }`}
        >
          <img
            src="/assets/icons/icon_support.png"
            alt="Support"
            className="w-[17px] h-[17px] [@media(min-height:860px)]:w-[18px] [@media(min-height:860px)]:h-[18px] object-contain theme-invert-icon"
          />
          <span className="text-[8px] sm:text-[8.5px] font-bold tracking-[0.03em] leading-none">
            {t('navSupport')}
          </span>
        </button>

        {/* ACCOUNT */}
        <button
          onClick={() => onSelectSection('account')}
          className={`w-[60px] h-[54px] [@media(min-height:860px)]:h-[60px] py-[8px] [@media(min-height:860px)]:py-[10px] px-0 rounded-[7px] flex flex-col items-center justify-center gap-[5px] transition-colors cursor-pointer ${
            activeSection === 'account'
              ? 'bg-[#026FD3] text-white'
              : 'text-[#D6DBE8] hover:bg-[#262B3D]'
          }`}
        >
          <img
            src="/assets/icons/icon_account.png"
            alt="Account"
            className="w-[17px] h-[17px] [@media(min-height:860px)]:w-[18px] [@media(min-height:860px)]:h-[18px] object-contain theme-invert-icon"
          />
          <span className="text-[8px] sm:text-[8.5px] font-bold tracking-[0.03em] leading-none">
            {t('navAccount')}
          </span>
        </button>

        {/* TOURNAMENTS */}
        <button
          onClick={() => onSelectSection('tournaments')}
          className={`relative w-[60px] h-[54px] [@media(min-height:860px)]:h-[60px] py-[7px] [@media(min-height:860px)]:py-[9px] px-0 rounded-[7px] flex flex-col items-center justify-center gap-[4px] transition-colors cursor-pointer ${
            activeSection === 'tournaments'
              ? 'bg-[#026FD3] text-white'
              : 'text-[#D6DBE8] hover:bg-[#262B3D]'
          }`}
        >
          <span
            className={`absolute top-1 right-1.5 w-[15px] h-[15px] rounded-full text-[9px] font-bold flex items-center justify-center leading-none ${
              activeSection === 'tournaments'
                ? 'bg-white text-[#026FD3]'
                : 'bg-[#026FD3] text-white'
            }`}
          >
            4
          </span>
          <img
            src="/assets/icons/icon_tournaments.png"
            alt="Tournaments"
            className="w-[18px] h-[17px] [@media(min-height:860px)]:w-[19px] [@media(min-height:860px)]:h-[18px] object-contain theme-invert-icon"
          />
          <span className="text-[7.5px] sm:text-[8px] font-bold tracking-[0.02em] leading-[1.12] text-center break-words max-w-[54px]">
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
          onClick={() => onSelectSection('market')}
          className={`relative w-[60px] h-[54px] [@media(min-height:860px)]:h-[60px] py-[8px] [@media(min-height:860px)]:py-[10px] px-0 rounded-[7px] flex flex-col items-center justify-center gap-[5px] transition-colors cursor-pointer ${
            activeSection === 'market'
              ? 'bg-[#026FD3] text-white'
              : 'text-[#D6DBE8] hover:bg-[#262B3D]'
          }`}
        >
          <span
            className={`absolute top-1 right-1.5 w-[15px] h-[15px] rounded-full text-[9px] font-bold flex items-center justify-center leading-none ${
              activeSection === 'market'
                ? 'bg-white text-[#026FD3]'
                : 'bg-[#026FD3] text-white'
            }`}
          >
            4
          </span>
          <img
            src="/assets/icons/icon_market.png"
            alt="Market"
            className="w-[18px] h-[18px] [@media(min-height:860px)]:w-[19px] [@media(min-height:860px)]:h-[19px] object-contain theme-invert-icon"
          />
          <span className="text-[8px] sm:text-[8.5px] font-bold tracking-[0.03em] leading-none">
            {t('navMarket')}
          </span>
        </button>

        {/* MORE */}
        <button
          onClick={() => onSelectSection('more')}
          className={`w-[60px] h-[52px] [@media(min-height:860px)]:h-[58px] py-[8px] [@media(min-height:860px)]:py-[10px] px-0 rounded-[7px] flex flex-col items-center justify-center gap-[5px] transition-colors cursor-pointer ${
            activeSection === 'more' || activeSection === 'analytics'
              ? 'bg-[#026FD3] text-white'
              : 'text-[#D6DBE8] hover:bg-[#262B3D]'
          }`}
        >
          <img
            src="/assets/icons/icon_more.png"
            alt="More"
            className="w-[17px] h-[6px] [@media(min-height:860px)]:w-[19px] [@media(min-height:860px)]:h-[7px] object-contain my-0.5 theme-invert-icon"
          />
          <span className="text-[8px] sm:text-[8.5px] font-bold tracking-[0.03em] leading-none">
            {t('navMore')}
          </span>
        </button>

        {/* TRADER OF THE YEAR 2026 Banner */}
        <button
          onClick={() => onSelectSection('trader2026')}
          title="Trader of the Year 2026"
          className="mt-0.5 rounded-[8px] overflow-hidden border border-[#3B4258] hover:border-[#026FD3] transition-colors cursor-pointer shadow-md"
        >
          <img
            src="/assets/icons/trader_2026.png"
            alt="Trader of the Year 2026"
            className="w-[60px] h-[66px] [@media(min-height:860px)]:h-[74px] object-cover block"
          />
        </button>
      </nav>

      {/* Bottom controls — exact 60 x 176 container with 10px top padding */}
      <div className="w-[60px] pt-[10px] flex flex-col items-center gap-[8px] shrink-0">
        {/* 2x2 utility icons */}
        <div className="w-[60px] grid grid-cols-2 gap-x-[8px] gap-y-[7px] items-center justify-items-center">
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Restore screen' : 'Fullscreen'}
            aria-pressed={isFullscreen}
            className={`w-[22px] h-[22px] rounded-[4px] flex items-center justify-center transition-all cursor-pointer ${
              isFullscreen
                ? 'opacity-100 bg-[#026FD3] ring-1 ring-[#3DB1FF] shadow-sm'
                : 'opacity-55 hover:opacity-100'
            }`}
          >
            <img
              src="/assets/icons/icon_expand.png"
              alt="Fullscreen"
              className={`w-[14px] h-[14px] object-contain ${
                isFullscreen ? 'brightness-125' : 'theme-invert-icon'
              }`}
            />
          </button>

          <button
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            className="w-[22px] h-[22px] flex items-center justify-center opacity-55 hover:opacity-100 transition-opacity cursor-pointer"
          >
            <img
              src="/assets/icons/icon_collapse.png"
              alt="Collapse"
              className="w-[15px] h-[14px] object-contain theme-invert-icon"
            />
          </button>

          <button
            onClick={() => onSelectSection('settings')}
            title="Platform settings"
            className={`w-[22px] h-[22px] rounded-[4px] flex items-center justify-center transition-opacity cursor-pointer ${
              settingsOpen
                ? 'opacity-100 bg-[#026FD3]/25 ring-1 ring-[#026FD3]'
                : 'opacity-55 hover:opacity-100'
            }`}
          >
            <img
              src="/assets/icons/icon_settings.png"
              alt="Settings"
              className="w-[15px] h-[15px] object-contain theme-invert-icon"
            />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={soundMuted ? 'Unmute sounds' : 'Mute sounds'}
            title={soundMuted ? 'Unmute sounds' : 'Mute sounds'}
            className={`w-[22px] h-[22px] flex items-center justify-center transition-opacity cursor-pointer text-white theme-invert-icon ${
              soundMuted ? 'opacity-100' : 'opacity-[0.38] hover:opacity-100'
            }`}
          >
            {soundMuted ? (
              <svg
                viewBox="0 0 22 20"
                className="w-[17px] h-[15px] block"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M1.2 6.8C1.2 6.36 1.56 6 2 6H5.1L9.65 1.85C10.1 1.44 10.8 1.76 10.8 2.36V17.64C10.8 18.24 10.1 18.56 9.65 18.15L5.1 14H2C1.56 14 1.2 13.64 1.2 13.2V6.8Z"
                  fill="currentColor"
                />
                <path
                  d="M14.3 7.6L18.7 12.4M18.7 7.6L14.3 12.4"
                  stroke="currentColor"
                  strokeWidth="2.05"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg
                viewBox="0 0 23 20"
                className="w-[18px] h-[15px] block"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M1.2 6.8C1.2 6.36 1.56 6 2 6H5.1L9.65 1.85C10.1 1.44 10.8 1.76 10.8 2.36V17.64C10.8 18.24 10.1 18.56 9.65 18.15L5.1 14H2C1.56 14 1.2 13.64 1.2 13.2V6.8Z"
                  fill="currentColor"
                />
                <path
                  d="M13.65 6.45C15.1 7.42 15.9 8.65 15.9 10C15.9 11.35 15.1 12.58 13.65 13.55"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
                <path
                  d="M16.55 3.65C18.95 5.28 20.3 7.48 20.3 10C20.3 12.52 18.95 14.72 16.55 16.35"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </button>
        </div>

        {/* JOIN US */}
        <button
          onClick={() => onSelectSection('joinus')}
          className="w-[60px] h-[46px] py-[7px] rounded-[6px] bg-[#19273E] hover:bg-[#223452] transition-colors flex flex-col items-center justify-center gap-[4px] cursor-pointer"
        >
          <img
            src="/assets/icons/icon_joinus.png"
            alt="Join Us"
            className="w-[16px] h-[14px] object-contain theme-invert-icon"
          />
          <span className="text-[8px] font-bold tracking-[0.04em] text-white leading-none">
            {t('navJoinUs')}
          </span>
        </button>

        {/* Help */}
        <button
          onClick={() => onSelectSection('help')}
          className="w-[60px] h-[46px] py-[7px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] transition-colors flex flex-col items-center justify-center gap-[4px] cursor-pointer"
        >
          <img
            src="/assets/icons/icon_help_dot.png"
            alt="Help"
            className="w-[15px] h-[15px] object-contain"
          />
          <span className="text-[9.5px] font-bold text-white leading-none">
            {t('navHelp')}
          </span>
        </button>
      </div>
    </aside>
  );
};
