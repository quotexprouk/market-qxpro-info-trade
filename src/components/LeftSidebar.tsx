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
  | 'vipMembers';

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
    <aside className="hidden md:flex w-[70px] xl:w-[74px] bg-[#1C1F2D] flex-col items-center justify-between pb-2 pt-0.5 shrink-0 z-30 select-none overflow-y-auto no-scrollbar">
      {/* Top primary navigation */}
      <nav className="flex flex-col items-center gap-1 [@media(min-height:860px)]:gap-2 w-full px-1">
        {/* TRADE */}
        <button
          onClick={() => onSelectSection('trade')}
          className={`w-[52px] sm:w-[58px] py-1.5 [@media(min-height:860px)]:py-2.5 rounded-[7px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
            activeSection === 'trade'
              ? 'bg-[#0095FF] text-white'
              : 'text-[#D6DBE8] hover:bg-[#262B3D]'
          }`}
        >
          <img
            src="/assets/icons/icon_trade.png"
            alt="Trade"
            className="w-[19px] h-[17px] [@media(min-height:860px)]:w-[21px] [@media(min-height:860px)]:h-[19px] object-contain theme-invert-icon"
          />
          <span className="text-[9px] sm:text-[9.5px] font-bold tracking-[0.04em] leading-none">
            {t('navTrade')}
          </span>
        </button>

        {/* SUPPORT */}
        <button
          onClick={() => onSelectSection('support')}
          className={`w-[52px] sm:w-[58px] py-1.5 [@media(min-height:860px)]:py-2 rounded-[7px] flex flex-col items-center justify-center gap-1 [@media(min-height:860px)]:gap-1.5 transition-colors cursor-pointer ${
            activeSection === 'support'
              ? 'bg-[#0095FF] text-white'
              : 'text-[#D6DBE8] hover:bg-[#262B3D]'
          }`}
        >
          <img
            src="/assets/icons/icon_support.png"
            alt="Support"
            className="w-[18px] h-[18px] [@media(min-height:860px)]:w-[19px] [@media(min-height:860px)]:h-[19px] object-contain theme-invert-icon"
          />
          <span className="text-[9px] sm:text-[9.5px] font-bold tracking-[0.03em] leading-none">
            {t('navSupport')}
          </span>
        </button>

        {/* ACCOUNT */}
        <button
          onClick={() => onSelectSection('account')}
          className={`w-[52px] sm:w-[58px] py-1.5 [@media(min-height:860px)]:py-2 rounded-[7px] flex flex-col items-center justify-center gap-1 [@media(min-height:860px)]:gap-1.5 transition-colors cursor-pointer ${
            activeSection === 'account'
              ? 'bg-[#0095FF] text-white'
              : 'text-[#D6DBE8] hover:bg-[#262B3D]'
          }`}
        >
          <img
            src="/assets/icons/icon_account.png"
            alt="Account"
            className="w-[18px] h-[18px] [@media(min-height:860px)]:w-[19px] [@media(min-height:860px)]:h-[19px] object-contain theme-invert-icon"
          />
          <span className="text-[9px] sm:text-[9.5px] font-bold tracking-[0.03em] leading-none">
            {t('navAccount')}
          </span>
        </button>

        {/* TOURNAMENTS */}
        <button
          onClick={() => onSelectSection('tournaments')}
          className={`relative w-[52px] sm:w-[58px] py-1.5 [@media(min-height:860px)]:py-2 rounded-[7px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
            activeSection === 'tournaments'
              ? 'bg-[#0095FF] text-white'
              : 'text-[#D6DBE8] hover:bg-[#262B3D]'
          }`}
        >
          <span
            className={`absolute top-0.5 right-1.5 sm:right-2 w-[16px] h-[16px] rounded-full text-[9.5px] font-bold flex items-center justify-center leading-none ${
              activeSection === 'tournaments'
                ? 'bg-white text-[#0095FF]'
                : 'bg-[#0095FF] text-white'
            }`}
          >
            4
          </span>
          <img
            src="/assets/icons/icon_tournaments.png"
            alt="Tournaments"
            className="w-[19px] h-[18px] [@media(min-height:860px)]:w-[21px] [@media(min-height:860px)]:h-[20px] object-contain theme-invert-icon"
          />
          <span className="text-[8.5px] sm:text-[9px] font-bold tracking-[0.02em] leading-[1.15] text-center break-words max-w-[54px]">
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
          className={`relative w-[52px] sm:w-[58px] py-1.5 [@media(min-height:860px)]:py-2 rounded-[7px] flex flex-col items-center justify-center gap-1 [@media(min-height:860px)]:gap-1.5 transition-colors cursor-pointer ${
            activeSection === 'market'
              ? 'bg-[#0095FF] text-white'
              : 'text-[#D6DBE8] hover:bg-[#262B3D]'
          }`}
        >
          <span
            className={`absolute top-0.5 right-1.5 sm:right-2 w-[16px] h-[16px] rounded-full text-[9.5px] font-bold flex items-center justify-center leading-none ${
              activeSection === 'market'
                ? 'bg-white text-[#0095FF]'
                : 'bg-[#0095FF] text-white'
            }`}
          >
            4
          </span>
          <img
            src="/assets/icons/icon_market.png"
            alt="Market"
            className="w-[19px] h-[19px] [@media(min-height:860px)]:w-[21px] [@media(min-height:860px)]:h-[21px] object-contain theme-invert-icon"
          />
          <span className="text-[9px] sm:text-[9.5px] font-bold tracking-[0.03em] leading-none">
            {t('navMarket')}
          </span>
        </button>

        {/* MORE */}
        <button
          onClick={() => onSelectSection('more')}
          className={`w-[52px] sm:w-[58px] py-1.5 [@media(min-height:860px)]:py-2 rounded-[7px] flex flex-col items-center justify-center gap-1 [@media(min-height:860px)]:gap-1.5 transition-colors cursor-pointer ${
            activeSection === 'more' || activeSection === 'analytics'
              ? 'bg-[#0095FF] text-white'
              : 'text-[#D6DBE8] hover:bg-[#262B3D]'
          }`}
        >
          <img
            src="/assets/icons/icon_more.png"
            alt="More"
            className="w-[18px] h-[7px] [@media(min-height:860px)]:w-[20px] [@media(min-height:860px)]:h-[8px] object-contain my-0.5 theme-invert-icon"
          />
          <span className="text-[9px] sm:text-[9.5px] font-bold tracking-[0.03em] leading-none">
            {t('navMore')}
          </span>
        </button>

        {/* TRADER OF THE YEAR 2026 Banner */}
        <button
          onClick={() => onSelectSection('trader2026')}
          title="Trader of the Year 2026"
          className="mt-0.5 rounded-[8px] overflow-hidden border border-[#3B4258] hover:border-[#0095FF] transition-colors cursor-pointer shadow-md"
        >
          <img
            src="/assets/icons/trader_2026.png"
            alt="Trader of the Year 2026"
            className="w-[50px] h-[60px] [@media(min-height:860px)]:w-[58px] [@media(min-height:860px)]:h-[72px] object-cover block"
          />
        </button>
      </nav>

      {/* Bottom controls */}
      <div className="flex flex-col items-center gap-1.5 [@media(min-height:860px)]:gap-2.5 w-full px-1 mt-1.5">
        {/* 2x2 utility icons */}
        <div className="grid grid-cols-2 gap-x-2.5 gap-y-1.5 [@media(min-height:860px)]:gap-x-3 [@media(min-height:860px)]:gap-y-2.5 items-center justify-items-center">
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Restore screen' : 'Fullscreen'}
            aria-pressed={isFullscreen}
            className={`w-[22px] h-[22px] rounded-[4px] flex items-center justify-center transition-all cursor-pointer ${
              isFullscreen
                ? 'opacity-100 bg-[#0095FF] ring-1 ring-[#3DB1FF] shadow-sm'
                : 'opacity-70 hover:opacity-100'
            }`}
          >
            <img
              src="/assets/icons/icon_expand.png"
              alt="Fullscreen"
              className={`w-[15px] h-[15px] object-contain ${
                isFullscreen ? 'brightness-125' : 'theme-invert-icon'
              }`}
            />
          </button>

          <button
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            className="w-[22px] h-[22px] flex items-center justify-center opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
          >
            <img
              src="/assets/icons/icon_collapse.png"
              alt="Collapse"
              className="w-[16px] h-[15px] object-contain theme-invert-icon"
            />
          </button>

          <button
            onClick={() => onSelectSection('settings')}
            title="Platform settings"
            className={`w-[22px] h-[22px] rounded-[4px] flex items-center justify-center transition-opacity cursor-pointer ${
              settingsOpen
                ? 'opacity-100 bg-[#0095FF]/20 ring-1 ring-[#0095FF]'
                : 'opacity-70 hover:opacity-100'
            }`}
          >
            <img
              src="/assets/icons/icon_settings.png"
              alt="Settings"
              className="w-[16px] h-[16px] object-contain theme-invert-icon"
            />
          </button>

          <button
            onClick={onToggleMute}
            title={soundMuted ? 'Unmute sounds' : 'Mute sounds'}
            className={`w-[22px] h-[22px] flex items-center justify-center transition-opacity cursor-pointer ${
              soundMuted ? 'opacity-65 hover:opacity-100' : 'opacity-100 brightness-125'
            }`}
          >
            <img
              src="/assets/icons/icon_mute.png"
              alt="Audio"
              className="w-[17px] h-[15px] object-contain theme-invert-icon"
            />
          </button>
        </div>

        {/* JOIN US */}
        <button
          onClick={() => onSelectSection('joinus')}
          className="w-[56px] py-2 rounded-[6px] bg-[#1F273B] hover:bg-[#27324C] transition-colors flex flex-col items-center justify-center gap-1 cursor-pointer"
        >
          <img
            src="/assets/icons/icon_joinus.png"
            alt="Join Us"
            className="w-[18px] h-[15px] object-contain theme-invert-icon"
          />
          <span className="text-[9px] font-bold tracking-[0.04em] text-white leading-none">
            {t('navJoinUs')}
          </span>
        </button>

        {/* Help */}
        <button
          onClick={() => onSelectSection('help')}
          className="w-[56px] py-2 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] transition-colors flex flex-col items-center justify-center gap-1 cursor-pointer"
        >
          <img
            src="/assets/icons/icon_help_dot.png"
            alt="Help"
            className="w-[16px] h-[16px] object-contain"
          />
          <span className="text-[10.5px] font-bold text-white leading-none">
            {t('navHelp')}
          </span>
        </button>
      </div>
    </aside>
  );
};
